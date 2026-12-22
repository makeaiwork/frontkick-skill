#!/usr/bin/env node
/* frontkick: design review in the browser. Local server and agent commands. No dependencies, Node 18+.

   frontkick.mjs new   <project root> <id>                                 review folder <root>/.frontkick/<id>/, kept out of git
   frontkick.mjs open  <review.json> [--wait|--no-wait] [--port N] [--no-browser] [--fresh] [--force]
                                                                            check review.json, start the review server and open the tab;
                                                                            ERROR lines mean it was not opened (exit code 5), --force opens anyway
   frontkick.mjs wait  <review.json> [--timeout sec] [--again]             wait for "Send to agent", print the answers
   frontkick.mjs round <review.json> <round.json> [--amend] [--wait|--no-wait] [--force]      next round: the agent's replies, new questions;
                                                                            --amend replaces the current round until the person sends it
   frontkick.mjs note  <review.json> "text"                                a "what I'm doing now" line in the tab
   frontkick.mjs status <review.json>                                      where the review is now
   frontkick.mjs stop  <review.json> [--now]                               the agent has finished: the tab stays usable, the server stops
                                                                           when the tab is closed; --now stops it at once
   frontkick.mjs queue <project root> [--open] [--all]                     project reviews waiting for the person or the agent
   frontkick.mjs install                                                    link this folder into the skills folders of Claude Code and Codex
   frontkick.mjs setup --status                                             how FrontKick is set up: SETUP=none or the saved choice
   frontkick.mjs setup --refresh                                            rewrite the rule in place with the saved choice (after an update)
   frontkick.mjs setup --use always|ask [--scope global|project] [--root <project root>] [--design html,app,figma,other]
                                                                            write the "when to open FrontKick" rule into the agents' instruction files
   frontkick.mjs setup --remove [--scope global|project] [--root <project root>]   take the rule out again
   frontkick.mjs update [--check]                                           update this folder to the latest release (git pull);
                                                                            --check only asks GitHub whether a newer release is out
   frontkick.mjs notes [version] [--lang ru]                                print "what is new" of a version from CHANGELOG.md (the latest
                                                                            when no version is given): the text of the GitHub release

   review.json may set "lang" ("ru", "en", ...): the panel speaks it, English when there is no dictionary for it.
   Mockup and panel share one address: the panel is /__review/, everything else is the mockup itself
   (files from target.root or a proxy to target.origin). Nothing is injected into the mockup page. */
import http from 'node:http';
import { randomUUID, randomBytes } from 'node:crypto';
import { reconcile, checkApproval, validateChoices, checkResults, replyIds, outcomeIssue } from './app/review.mjs';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

const VERSION = '0.4.0';
const REPO = 'https://github.com/makeaiwork/frontkick-skill';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP = path.join(HERE, 'app');
const [cmd, reviewArg, ...rest] = process.argv.slice(2);
const flag = name => rest.includes('--' + name);
const opt = (name, def) => { const i = rest.indexOf('--' + name); return i >= 0 ? rest[i + 1] : def; };

if (!cmd || cmd === 'help' || (!reviewArg && !['install', 'setup', 'update', 'notes'].includes(cmd))) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0].split('\n').slice(1).join('\n').replace('/* ', '')); process.exit(cmd ? 0 : 2); }
const REVIEW = path.resolve(reviewArg || '.');
const DIR = cmd === 'queue' || cmd === 'new' ? REVIEW : path.dirname(REVIEW);
const F = { state: path.join(DIR, 'state.json'), draft: path.join(DIR, 'draft.json'), server: path.join(DIR, 'server.json') };
const readJson = (file, def) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return def; } };
/* настройки человека на все ревью и все порты: плюсы и минусы у вариантов, все вопросы раскрыты, проверять обновления;
   hinted — человек хоть раз принял ревью, подсказка «Нажмите сюда» у стрелки больше не нужна */
const PREFS = path.join(os.homedir(), '.config', 'frontkick', 'prefs.json');
const TIPS = ['ink', 'file', 'note', 'pick', 'text', 'frames', 'more'], FIRST = ['note', 'pick', 'text', 'frames', 'more'];
function prefs() {
  const p = Object.assign({ pros: true, expand: false, updates: true, hinted: false, tips: {} }, readJson(PREFS, {}));
  /* человек уже принимал ревью до появления подсказок о первых шагах: ему они не нужны */
  if (p.hinted && FIRST.every(k => p.tips[k] == null)) p.tips = { ...p.tips, ...Object.fromEntries(FIRST.map(k => [k, 3])) };
  /* явный ноль: панель показывает подсказку, только если сервер о ней знает */
  p.tips = { ...Object.fromEntries(TIPS.map(k => [k, 0])), ...p.tips };
  return p;
}
function savePrefs(next) {
  const p = prefs();
  for (const k of ['pros', 'expand', 'updates', 'hinted']) if (typeof next[k] === 'boolean') p[k] = next[k];
  /* сколько раз показаны подсказки от руки; счёт только растёт, чтобы вторая вкладка не вернула показанное */
  for (const k of TIPS) if (Number.isInteger(next.tips?.[k])) p.tips = { ...p.tips, [k]: Math.max(p.tips?.[k] || 0, Math.min(3, next.tips[k])) };
  fs.mkdirSync(path.dirname(PREFS), { recursive: true }); fs.writeFileSync(PREFS, JSON.stringify(p, null, 2) + '\n');
  return p;
}

/* ---------- обновления: раз в сутки спрашиваем GitHub о последнем выпуске ----------
   Один запрос без данных о человеке и проекте; ответ лежит в кэше, выключается настройкой «Проверять обновления». */
const UPDATE_CACHE = path.join(os.homedir(), '.config', 'frontkick', 'update.json');
const LATEST = 'https://api.github.com/repos/makeaiwork/frontkick-skill/releases/latest';
const DAY = 864e5;
function newer(a, b) {
  const x = String(a || '').replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0), y = String(b || '').replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}
/* что знает кэш, без сети: выпуск новее этой версии или null */
function cachedUpdate() {
  const c = readJson(UPDATE_CACHE, null);
  return c && c.latest && newer(c.latest, VERSION) ? { latest: c.latest, url: c.url || REPO + '/releases' } : null;
}
const knownUpdate = () => (prefs().updates === false ? null : cachedUpdate());
/* запасной путь при лимите API: теги репозитория через git ls-remote (у него лимита нет), старший по номеру версии */
function latestTag(res) {
  const reset = Number(res.headers.get('x-ratelimit-reset')) * 1000;
  const limited = 'GitHub API limit reached' + (reset ? ', try after ' + new Date(reset).toTimeString().slice(0, 5) : '');
  return new Promise((resolve, reject) => {
    const g = spawn('git', ['ls-remote', '--tags', '--refs', REPO], { stdio: ['ignore', 'pipe', 'ignore'] });
    let out = '';
    const timer = setTimeout(() => g.kill(), 10000);
    g.stdout.on('data', d => { out += d; });
    g.on('error', () => { clearTimeout(timer); reject(new Error(limited)); });
    g.on('close', code => {
      clearTimeout(timer);
      if (code !== 0) return reject(new Error(limited));
      const tags = [...out.matchAll(/refs\/tags\/(v?\d+\.\d+\.\d+)\s*$/gm)].map(m => m[1]);
      const top = tags.reduce((a, t) => (!a || newer(t, a) ? t : a), null);
      resolve(top ? { tag_name: top, html_url: REPO + '/releases/tag/' + top } : {});
    });
  });
}
/* спросить GitHub, если кэш старше суток (или force); сбой сети без force молчит и оставляет прежний кэш */
async function checkUpdate(force) {
  if (prefs().updates === false && !force) return null;
  const c = readJson(UPDATE_CACHE, null);
  if (force || !c || !(Date.now() - Date.parse(c.checkedAt) < DAY)) {
    try {
      const res = await fetch(LATEST, { headers: { 'user-agent': 'frontkick', accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(5000) });
      let r;
      if (res.ok || res.status === 404) r = res.ok ? await res.json() : {};   /* 404: выпусков ещё нет */
      else if (res.status === 403 || res.status === 429) r = await latestTag(res);   /* лимит API без токена: 60 запросов в час с адреса */
      else throw new Error('GitHub answered ' + res.status);
      fs.mkdirSync(path.dirname(UPDATE_CACHE), { recursive: true });
      const latest = String(r.tag_name || '').replace(/^v/, '') || null;
      /* заметки о версии, уже скачанные для «Что нового», переживают следующую проверку */
      writeJson(UPDATE_CACHE, { checkedAt: new Date().toISOString(), latest, url: r.html_url || null, ...(c && latest && c.notesFor === latest ? { notesFor: c.notesFor, notes: c.notes } : {}) });
    } catch (error) { if (force) throw error; }
  }
  return force ? cachedUpdate() : knownUpdate();
}
/* обновить папку навыка: git pull --ff-only, только если это клон без своих правок */
function pullUpdate() {
  const command = `git -C "${HERE}" pull --ff-only`;
  if (!fs.existsSync(path.join(HERE, '.git'))) return { ok: false, reason: 'not_git', command };
  const git = (...a) => spawnSync('git', ['-C', HERE, ...a], { encoding: 'utf8', timeout: 60000 });
  const why = r => (r.error ? r.error.message : (r.stderr || '').trim().split('\n').pop()) || 'git failed';
  const st = git('status', '--porcelain', '--untracked-files=no');
  if (st.error || st.status !== 0) return { ok: false, reason: 'failed', detail: why(st), command };
  if (st.stdout.trim()) return { ok: false, reason: 'dirty', command };
  const p = git('pull', '--ff-only', '--quiet');
  if (p.error || p.status !== 0) return { ok: false, reason: 'failed', detail: why(p), command };
  const version = (fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').match(/const VERSION = '([^']+)'/) || [])[1] || VERSION;
  return { ok: true, from: VERSION, version };
}
const writeJson = (file, data) => { const tmp = file + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(data, null, 2)); fs.renameSync(tmp, file); };
const die = (text, code = 1) => { console.error(text); process.exit(code); };

/* ---------- «Что нового»: CHANGELOG.md, один файл на оба языка ----------
   Формат строгий: «## <версия> — <ГГГГ-ММ-ДД>», под ним «### en» и «### ru», в каждом строки «- **Заголовок.** Текст».
   Свои заметки (эта версия и старше) лежат на диске и не требуют сети; заметки о вышедшей версии
   берутся из того же файла в репозитории (raw.githubusercontent.com, без лимита API) и кладутся в кэш. */
const CHANGELOG = path.join(HERE, 'CHANGELOG.md');
const RAW_CHANGELOG = 'https://raw.githubusercontent.com/makeaiwork/frontkick-skill/main/CHANGELOG.md';
function parseNotes(text) {
  const list = []; let rel = null, items = null, m;
  for (const line of String(text || '').split(/\r?\n/)) {
    if ((m = line.match(/^##\s+v?(\d+\.\d+\.\d+)(?:\s+[—–-]\s+(\d{4}-\d{2}-\d{2}))?\s*$/))) { rel = { version: m[1], date: m[2] || '', notes: {} }; list.push(rel); items = null; }
    else if (/^#{1,2}\s/.test(line)) { rel = null; items = null; }
    else if (rel && (m = line.match(/^###\s+([a-z]{2})\s*$/i))) items = rel.notes[m[1].toLowerCase()] = [];
    else if (items && (m = line.match(/^[-*]\s+(?:\*\*(.+?)\*\*\s*)?(.*)$/))) items.push({ title: (m[1] || '').replace(/[.:]\s*$/, ''), text: m[2].trim() });
    else if (items && items.length && /^\s+\S/.test(line)) items[items.length - 1].text += ' ' + line.trim();
  }
  return list.filter(r => Object.values(r.notes).some(x => x.length));
}
const localNotes = () => { try { return parseNotes(fs.readFileSync(CHANGELOG, 'utf8')).filter(r => !newer(r.version, VERSION)); } catch { return []; } };
/* заметки о версиях новее этой и не новее вышедшей; сбой сети — пустой список, панель тогда отправит на GitHub */
async function remoteNotes(latest) {
  const c = readJson(UPDATE_CACHE, null) || {};
  if (c.notesFor === latest && Array.isArray(c.notes) && c.notes.length) return c.notes;
  try {
    const res = await fetch(RAW_CHANGELOG, { headers: { 'user-agent': 'frontkick' }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return [];
    const notes = parseNotes(await res.text()).filter(r => newer(r.version, VERSION) && !newer(r.version, latest));
    if (notes.length) writeJson(UPDATE_CACHE, { ...(readJson(UPDATE_CACHE, null) || {}), notesFor: latest, notes });
    return notes;
  } catch { return []; }
}

/* ---------- установка и настройка: когда агенту открывать FrontKick ---------- */
const HOME = os.homedir(), SKILL_MD = path.join(HERE, 'SKILL.md');
const BEGIN = '<!-- frontkick:start -->', END = '<!-- frontkick:end -->';
/* файлы инструкций агентов: глобальные — только у установленных агентов, в проекте — AGENTS.md и свои файлы агентов, если они есть */
function ruleTargets(scope, root) {
  if (scope === 'global') return [['Claude Code', path.join(HOME, '.claude', 'CLAUDE.md')], ['Codex', path.join(HOME, '.codex', 'AGENTS.md')], ['Gemini CLI', path.join(HOME, '.gemini', 'GEMINI.md')]]
    .filter(([, file]) => fs.existsSync(path.dirname(file)));
  const list = [['AGENTS.md (Codex, Cursor and other agents)', path.join(root, 'AGENTS.md')]];
  const claude = path.join(root, 'CLAUDE.md');
  /* CLAUDE.md, который уже подключает AGENTS.md, второй копии правила не получает */
  if (fs.existsSync(claude) && !/^@AGENTS\.md\s*$/m.test(fs.readFileSync(claude, 'utf8'))) list.push(['Claude Code', claude]);
  if (fs.existsSync(path.join(root, 'GEMINI.md'))) list.push(['Gemini CLI', path.join(root, 'GEMINI.md')]);
  return list;
}
const DESIGN = {
  html: 'Mockups are HTML files in the repository: open them in FrontKick as they are.',
  app: 'Review screens of the running app through FrontKick (`target.origin`), so the person sees the real state.',
  figma: 'The person designs in Figma; FrontKick reviews HTML, so build an HTML mockup of the frame or open the running app before asking.',
  other: ''
};
/* человек теряет вкладку: адрес ревью агент повторяет в каждом ответе, где о нём говорит */
const LINK_HINT = '  Put this address into your reply to the person as a link, every time you mention the review: they may have lost the tab.';
// The agent name is a display label. Interactive commands all own a listener.
const shouldWait = () => flag('wait') || (!flag('no-wait') && !(cmd === 'open' && flag('no-browser')));
const waitHint = () => 'frontkick.mjs wait ' + reviewArg + '  (only if no listener is already running)';
function ruleBlock(use, design) {
  const L = [BEGIN, '## Design review: FrontKick', ''];
  if (use === 'always') {
    L.push(`- After a noticeable interface change (a mockup, a screen, layout, styles, interface copy) and whenever the person should choose between design options, show it in FrontKick instead of describing it in chat. Follow the frontkick skill: ${SKILL_MD}`);
    L.push('- Skip trifles: a typo, a single margin, a change with no visible result.');
    L.push('- The mockup shows only product screens, one address per option; questions, pros and cons and the recommendation go only into the FrontKick panel (review.json). When another agent draws the mockup, give it the brief from the skill section "Mockup and panel".');
  } else {
    L.push(`- Open FrontKick only when the person asks for it ("frontkick", "open the review", "show me the design"); otherwise discuss design in chat. Instructions: the frontkick skill, ${SKILL_MD}`);
  }
  L.push('- In interactive sessions with any agent, use \`open <review.json> --wait\` and \`round <review.json> <round.json> --wait\` including amendments. Share REVIEW_URL in progress. Keep one listener active and poll the same shell session until feedback, even after a tab closes. On TAB_CLOSED repeat the link once. Never end the turn while waiting unless asked to pause.');
  L.push('- Process every outcome. Changes and redo both require another round. Only approval is final. Check REVIEW=CLOSED, give a short summary and the review folder, then continue the original task.');
  L.push('- Every reply that mentions a review (opened, a new round sent, waiting for answers) carries the review address from the line `REVIEW_URL=` as a link: the person may have closed or lost the tab.');
  for (const d of design) if (DESIGN[d]) L.push('- ' + DESIGN[d]);
  L.push(END);
  return L.join('\n');
}
/* в файле либо один целый блок правила, либо ни одного; начало без конца или два блока руками не трогаем: замена вырезала бы чужой текст между маркерами */
function damaged(text) {
  const n = mark => text.split(mark).length - 1, begins = n(BEGIN), ends = n(END);
  return !((begins === 0 && ends === 0) || (begins === 1 && ends === 1 && text.indexOf(END) > text.indexOf(BEGIN)));
}
function putBlock(file, block) {
  const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (damaged(old)) throw new Error('the frontkick markers in this file are damaged (a start line without an end line, or two blocks); remove the leftover marker lines by hand, then run setup again');
  const a = old.indexOf(BEGIN), b = old.indexOf(END);
  let next;
  if (a >= 0 && b > a) next = old.slice(0, a) + (block || '') + old.slice(b + END.length);
  else if (!block) return false;
  else next = (old.trim() ? old.replace(/\s*$/, '\n\n') : '') + block + '\n';
  if (!block) next = next.replace(/\n{3,}/g, '\n\n').replace(/\s*$/, '\n');
  if (next === old) return false;
  /* файл, в котором было только правило, уходит вместе с ним */
  if (!block && !next.trim()) { fs.rmSync(file); return true; }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, next);
  return true;
}
/* записать или убрать правило так, чтобы сбой (нет прав, повреждённые маркеры) не ронял команду: 'wrote', 'same' или ошибка */
const safePut = (file, block) => { try { return putBlock(file, block) ? 'wrote' : 'same'; } catch (error) { return error; } };
/* правило из прежней версии навыка: переписать по сохранённым ответам там, где оно уже стоит (обновление, open, install).
   Побочная работа: её сбой не должен мешать открыть ревью, поэтому ошибка только печатается */
function refreshRule() {
  try {
    const p = prefs();
    if (!p.use) return;
    for (const [agent, file] of ruleTargets(p.scope || 'global', p.root || '.')) {
      if (!fs.existsSync(file) || !fs.readFileSync(file, 'utf8').includes(BEGIN)) continue;
      const r = safePut(file, ruleBlock(p.use, p.design || []));
      if (r === 'wrote') console.log(`RULE_UPDATED=${file}  ${agent}`);
      else if (r instanceof Error) console.log(`RULE_SKIPPED=${file}  ${agent}: ${r.message}`);
    }
  } catch (error) { console.log('RULE_SKIPPED  ' + error.message); }
}
if (cmd === 'install') {
  /* ссылки на эту папку из папок навыков установленных агентов */
  const spots = [['Claude Code', path.join(HOME, '.claude')], ['Codex', path.join(HOME, '.codex')]].filter(([, dir]) => fs.existsSync(dir));
  if (!spots.length) console.log('No Claude Code or Codex folder found in your home folder. Put this folder into your agent\'s skills folder, or run setup: the rule it writes points to ' + SKILL_MD);
  for (const [agent, dir] of spots) {
    const link = path.join(dir, 'skills', 'frontkick');
    let real = null; try { real = fs.realpathSync(link); } catch { /* нет такой */ }
    if (real === fs.realpathSync(HERE)) { console.log(`LINKED=${link}  ${agent}: already installed`); continue; }
    if (real || fs.existsSync(link)) { console.log(`SKIPPED=${link}  ${agent}: something else is there, left as is`); continue; }
    fs.mkdirSync(path.dirname(link), { recursive: true });
    fs.symlinkSync(HERE, link, 'dir');
    console.log(`LINKED=${link}  ${agent}`);
  }
  const p = prefs();
  if (p.use) {
    refreshRule();
    console.log(`SETUP=${p.use} scope=${p.scope}${p.scope === 'project' ? ' root=' + p.root : ''} design=${(p.design || []).join(',') || '-'}`);
    console.log(`Agent: this machine was set up before, so no questions now. Tell the person what is set (open FrontKick ${p.use === 'always' ? 'always' : 'only on request'}, ${p.scope === 'project' ? 'in ' + p.root : 'in all projects'}) and that they can change it: ask you to "set up frontkick" (see "Setup" in ${SKILL_MD}).`);
  } else {
    console.log(`SETUP=none  Agent: now ask the person the three setup questions, then run setup --use. Read "Setup" in ${SKILL_MD}.`);
  }
  process.exit(0);
}
if (cmd === 'setup') {
  const args = process.argv.slice(3), has = n => args.includes('--' + n), val = n => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : undefined; };
  const p = prefs(), scope = val('scope') || p.scope || 'global', root = path.resolve(val('root') || p.root || '.');
  if (!['global', 'project'].includes(scope)) die('--scope is global or project', 2);
  if (has('status')) {
    console.log(p.use ? `SETUP=${p.use} scope=${p.scope}${p.scope === 'project' ? ' root=' + p.root : ''} design=${(p.design || []).join(',') || '-'}` : 'SETUP=none  Not set up: ask the person (see "Setup" in SKILL.md), then run setup --use.');
    for (const [agent, file] of ruleTargets(scope, root)) if (fs.existsSync(file) && fs.readFileSync(file, 'utf8').includes(BEGIN)) console.log(`RULE=${file}  ${agent}`);
    process.exit(0);
  }
  if (has('refresh')) { refreshRule(); process.exit(0); }
  if (has('remove')) {
    for (const [agent, file] of ruleTargets(scope, root)) { const r = safePut(file, ''); if (r === 'wrote') console.log(`REMOVED=${file}  ${agent}`); else if (r instanceof Error) console.log(`SKIPPED=${file}  ${agent}: ${r.message}`); }
    delete p.use; delete p.scope; delete p.root; delete p.design;
    fs.mkdirSync(path.dirname(PREFS), { recursive: true }); fs.writeFileSync(PREFS, JSON.stringify(p, null, 2) + '\n');
    console.log('SETUP=none');
    process.exit(0);
  }
  const use = val('use');
  if (!['always', 'ask'].includes(use)) die('setup needs --use always|ask (or --status, --remove)', 2);
  const design = (val('design') || '').split(',').map(x => x.trim()).filter(x => x in DESIGN);
  const targets = ruleTargets(scope, root);
  if (!targets.length) die('No agent folder found in your home folder (~/.claude, ~/.codex, ~/.gemini). Use --scope project --root <project root>.');
  /* смена области: правило из прежнего места убирается, чтобы не осталось двух */
  if (p.use && (p.scope !== scope || (scope === 'project' && p.root !== root))) for (const [, file] of ruleTargets(p.scope, p.root || '.')) safePut(file, '');
  const block = ruleBlock(use, design);
  for (const [agent, file] of targets) { const r = safePut(file, block); console.log((r === 'wrote' ? 'WROTE=' : r === 'same' ? 'UNCHANGED=' : 'SKIPPED=') + file + '  ' + agent + (r instanceof Error ? ': ' + r.message : '')); }
  Object.assign(p, { use, scope, design, setupAt: new Date().toISOString() }); if (scope === 'project') p.root = root; else delete p.root;
  fs.mkdirSync(path.dirname(PREFS), { recursive: true }); fs.writeFileSync(PREFS, JSON.stringify(p, null, 2) + '\n');
  console.log(`SETUP=${use} scope=${scope}`);
  console.log('Other agents: paste this rule into their instructions file.\n' + block);
  process.exit(0);
}
if (cmd === 'notes') {
  /* текст выпуска для GitHub: gh release create v<версия> --notes "$(node frontkick.mjs notes <версия>)" */
  const args = process.argv.slice(3), at = args.indexOf('--lang'), lang = at >= 0 ? args[at + 1] : 'en';
  const want = String(args.find((a, i) => /^v?\d/.test(a) && (at < 0 || i !== at + 1)) || '').replace(/^v/, '');
  let all = []; try { all = parseNotes(fs.readFileSync(CHANGELOG, 'utf8')); } catch { /* файла нет */ }
  const rel = want ? all.find(r => r.version === want) : all[0];
  if (!rel) die(want ? `CHANGELOG.md has no notes for ${want}: add a "## ${want} — <date>" section with "### en" and "### ru".` : 'CHANGELOG.md has no notes: ' + CHANGELOG);
  if (!rel.notes[lang]) die(`CHANGELOG.md has no "${lang}" notes for ${rel.version}.`);
  console.log(rel.notes[lang].map(x => '- ' + (x.title ? `**${x.title}.** ` : '') + x.text).join('\n'));
  process.exit(0);
}
if (cmd === 'update') {
  let u;
  try { u = await checkUpdate(true); } catch (error) { if (process.argv.includes('--check')) die('UPDATE_CHECK_FAILED  ' + error.message); }
  if (process.argv.includes('--check')) { console.log(u ? `UPDATE=${u.latest}  installed ${VERSION}; what is new: ${u.url}` : `UP_TO_DATE=${VERSION}`); process.exit(0); }
  const r = pullUpdate();
  if (!r.ok) die(`UPDATE_FAILED=${r.reason}${r.detail ? '  ' + r.detail : ''}\n` + (r.reason === 'not_git' ? 'This folder is not a git clone: download the release again, or clone ' + REPO
    : r.reason === 'dirty' ? 'This folder has local changes; git pull would mix them in. Commit or drop them, then: ' + r.command : 'Run it by hand to see why: ' + r.command));
  if (r.version !== r.from) spawnSync(process.execPath, [fileURLToPath(import.meta.url), 'setup', '--refresh'], { stdio: 'inherit' });
  console.log(r.version === r.from ? `UP_TO_DATE=${r.version}` : `UPDATED=${r.from}→${r.version}  Review servers that are running now keep the old version until they restart: stop and open again (answers and draft are kept), or "Update" in the panel.`);
  process.exit(0);
}

/* ---------- команды агента: говорят с уже поднятым сервером ---------- */
async function call(route, { method = 'GET', body, timeout, retry } = {}) {
  const info = readJson(F.server);
  if (!info) die('The review server is not running. First: frontkick.mjs open ' + reviewArg);
  const ctl = new AbortController(), timer = timeout ? setTimeout(() => ctl.abort(), timeout) : null;
  try {
    const res = await fetch(`http://127.0.0.1:${info.port}/__review/api/${route}`, {
      method, signal: ctl.signal, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, data: await res.json() };
  } catch (error) {
    if (error.name === 'AbortError') return { status: 0, data: null };
    if (retry) return { status: -1, data: null };
    die('The review server is not responding (' + error.message + '). Start it again: frontkick.mjs open ' + reviewArg);
  } finally { clearTimeout(timer); }
}
const reviewUrl = () => `http://127.0.0.1:${(readJson(F.server) || {}).port}/__review/`;
async function alive() {
  const info = readJson(F.server);
  if (!info) return null;
  try { const res = await fetch(`http://127.0.0.1:${info.port}/__review/api/ping`); if (!res.ok) return null; const data = await res.json(); return data.review && data.review !== REVIEW ? null : info; } catch { return null; }
}

const SELF = fileURLToPath(import.meta.url);
/* подсказки агенту: заголовки, которые не поместятся в одну строку панели; ревью при этом открывается */
const TITLE_MAX = 36, OPTION_MAX = 30, REVIEW_MAX = 30;
/* Возвращает число ошибок. ERROR — то, из-за чего человеку нечего смотреть или панель сломается: вариант без экрана,
   два варианта с одним экраном, страницы нет, повторный id. С ошибками open и round ничего не показывают (кроме --force).
   WARN — то, что стоит поправить, но ревью открывается: длинные заголовки, вопрос без рамки. */
function lint(brief, review) {
  const { warnings: out, errors: bad } = checkResults(brief, review?.target?.entry);
  const target = (review && review.target) || {}, root = target.root ? path.resolve(DIR, target.root) : null;
  /* страница макета есть на диске (для target.root; у работающего приложения адрес проверить нечем) */
  const lost = view => {
    if (!root || typeof view !== 'string' || !view.trim()) return false;
    let full; try { full = path.join(root, decodeURIComponent(view.split(/[?#]/)[0])); } catch { return true; }
    try { if (fs.statSync(full).isDirectory()) full = path.join(full, 'index.html'); return !fs.existsSync(full); } catch { return true; }
  };
  const page = (what, view) => { if (lost(view)) bad.push(`${what}: page "${view}" is not in the mockup folder ${root}`); };
  if (review === brief && target.entry) page('target.entry', target.entry);
  (brief.changes || []).forEach((c, i) => page(`change ${i + 1} "${(c.title || '').slice(0, 24)}"`, c.view));
  (brief.replies || []).forEach(r => page(`reply to ${r.to}`, r.view));
  /* ответы на комментарии человека: в блоке «Ваши правки» только сделанное, остальное — вопросом с re; у каждого комментария есть ответ или вопрос */
  if (review !== brief) {
    const st = readJson(F.state, null), fb = st && [...(st.rounds || [])].reverse().map(r => r.feedback).find(Boolean);
    const said = fb ? [...new Set([...(fb.notes || []).map(n => n.id), ...Object.entries(fb.changeNotes || {}).filter(([k, x]) => (x.comment || '').trim() || fb.files?.['c:' + k]).map(([k]) => k),
      ...Object.keys(fb.files || {}).filter(k => k.startsWith('r:')).map(k => k.slice(2)),
      ...Object.entries(fb.reopened || {}).filter(([, x]) => (x || '').trim()).map(([k]) => k)])] : [];
    /* re — id комментария или список id, когда один вопрос закрывает несколько комментариев */
    const reOf = q => [].concat(q.re || []).filter(x => typeof x === 'string' && x);
    const covered = new Set([...(brief.replies || []).flatMap(replyIds), ...(brief.questions || []).flatMap(reOf)]);
    /* ответ не про сделанное в ленту «Проверьте сделанное» не попадает: такой круг не уходит, пока агент не задаст его вопросом */
    for (const r of brief.replies || []) if (r.state && r.state !== 'done') bad.push(`reply to ${r.to} has state "${r.state}": replies hold only what is done. Remove this reply and ask a question with "re": "${r.to}" (one question may cover several comments: "re": ["n4", "n5"]); its text says what you did or why not, your recommendation goes first`);
    for (const q of brief.questions || []) for (const id of reOf(q)) if (fb && !said.includes(id)) out.push(`question ${q.id}: "re": "${id}" names no comment of the previous round`);
    /* ответ без areas: человек видит только свою старую метку, а если агент это место убрал — ничего */
    for (const r of brief.replies || []) if (!(r.areas || []).length) out.push(`reply to ${r.to} has no "areas": the frame stands where the comment was, not on what you changed. Give "view" and "areas" of the place as it is now (if you removed the element, outline the block where it was)`);
    for (const id of said) if (!covered.has(id)) out.push(`comment ${id} has no answer: reply to it in replies (done) or ask a question with "re": "${id}"`);
  }
  const ids = new Set();
  /* заголовок ревью стоит в шапке панели рядом с кнопками: одна строка — до 30 знаков, дальше перенос на вторую */
  if ((brief.title || '').length > REVIEW_MAX) out.push(`review title is ${brief.title.length} chars, one line of the panel header fits up to ${REVIEW_MAX}; name the screen or the task in a few words, the rest goes to summary`);
  for (const q of brief.questions || []) {
    if (!q.id || typeof q.id !== 'string') bad.push(`question "${(q.title || '').slice(0, 24)}" has no id`);
    else if (ids.has(q.id)) bad.push(`question id "${q.id}" is used twice; ids must be unique`);
    else ids.add(q.id);
    if ((q.options || []).length < 2) bad.push(`question ${q.id} has ${(q.options || []).length} option(s); a choice needs at least two`);
    if ((q.title || '').length > TITLE_MAX) out.push(`question ${q.id}: title is ${q.title.length} chars, one line fits up to ${TITLE_MAX}; move the detail to text`);
    for (const o of q.options || []) if ((o.title || '').length > OPTION_MAX) out.push(`question ${q.id}: option "${o.title.slice(0, 24)}…" is ${o.title.length} chars, one line fits up to ${OPTION_MAX}; move the detail to note`);
    /* вопрос про видимое: у каждого варианта свой экран и рамка на месте; невизуальный — явно "view": false и пояснение в text */
    const optionIds = (q.options || []).map(o => o.id).filter(Boolean);
    if (new Set(optionIds).size !== optionIds.length) bad.push('question ' + q.id + ': duplicate option id');
    if (q.view === false) {
      if (!(q.text || '').trim()) out.push(`question ${q.id} is marked "view": false; say in text what it is about and where it shows in the product`);
      continue;
    }
    page(`question ${q.id}`, q.view);
    const seen = new Map();
    for (const o of q.options || []) {
      const name = (o.title || '').slice(0, 24);
      if (!o.view || typeof o.view !== 'string') { bad.push(`question ${q.id}: option "${name}" has no view, so the person cannot see it; draw it in the mockup and give it an address, or mark the question "view": false if it is not visual`); continue; }
      page(`question ${q.id}, option "${name}"`, o.view);
      let key;
      try { key = new URL(o.view.trim(), 'http://localhost/').href; } catch { bad.push('Invalid view: ' + o.view); continue; }
      if (seen.has(key)) bad.push(`question ${q.id}: options "${seen.get(key)}" and "${name}" share the view "${key}", so they look the same; each option needs its own screen`);
      else seen.set(key, name);
    }
    /* рамку панель рисует только по areas самого вопроса */
    if (!(q.areas || []).length) out.push(`question ${q.id} has no areas; outline the place it is about` + ((q.options || []).some(o => (o.areas || []).length) ? ' (areas on an option are not drawn: move them to the question)' : ''));
  }
  /* рамка вокруг всего ничего не показывает, а у приложения с одним адресом она стоит на каждом экране */
  const items = [...(brief.changes || []).map((c, i) => [`change ${i + 1}`, c]), ...(brief.replies || []).map(r => [`reply to ${r.to}`, r]), ...(brief.questions || []).map(q => [`question ${q.id}`, q])].filter(([, x]) => (x.areas || []).length);
  const spotOk = a => (typeof a === 'string' ? !!a.trim() : !!a && typeof a === 'object' && !!(a.text || [].concat(a.sel || []).length));
  for (const [name, x] of items) {
    for (const a of x.areas) if (!spotOk(a)) bad.push(`${name}: an area is a CSS selector or { "sel": "...", "text": "..." }, got ${JSON.stringify(a)}`);
    const whole = x.areas.flatMap(a => (typeof a === 'string' ? [a] : a?.text ? [] : [].concat(a?.sel || []))).find(sel => /^(html|body|main|form|#root|#app|#__next|\[role=["']?main["']?\])$/i.test(String(sel).trim()));
    if (whole) out.push(`${name}: area "${whole}" is the whole page, so the frame points at nothing; outline the exact block`);
  }
  for (const [name, x] of [...(brief.changes || []).map((c, i) => [`change ${i + 1}`, c]), ...(brief.replies || []).map(r => [`reply to ${r.to}`, r]), ...(brief.questions || []).map(q => [`question ${q.id}`, q])]) if (x.when != null && !spotOk(x.when)) bad.push(`${name}: "when" is a CSS selector or { "sel": "...", "text": "..." }, got ${JSON.stringify(x.when)}`);
  if (target.origin) {
    const byView = new Map();
    for (const [name, x] of items) if (!x.when) { const key = x.view || target.entry || '/'; byView.set(key, [...(byView.get(key) || []), name]); }
    for (const [view, names] of byView) out.push(`${names.join(', ')}: no "when" on page "${view}". If this app shows several screens at one address (login, steps of a form, tabs, dialogs), the frame appears on any of them: add "when": { "text": "<heading or current step of the right screen>" } and "way": "<how to get there>"`);
  }
  if (!prefs().pros && (brief.questions || []).some(q => (q.options || []).some(o => (o.pro || []).length || (o.con || []).length)))
    out.push('the person hides pros and cons of options (PROS=off); leave out pro and con, put the key trade-off into note');
  for (const text of bad) console.log('ERROR ' + text);
  for (const text of out) console.log('WARN ' + text);
  if (out.length) console.log(`WARN=${out.length}  Worth fixing: a short title matters more than the wording, and a question needs its place outlined.`);
  if (!prefs().pros) console.log('PROS=off  The person hides pros and cons: write options without pro and con.');
  return bad.length;
}
/* почему файл не читается как JSON: место ошибки словами парсера */
const jsonError = file => { try { JSON.parse(fs.readFileSync(file, 'utf8')); return ''; } catch (error) { return error.message; } };
/* где ревью сейчас, по файлам на диске: сервер для этого не нужен */
function stage(dir) {
  const st = readJson(path.join(dir, 'state.json'));
  if (!st) return { key: 'human', round: 1, text: 'waiting for the person, not opened yet' };
  const r = st.rounds[st.rounds.length - 1];
  if ((r.extras || []).some(x => !x.delivered)) return { key: 'answers', round: st.round, text: 'the person sent more, the agent has not picked it up: ' + path.join(dir, `feedback-${r.n}.md`) };
  if (st.status === 'approved' && !r.delivered) return { key: 'answers', round: st.round, text: 'approval awaiting pickup: ' + path.join(dir, `feedback-${r.n}.md`) };
  if (st.status === 'approved') return { key: 'done', round: st.round, text: 'accepted' };
  if (st.finished && st.status === 'working') return { key: 'done', round: st.round, text: 'finished by the agent' };
  if (st.status === 'review') return { key: 'human', round: st.round, text: 'waiting for the person' };
  return r.delivered ? { key: 'agent', round: st.round, text: 'answers are with the agent, work in progress' }
    : { key: 'answers', round: st.round, text: 'answers are in, the agent has not picked them up: ' + path.join(dir, `feedback-${r.n}.md`) };
}
async function waitForFeedback() {
  const until = Date.now() + Number(opt('timeout', '0')) * 1000;
  /* сервер перезапускается после обновления из панели: ожидание переживает короткий обрыв */
  let down = 0;
  for (;;) {
    const left = until > Date.now() ? until - Date.now() : 0;
    if (opt('timeout') && !left) { console.log('WAITING: the person has not sent the answers yet. Run wait again.'); process.exit(3); }
    const { status, data } = await call('wait' + ((flag('again') || cmd === 'open') ? '?again=1' : ''), { timeout: Math.min(left || 50000, 50000), retry: true });
    if (status === -1) { if (++down > 30) die('The review server is not responding. Start it again: frontkick.mjs open ' + reviewArg); await new Promise(r => setTimeout(r, 1000)); continue; }
    down = 0;
    if (data?.noTabs) {
      console.log('TAB_CLOSED=1  Share the link once in progress and keep waiting.\nREVIEW_URL=' + reviewUrl() + LINK_HINT);
      continue;
    }
    if (status === 200 && data?.feedback) {
      console.log(data.markdown);
      console.log('\nFEEDBACK_JSON=' + data.file);
      if (data.feedback.verdict === 'approve' && !data.reopened) {
        const stopped = await call('stop', { method: 'POST', body: { approvedRound: data.feedback.round }, retry: true });
        console.log(stopped.data?.ok ? 'REVIEW=CLOSED' : 'CHECK_STATUS=1  Verify that the accepted review has stopped.');
        console.log('REVIEW_DIR=' + DIR + '\nGive the person a brief summary and this directory. Continue the original task.');
      }
      return;
    }
    if (status === 200 && data?.extra) { console.log(data.markdown); console.log('\nEXTRA_JSON=' + data.file); process.exit(0); }
    if (status === 200 && data?.closed) { console.log('REVIEW=CLOSED  The review is finished and the person closed the tab: nothing more came. To continue it later: frontkick.mjs open ' + reviewArg); process.exit(0); }
  }
}
if (cmd === 'new') {
  const project = path.resolve(reviewArg), id = String(rest[0] || '').trim();
  if (!/^[a-z0-9][a-z0-9._-]{0,60}$/i.test(id)) die('A review id in Latin letters is required, for example inbox-links-2: frontkick.mjs new <project root> <id>', 2);
  if (!fs.existsSync(project)) die('No project folder: ' + project);
  const dir = path.join(project, '.frontkick', id);
  fs.mkdirSync(dir, { recursive: true });
  /* папка ревью не попадает в git: строка в .gitignore, только если git её ещё не исключает */
  const git = args => spawnSync('git', ['-C', project, ...args], { encoding: 'utf8' });
  if (git(['rev-parse', '--is-inside-work-tree']).stdout?.trim() === 'true' && git(['check-ignore', '-q', '.frontkick/x']).status !== 0) {
    const file = path.join(project, '.gitignore'), had = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    fs.writeFileSync(file, had + (had && !had.endsWith('\n') ? '\n' : '') + '.frontkick/\n');
    console.log('GITIGNORE=' + file + '  added the line .frontkick/');
  }
  console.log('REVIEW_JSON=' + path.join(dir, 'review.json'));
  console.log('Next: write review.json and run frontkick.mjs open <REVIEW_JSON>; in a run without a person do not open it, the review stays in the queue.');
} else if (cmd === 'queue') {
  const base = path.join(path.resolve(reviewArg), '.frontkick');
  const list = (fs.existsSync(base) ? fs.readdirSync(base) : []).map(name => path.join(base, name)).filter(dir => fs.existsSync(path.join(dir, 'review.json')))
    .map(dir => ({ dir, file: path.join(dir, 'review.json'), review: readJson(path.join(dir, 'review.json'), {}), at: fs.statSync(path.join(dir, 'review.json')).mtimeMs, ...stage(dir) }))
    .filter(x => flag('all') || x.key !== 'done').sort((a, b) => a.at - b.at);
  if (!list.length) console.log('The queue is empty: no waiting reviews in ' + base + '.');
  for (const x of list) console.log(`${x.key.toUpperCase()}  round ${x.round}  ${x.review.title || path.basename(x.dir)}: ${x.text}\n  ${x.file}`);
  console.log(`QUEUE=${list.length} human=${list.filter(x => x.key === 'human').length} answers=${list.filter(x => x.key === 'answers').length}`);
  /* --open: все ревью, которые ждут человека, разом во вкладках; у каждого свой порт */
  if (flag('open')) for (const x of list.filter(x => x.key === 'human')) spawnSync(process.execPath, [SELF, 'open', x.file, '--no-wait'], { stdio: 'inherit' });
} else if (cmd === 'open') {
  if (!fs.existsSync(REVIEW)) die('No review file: ' + REVIEW);
  const review = readJson(REVIEW);
  if (!review || typeof review !== 'object') die(`review.json is not valid JSON, so nothing was opened: ${jsonError(REVIEW) || 'it must be an object'}\n  ${REVIEW}`);
  const tg = review.target || {};
  if (!tg.root && !tg.origin) die('review.json needs target.root (the mockup folder, a path counted from the review folder) or target.origin (the address of the running app). Nothing was opened.');
  if (tg.root && !fs.existsSync(path.resolve(DIR, tg.root))) die(`target.root does not exist: ${path.resolve(DIR, tg.root)}\n  The path is counted from the review folder ${DIR}. Nothing was opened.`);
  if (tg.origin) { try { new URL(tg.origin); } catch { die('target.origin is not an address: ' + tg.origin + '. Nothing was opened.'); } }
  /* круг первый и ещё не показан: с ошибками не открываем, человеку нечего было бы смотреть */
  if (!fs.existsSync(F.state) || flag('fresh')) {
    const errors = lint(review, review);
    if (errors && !flag('force')) { console.log(`NOT_OPENED=${errors}  The review was not opened. Fix the ERROR lines in review.json and run open again; --force opens it as it is.`); process.exit(5); }
  }
  let info = await alive();
  if (info && flag('fresh')) { await call('stop', { method: 'POST', body: { now: true } }); info = null; await new Promise(r => setTimeout(r, 300)); }
  if (flag('fresh')) for (const file of [F.state, F.draft]) fs.rmSync(file, { force: true });
  if (!info) {
    /* ошибки сервера при старте видны агенту: они пишутся в server.log рядом с ревью */
    const log = path.join(DIR, 'server.log'), fd = fs.openSync(log, 'w');
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), 'serve', REVIEW, '--port', opt('port', '4400')], { detached: true, stdio: ['ignore', fd, fd] });
    child.unref(); fs.closeSync(fd);
    for (let i = 0; i < 50 && !(info = await alive()); i++) await new Promise(r => setTimeout(r, 100));
    if (!info) { let why = ''; try { why = fs.readFileSync(log, 'utf8').trim().split('\n').slice(-6).join('\n'); } catch { /* журнала нет */ } die('The review server did not start.' + (why ? '\n' + why : '') + '\nLog: ' + log); }
  }
  const url = `http://127.0.0.1:${info.port}/__review/`;
  if (!flag('no-browser')) spawn(process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'explorer' : 'xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
  console.log('REVIEW_URL=' + url + LINK_HINT);
  if (!shouldWait()) console.log('Next: ' + waitHint());
  refreshRule();
  if (!prefs().use) console.log('SETUP=none  First run: after this review, ask the person when to open FrontKick (see "Setup" in SKILL.md).');
  const u = knownUpdate();
  if (u) console.log(`UPDATE=${u.latest}  FrontKick ${u.latest} is out (installed ${VERSION}). The panel shows it in the view menu with an Update button; tell the person once, do not update on your own. What is new: ${u.url}`);
  if (shouldWait()) {
    console.log('WAITING=1  Keep this turn active. Poll the same session until feedback arrives.');
    await waitForFeedback();
  }
} else if (cmd === 'wait') {
  await waitForFeedback();
} else if (cmd === 'round') {
  const round = readJson(path.resolve(rest[0] || ''));
  if (!round) die('No round file, or it is not JSON: ' + rest[0]);
  const review = readJson(REVIEW, {});
  const errors = lint(round, review);
  if (errors && !flag('force')) { console.log(`ROUND=NOT_SENT  ${errors} error(s): the round was not sent. Fix the ERROR lines in the round file and send it again; --force sends it as it is.`); process.exit(5); }
  const { status, data } = await call('round', { method: 'POST', body: Object.assign({}, round, flag('amend') ? { amend: true } : {}) });
  if (data?.extra) { console.log(data.extra.markdown); console.log('\nEXTRA_JSON=' + data.extra.file); console.log('ROUND=HOLD  Round not sent: take the follow-up into account and send the round again.'); process.exit(4); }
  if (status !== 200) die(data?.error || 'Round not accepted.');
  console.log('ROUND=' + data.round + (data.amended ? '  Round amended; the person\'s answers are kept.' : '') + '  The tab has updated.' + (shouldWait() ? '' : ' Next: ' + waitHint()));
  console.log('REVIEW_URL=' + reviewUrl() + LINK_HINT);
  if (shouldWait()) {
    console.log('WAITING=1  Keep this turn active. Poll the same session until feedback arrives.');
    await waitForFeedback();
  }
} else if (cmd === 'note') {
  const { data } = await call('note', { method: 'POST', body: { text: rest[0] || '' } });
  if (data?.extra) { console.log(data.extra.markdown); console.log('\nEXTRA_JSON=' + data.extra.file); }
} else if (cmd === 'status') {
  const { data } = await call('state');
  console.log(`round=${data.round} status=${data.status} delivered=${data.delivered} url=${reviewUrl()}\nREVIEW_URL=${reviewUrl()}`);
} else if (cmd === 'stop') {
  /* stop — агент закончил: вкладка остаётся рабочей, человек может дописать; сервер уходит сам, когда вкладку закроют. stop --now гасит сервер сразу */
  const up = await alive(), { data } = up ? await call('stop', { method: 'POST', body: { now: flag('now') } }) : { data: null };
  console.log(data?.open ? 'REVIEW=FINISHED  The tab shows that you have finished and stays usable: the person can still write to you. Keep wait running, it returns if they do. The server stops by itself when they close the tab; stop --now stops it at once.'
    : 'The review server is stopped.');
} else if (cmd === 'serve') {
  serve();
} else die('Unknown command: ' + cmd, 2);

const FILE_NAME = /^[a-f0-9]{8}-[\p{L}\p{N}._-]+$/u;
/* ---------- сервер ---------- */
function serve() {
  const review = readJson(REVIEW);
  if (!review) die('The review file is not JSON: ' + REVIEW);
  /* тексты, которые видит человек (ошибки в панели и во фрейме макета), — на языке ревью; без lang и без словаря — английский.
     Заголовок и имя агента без значения в review.json подставляет сама панель на своём языке. */
  const MSG = {
    ru: { foreign: 'чужой источник', method: 'метод', route: 'нет такого маршрута', big: 'Слишком большой файл или запрос.', fileType: 'Подойдут картинки, PDF, MD, TXT и CSV.', fileBad: 'Содержимое не похоже на файл этого типа.',
      changes_need: 'Напишите, что изменить.', reject_need: 'Поясните, что переделать.', bad_verdict: 'Выберите действие ещё раз.',
      sent: 'Этот круг уже отправлен.', extraClosed: 'Дописать можно после того, как круг отправлен.',
      extraEmpty: 'Нечего досылать: поставьте комментарий, ответьте на вопрос без ответа или напишите текст.',
      forbidden: 'нельзя', noFile: 'Нет файла: {file}', noApp: 'Приложение не отвечает на {origin}: {error}' },
    en: { foreign: 'foreign origin', method: 'method not allowed', route: 'no such route', big: 'The file or request is too large.', fileType: 'Use images, PDF, MD, TXT or CSV.', fileBad: 'The content does not match the file type.',
      changes_need: 'Describe a change.', reject_need: 'Explain what to redo.', bad_verdict: 'Select an action again.',
      sent: 'This round has already been sent.', extraClosed: 'You can add more after the round is sent.',
      extraEmpty: 'Nothing to send: add a comment, answer an unanswered question or write some text.',
      forbidden: 'forbidden', noFile: 'File not found: {file}', noApp: 'The app is not responding at {origin}: {error}' }
  };
  const lang = /^ru(?:[-_]|$)/i.test(String(review.lang || '')) ? 'ru' : 'en';
  const say = (key, vars = {}) => MSG[lang][key].replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  const target = review.target || {};
  const root = target.root ? path.resolve(DIR, target.root) : null;
  const origin = target.origin ? new URL(target.origin) : null;
  if (!root && !origin) die('review.json needs target.root (the mockup folder) or target.origin (the dev server address).');

  /* рекомендованный вариант есть у каждого вопроса и всегда стоит первым: если агент указал другой номер, вариант переезжает наверх */
  const recFirst = q => { const options = [...(q.options || [])], r = Number.isInteger(q.recommended) && options[q.recommended] ? q.recommended : 0; if (r) options.unshift(options.splice(r, 1)[0]); return { ...q, options, recommended: 0 }; };
  const brief = source => ({ summary: source.summary || '', changes: source.changes || [], questions: (source.questions || []).map(recFirst), replies: source.replies || [] });
  let state = readJson(F.state) || { round: 1, status: 'review', rounds: [{ n: 1, at: new Date().toISOString(), brief: brief(review), feedback: null, delivered: false }], progress: [] };
  state.session ||= randomUUID();
  const current = () => state.rounds[state.rounds.length - 1];
  const save = () => { writeJson(F.state, state); push(); };
  /* версия панели: вкладка, открытая со старой версией, перезагружается сама */
  const build = () => Math.max(...fs.readdirSync(APP).map(name => fs.statSync(path.join(APP, name)).mtimeMs));
  /* свои заметки читаются один раз: после обновления сервер перезапускается */
  const ownNotes = localNotes();
  /* человек сам нажал «Проверить обновления»: итог показывается и при выключенной автопроверке */
  let asked = false;
  const shownUpdate = () => (asked ? cachedUpdate() : knownUpdate());
  /* api: что умеет сервер; панель новее сервера (файлы обновили, сервер ещё прежний) просит его перезапуститься */
  /* ответы у агента: круг забран и нет досланного, которое он ещё не видел */
  const got = () => !!current().delivered && !pending().length;
  const view = () => ({ session: state.session, origin: origin?.origin, draftVersion, prefs: prefs(), version: VERSION, api: 4, repo: REPO, update: shownUpdate(), notes: ownNotes.length > 0, build: build(), id: review.id || path.basename(DIR), title: review.title || '', agent: review.agent || '', lang: review.lang || '', entry: target.entry || '', devices: review.devices || null,
    round: state.round, rev: current().rev || 0, status: state.status, finished: !!state.finished, delivered: got(), brief: current().brief, sent: current().feedback, progress: state.progress,
    previous: state.rounds.length > 1 ? state.rounds[state.rounds.length - 2].feedback : null, draft });

  let draft = readJson(F.draft, null);
  if (draft && (draft._round && draft._round !== state.round || (draft._phase || 'review') !== state.status)) draft = null;
  let draftVersion = draft?._version ?? state.draftVersion ?? 0;
  function setDraft(next, phase = state.status) {
    state.draftVersion = ++draftVersion;
    draft = next && { ...next, _round: state.round, _phase: phase, _version: draftVersion };
    if (draft) writeJson(F.draft, draft);
    else fs.rmSync(F.draft, { force: true });
  }
  const streams = new Set(), waiters = new Set();
  let tabTimer, noTabs = false, reminded = false;
  function tabClosed(res) {
    streams.delete(res); maybeBye();
    if (streams.size || state.status !== 'review' || reminded) return;
    clearTimeout(tabTimer);
    tabTimer = setTimeout(() => {
      if (streams.size || state.status !== 'review') return;
      noTabs = true;
      if (!waiters.size) return;
      reminded = true;
      for (const w of waiters) json(w.res, 200, { noTabs: true });
      waiters.clear();
    }, 3500);
  }
  /* панель обновили на диске: открытые вкладки узнают об этом сразу */
  let poke = null;
  try { fs.watch(APP, () => { clearTimeout(poke); poke = setTimeout(() => { if (!codeChanged()) push(); }, 300); }); } catch { /* без слежения вкладка узнает при следующем событии */ }
  /* агент закрыл ревью командой stop: вкладка узнаёт об этом последним событием и перестаёт показывать, что агент работает */
  let closing = false;
  const event = () => `data: ${JSON.stringify({ build: build(), version: VERSION, update: shownUpdate(), closed: closing, session: state.session, draftVersion, extraCount: current().extras?.length || 0, round: state.round, rev: current().rev || 0, status: state.status, finished: !!state.finished, delivered: got(), progress: state.progress })}\n\n`;
  const push = () => { for (const res of streams) res.write(event()); };
  /* Агент закончил (stop): сервер живёт, пока открыта вкладка, чтобы человек мог дописать. Вкладку закрыли — через минуту
     (перезагрузка страницы и сон компьютера в неё укладываются) сервер уходит сам и отпускает ожидающий wait */
  let byeT = 0;
  const bye = () => { for (const w of waiters) json(w.res, 200, { closed: true }); waiters.clear(); fs.rmSync(F.server, { force: true }); setTimeout(() => process.exit(0), 250); };
  const maybeBye = () => { clearTimeout(byeT); if (state.finished && !streams.size) byeT = setTimeout(() => { if (state.finished && !streams.size) bye(); }, 60000); };
  const delivery = () => { const r = current(); return { feedback: r.feedback, reopened: state.status !== 'approved', markdown: markdown(review, r), file: path.join(DIR, `feedback-${r.n}.json`) }; };
  /* добавка: человек дослал ответ на пропущенный вопрос или комментарий, пока агент работает над кругом */
  const pending = () => (current().extras || []).filter(x => !x.delivered);
  const extraDelivery = () => { const r = current(), xs = pending(); for (const x of xs) x.delivered = true; save(); return { extra: true, markdown: xs.map(x => extraMarkdown(review, r, x)).join('\n\n'), file: path.join(DIR, `feedback-${r.n}-extra-${xs[xs.length - 1].n}.json`) }; };
  const json = (res, code, data) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(data)); };
  const body = req => new Promise((resolve, reject) => {
    let text = '';
    req.setEncoding('utf8');
    req.on('data', chunk => { text += chunk; if (text.length > 4e6) { reject(new Error(say('big'))); req.destroy(); } });
    req.on('end', () => { try { resolve(text ? JSON.parse(text) : {}); } catch (error) { reject(error); } });
  });

  /* файл, который человек приложил к комментарию или ответу: только картинки, PDF и текст; содержимое сверяется с расширением */
  const FILE_MAX = 10e6;
  const FILE_IS = { png: b => b.subarray(0, 4).toString('latin1') === '\x89PNG', jpg: b => b[0] === 0xff && b[1] === 0xd8, gif: b => b.subarray(0, 4).toString('latin1') === 'GIF8',
    webp: b => b.subarray(8, 12).toString('latin1') === 'WEBP', pdf: b => b.subarray(0, 1024).includes('%PDF-'), txt: b => !b.includes(0) };
  FILE_IS.jpeg = FILE_IS.jpg; FILE_IS.md = FILE_IS.csv = FILE_IS.txt; FILE_IS.svg = b => FILE_IS.txt(b) && /<svg[\s>]/i.test(b.toString('utf8'));
  const raw = req => new Promise((resolve, reject) => {
    const parts = []; let size = 0;
    req.on('data', part => { size += part.length; if (size <= FILE_MAX) parts.push(part); });
    req.on('end', () => (size > FILE_MAX ? reject(new Error(say('big'))) : resolve(Buffer.concat(parts))));
    req.on('error', reject);
  });
  async function api(req, res, route, query) {
    /* запись принимается только с нашей же страницы или из командной строки (без Origin) */
    const from = req.headers.origin;
    if (req.method !== 'GET' && from && new URL(from).host !== req.headers.host) return json(res, 403, { error: say('foreign') });
    if (route === 'shot' && req.method === 'POST') {
      const { png } = await body(req);
      if (typeof png !== 'string' || !/^iVBORw0KGgo[A-Za-z0-9+/]+=*$/.test(png)) return json(res, 400, { error: 'PNG required' });
      const file = randomUUID() + '.png';
      fs.mkdirSync(path.join(DIR, 'shots'), { recursive: true });
      fs.writeFileSync(path.join(DIR, 'shots', file), Buffer.from(png, 'base64'), { flag: 'wx' });
      return json(res, 200, { file });
    }
    if (route === 'shot' && req.method === 'GET') {
      const name = query.get('file') || '';
      if (!/^[a-f0-9-]{36}\.png$/.test(name)) return json(res, 404, {});
      return file(res, path.join(DIR, 'shots'), name);
    }
    if (route === 'file' && req.method === 'POST') {
      const name = path.basename(String(query.get('name') || '').normalize('NFC').replace(/\\/g, '/')).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(-120);
      const ext = path.extname(name).slice(1).toLowerCase(), data = await raw(req);
      if (!Object.hasOwn(FILE_IS, ext)) return json(res, 415, { error: say('fileType') });
      if (!data.length || !FILE_IS[ext](data)) return json(res, 415, { error: say('fileBad') });
      /* имя на диске читаемое: агент видит, что это за файл */
      const stem = name.slice(0, -ext.length - 1).replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 60) || 'file';
      const stored = randomBytes(4).toString('hex') + '-' + stem + '.' + ext;
      fs.mkdirSync(path.join(DIR, 'files'), { recursive: true });
      fs.writeFileSync(path.join(DIR, 'files', stored), data, { flag: 'wx' });
      return json(res, 200, { file: stored, name, size: data.length });
    }
    if (route === 'file' && req.method === 'GET') {
      const name = query.get('file') || '', full = path.join(DIR, 'files', name), ext = path.extname(name).slice(1).toLowerCase();
      if (!FILE_NAME.test(name) || !Object.hasOwn(FILE_IS, ext) || !fs.existsSync(full)) return json(res, 404, {});
      /* чужой файл открывается с адреса панели: скрипты в нём не выполняются */
      res.writeHead(200, { 'content-type': MIME[ext] || 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff',
        ...(ext === 'pdf' ? {} : { 'content-security-policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:" }) });
      return fs.createReadStream(full).pipe(res);
    }
    if (route === 'ping') return json(res, 200, { ok: true, review: REVIEW });
    if (route === 'state') return json(res, 200, view());
    /* «Что нового»: свои заметки с диска и, если вышла версия, заметки о ней */
    if (route === 'notes') { const u = cachedUpdate(); return json(res, 200, { version: VERSION, local: ownNotes, next: u ? await remoteNotes(u.latest) : [] }); }
    if (route === 'prefs' && req.method === 'POST') {
      const was = prefs().updates, p = savePrefs(await body(req));
      if (!p.updates) asked = false;
      /* проверку обновлений включили: спросить GitHub сразу, ответ придёт событием */
      if (p.updates && was === false) checkUpdate().then(push, () => {});
      return json(res, 200, view());
    }
    /* «Проверить обновления» в меню: спросить GitHub сейчас, мимо суточного кэша и выключенной автопроверки */
    if (route === 'check-update' && req.method === 'POST') {
      try { const u = await checkUpdate(true); asked = true; push(); return json(res, 200, { ok: true, update: u, version: VERSION }); }
      catch (error) { return json(res, 502, { ok: false, error: error.message }); }
    }
    /* «Обновить» в панели: git pull, затем сервер перезапускается на том же порту новой версией; вкладка перезагрузится сама */
    if (route === 'update' && req.method === 'POST') {
      const r = pullUpdate();
      json(res, r.ok ? 200 : 409, r);
      if (r.ok && r.version !== r.from) setTimeout(restart, 150);
      return;
    }
    if (route === 'events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
      res.write('retry: 1500\n\n' + event()); streams.add(res); clearTimeout(byeT); clearTimeout(tabTimer); noTabs = false; res.on('close', () => tabClosed(res)); return;
    }
    if (route === 'wait') {
      const r = current();
      if (r.feedback && (!r.delivered || query.get('again') || state.status === 'approved')) { r.delivered = true; for (const x of pending()) x.delivered = true; save(); return json(res, 200, delivery()); }
      if (r.feedback && pending().length) return json(res, 200, extraDelivery());
      if (noTabs && !reminded && state.status === 'review') { reminded = true; return json(res, 200, { noTabs: true }); }
      const waiter = { res }; waiters.add(waiter);
      res.on('close', () => waiters.delete(waiter));
      return;
    }
    if (req.method !== 'POST' && req.method !== 'PUT') return json(res, 405, { error: say('method') });
    const data = await body(req);
    if (['draft', 'submit', 'extra'].includes(route)) {
      const expected = data._sync;
      if (expected && (expected.session !== state.session || expected.round !== state.round ||
          expected.rev !== (current().rev || 0) || expected.phase !== state.status || expected.version !== draftVersion)) {
        return json(res, 409, { stale: true, state: view() });
      }
      delete data._sync;
      if (route === 'draft') {
        if (state.status === 'approved' || (!expected && state.status !== 'review')) return json(res, 409, { error: say('sent') });
        setDraft(data); push();
        return json(res, 200, { ok: true, version: draftVersion });
      }
    }
    if (route === 'submit') {
      if (state.status !== 'review') return json(res, 409, { error: say('sent') });
      const r = current();
      if (!validateChoices(r.brief, data)) return json(res, 409, { stale: true, state: view() });
      const issue = outcomeIssue(r.brief, data, data.verdict);
      if (issue) return json(res, 400, { error: say(issue) });
      if (data.verdict === 'approve' && !checkApproval(r.brief, data)) return json(res, 409, { stale: true, state: view() });
      r.feedback = { ...data, round: r.n, sentAt: new Date().toISOString() };
      state.status = data.verdict === 'approve' ? 'approved' : 'working'; state.progress = []; state.finished = false;
      if (data.verdict === 'approve' && !prefs().hinted) try { savePrefs({ hinted: true }); } catch { /* подсказка покажется ещё раз */ }
      writeJson(path.join(DIR, `feedback-${r.n}.json`), r.feedback);
      fs.writeFileSync(path.join(DIR, `feedback-${r.n}.md`), markdown(review, r));
      setDraft(null);
      if (waiters.size) { r.delivered = true; for (const w of waiters) json(w.res, 200, delivery()); waiters.clear(); }
      save();
      return json(res, 200, { ok: true, delivered: r.delivered });
    }
    if (route === 'extra') {
      if (!validateChoices(current().brief, data)) return json(res, 409, { stale: true, state: view() });
      if (state.status !== 'working') return json(res, 409, { error: say('extraClosed') });
      const r = current(), f = r.feedback, has = a => !!a && (a.choice != null || !!String(a.comment || '').trim()), answers = {}, sent = data.files || {}, files = {};
      for (const q of r.brief.questions) {
        const key = 'q:' + q.id, a = (data.answers || {})[q.id] || {}; if ((!has(a) && !sent[key]?.length) || has((f.answers || {})[q.id]) || f.files?.[key]) continue;
        if (sent[key]?.length) files[key] = sent[key];
        const choice = Number.isInteger(a.choice) && q.options[a.choice] ? a.choice : null;
        answers[q.id] = { choice, label: choice == null ? null : q.options[choice].title, comment: String(a.comment || '').slice(0, 4000) };
      }
      const text = String(data.text || '').trim().slice(0, 4000);
      /* новые комментарии к местам: номера и id не должны повторять уже отправленные */
      const taken = new Set((f.notes || []).map(n => n.id));
      const notes = (Array.isArray(data.notes) ? data.notes : []).filter(n => n && typeof n === 'object' && typeof n.id === 'string' && !taken.has(n.id) && taken.add(n.id)).slice(0, 200);
      for (const key of ['text', ...notes.map(n => 'n:' + n.uid)]) if (sent[key]?.length) files[key] = sent[key];
      if (!Object.keys(answers).length && !notes.length && !text && !files.text) return json(res, 400, { error: say('extraEmpty') });
      if (state.finished) { state.status = 'working'; state.finished = false; state.progress = []; }
      const x = { n: (r.extras || []).length + 1, at: new Date().toISOString(), answers, notes, text, files, delivered: false };
      r.extras = [...(r.extras || []), x];
      f.answers = { ...(f.answers || {}), ...answers };
      f.notes = [...(f.notes || []), ...notes];
      /* файлы к тексту досылки остаются при самой досылке: у следующей свои */
      f.files = { ...(f.files || {}), ...Object.fromEntries(Object.entries(files).filter(([key]) => key !== 'text')) };
      f.extras = r.extras.map(e => ({ n: e.n, at: e.at, answers: e.answers, notes: (e.notes || []).map(n => n.id), text: e.text, files: e.files || {} }));
      writeJson(path.join(DIR, `feedback-${r.n}.json`), f);
      writeJson(path.join(DIR, `feedback-${r.n}-extra-${x.n}.json`), { round: r.n, n: x.n, at: x.at, answers, notes, text, files });
      fs.writeFileSync(path.join(DIR, `feedback-${r.n}.md`), markdown(review, r));
      setDraft(null);
      const taken2 = waiters.size > 0;
      if (taken2) { const d = extraDelivery(); for (const w of waiters) json(w.res, 200, d); waiters.clear(); } else save();
      return json(res, 200, { ok: true, delivered: taken2 });
    }
    if (route === 'round') {
      /* дополнить круг, который человек ещё смотрит: новые вопросы и ответы приходят без нового круга, черновик человека цел */
      if (data.amend) {
        if (current().feedback) return json(res, 409, { error: 'The person has already sent this round. Send a new round without --amend.' });
        const r = current(), next = brief(data);
        if (draft) setDraft(reconcile(draft, r.brief, next));
        r.brief = next; r.rev = (r.rev || 0) + 1; save();
        return json(res, 200, { round: state.round, amended: true });
      }
      if (!current().feedback) return json(res, 409, { error: 'The person has not sent answers to the current round yet.' });
      if (pending().length) return json(res, 409, { error: 'The person sent more answers after submitting. Take them into account and send the round again.', extra: extraDelivery() });
      if (state.status === 'approved') return json(res, 409, { error: 'Already approved.' });
      const carry = draft;
      const answers = Object.entries(carry?.answers || {}).filter(([,a]) => a.label || a.comment?.trim())
        .map(([id,a]) => [current().brief.questions.find(q => q.id === id)?.title || id, a.label, a.comment].filter(Boolean).join(' — '));
      state.round += 1; state.status = 'review'; state.progress = []; state.finished = false;
      state.rounds.push({ n: state.round, at: new Date().toISOString(), brief: brief(data), feedback: null, delivered: false });
      const files = {};
      for (const [key, list] of Object.entries(carry?.files || {})) { const to = key.startsWith('n:') ? key : 'overall'; files[to] = [...(files[to] || []), ...list]; }
      setDraft(carry ? { files, notes: (carry.notes || []).map(({add,...n}) => n), overall: [carry.text, ...answers].filter(Boolean).join('\n') } : null);
      reminded = false;
      save();
      return json(res, 200, { round: state.round });
    }
    if (route === 'note') { if (data.text) state.progress.push({ text: String(data.text).slice(0, 200), at: new Date().toISOString() }); save(); return json(res, 200, { ok: true, extra: pending().length ? extraDelivery() : null }); }
    if (route === 'stop') {
      /* вкладка открыта: агент закончил, но ревью не запирается, человек может дописать; без вкладки и с --now сервер уходит сразу */
      if (data.approvedRound && (state.status !== 'approved' || state.round !== data.approvedRound))
        return json(res, 409, { error: 'Round changed.' });
      if (state.status === 'approved') data.now = true;
      if (!data.now && streams.size) { state.finished = true; save(); return json(res, 200, { ok: true, open: true }); }
      if (!data.now) { state.finished = true; writeJson(F.state, state); }
      closing = true; push(); json(res, 200, { ok: true }); return bye();
    }
    json(res, 404, { error: say('route') });
  }

  const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8',
    svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', ico: 'image/x-icon', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', pdf: 'application/pdf', txt: 'text/plain; charset=utf-8' };
  function file(res, base, rel) {
    let full = path.join(base, decodeURIComponent(rel));
    if (full !== base && !full.startsWith(base + path.sep)) { res.writeHead(403); return res.end(say('forbidden')); }
    if (fs.existsSync(full) && fs.statSync(full).isDirectory()) full = path.join(full, 'index.html');
    if (!fs.existsSync(full)) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end(say('noFile', { file: rel })); }
    res.writeHead(200, { 'content-type': MIME[path.extname(full).slice(1).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(full).pipe(res);
  }
  function proxy(req, res) {
    const out = http.request({ host: origin.hostname, port: origin.port || 80, path: req.url, method: req.method, headers: { ...req.headers, host: origin.host } }, back => {
      const headers = { ...back.headers };
      /* панель показывает страницу во фрейме: запреты на фрейм снимаются, тело не меняется */
      delete headers['content-security-policy']; delete headers['content-security-policy-report-only']; delete headers['x-frame-options'];
      if (headers.location) headers.location = headers.location.replace(origin.origin, 'http://' + req.headers.host);
      res.writeHead(back.statusCode, headers); back.pipe(res);
    });
    out.on('error', error => { res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' }); res.end(say('noApp', { origin: origin.origin, error: error.message })); });
    req.pipe(out);
  }

  /* только свой адрес на петле: чужой сайт с подменой DNS (DNS rebinding) не прочитает ни ревью, ни файлы проекта */
  const okHost = h => ['127.0.0.1', 'localhost', '[::1]'].some(name => h === `${name}:${port}`);
  const server = http.createServer((req, res) => {
    if (!okHost(req.headers.host)) { res.writeHead(421, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('Misdirected request'); }
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/__review') { res.writeHead(302, { location: '/__review/' }); return res.end(); }
    if (url.pathname.startsWith('/__review/api/')) return api(req, res, url.pathname.slice(14), url.searchParams).catch(error => json(res, 400, { error: error.message }));
    if (url.pathname.startsWith('/__review/')) return file(res, APP, url.pathname.slice(10) || 'index.html');
    return root ? file(res, root, url.pathname.slice(1)) : proxy(req, res);
  });
  /* горячая перезагрузка dev-сервера (WebSocket) идёт насквозь */
  server.on('upgrade', (req, socket, head) => {
    if (!origin || !okHost(req.headers.host)) return socket.destroy();
    const up = net.connect(origin.port || 80, origin.hostname, () => {
      up.write(`${req.method} ${req.url} HTTP/1.1\r\n` + Object.entries({ ...req.headers, host: origin.host }).map(([k, v]) => `${k}: ${v}\r\n`).join('') + '\r\n');
      up.write(head); socket.pipe(up).pipe(socket);
    });
    up.on('error', () => socket.destroy()); socket.on('error', () => up.destroy());
  });
  let port = Number(opt('port', '4400'));
  /* перезапуск после обновления занимает тот же порт: прежний процесс отпускает его не сразу */
  let tries = 0;
  server.on('error', error => {
    if (error.code === 'EADDRINUSE' && flag('restart') && tries++ < 50) return setTimeout(() => server.listen(port, '127.0.0.1'), 100);
    if (error.code === 'EADDRINUSE' && port < 4499) server.listen(++port, '127.0.0.1'); else die('Port is busy: ' + error.message);
  });
  let leaving = false;
  function restart() {
    if (leaving) return; leaving = true;
    server.close(); for (const res of streams) res.end(); streams.clear();
    let fd = 'ignore'; try { fd = fs.openSync(path.join(DIR, 'server.log'), 'a'); } catch { /* без журнала */ }
    spawn(process.execPath, [fileURLToPath(import.meta.url), 'serve', REVIEW, '--port', String(port), '--restart'], { detached: true, stdio: ['ignore', fd, fd] }).unref();
    setTimeout(() => process.exit(0), 50);
  }
  /* Код навыка на диске сменился (git pull, команда update): сервер сам перезапускается новой версией на том же порту.
     Всё, что сделал человек, лежит на диске (state.json, draft.json, ответы), вкладка переподключается и перезагружается,
     ожидание агента (wait) переживает обрыв. Перезапуск только если новый файл дописан и разбирается, иначе старый сервер остаётся. */
  const diskVersion = () => { try { return (fs.readFileSync(SELF, 'utf8').match(/const VERSION = '([^']+)'/) || [])[1] || VERSION; } catch { return VERSION; } };
  function codeChanged() {
    if (leaving || diskVersion() === VERSION) return false;
    if (spawnSync(process.execPath, ['--check', SELF], { timeout: 15000 }).status !== 0) return false;
    restart(); return true;
  }
  fs.watchFile(SELF, { interval: 3000 }, () => { codeChanged(); });
  /* после перезапуска новой версией правило в файлах инструкций агентов тоже приводится к ней */
  if (flag('restart')) refreshRule();
  /* выпуск проверяется при старте и потом раз в сутки, пока сервер жив */
  const look = () => checkUpdate().then(u => { if (u) push(); }, () => {});
  look(); setInterval(look, DAY / 4).unref();
  server.on('listening', () => { writeJson(F.server, { port, pid: process.pid, review: REVIEW }); writeJson(F.state, state); });
  server.listen(port, '127.0.0.1');
  maybeBye();
}

/* Ответы человека одним текстом: его читает агент после wait */
function markdown(review, round) {
  const f = round.feedback, b = round.brief, L = [];
  if (!f) return '';
  const verdict = f.verdict === 'approve' && f.extras?.length ? 'to work, reopened' : { approve: 'accepted as is', changes: 'to work, with changes', reject: 'not accepted, redo' }[f.verdict] || 'to work';
  L.push(`# ${review.title || 'Review'}: round ${round.n}`, '', `Outcome: ${verdict}`);
  if (f.verdict === 'approve' && !(f.extras || []).length) L.push('', 'Approval is final. Continue according to the original task.');
  else if (f.verdict === 'reject') L.push('', 'Rework the approach using the feedback. Send a new round and wait for the next answer.');
  else L.push('', 'Apply the feedback and send another round. Keep waiting until approval.');
  const F = f.files || {};
  if ((f.overall || '').trim() || F.overall) L.push('', 'Overall: ' + ((f.overall || '').trim() || 'see the attached files'), ...fileLines(F.overall, ''));
  if (b.questions.length) {
    L.push('', '## Answers to questions');
    for (const q of b.questions) {
      const a = (f.answers || {})[q.id] || {}, rec = q.recommended ?? 0, picked = a.choice == null ? null : q.options[a.choice];
      L.push(`- ${q.id}. ${q.title}: ` + (picked ? `**${picked.title}**` + (a.choice === rec ? ' (recommended)' : ` (not recommended; recommended was "${q.options[rec]?.title}")`) : (a.comment || '').trim() || F['q:' + q.id] ? 'own answer' : f.verdict === 'reject' ? 'unanswered, no choice confirmed' : `no answer: take your recommendation "${q.options[rec]?.title}" and say so in the next round`));
      if ((a.comment || '').trim()) L.push(`  Comment: ${a.comment.trim()}`);
      L.push(...fileLines(F['q:' + q.id]));
    }
  }
  /* комментарии к пунктам сделанного из карточек «Посмотрите»: агент отвечает на них в replies, to — ключ c<номер> */
  const said = Object.entries(f.changeNotes || {}).filter(([id, x]) => x && ((x.comment || '').trim() || F['c:' + id]));
  if (said.length) { L.push('', '## Comments on what was done'); for (const [id, x] of said) L.push(`- ${id} (item ${x.item} "${x.title}")${x.view ? ', page `' + x.view + '`' : ''}`, `  Comment: ${(x.comment || '').trim() || 'see the attached files'}`, ...fileLines(F['c:' + id])); }
  const words = { ...Object.fromEntries(Object.keys(F).filter(k => k.startsWith('r:')).map(k => [k.slice(2), ''])), ...(f.reopened || {}) };
  const back = Object.entries(words).filter(([id, text]) => (text || '').trim() || F['r:' + id]);
  if (back.length) { L.push('', '## Replies to the agent and items sent back for rework'); for (const [id, text] of back) L.push(`- ${id}: ${(text || '').trim() || 'see the attached files'}`, ...fileLines(F['r:' + id])); }
  if ((f.notes || []).length) {
    L.push('', '## Comments on the mockup');
    for (const n of f.notes) L.push(...noteLines(n, F));
  }
  /* места, которые агент назвал, а панель на странице не нашла: человек видел экран без рамки */
  const all = Object.entries(f.lost || {}), lost = all.filter(([, x]) => !x.why), away = all.filter(([, x]) => x.why === 'away'), loose = all.filter(([, x]) => ['wide', 'many'].includes(x.why));
  const spot = ([k, x]) => `- ${k}${x.title ? ' "' + x.title + '"' : ''}: \`${JSON.stringify(x.areas)}\` on page \`${x.view}\``;
  if (lost.length) L.push('', '## Places the panel did not find on the page', 'The person saw these screens without a frame. Fix `view` or `areas` next time: open the page and check the selector.', ...lost.map(spot));
  if (away.length) L.push('', '## Screens the person did not reach', 'The page never matched `when`, so no frame was drawn. Check `when` on the live page and say in `way` how to get to the screen.', ...away.map(x => spot(x) + `, when \`${JSON.stringify(x[1].when)}\``));
  if (loose.length) L.push('', '## Frames that did not point at one place', 'Outline the exact block: a narrower selector or `{ "sel": "...", "text": "words inside it" }`.', ...loose.map(x => spot(x) + (x[1].why === 'wide' ? ': the frame covered the whole screen' : `: ${x[1].n} places match, only the first one was outlined`)));
  for (const x of f.extras || []) if ((x.text || '').trim() || x.files?.text) L.push('', `Added after sending (${x.n}): ${(x.text || '').trim() || 'see the attached files'}`, ...fileLines(x.files?.text, ''));
  return L.join('\n');
}
/* приложенные файлы: полный путь, чтобы агент открыл их своим просмотром */
function fileLines(list, pad = '  ') {
  return (list || []).filter(f => FILE_NAME.test(f?.file || '')).map(f => `${pad}Attached: ${path.join(DIR, 'files', f.file)}` + (f.marks?.length ? `  (the person drew on it: ${inkColors(f.marks)})` : ''));
}
const inkColors = list => [...new Set(list.map(s => s.c || 'red'))].join(', ');
function noteLines(n, files = {}) {
  const kind = { pin: 'element', area: 'area', text: 'text edit' }[n.kind] || n.kind, L = [];
  L.push(`- ${n.id} (${kind}), page \`${n.view}\`, screen ${n.device}`);
  L.push(`  Place: ${n.quote ? '"' + n.quote + '" ' : ''}\`${n.path}\`` + (n.box ? `, frame ${n.box.w}×${n.box.h} px offset ${n.box.dx},${n.box.dy} from the element` : ''));
  if (n.screen?.step || n.screen?.head) L.push('  On the screen: ' + [n.screen.step && `step "${n.screen.step}"`, n.screen.head && `heading "${n.screen.head}"`].filter(Boolean).join(', '));
  if (n.context) L.push('  Viewport and scroll: ' + JSON.stringify(n.context));
  if (n.shot && /^[a-f0-9-]+\.png$/.test(n.shot)) L.push('  Screenshot: ' + path.join(DIR, 'shots', n.shot));
  else if (n.kind === 'area' && n.context) L.push('  Screenshot unavailable. Use the saved location.');
  if (n.shot && n.shotMethod !== 'browser') L.push('  Approximate rendering. Verify layout on the live page before editing.');
  if (n.marks?.length && n.shot && !n.ink?.length) L.push(`  The person drew on this screenshot (${inkColors(n.marks)}): read the marks together with the comment.`);
  if (n.ink?.length) L.push(n.shot ? `  The person drew on this screenshot (${inkColors([...n.ink, ...(n.marks || [])])}): read the marks together with the comment.`
    : '  The person drew on the place, but the picture is unavailable. Marks in page px from the top left corner of the frame: ' + n.ink.map(s => { const x = s.p.map(p => p[0]), y = s.p.map(p => p[1]); return s.k === 'arrow' ? `arrow ${s.p[0]} to ${s.p.at(-1)}` : `${s.k === 'pen' ? 'pencil' : 'rectangle'} ${Math.min(...x)},${Math.min(...y)}–${Math.max(...x)},${Math.max(...y)}`; }).join('; '));
  if (n.attr) L.push(`  This is the "${n.attr === 'value' ? 'value' : 'placeholder'}" attribute of the field, not its content.`);
  if (n.kind === 'text') L.push(`  Before: "${n.before}"`, `  After: "${n.after}"`);
  if ((n.comment || '').trim()) L.push(`  Comment: ${n.comment.trim()}`);
  L.push(...fileLines(files['n:' + n.uid]));
  return L;
}
/* Добавка одним текстом: что человек дослал, пока агент работал */
function extraMarkdown(review, round, x) {
  const L = [`# ${review.title || 'Review'}: round ${round.n}, follow-up ${x.n}`, '', 'The person sent more after submitting. Take it into account in the current work.'];
  const ids = Object.keys(x.answers || {});
  if (ids.length) {
    L.push('', '## Answers to skipped questions');
    for (const q of round.brief.questions) {
      const a = x.answers[q.id]; if (!a) continue;
      const rec = q.recommended ?? 0, picked = a.choice == null ? null : q.options[a.choice];
      L.push(`- ${q.id}. ${q.title}: ` + (picked ? `**${picked.title}**` + (a.choice === rec ? ' (recommended)' : ` (not recommended; recommended was "${q.options[rec]?.title}")`) : 'own answer'));
      if ((a.comment || '').trim()) L.push(`  Comment: ${a.comment.trim()}`);
      L.push(...fileLines(x.files?.['q:' + q.id]));
    }
  }
  if ((x.notes || []).length) { L.push('', '## New comments on the mockup'); for (const n of x.notes) L.push(...noteLines(n, x.files)); }
  if ((x.text || '').trim() || x.files?.text) L.push('', 'Overall: ' + ((x.text || '').trim() || 'see the attached files'), ...fileLines(x.files?.text, ''));
  return L.join('\n');
}
