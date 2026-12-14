import { snapshot } from './snapshot.mjs';
import { mergeDraft, reconcile, replyIds, hasFeedback, outcomeIssue } from './review.mjs';
/* Ревью дизайна: панель рядом с макетом. Макет открыт во фрейме с того же адреса, в его страницу ничего не вставляется:
   рамки, метки и окно комментария рисуются здесь, поверх фрейма. Чужой текст выводится только через esc(). */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const stage = $('stage'), deviceEl = $('device'), frame = $('frame'), capture = $('capture'), marks = $('marks'), pinsEl = $('pins');
  const osTop = $('osTop'), osDock = $('osDock');
  const panel = $('panel'), rail = $('rail'), composer = $('composer'), pop = $('pop'), toastEl = $('toast');
  const root = document.documentElement, API = '/__review/api/';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /* язык панели: lang из review.json, без него язык браузера; словаря нет — английский */
  const DICT = window.FK_I18N || {};
  const pickLang = code => /^ru(?:[-_]|$)/i.test(String(code || '')) ? 'ru' : 'en';
  let LANG = pickLang(navigator.language), LOCALE = navigator.language;
  const t = (key, vars) => {
    const s = (DICT[LANG] || {})[key] ?? (DICT.en || {})[key] ?? key;
    return vars ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
  };
  /* формы числа: ключ_one, ключ_few, ключ_many, ключ_other; форму выбирает Intl.PluralRules языка */
  const plural = (n, f) => f[new Intl.PluralRules(LANG).select(n)] ?? f.other ?? f.many ?? f.one;
  const tn = (key, n, vars) => {
    const d = DICT[LANG] && Object.keys(DICT[LANG]).some(k => k.startsWith(key + '_')) ? DICT[LANG] : DICT.en || {};
    const forms = {}; for (const f of ['one', 'few', 'many', 'other']) if (d[key + '_' + f] != null) forms[f] = d[key + '_' + f];
    const s = plural(n, forms) ?? key;
    return String(s).replace(/\{(\w+)\}/g, (m, k) => (k === 'n' ? String(n) : vars && k in vars ? String(vars[k]) : m));
  };
  /* тексты самой страницы index.html: подписи вне панели */
  function staticText() {
    root.lang = LANG;
    stage.setAttribute('aria-label', t('mockup')); frame.title = t('mockup');
    panel.setAttribute('aria-label', t('review')); rail.setAttribute('aria-label', t('rail_label')); composer.setAttribute('aria-label', t('comment'));
    if (!S) document.title = t('review');
  }
  const hhmm = d => new Date(d || Date.now()).toLocaleTimeString(LANG === 'ru' ? 'ru-RU' : undefined, { hour: '2-digit', minute: '2-digit' });
  const IC = {
    look: '<path d="m5 4 5.5 15 2.2-6.3L19 10.5z"/>',
    pin: '<path d="M4.5 5.5h15v10.5h-9l-4.5 3.5V16h-1.5z"/>',
    area: '<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/>',
    text: '<path d="M5 7V5h14v2M12 5v14M9.5 19h5"/>',
    layout: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M14.5 4.5v15"/>',
    foldr: '<path d="m7 6 6 6-6 6M13 6l6 6-6 6"/>', foldl: '<path d="m17 6-6 6 6 6M11 6l-6 6 6 6"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    warn: '<path d="M12 4.5 21 19.5H3z"/><path d="M12 10v4M12 17h.01"/>',
    close: '<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>', ext: '<path d="M9 6.5h8.5V15M17 7 7 17"/>',
    done: '<circle cx="12" cy="12" r="8.5"/><path d="m8.2 12.3 2.6 2.6 5-5.3"/>',
    back: '<path d="M8 8H4V4M4.6 8a8 8 0 1 1-.5 6"/>',
    spark: '<path d="M12 3.5 13.8 10l6.7 2-6.7 2L12 20.5 10.2 14l-6.7-2 6.7-2z"/>',
    desktop: '<rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M8.5 20h7M12 16.5V20"/>',
    tablet: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M11 17.8h2"/>',
    phone: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 17.8h2"/>',
    chev: '<path d="m6.5 9.5 5.5 5.5 5.5-5.5"/>', fwd: '<path d="m9.5 6.5 5.5 5.5-5.5 5.5"/>',
    trash: '<path d="M5 7h14M10 7V5h4v2M7.2 7l.8 12h8l.8-12M10.2 11v4.5M13.8 11v4.5"/>',
    frames: '<rect x="5" y="6" width="14" height="12" rx="2" stroke-dasharray="3 2.6"/>',
    github: '<path d="M12 3.5a8.5 8.5 0 0 0-2.7 16.6c.4.1.6-.2.6-.4v-1.6c-2.4.5-2.9-1-2.9-1-.4-1-1-1.3-1-1.3-.8-.5.1-.5.1-.5.9.1 1.3.9 1.3.9.8 1.3 2 .9 2.5.7.1-.6.3-.9.6-1.1-1.9-.2-3.9-.9-3.9-4.2 0-.9.3-1.7.9-2.3-.1-.2-.4-1.1.1-2.3 0 0 .7-.2 2.3.9a8 8 0 0 1 4.2 0c1.6-1.1 2.3-.9 2.3-.9.5 1.2.2 2.1.1 2.3.5.6.9 1.4.9 2.3 0 3.3-2 4-3.9 4.2.3.3.6.8.6 1.6v2.4c0 .2.2.5.6.4A8.5 8.5 0 0 0 12 3.5z"/>',
    copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>',
    download: '<path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19.5h14"/>',
    send: '<path d="M12 19V5.5M6 11l6-6 6 6"/>',
    left: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M9.5 5v14"/>',
    right: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M14.5 5v14"/>',
    beside: '<rect x="3" y="5" width="11" height="14" rx="2"/><rect x="16.5" y="5" width="4.5" height="14" rx="1.5" class="fill"/>',
    over: '<rect x="3" y="5" width="18" height="14" rx="2"/><rect x="12.5" y="8" width="5.5" height="8" rx="1.2" class="fill solid"/>',
    sun: '<circle cx="12" cy="12" r="3.8"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
    moon: '<path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10z"/>',
    kbd: '<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M7 10h.01M10.5 10h.01M14 10h.01M17 10h.01M8 14h8"/>',
    chevr: '<path d="m9.5 6.5 5.5 5.5-5.5 5.5"/>',
    expand: '<rect x="4" y="3.5" width="16" height="7.5" rx="2"/><rect x="4" y="13" width="16" height="7.5" rx="2"/><path d="M7.5 7.2h5M7.5 16.7h5"/>',
    menubar: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 8h18"/>',
    browser: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 10h18M6.5 7h4"/>',
    bookmark: '<path d="M7 4h10v16l-5-3.5L7 20z"/>',
    dock: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><rect x="7" y="14.5" width="10" height="3" rx="1.2"/>',
    reload: '<path d="M19 12a7 7 0 1 1-2-4.9M19 4.5V8h-3.5"/>',
    lock: '<rect x="6" y="10.5" width="12" height="9" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
    round: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4"/>',
    grip: '<path d="M7.5 10h.01M12 10h.01M16.5 10h.01M7.5 14h.01M12 14h.01M16.5 14h.01" stroke-width="2.6"/>',
    q: '<rect x="4" y="4" width="16" height="16" rx="4.5"/><text x="12" y="16.2" text-anchor="middle" fill="currentColor" stroke="none" font-size="11.5" font-weight="700" font-family="system-ui, sans-serif">?</text>'
  };
  const I = (name, cls) => `<svg class="i${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true">${IC[name] || ''}</svg>`;
  const DEVICES = [
    { id: 'fit', group: 'desktop', get name() { return t('dev_fit'); } },
    { id: 'mba13', group: 'desktop', name: 'MacBook Air 13″', w: 1470, h: 956, notch: true },
    { id: 'mbp14', group: 'desktop', name: 'MacBook Pro 14″', w: 1512, h: 982, notch: true },
    { id: 'hd', group: 'desktop', get name() { return t('dev_hd'); }, w: 1440, h: 900 },
    { id: 'fhd', group: 'desktop', get name() { return t('dev_fhd'); }, w: 1920, h: 1080 },
    { id: 'ipad', group: 'tablet', name: 'iPad Air 11″', w: 820, h: 1180 },
    { id: 'ipad-l', group: 'tablet', get name() { return t('dev_ipad_l'); }, w: 1180, h: 820 },
    { id: 'iphone', group: 'phone', name: 'iPhone 16', w: 393, h: 852 },
    { id: 'iphone-pro', group: 'phone', name: 'iPhone 16 Pro', w: 402, h: 874 },
    { id: 'galaxy', group: 'phone', name: 'Galaxy S24', w: 360, h: 780 }
  ];
  /* что ещё занимает экран компьютера: строка меню macOS, окно Chrome, панель закладок, Dock; высоты в точках экрана,
     как у macOS 15 и Chrome с настройками по умолчанию. Странице макета остаётся то, что между ними */
  const OS = { menu: 24, menuNotch: 37, tabs: 41, bar: 46, marks: 28, dock: 70 };
  const ENV = [['menu', 'menubar', 'env_menu'], ['chrome', 'browser', 'env_chrome'], ['marks', 'bookmark', 'env_marks'], ['dock', 'dock', 'env_dock']];
  const env = () => Object.assign({ menu: true, chrome: true, marks: true, dock: true }, UI.env);
  const framed = (d = device()) => d.group === 'desktop' && !!d.w;
  function osBars(d = device()) {
    if (!framed(d)) return { top: 0, bottom: 0 };
    const e = env();
    return { top: (e.menu ? (d.notch ? OS.menuNotch : OS.menu) : 0) + (e.chrome ? OS.tabs + OS.bar + (e.marks ? OS.marks : 0) : 0), bottom: e.dock ? OS.dock : 0 };
  }
  const envH = (k, d = device()) => k === 'menu' ? (d.notch ? OS.menuNotch : OS.menu) : k === 'chrome' ? OS.tabs + OS.bar : OS[k];
  const GROUPS = { get desktop() { return t('group_desktop'); }, get tablet() { return t('group_tablet'); }, get phone() { return t('group_phone'); } };
  const TOOLS = [['look', 'tool_look', 'V'], ['pin', 'tool_pin', 'C'], ['area', 'tool_area', 'A'], ['text', 'tool_text', 'T']];

  /* ---------- состояние ---------- */
  let S = null;                                  /* круг с сервера: вопросы агента, его изменения и ответы */
  let D = blank();                               /* черновик человека */
  let X = { answers: {}, notes: [], text: '' };  /* досылка после отправки: ответы на пропущенные вопросы, новые комментарии к местам и текст */
  let cur = null, tool = 'look', preview = '';   /* выбранная строка, инструмент, вариант «показать» */
  let saved = { st: '', at: '' }, saveT = 0, scale = 1;
  const UI = Object.assign({ side: 'right', mode: 'dock', open: true, device: 'fit', last: { desktop: 'fit', tablet: 'ipad', phone: 'iphone' }, frames: true, theme: 'auto' }, read('frontkick-ui'));
  function blank() { return { answers: {}, notes: [], reopened: {}, seen: [], changeNotes: {}, lost: {}, overall: '', verdict: '' }; }
  function read(key) { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } }
  function keepUI() { try { localStorage.setItem('frontkick-ui', JSON.stringify(UI)); } catch { /* без хранилища настройки живут до закрытия вкладки */ } }
  /* связь с сервером ревью: closed — агент закрыл ревью (команда stop), отвечать больше некому; lost — сервер не отвечает дольше десяти секунд */
  let gone = '';
  const live = () => S.status === 'review' && gone !== 'closed';
  /* заголовок и имя агента: без них в review.json — слова на языке панели */
  const title = () => S.title || t('review');
  const Q = () => S.brief.questions;
  /* комментарий к пункту сделанного: ключ c<номер>, агент отвечает на него в replies так же, как на комментарий к месту */
  const itemNote = i => (((D.changeNotes || {})['c' + (i + 1)] || {}).comment || '');
  const itemNotesN = () => Object.values(D.changeNotes || {}).filter(x => (x.comment || '').trim()).length;
  /* лента «Проверьте сделанное»: ответы агента на прошлые комментарии и то, что он сделал сам, одним списком в любом круге.
     Пункт принят кнопкой «Ок, дальше» (D.seen) или к нему написано замечание; открыть карточку — ещё не принять */
  /* ответ не про сделанное (частично, не сделано, вопрос) в ленту не идёт: сервер такой круг не принимает, а в круге, отправленном до этого правила
     или через --force, он стоит в «Вопросах» строкой с полем ответа */
  const LEGACY = ['partly', 'declined', 'question'], isAsk = r => LEGACY.includes(r.state);
  const walk = () => [...S.brief.replies.map((r, i) => isAsk(r) ? null : ['r', i]).filter(Boolean), ...S.brief.changes.map((_, i) => ['c', i])];
  const asks = () => S.brief.replies.map((r, i) => isAsk(r) ? ['r', i] : null).filter(Boolean);
  /* вопрос по комментариям прошлого круга: re — id комментария или список id */
  const reOf = q => [].concat(q.re || []).filter(x => typeof x === 'string' && x);
  const walkNote = (kind, i) => (kind === 'r' ? D.reopened[S.brief.replies[i].to] || '' : itemNote(i)).trim();
  const walkOk = (kind, i) => (D.seen || []).includes(kind + i);
  const walkDone = () => walk().filter(([k, i]) => walkNote(k, i) || walkOk(k, i)).length;
  /* ответ на вопрос: выбранный вариант или свой текст в поле «Свой вариант или комментарий» */
  const has = a => !!a && (a.choice != null || !!(a.comment || '').trim());
  /* досылка: пока агент работает, на вопрос, ушедший без ответа, можно ответить; такие ответы копятся в X до кнопки «Дослать агенту» */
  /* дослать можно до окончательного принятия */
  const after = () => S.status === 'working';
  const canAdd = q => after() && gone !== 'closed' && !has(D.answers[q.id]);
  const ansOf = q => (canAdd(q) ? X.answers[q.id] : D.answers[q.id]) || {};
  const answered = q => has(ansOf(q));
  const extraKey = () => `frontkick-extra:${S.id}:${S.round}`;
  const keepX = () => scheduleSave();
  /* досланные тексты круга. Диктовка macOS и подсказки клавиатуры бывают, вставляют фразу ещё раз в поле, которое после отправки снова в фокусе:
     такой повтор не должен ни остаться в поле, ни переехать в новый круг как «недосланное» */
  const sentKey = round => `frontkick-sent:${S.id}:${round}`;
  const sentTexts = round => { try { return JSON.parse(localStorage.getItem(sentKey(round))) || []; } catch { return []; } };
  const wasSent = (text, round) => !!text.trim() && sentTexts(round).includes(text.trim());
  const extraN = () => Q().filter(q => canAdd(q) && has(X.answers[q.id])).length;
  /* ставить комментарии можно и в открытом круге, и пока агент работает: новые уйдут досылкой */
  const canMark = () => (S.status === 'review' || after()) && gone !== 'closed';
  const mine = n => live() || !!n.add;
  const recOf = q => q.recommended == null ? 0 : q.recommended;
  /* итог по умолчанию. Пока человеку нечего сказать агенту (в круге нет вопросов, нет комментариев, возвратов и текста «В целом»),
     стрелка принимает ревью: «всё посмотрел, всё устраивает» не должно уходить агенту как «В работу». Первое замечание переводит её «В работу»; выбор из меню важнее */
  const canApprove = () => !Q().length && !asks().length && !hasFeedback(D);
  const verdict = () => D.verdict === 'reject' ? 'reject' : canApprove() ? D.verdict || 'approve' : 'changes';
  const outstanding = () => walk().filter(([k,i]) => !walkOk(k,i));
  const waiting = v => v === 'approve' ? outstanding().length > 0 : v === 'changes' && leftN() > 0;
  const device = () => DEVICES.find(d => d.id === UI.device) || DEVICES[0];
  const draftKey = () => `frontkick-draft:${S.id}:${S.round}`;

  // One version per server draft. Navigation and viewport remain local to each tab.
  const cloneDraft = x => JSON.parse(JSON.stringify(x));
  const currentDraft = () => live() ? D : X;
  let base, saving, refreshPending = false;
  const syncTag = () => ({ session:S.session, round:S.round, phase:S.status, rev:S.rev, version:S.draftVersion });
  const matches = t => S.session === t.session && S.round === t.round && S.status === t.phase && S.rev === t.rev;
  const recoveryKey = () => 'frontkick-unsaved:' + S.session + ':' + S.round + ':' + S.status;
  const differs = () => JSON.stringify(currentDraft()) !== JSON.stringify(base);
  function cleanDraft(state) {
    const { _version, _round, _phase, ...d } = state.draft || {};
    return Object.assign(state.status === 'review' ? blank() : {answers:{}, notes:[], text:''}, d);
  }
  function applyDraft(d) {
    if (live()) {
      for (const n of D.notes) {
        if (n.kind !== 'text' || n.view !== loc()) continue;
        const el = find(n.path);
        if (!editing && el && !el.children.length && flat(el.innerText) === flat(n.after)) el.textContent = n.before;
      }
      D = d;
    } else {
      X = d;
      D = Object.assign(blank(), S.sent || {});
      D.notes = [...D.notes, ...X.notes];
    }
    if (cur && !curItem()) cur = null;
    dirty = true; reapplyText();
  }
  function receive(state) {
    if (state.session !== S.session || state.round !== S.round || state.status !== S.status ||
        (state.sent?.extras?.length || 0) !== (S.sent?.extras?.length || 0)) return load();
    if (state.rev < S.rev || (state.rev === S.rev && state.draftVersion <= S.draftVersion)) {
      if (state.delivered !== S.delivered || state.finished !== S.finished || state.progress.length !== S.progress.length) {
        S.delivered = state.delivered; S.finished = state.finished; S.progress = state.progress; draw();
      }
      return;
    }
    const amended = state.rev !== S.rev, local = currentDraft(), remote = cleanDraft(state);
    const anchor = cur?.kind === 'n' ? curItem()?.uid : null;
    const rebase = d => amended ? reconcile(d, S.brief, state.brief) : d;
    const args = [rebase(base), rebase(local), remote];
    let result = mergeDraft(...args);
    if (result.conflicts.length && !window.confirm(t('conflict'))) result = mergeDraft(...args, true);
    S = state; base = cloneDraft(remote);
    if (amended) { cur = null; preview = ''; lostAt = 0; }
    closeMenu();
    applyDraft(cleanDraft({ status:S.status, draft:result.draft }));
    if (anchor) { const n = D.notes.find(x => x.uid === anchor); if (n) cur = {kind:'n', id:n.id}; }
    if (differs()) scheduleSave();
    draw();
  }
  function changed() {
    if (!live()) { X.notes = D.notes.filter(n => n.add); keepX(); drawFacts(); return drawExtra(); }
    scheduleSave(); drawFacts();
  }
  function scheduleSave() {
    if (!S || (!live() && !after())) return;
    try { localStorage.setItem(recoveryKey(), JSON.stringify({ tag:syncTag(), draft:currentDraft() })); } catch {}
    clearTimeout(saveT);
    saveT = setTimeout(putDraft, 0);
  }
  function putDraft() {
    clearTimeout(saveT);
    if (saving) return saving;
    saving = flush().finally(() => {
      saving = null;
      if (refreshPending && !sending) { refreshPending = false; refreshDraft(); }
    });
    return saving;
  }
  async function flush() {
    try {
      while ((live() || after()) && differs()) {
        const tag = syncTag(), next = cloneDraft(currentDraft());
        const res = await fetch(API + 'draft', { method:'PUT', headers:{ 'content-type':'application/json' },
          body:JSON.stringify({ ...next, _sync:tag }) });
        const data = await res.json();
        if (!matches(tag)) return false;
        if (data.stale) { await receive(data.state); if (matches(tag) && S.draftVersion === tag.version) return false; continue; }
        if (!res.ok) throw Error();
        S.draftVersion = data.version; base = next;
        try {
          const rec = read(recoveryKey());
          if (JSON.stringify(rec.draft) === JSON.stringify(next)) localStorage.removeItem(recoveryKey());
        } catch {}
      }
      saved = { st:'ok', at:hhmm() }; drawSaved(); return true;
    } catch { saved = { st:'fail', at:'' }; drawSaved(); return false; }
  }
  async function refreshDraft() {
    if (saving || sending) { refreshPending = true; return; }
    const tag = syncTag();
    try {
      const state = await (await fetch(API + 'state')).json();
      if (saving || sending) { refreshPending = true; return; }
      if (matches(tag)) receive(state);
    } catch { /* SSE reconnect loads the latest version */ }
  }
  window.addEventListener('pagehide', () => {
    if (!S || !differs() || (!live() && !after())) return;
    fetch(API + 'draft', { method:'PUT', keepalive:true, headers:{'content-type':'application/json'},
      body:JSON.stringify({ ...currentDraft(), _sync:syncTag() }) }).catch(() => {});
  });
  function drawSaved() {
    const el = panel.querySelector('.saved'); if (!el) return;
    el.className = 'saved ' + saved.st;
    const text = saved.st === 'ok' ? t('saved_ok', { time: saved.at }) : saved.st === 'fail' ? t('saved_fail') : '';
    el.textContent = saved.st === 'fail' ? t('saved_offline') : ''; el.dataset.tip = text; el.setAttribute('aria-label', text);
  }

  /* ---------- раскладка: сторона, режим, устройство ---------- */
  function layout() {
    const body = document.body;
    body.dataset.side = UI.side; body.dataset.mode = UI.mode; body.dataset.open = String(!!UI.open);
    root.dataset.theme = UI.theme === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : UI.theme;
    rail.hidden = !!UI.open;
    const box = stage.getBoundingClientRect(), d = device();
    if (!box.width || !box.height) return;
    if (!d.w) {
      scale = 1; deviceEl.className = 'device';
      Object.assign(deviceEl.style, { width: box.width + 'px', height: box.height + 'px', translate: '' });
      Object.assign(frame.style, { width: box.width + 'px', height: box.height + 'px', top: '', transform: '' });
      Object.assign(capture.style, { top: '', bottom: '' });
    } else {
      /* панель «поверх»: телефон и планшет встают в свободную часть холста, чтобы панель их не закрывала */
      const over = UI.mode === 'float' && UI.open ? panel.getBoundingClientRect().width + 20 : 0, pad = 28;
      scale = Math.min(1, (box.width - pad * 2) / d.w, (box.height - pad * 2) / d.h);
      const free = over && d.w * scale + pad * 2 <= box.width - over;
      if (over && !free) scale = Math.min(1, (box.width - pad * 2) / d.w, (box.height - pad * 2) / d.h);
      deviceEl.className = 'device sized' + (d.group === 'phone' ? ' phone' : '');
      Object.assign(deviceEl.style, { width: d.w * scale + 'px', height: d.h * scale + 'px', translate: free ? `${(UI.side === 'right' ? -over : over) / 2}px 0` : '' });
      const bars = osBars(d);
      Object.assign(frame.style, { width: d.w + 'px', height: d.h - bars.top - bars.bottom + 'px', top: bars.top * scale + 'px', transform: scale === 1 ? '' : `scale(${scale})` });
      Object.assign(capture.style, { top: bars.top * scale + 'px', bottom: bars.bottom * scale + 'px' });
    }
    drawOs();
    const size = panel.querySelector('.size');
    if (size) size.dataset.tip = t('size_tip', { screen: `${device().w ? device().name + ', ' : ''}${sizeLabel()}${scale < 1 ? t('size_shown', { pct: Math.round(scale * 100) }) : ''}` });
    dirty = true;
    placeRail();
  }
  /* свёрнутая полоса: стоит у края панели, по высоте — где её оставили; за ручку сверху её можно утащить к другому краю, она примагничивается */
  const railY = h => Math.min(innerHeight - 8 - h / 2, Math.max(8 + h / 2, (UI.railY == null ? 0.5 : UI.railY) * innerHeight));
  function placeRail() {
    if (rail.hidden) return;
    const w = rail.offsetWidth, h = rail.offsetHeight;
    rail.style.left = (UI.side === 'left' ? 8 : innerWidth - w - 8) + 'px';
    rail.style.top = railY(h) + 'px';
  }
  function dropRail(side) {
    rail.classList.add('snap'); setTimeout(() => rail.classList.remove('snap'), 260);
    if (side !== UI.side) { UI.side = side; keepUI(); draw(); } else { keepUI(); placeRail(); }
    rail.querySelector('.grip')?.focus({ preventScroll: true });
  }
  rail.addEventListener('pointerdown', e => {
    const g = e.target.closest('.grip'); if (!g || e.button !== 0) return;
    e.preventDefault(); g.setPointerCapture(e.pointerId);
    const r = rail.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - (r.top + r.height / 2);
    rail.classList.add('dragging');
    const move = ev => {
      rail.style.left = Math.min(innerWidth - r.width - 8, Math.max(8, ev.clientX - dx)) + 'px';
      rail.style.top = Math.min(innerHeight - 8 - r.height / 2, Math.max(8 + r.height / 2, ev.clientY - dy)) + 'px';
    };
    const up = ev => {
      g.removeEventListener('pointermove', move); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up);
      rail.classList.remove('dragging');
      if (ev.type === 'pointercancel') return placeRail();
      UI.railY = parseFloat(rail.style.top) / innerHeight;
      dropRail(parseFloat(rail.style.left) + r.width / 2 < innerWidth / 2 ? 'left' : 'right');
    };
    g.addEventListener('pointermove', move); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
  });
  rail.addEventListener('keydown', e => {
    if (!e.target.closest('.grip') || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key; if (!/^Arrow(Up|Down|Left|Right)$/.test(k)) return;
    e.preventDefault(); e.stopPropagation();
    if (k === 'ArrowLeft' || k === 'ArrowRight') return dropRail(k === 'ArrowLeft' ? 'left' : 'right');
    const h = rail.offsetHeight;
    UI.railY = (railY(h) + (k === 'ArrowUp' ? -1 : 1) * innerHeight * 0.05) / innerHeight;
    UI.railY = railY(h) / innerHeight; dropRail(UI.side);
  });
  /* размер страницы макета: у компьютера с рамкой — то, что осталось странице */
  function sizeLabel() { const d = device(), b = stage.getBoundingClientRect(), o = osBars(d); return `${d.w || Math.round(b.width)} × ${d.h ? d.h - o.top - o.bottom : Math.round(b.height)}`; }

  /* нарисованные строка меню macOS, окно Chrome и Dock вокруг страницы; подписи на языке панели, дата — по правилам языка */
  let osKey = '';
  function drawOs() {
    const d = device(), bars = osBars(d), e = env();
    osTop.hidden = !bars.top; osDock.hidden = !bars.bottom;
    if (!bars.top && !bars.bottom) { osKey = ''; return; }
    let title = '', url = '';
    try { title = fdoc().title; const l = fwin().location; url = l.host + l.pathname + l.search; } catch { /* страница ещё грузится */ }
    title = title || (S && S.title) || t('mockup');
    let clock; try { clock = new Intl.DateTimeFormat(LOCALE, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date()); } catch { clock = hhmm(); }
    const key = [d.id, JSON.stringify(e), LANG, title, url, clock].join('|');
    if (key !== osKey) {
      osKey = key;
      osTop.className = 'os-top' + (d.notch ? ' notch' : '');
      osTop.innerHTML = (e.menu ? `<div class="os-mb"><b>Chrome</b>${t('os_menus').split('|').slice(0, 6).map(m => `<span>${esc(m)}</span>`).join('')}${d.notch ? '<i class="os-notch"></i>' : ''}<span class="os-clock">${esc(clock)}</span></div>` : '') +
        (e.chrome ? `<div class="os-tabs"><span class="os-lights"><i></i><i></i><i></i></span><span class="os-tab"><i class="os-fav"></i><span>${esc(title)}</span><b>×</b></span><span class="os-plus">+</span></div>` +
          `<div class="os-bar"><span class="os-nav">${I('chevr', 'flip')}${I('chevr')}${I('reload')}</span><span class="os-omni">${I('lock')}<span>${esc(url)}</span></span><i class="os-prof"></i></div>` +
          (e.marks ? `<div class="os-bmk">${t('os_marks').split('|').map(m => `<span>${esc(m)}</span>`).join('')}</div>` : '') : '');
      osDock.innerHTML = '<div class="os-dk"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><b></b><i></i></div>';
    }
    Object.assign(osTop.style, { width: d.w + 'px', height: bars.top + 'px', transform: `scale(${scale})` });
    Object.assign(osDock.style, { width: d.w + 'px', height: bars.bottom + 'px', top: (d.h - bars.bottom) * scale + 'px', transform: `scale(${scale})` });
  }
  setInterval(drawOs, 20000);
  function deviceText() { const d = device(); return (d.w ? d.name : t('dev_window')) + ' ' + sizeLabel().replace(/ /g, ''); }
  new ResizeObserver(layout).observe(stage);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', layout);

  /* ---------- страница макета во фрейме ---------- */
  const fwin = () => frame.contentWindow, fdoc = () => frame.contentDocument;
  const norm = view => { const u = new URL(view || '', location.origin + '/'); return u.pathname.slice(1) + u.search + u.hash || '/'; };
  function loc() { try { const l = fwin().location; return l.pathname.slice(1) + l.search + l.hash || '/'; } catch { return ''; } }
  /* после перехода место ищем, пока страница его не нарисует: работающее приложение достраивает экран уже после загрузки */
  let scrollAfterLoad = false, seekUntil = 0;
  function show(view) {
    if (!view || loc() === norm(view)) return false;
    if (!fdoc()) { frame.src = new URL(view, location.origin + '/').href; scrollAfterLoad = true; return true; }
    const u = new URL(view, location.origin + '/'), l = fwin().location;
    scrollAfterLoad = true;
    /* тот же файл с другим хвостом: страница перечитывается, чтобы вариант точно применился */
    if (l.pathname === u.pathname && l.search === u.search) { fwin().history.replaceState(null, '', u.href); l.reload(); } else l.replace(u.href);
    return true;
  }
  // Only wrap links to the same product. Keep downloads, ordinary navigation
  // and external destinations in the hands of the browser.
  function panelLink(raw) {
    if (!raw) return null;
    const dest = new URL(raw, fdoc().baseURI);
    if (![location.origin, S.origin].includes(dest.origin) || dest.pathname.startsWith('/__review')) return null;
    const url = new URL('/__review/', location.origin);
    url.searchParams.set('view', dest.pathname + dest.search + dest.hash);
    return url.href;
  }
  function newTab(e) {
    const link = e.target.closest?.('a[href]');
    if (!link || link.hasAttribute('download') || e.defaultPrevented || e.button > 1 || e.altKey) return;
    if (link.target !== '_blank' && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.button !== 1) return;
    const url = panelLink(link.href);
    if (url) { e.preventDefault(); window.open(url, '_blank', 'noopener'); }
  }
  let watcher = null, lastView = '', openedAt = new URLSearchParams(location.search).get('view');
  if (openedAt && (!/^\/(?![\/\\])/.test(openedAt) || openedAt.startsWith('/__review'))) openedAt = null;

  frame.addEventListener('load', () => {
    try {
      fwin().addEventListener('pointerdown', clearSpotlight, true);
      fwin().addEventListener('keydown', clearSpotlight, true);
      fwin().addEventListener('keydown', onKey, true);
      fwin().addEventListener('click', newTab);
      fwin().addEventListener('auxclick', newTab);
      const child = fwin(), open = child.open.bind(child);
      child.open = (url, target, features) => {
        const panel = (!target || target === '_blank') && panelLink(url);
        return open(panel || url, target, features);
      };
      watcher?.disconnect(); watcher = new MutationObserver(() => { dirty = true; });
      watcher.observe(fdoc().documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'style'] });
      fwin().addEventListener('scroll', () => { dirty = true; }, true);
      fwin().addEventListener('hashchange', () => { dirty = true; draw(); });
    } catch { toast(t('frame_foreign')); }
    reapplyText(); dirty = true; drawOs();
    if (scrollAfterLoad) { scrollAfterLoad = false; seekUntil = Date.now() + 6000; }
    draw();
  });

  /* место в макете: путь к элементу, его текст, прямоугольник в координатах этой страницы */
  function pathOf(el) {
    if (el === fdoc().body) return 'body';
    if (el === fdoc().documentElement) return 'html';
    const parts = [];
    while (el && el.nodeType === 1 && el !== fdoc().body && el !== fdoc().documentElement) {
      if (el.id) { parts.unshift('#' + CSS.escape(el.id)); break; }
      let s = el.tagName.toLowerCase();
      const cls = [...el.classList].filter(c => !/^(on|cur|open|active|hover|focus|is-|has-)/.test(c)).slice(0, 3);
      if (cls.length) s += '.' + cls.map(c => CSS.escape(c)).join('.');
      const p = el.parentElement;
      if (p) { const same = [...p.children].filter(c => c.tagName === el.tagName); if (same.length > 1) s += `:nth-of-type(${same.indexOf(el) + 1})`; }
      parts.unshift(s); el = p;
    }
    return parts.join(' > ');
  }
  function find(path, near) {
    if (!path) return null;
    /* классы в макете меняются с состоянием (ответ, раскрытие): тогда ищем по строению — те же теги и номера, без классов; только потом первый похожий */
    const q = p => { try { return fdoc().querySelector(p); } catch { return null; } };
    const bare = p => p.replace(/(^|[\s>])([a-z][\w-]*)(?:\.(?:\\.|[\w-])+)+/gi, '$1$2');
    const hit = q(path) || q(bare(path)) || q(path.replace(/:nth-of-type\(\d+\)/g, ''));
    if (hit || !near) return hit;
    /* места уже нет, агент его убрал или перестроил: ближайший уцелевший блок выше по пути */
    for (let p = path; p.includes(' > ');) { p = p.slice(0, p.lastIndexOf(' > ')); const up = q(p) || q(bare(p)); if (up) return up; }
    return null;
  }
  function textOf(el) {
    let t = el.value != null && el.tagName !== 'BUTTON' ? el.value : el.innerText || el.textContent || '';
    t = String(t || el.getAttribute('aria-label') || el.getAttribute('placeholder') || '').replace(/\s+/g, ' ').trim();
    return t.length > 90 ? t.slice(0, 89) + '…' : t;
  }
  function clipOf(el) {
    const w = fwin(), c = { l: 0, t: 0, r: w.innerWidth, b: w.innerHeight };
    for (let p = el.parentElement; p && p !== fdoc().body; p = p.parentElement) {
      const cs = w.getComputedStyle(p);
      if (/(auto|scroll|hidden|clip)/.test(cs.overflow + cs.overflowX + cs.overflowY)) {
        const b = p.getBoundingClientRect();
        c.l = Math.max(c.l, b.left); c.t = Math.max(c.t, b.top); c.r = Math.min(c.r, b.right); c.b = Math.min(c.b, b.bottom);
      }
    }
    return c;
  }
  const inter = (r, c) => { const o = { l: Math.max(r.l, c.l), t: Math.max(r.t, c.t), r: Math.min(r.r, c.r), b: Math.min(r.b, c.b) }; return o.r - o.l > 1 && o.b - o.t > 1 ? o : null; };
  function rectOf(els) {
    let r = null;
    for (const el of els) {
      if (!el.isConnected) continue;
      const b = el.getBoundingClientRect(); if (!b.width && !b.height) continue;
      r = r ? { l: Math.min(r.l, b.left), t: Math.min(r.t, b.top), r: Math.max(r.r, b.right), b: Math.max(r.b, b.bottom) } : { l: b.left, t: b.top, r: b.right, b: b.bottom };
    }
    return r;
  }
  const modalOf = el => el.closest('dialog,[role="dialog"],[aria-modal="true"],[popover]');
  function contextOf(el, rect) {
    const scroll = [], details = [], w = fwin();
    for (let p = el; p && p !== fdoc().body; p = p.parentElement) {
      if (p.scrollHeight > p.clientHeight || p.scrollWidth > p.clientWidth) scroll.push([pathOf(p),p.scrollLeft,p.scrollTop]);
      if (p.matches('details[open]')) details.push(pathOf(p));
    }
    const modal = modalOf(el);
    return { width:w.innerWidth, height:w.innerHeight, x:w.scrollX, y:w.scrollY, scroll, details,
      modal:modal && pathOf(modal), device:UI.device, env:env(), rect };
  }
  function areaAnchor(n) {
    const el = n.context ? fdoc()?.querySelector(n.path) : find(n.path);
    if (!el || !n.context) return el;
    const modal = n.context.modal;
    if (modal && !el.closest(modal)?.getClientRects().length) return null;
    return el;
  }
  function restore(n) {
    const c = n.context;
    if (!c || loc() !== n.view) return;
    if (UI.device !== c.device || JSON.stringify(env()) !== JSON.stringify(c.env)) {
      UI.device = c.device; UI.env = c.env; layout();
    }
    for (const path of c.details) {
      const el = find(path);
      if (el?.matches('details')) el.open = true;
    }
    fwin().scrollTo({ left:c.x, top:c.y, behavior:'instant' });
    for (const [path,x,y] of c.scroll) find(path)?.scrollTo({left:x, top:y, behavior:'instant'});
  }
  function noteRect(n) {
    /* комментарий прошлого круга: его места может уже не быть, тогда метка встаёт на блок, в котором оно было */
    const exact = areaAnchor(n), el = exact || (n.old && !n.context?.modal ? find(n.path, true) : null); if (!el) return null;
    if (!exact) { const b = el.getBoundingClientRect(); return inter({ l: b.left, t: b.top, r: b.right, b: b.bottom }, clipOf(el)); }
    let a = el.getBoundingClientRect();
    if ((!a.width && !a.height && el !== fdoc().body) || fwin().getComputedStyle(el).visibility === 'hidden') return null;
    /* правка текста: метка встаёт у самих слов, а не у края широкого блока */
    if (n.kind === 'text') { const range = fdoc().createRange(); range.selectNodeContents(el); const t = range.getBoundingClientRect(); if (t.width) a = t; }
    const r = n.box ? { l: a.left + n.box.dx, t: a.top + n.box.dy, r: a.left + n.box.dx + n.box.w, b: a.top + n.box.dy + n.box.h } : { l: a.left, t: a.top, r: a.right, b: a.bottom };
    return inter(r, clipOf(el));
  }
  /* то же для заметки, которая ещё пишется; words — у самих слов, как у сохранённой правки текста */
  function pickRect(words) {
    const el = picking && picking.el; if (!el || !el.isConnected) return null;
    let a = el.getBoundingClientRect(); const b = picking.box;
    if (words) { const range = fdoc().createRange(); range.selectNodeContents(el); const t = range.getBoundingClientRect(); if (t.width) a = t; }
    return inter(b ? { l: a.left + b.dx, t: a.top + b.dy, r: a.left + b.dx + b.w, b: a.top + b.dy + b.h } : { l: a.left, t: a.top, r: a.right, b: a.bottom }, clipOf(el));
  }
  /* из координат страницы макета в координаты этого окна */
  function out(r, pad = 0) { const f = frame.getBoundingClientRect(); return { l: f.left + r.l * scale - pad, t: f.top + r.t * scale - pad, w: (r.r - r.l) * scale + pad * 2, h: (r.b - r.t) * scale + pad * 2 }; }
  /* номер заметки: снаружи у правого верхнего угла места, чтобы не закрывать то, что комментируют или правят;
     у правого края макета — над углом */
  function pinAt(o) {
    const f = frame.getBoundingClientRect(), right = Math.min(f.right, innerWidth), w = 30;
    return o.l + o.w + 4 + w <= right ? { l: o.l + o.w + 4, t: o.t - 1 } : { l: Math.max(o.l, o.l + o.w - w), t: o.t - 26 };
  }
  function put(el, o) { el.style.translate = `${Math.round(o.l)}px ${Math.round(o.t)}px`; if (o.w != null) { el.style.width = Math.round(o.w) + 'px'; el.style.height = Math.round(o.h) + 'px'; } }
  function areasOf(item) {
    return (item.areas || []).map(a => {
      const sels = [].concat(typeof a === 'string' ? a : a.sel); let list = [];
      for (const sel of sels) { try { list = [...fdoc().querySelectorAll(sel)]; } catch { list = []; } if (list.length) break; }
      return a.all ? list : list.slice(0, 1);
    }).filter(list => list.length);
  }
  /* место открытой строки на странице: рамка агента, иначе метка комментария, на который он отвечает */
  function placeEl(exact) {
    const item = curItem(); if (!item) return null;
    if (cur.kind === 'n') return (item.view || '/') === loc() ? areaAnchor(item) : null;
    if (norm(preview || viewOf(cur.kind, item) || S.entry) !== loc()) return null;
    const olds = cur.kind === 'r' ? replyIds(item) : cur.kind === 'q' ? reOf(item) : [];
    return (areasOf(item)[0] || [])[0] || olds.map(id => find((oldNote(id) || {}).path, !exact)).find(Boolean) || null;
  }
  function scrollToCur(exact) {
    try {
      const item = curItem(), note = cur?.kind === 'n' ? item : null;
      if (note?.context && (!note.context.modal || areaAnchor(note))) restore(note);
      const el = placeEl(exact);
      if (!el || !el.getClientRects().length) return false;
      reveal(el, note?.box);
      if (note && spotlight?.pending === (note.uid || note.id)) highlightArea(note);
      return true;
    } catch { return false; }
  }
  // Center the actual rectangle, not its (possibly very tall) anchor. Each
  // outer scroll container sees the new coordinates from the inner one.
  function reveal(el, box) {
    const w = fwin();
    for (let p = el.parentElement; p; p = p.parentElement) {
      const root = p === fdoc().documentElement, cs = w.getComputedStyle(p);
      const a = el.getBoundingClientRect(), b = root ? {top:0,left:0,width:w.innerWidth,height:w.innerHeight} : p.getBoundingClientRect();
      const dx = box?.dx || 0, dy = box?.dy || 0, width = box?.w || a.width, height = box?.h || a.height;
      const delta = (pos,size,max) => pos >= 0 && pos + size <= max ? 0 : pos + (size-max)/2;
      const top = root || /(auto|scroll)/.test(cs.overflowY) ? delta(a.top+dy-b.top,height,b.height) : 0;
      const left = root || /(auto|scroll)/.test(cs.overflowX) ? delta(a.left+dx-b.left,width,b.width) : 0;
      if (top || left) (root ? w : p).scrollBy({ top,left,behavior:'instant' });
    }
  }

  /* ---------- метки поверх макета: каждый кадр ---------- */
  let dirty = true, cache = { rings: [], spots: [], tag: '', notes: [] };
  const ringEls = [], noteEls = {};
  const hov = mark('hov'), drag = mark('box');
  const ghost = Object.assign(document.createElement('span'), { className: 'pin cur new', hidden: true }); ghost.setAttribute('aria-hidden', 'true'); pinsEl.append(ghost);
  function mark(cls) { const el = document.createElement('div'); el.className = cls; el.hidden = true; marks.append(el); return el; }
  function recache() {
    dirty = false; cache = { rings: [], spots: [], tag: '', notes: [] };
    if (!S) return;
    try {
      const item = curItem(), here = loc();
      const expected = item && (preview || viewOf(cur.kind, item) || S.entry || '/');
      const onView = !!expected && here === norm(expected);
      if (onView && UI.frames && (cur.kind === 'q' || cur.kind === 'c' || (cur.kind === 'r' && item.areas))) {
        cache.rings = areasOf(item); cache.tag = cur.kind === 'q' ? String(Q().indexOf(item) + 1) : '';
      }
      /* янтарные метки — только комментарии этого круга. Комментарий прошлого круга уже отправлен: в ответе и в вопросе по нему
         место показывает агент, синей рамкой. Своих рамок агент не дал или их нет на странице — синяя рамка встаёт туда, где был комментарий */
      cache.notes = D.notes.filter(n => (n.view || '/') === here);
      if (onView && UI.frames && !cache.rings.length && (cur.kind === 'r' || cur.kind === 'q'))
        cache.spots = (cur.kind === 'r' ? replyIds(item) : reOf(item)).map(oldNote).filter(n => n && n.path && (n.view || '/') === here).map(n => Object.assign({ old: true }, n));
      /* агент назвал место, а на его странице такого нет: агент узнает из ответов, а строка в карточке скажет об этом, если показать нечего */
      const want = UI.frames && item && cur.kind !== 'n' && (item.areas || []).length && onView;
      if (want && cache.rings.length && D.lost?.[cur.kind + ':' + cur.id]?.view === expected && live()) {
        delete D.lost[cur.kind + ':' + cur.id]; changed();
      }
      if (want && !cache.rings.length) { if (!lostAt) lostAt = Date.now(); } else lostAt = 0;
      /* пока страница достраивается, годится только само место; блок выше него — когда ждать уже нечего */
      if (seekUntil) { if (Date.now() > seekUntil) { seekUntil = 0; scrollToCur(); } else if (scrollToCur(true)) seekUntil = 0; }
    } catch { /* фрейм ещё грузится */ }
  }
  let lostAt = 0;
  function lostSync() {
    const on = !!lostAt && Date.now() - lostAt > 2500, el = panel.querySelector('.it.cur .lost'), tell = on && !cache.spots.some(n => noteRectSafe(n));
    if (el && el.hidden === tell) el.hidden = !tell;
    if (on && cur && live()) { const key = cur.kind + ':' + cur.id, box = D.lost || (D.lost = {}); if (!box[key]) { const item = curItem(); box[key] = { view: preview || viewOf(cur.kind, item) || S.entry || '/', areas: item.areas, title: item.title || item.to || '' }; changed(); } }
  }
  function noteRectSafe(n) { try { return noteRect(n); } catch { return null; } }
  // Only an explicit jump to an area briefly reveals its outline.
  let spotlight = null;
  function clearSpotlight() { spotlight = null; }
  function highlightArea(n) {
    spotlight = n?.kind === 'area' ? { key: n.uid || n.id, until: performance.now() + 1500 } : null;
  }
  function tick() {
    if (S && lastView !== loc()) {
      lastView = loc(); dirty = true; lostAt = 0;
      if (picking && picking.view && picking.view !== lastView) { closeComposer(); toast(t('stale_area')); }
      if (lastView) { reapplyText(); draw(); }
    }
    if (seekUntil && Date.now() > seekUntil) dirty = true;
    if (dirty) recache();
    lostSync();
    let used = 0;
    try {
      /* рамка вокруг всей страницы уходила за край экрана и пропадала: держим её внутри видимой части */
      const fw = fwin(), edge = { l: 7, t: 7, r: fw.innerWidth - 7, b: fw.innerHeight - 7 };
      const ring = c0 => {
        const c = c0 && inter(c0, edge); if (!c) return;
        const el = ringEls[used] || (ringEls[used] = Object.assign(mark('ring'), { innerHTML: '<span class="tag"></span>' }));
        const o = out(c, 4); put(el, o); el.hidden = false;
        if (el.firstChild.textContent !== cache.tag) el.firstChild.textContent = cache.tag;
        el.firstChild.hidden = !cache.tag || used > 0;
        el.classList.toggle('in', o.t < 30);
        used++;
      };
      for (const els of cache.rings) { const r = rectOf(els); ring(r && inter(r, clipOf(els[0]))); }
      for (const n of cache.spots) ring(noteRect(n));
      const seen = {};
      for (const n of cache.notes) {
        const c = noteRect(n); if (!c) continue;
        const k = noteEls[n.id] || (noteEls[n.id] = { pin: Object.assign(document.createElement('button'), { type: 'button', className: 'pin' }), box: mark('box') });
        if (!k.pin.isConnected) pinsEl.append(k.pin);
        const o = out(c), on = !picking && cur && cur.id === n.id;
        seen[n.id] = 1;
        if (k.pin.hidden) k.pin.hidden = false;
        if (k.pin.dataset.id !== n.id) k.pin.dataset.id = n.id;
        if (k.pin.textContent !== String(n.n)) k.pin.textContent = n.n;
        k.pin.classList.toggle('cur', !!on);
        const label = t('note_n', { n: n.n });
        if (k.pin.getAttribute('aria-label') !== label) k.pin.setAttribute('aria-label', label);
        put(k.pin, pinAt(o));
        const hide = n.kind === 'area'
          ? !(on && spotlight?.key === (n.uid || n.id) && performance.now() < spotlight.until)
          : n.kind === 'pin' && !on;
        if (k.box.hidden !== hide) k.box.hidden = hide;
        const cls = (n.kind === 'area' ? 'box' : n.kind === 'text' ? 'edit' : 'hov') + (on ? ' cur' : '');
        if (k.box.className !== cls) k.box.className = cls;
        if (!k.box.hidden) put(k.box, out(c, n.kind === 'area' ? 0 : 2));
      }
      for (const id in noteEls) if (!seen[id] && !noteEls[id].pin.hidden) {
        noteEls[id].pin.hidden = true; noteEls[id].box.hidden = true;
      }
      /* место, к которому человек пишет заметку прямо сейчас: рамка и номер будущей заметки сразу на нём */
      const pr = picking ? pickRect() : null, area = !!(picking && picking.box);
      const hr = picking ? (area ? null : editing ? pickRect(true) : pr) : hovEl && hovEl.isConnected ? inter(rectOf([hovEl]) || { l: 0, t: 0, r: 0, b: 0 }, clipOf(hovEl)) : null;
      hov.hidden = !hr; if (hr) put(hov, out(hr, 2));
      if (area) { drag.hidden = !pr; if (pr) put(drag, out(pr)); } else if (!dragFrom) drag.hidden = true;
      const nr = picking && !(editing && editing.was) ? (editing ? pickRect(true) : pr) : null;
      ghost.hidden = !nr;
      if (nr) {
        const o = out(nr), label = String(nextN());
        if (ghost.textContent !== label) ghost.textContent = label;
        put(ghost, pinAt(o));
      }
    } catch { /* фрейм перезагружается */ }
    for (let i = used; i < ringEls.length; i++) ringEls[i].hidden = true;
    if (!composer.hidden) placeComposer();
    requestAnimationFrame(tick);
  }

  /* ---------- инструменты: комментарий к элементу, область, правка текста ---------- */
  let hovEl = null, picking = null, dragFrom = null, editing = null;
  /* ползунок выбранного значка: после перерисовки встаёт на прежнее место и переезжает на новое */
  const thumbAt = {};
  function thumbs() {
    for (const g of document.querySelectorAll('.tools, .seg')) {
      const th = g.querySelector('.thumb'); if (!th) continue;
      const btns = [...g.querySelectorAll('button')], i = btns.findIndex(b => b.getAttribute('aria-pressed') === 'true');
      const key = g.classList.contains('seg') ? 'm:' + (btns[0].dataset.k || btns[0].dataset.act) : (g.closest('.rail') ? 'r:' : 'p:') + g.getAttribute('aria-label'), prev = thumbAt[key];
      g.dataset.on = String(i >= 0); g.style.setProperty('--n', btns.length);
      g.dataset.kind = btns[0].dataset.act === 'frames' ? 'ag' : i >= 0 && btns[i].dataset.tool && btns[i].dataset.tool !== 'look' ? 'mark' : 'look';
      const moved = prev != null && prev >= 0 && i >= 0 && prev !== i;
      th.style.setProperty('--i', moved ? prev : Math.max(i, 0));
      /* дорожка только что перерисована: цвет и место ползунка ставятся сразу, без перехода от значений по умолчанию, иначе синий ползунок рамок агента моргает при каждой смене инструмента */
      if (!g.dataset.ready) { g.classList.add('still'); th.getBoundingClientRect(); g.classList.remove('still'); g.dataset.ready = '1'; }
      if (moved) { th.getBoundingClientRect(); th.style.setProperty('--i', i); }
      thumbAt[key] = i;
    }
  }
  function setTool(next) {
    if (!canMark() && next !== 'look') return;
    if (next !== 'look' && !fdoc()) return toast(t('frame_foreign'));
    clearSpotlight(); tool = next; hovEl = null; closeComposer();
    capture.hidden = tool === 'look'; capture.className = 'capture' + (tool === 'text' ? ' text' : '');
    draw();
  }
  const toFrame = e => { const f = frame.getBoundingClientRect(); return { x: (e.clientX - f.left) / scale, y: (e.clientY - f.top) / scale }; };
  function pick(e) {
    const p = toFrame(e); let el = fdoc().elementFromPoint(p.x, p.y);
    if (!el || el === fdoc().body || el === fdoc().documentElement) return null;
    const svg = el.closest('svg'); if (svg) el = svg.parentElement || svg;
    if (tool === 'text') { while (el && el !== fdoc().body && ![...el.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim())) el = el.parentElement; if (!el || el === fdoc().body || el.innerHTML.length > 2000) return null; }
    return el;
  }
  capture.addEventListener('pointermove', e => {
    if (dragFrom) { const p = toFrame(e), r = { l: Math.min(p.x, dragFrom.x), t: Math.min(p.y, dragFrom.y), r: Math.max(p.x, dragFrom.x), b: Math.max(p.y, dragFrom.y) }; dragFrom.rect = r; drag.hidden = false; put(drag, out(r)); return; }
    hovEl = tool === 'area' || picking ? null : pick(e);
  });
  capture.addEventListener('pointerleave', () => { hovEl = null; });
  capture.addEventListener('pointerdown', e => { if (tool === 'area' && e.button === 0) { closeComposer(); dragFrom = toFrame(e); try { capture.setPointerCapture(e.pointerId); } catch { /* указатель уже отпущен */ } } });
  capture.addEventListener('pointercancel', () => { dragFrom = null; drag.hidden = true; });
  capture.addEventListener('pointerup', e => {
    if (!dragFrom) return;
    const r = dragFrom.rect && inter(dragFrom.rect, {l:0,t:0,r:fwin().innerWidth,b:fwin().innerHeight}); dragFrom = null; drag.hidden = true;
    if (!r || r.r - r.l < 8 || r.b - r.t < 8) return;
    /* область держится за самый глубокий элемент, который её целиком содержит: так рамка едет вместе с прокруткой */
    let el = fdoc().elementFromPoint((r.l + r.r) / 2, (r.t + r.b) / 2) || fdoc().body;
    // A margin around a dialog belongs to that dialog, even outside its edges.
    const modal = modalOf(el);
    for (; el.parentElement && el !== fdoc().body && el !== modal; el = el.parentElement) { const b = el.getBoundingClientRect(); if (b.left <= r.l && b.top <= r.t && b.right >= r.r && b.bottom >= r.b) break; }
    const a = el.getBoundingClientRect();
    openComposer({ kind: 'area', el, box: { dx: Math.round(r.l - a.left), dy: Math.round(r.t - a.top), w: Math.round(r.r - r.l), h: Math.round(r.b - r.t) }, rect: r });
  });
  capture.addEventListener('click', e => {
    if (tool === 'area') return;
    const el = pick(e); if (!el) return;
    if (tool === 'pin') openComposer({ kind: 'pin', el }); else startEdit(el);
  });
  capture.addEventListener('wheel', e => {
    const p = toFrame(e); let el = fdoc().elementFromPoint(p.x, p.y);
    for (; el; el = el.parentElement) { const cs = fwin().getComputedStyle(el); if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1) break; }
    (el || fdoc().scrollingElement).scrollBy(e.deltaX, e.deltaY); dirty = true;
  }, { passive: true });

  function openComposer(target) {
    picking = { ...target, view:loc() }; hovEl = null;
    if (target.kind === 'area') {
      picking.context = contextOf(target.el, target.rect);
      picking.png = renderShot(target.rect);
    }
    const quote = target.kind === 'pin' ? textOf(target.el) : '';
    composer.innerHTML = (quote ? `<blockquote class="qt">${esc(quote)}</blockquote>` : '') +
      `<textarea class="fld" rows="3" placeholder="${target.kind === 'area' ? t('ph_area') : t('ph_pin')}" aria-label="${t('comment')}"></textarea>` +
      `<div class="hint"><span><b>↵</b> ${t('hint_save')}</span><span><b>Esc</b> ${t('hint_cancel')}</span></div>`;
    composer.hidden = false; placeComposer(); composer.querySelector('textarea').focus();
  }
  function placeComposer() {
    if (!picking) return;
    let r; try { r = pickRect() || picking.rect || rectOf([picking.el]); } catch { r = null; }
    if (!r) return;
    const o = out(r), w = composer.offsetWidth, h = composer.offsetHeight;
    let x = Math.max(8, Math.min(o.l, innerWidth - w - 8)), y = o.t + o.h + 10;
    if (y + h > innerHeight - 8) y = Math.max(8, o.t - h - 10);
    put(composer, { l: x, t: y });
  }
  function closeComposer() { composer.hidden = true; composer.innerHTML = ''; picking = null; }
  composer.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); closeComposer(); }
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      const text = composer.querySelector('textarea').value.trim(); if (!text) return;
      if (!picking?.el.isConnected || picking.view !== loc() || picking.el.ownerDocument !== fdoc()) {
        closeComposer(); return toast(t('stale_area'));
      }
      const pk = picking, note = addNote({ kind: pk.kind, path: pathOf(pk.el), quote: pk.kind === 'pin' ? textOf(pk.el) : '', comment: text, box: pk.box });
      if (pk.png) { note.context = pk.context; attachShot(note, pk.png); }
      seekUntil = 0; scrollAfterLoad = false;
      cur = { kind: 'n', id: note.id }; changed();
      if (pk.kind === 'area') setTool('look');
      else { closeComposer(); draw(); }
      showComment();
      toast(t('note_saved', { n: note.n }));
    }
  });
  /* номер новой заметки выше всех, что на виду: своих, прошлого круга и тех, на которые агент отвечает в этом */
  const nextN = () => Math.max(0, ...D.notes.map(x => x.n), ...((S.previous && S.previous.notes) || []).map(x => x.n), ...S.brief.replies.flatMap(replyIds).map(id => +(/^n(\d+)$/.exec(id) || [])[1] || 0)) + 1;
  function addNote(fields) {
    const n = nextN();
    const note = Object.assign({ uid:crypto.randomUUID(), id: 'n' + n, n, view: loc(), device: deviceText(), at: new Date().toISOString() }, fields);
    if (!live()) note.add = true;
    D.notes.push(note); dirty = true; return note;
  }
  const capturing = new Set();
  function renderShot(rect) {
    const meta = {};
    return Promise.race([
      snapshot(fdoc(), rect, meta).then(png => ({png, method:meta.method})),
      new Promise(resolve => setTimeout(resolve, 6000, null))
    ]).catch(() => null);
  }
  async function attachShot(note, image) {
    const uid = note.uid;
    capturing.add(uid);
    try {
      const {png, method} = await image || {};
      if (!png) throw Error();
      const res = await fetch(API + 'shot', {method:'POST', headers:{'content-type':'application/json'},
        body:JSON.stringify({png}), signal:AbortSignal.timeout(6000)});
      if (!res.ok) throw Error();
      const {file} = await res.json();
      const n = D.notes.find(x => x.uid === uid);
      if (n && mine(n)) { n.shot = file; n.shotMethod = method; changed(); }
    } catch {
      if (D.notes.some(n => n.uid === uid)) toast(t('shot_failed'),5000);
    } finally {
      capturing.delete(uid);
      if (cur?.kind === 'n' && curItem()?.uid === uid) {
        draw();
        showComment();
      }
    }
  }
  function showComment() {
    const card = panel.querySelector('.it.nt.cur');
    if (!card) return;
    const revealCard = () => card.scrollIntoView({block:'nearest'});
    revealCard();
    // Image dimensions only become available after the local PNG loads.
    const img = card.querySelector('.shot img');
    if (img && !img.complete) img.addEventListener('load', revealCard, {once:true});
  }
  function shotHtml(n) {
    if (!n.context) return '';
    if (capturing.has(n.uid)) return '<p class="rp-n">' + t('capture_wait') + '</p>';
    if (!n.shot) return '<div class="shot"><p>' + t('shot_failed') + '</p>' + (mine(n) ?
      '<button data-act="retry-shot" data-id="' + esc(n.id) + '">' + t('retry_shot') + '</button>' : '') + '</div>';
    const link = API + 'shot?file=' + encodeURIComponent(n.shot);
    const hint = n.shotMethod === 'browser' ? '' : '<p>' + t('shot_approx') + '</p>';
    return '<div class="shot">' + hint + '<a target="_blank" rel="noopener" href="' +
      link + '" data-act="shot" aria-label="' + t('shot_open') + '"><img src="' + link + '" alt="' + t('shot_alt') + '"></a></div>';
  }
  const flat = text => String(text || '').replace(/\s+/g, ' ').trim();
  function startEdit(el) {
    const path = pathOf(el), was = D.notes.find(n => mine(n) && n.kind === 'text' && n.path === path && (n.view || '/') === loc());
    editing = { el, html: el.innerHTML, before: was ? was.before : flat(el.innerText), was };
    capture.hidden = true; hovEl = null; picking = { el };
    el.setAttribute('contenteditable', 'plaintext-only'); if (el.contentEditable !== 'plaintext-only') el.setAttribute('contenteditable', 'true');
    el.focus(); fwin().getSelection().selectAllChildren(el);
    const end = keep => {
      if (!editing) return;
      el.removeEventListener('blur', onBlur); el.removeEventListener('keydown', onEditKey, true); el.removeAttribute('contenteditable');
      const after = flat(el.innerText), ed = editing; editing = null; picking = null; capture.hidden = tool === 'look';
      if (!keep || !after) { el.innerHTML = ed.html; return; }
      if (after === ed.before) { if (ed.was) removeNote(ed.was.id); return; }
      let note = ed.was;
      if (note) note.after = after; else note = addNote({ kind: 'text', path, quote: '', before: ed.before, after, comment: '' });
      cur = { kind: 'n', id: note.id }; changed(); draw();
    };
    const onBlur = () => end(true);
    const onEditKey = e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); end(true); } if (e.key === 'Escape') { e.preventDefault(); end(false); } };
    el.addEventListener('blur', onBlur); el.addEventListener('keydown', onEditKey, true);
  }
  /* после перезагрузки макета правки текста человека снова видны на своих местах */
  function reapplyText() {
    if (!S) return;
    try { for (const n of D.notes) if (n.kind === 'text' && (n.view || '/') === loc()) { const el = find(n.path); if (el && !el.children.length && flat(el.innerText) === flat(n.before)) el.textContent = n.after; } } catch { /* другая страница */ }
  }
  function removeNote(id) {
    const n = D.notes.find(x => x.id === id); if (!n || !mine(n)) return;
    if (n.kind === 'text' && (n.view || '/') === loc()) { const el = find(n.path); if (el && !el.children.length) el.textContent = n.before; else fwin().location.reload(); }
    D.notes = D.notes.filter(x => x.id !== id); if (cur && cur.id === id) cur = null;
    dirty = true; changed(); draw();
  }
  pinsEl.addEventListener('click', e => {
    const pin = e.target.closest('.pin'); if (!pin) return;
    const id = pin.dataset.id, old = !D.notes.some(n => n.id === id);
    if (old) {
      const i = S.brief.replies.findIndex(r => replyIds(r).includes(id)); if (i < 0) return;
      if (cur && cur.kind === 'r' && cur.id === i) return collapse();
      if (!UI.open) { UI.open = true; keepUI(); layout(); }
      return go('r', i, true);
    }
    if (!UI.open) { UI.open = true; keepUI(); layout(); }
    cur = { kind: 'n', id }; highlightArea(curItem()); draw(); showComment();
    const field = panel.querySelector('.it.cur textarea'); if (field && !field.readOnly) field.focus();
  });

  /* ---------- список: что выбрано и куда смотреть ---------- */
  /* слова человека из прошлого круга: комментарий к месту, замечание к сделанному или возражение на ответ агента (reopened) */
  const oldNote = id => {
    const p = S.previous || {}, back = String((p.reopened || {})[id] || '').trim();
    return (p.notes || []).find(n => n.id === id) || (p.changeNotes || {})[id] || (back ? { id, comment: back } : undefined);
  };
  function curItem() {
    if (!cur || !S) return null;
    if (cur.kind === 'q') return Q().find(q => q.id === cur.id);
    if (cur.kind === 'c') return S.brief.changes[cur.id];
    if (cur.kind === 'r') return S.brief.replies[cur.id];
    return D.notes.find(n => n.id === cur.id);
  }
  function viewOf(kind, item) {
    if (kind === 'q') { const a = D.answers[item.id], o = a && a.choice != null ? item.options[a.choice] : null; return (o && o.view) || item.view; }
    if (kind === 'n') return item.view || '/';
    if (kind === 'r') return item.view || replyIds(item).map(oldNote).find(n => n?.view)?.view;
    return item.view;
  }
  /* свернуть открытую строку: подсветка места на макете гаснет вместе с ней */
  function collapse() {
    clearSpotlight(); cur = null; preview = ''; dirty = true; draw();
  }
  function go(kind, id, keepScroll) {
    clearSpotlight(); cur = { kind, id }; preview = '';
    const item = curItem(); if (!item) { cur = null; return draw(); }
    if (kind === 'n' && item.kind === 'area') spotlight = { pending: item.uid || item.id };
    const moved = show(viewOf(kind, item) || (item.areas?.length && (S.entry || '/')));
    dirty = true; draw();
    if (!moved && !keepScroll && !scrollToCur() && kind === 'n') seekUntil = Date.now() + 2500;
    if (kind === 'n') return showComment();
    panel.querySelector('.it.cur, .step[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
  }
  /* вопросов много: список можно сузить до тех, что без ответа; открытый вопрос остаётся на месте и после ответа */
  const MANY = 1; let onlyLeft = false;   /* переключатель «Без ответа» есть, когда вопросов два и больше */
  const isCurQ = q => !!cur && cur.kind === 'q' && cur.id === q.id;
  const shownQ = () => Q().map((q, i) => [q, i]).filter(([q]) => !onlyLeft || !answered(q) || isCurQ(q));
  function order() { return [...walk(), ...asks(), ...shownQ().map(([q]) => ['q', q.id]), ...D.notes.map(n => ['n', n.id])]; }
  function nextLeft() {
    const all = Q(), at = cur && cur.kind === 'q' ? all.findIndex(q => q.id === cur.id) : -1;
    for (let k = 1; k <= all.length; k++) {
      const q = all[(at + k + all.length) % all.length];
      if (!answered(q)) { if (!UI.open) { UI.open = true; keepUI(); layout(); } return go('q', q.id); }
    }
    if (all.length) toast(t('all_answered'));
  }
  function step(d) {
    const list = order(); if (!list.length) return;
    const at = cur ? list.findIndex(x => x[0] === cur.kind && x[1] === cur.id) : -1;
    const next = list[Math.max(0, Math.min(list.length - 1, at < 0 ? 0 : at + d))];
    if (!UI.open) { UI.open = true; keepUI(); layout(); }
    go(next[0], next[1]);
  }
  function answer(q, i) {
    if (!live() && !canAdd(q)) return;
    const box = live() ? D.answers : X.answers, a = box[q.id] || (box[q.id] = { choice: null, label: null, comment: '' });
    a.choice = a.choice === i ? null : i; a.label = a.choice == null ? null : q.options[a.choice].title;
    if (live()) changed(); else keepX();
    go('q', q.id, !q.options[i].view);
  }

  /* ---------- панель ---------- */
  function toolsHtml(cls) {
    return `<div class="tools${cls ? ' ' + cls : ''}" role="group" aria-label="${t('tool')}"><span class="thumb"></span>` + TOOLS.map(([id, name, key]) =>
      `<button type="button" data-act="tool" data-tool="${id}" aria-pressed="${tool === id}" aria-label="${t(name)}" data-tip="${t(name)}" data-key="${key}"${canMark() || id === 'look' ? '' : ' disabled'}>${I(id)}</button>`).join('') + '</div>';
  }
  /* рамки агента на макете: отдельный переключатель рядом с инструментами */
  function framesHtml() {
    return `<div class="tools one" role="group" aria-label="${t('frames')}"><span class="thumb"></span><button type="button" data-act="frames" aria-pressed="${!!UI.frames}" aria-label="${t('frames_agent')}" data-tip="${t('frames_agent')}" data-key="F">${I('frames')}</button></div>`;
  }
  /* номер строки списка; двузначный помечен: знак шире, и колонка номера в списке расширяется под него (см. .mk.w2 в стилях) */
  const mk = (cls, n) => `<span class="mk ${cls}${+n > 9 ? ' w2' : ''}">${n}</span>`;
  function qHtml(q, i) {
    const on = cur && cur.kind === 'q' && cur.id === q.id, open = on || expand(), a = ansOf(q), edit = live() || canAdd(q), done = a.choice != null, own = !done && !!(a.comment || '').trim(), rec = recOf(q), here = loc();
    let h = `<article class="it${on ? ' cur' : answered(q) ? ' ok' : edit ? ' todo' : ''}${open && !on ? ' open' : ''}" data-act="go" data-kind="q" data-id="${esc(q.id)}">${mk('q', i + 1)}<div><h3 class="it-t">${esc(q.title)}</h3>` +
      (!open && done ? `<p class="it-s">${esc(q.options[a.choice].title)}</p>` : !open && own ? `<p class="it-s">${esc(a.comment.trim())}</p>` : '') + `</div><span class="st${done ? ' ok' : own ? ' own' : ''}">${done || own ? I('check') : ''}</span>`;
    if (open) {
      /* слова человека, по которым задан вопрос: один комментарий — в две строки, несколько — по строке на каждый */
      const src = reOf(q).map(id => [id, oldNote(id)]).filter(x => x[1]);
      h += '<div class="body">' + src.map(([id, old]) => `<div class="qref">${mineHtml(old, 'q:' + q.id + ':' + id, src.length > 1 ? 1 : 2)}</div>`).join('') + (q.text ? `<p class="qq">${esc(q.text)}</p>` : '') + (on ? LOST_HTML() : '') + '<div class="ops">' + q.options.map((o, k) => {
        const picked = a.choice === k, seen = o.view && norm(o.view) === here;
        /* вариант во всю ширину карточки; кружок выбора слева, в нём цифра клавиши, после выбора — галочка; текст выстроен справа от него */
        return `<div class="op" role="button" tabindex="0" data-act="opt" data-q="${esc(q.id)}" data-i="${k}" aria-pressed="${picked}"><span class="rd" aria-hidden="true">${picked ? I('check') : k < 9 ? k + 1 : ''}</span><div class="op-c"><div class="op-h"><span class="op-t">${esc(o.title)}` +
          '</span><span class="op-r">' + (k === rec && q.options.length > 1 ? `<span class="rec" role="img" aria-label="${t('rec_option')}" data-tip="${t('rec_option')}">${I('spark')}</span>` : '') +
          (o.view ? `<button type="button" class="eye" data-act="peek" data-q="${esc(q.id)}" data-i="${k}" aria-pressed="${!!seen}" aria-label="${t('show_in_mockup_x', { title: esc(o.title) })}" data-tip="${t('show_in_mockup')}">${I('eye')}</button>` : '') +
          '</span></div>' + (o.note ? `<span class="op-d">${esc(o.note)}</span>` : '') +
          (pros() ? (o.pro || []).map(x => `<span class="op-pc"><b>+</b>${esc(x)}</span>`).join('') + (o.con || []).map(x => `<span class="op-pc con"><b>−</b>${esc(x)}</span>`).join('') : '') + '</div></div>';
      }).join('') + '</div>' +
        (edit || a.comment ? `<textarea class="fld" rows="1" data-in="qc" data-id="${esc(q.id)}" placeholder="${t('ph_own')}" aria-label="${t('q_comment', { n: i + 1 })}"${edit ? '' : ' readonly'}>${esc(a.comment || '')}</textarea>` : '') + '</div>';
    }
    return h + '</article>';
  }
  /* ваш комментарий к месту. Свёрнутый — одна строка: номер и текст, у правки текста «было» и «стало».
     Раскрытый — номер и вид комментария заголовком, под ним место серой строкой и текст, который правится на месте */
  function noteHtml(n) {
    const on = cur && cur.kind === 'n' && cur.id === n.id, icon = { pin: 'pin', area: 'area', text: 'text' }[n.kind];
    const diff = n.kind === 'text' ? `<del>${esc(n.before)}</del> <ins>${esc(n.after)}</ins>` : '';
    const place = n.kind === 'area' ? t('area_size', { w: n.box.w, h: n.box.h }) : n.kind === 'pin' ? n.quote || '' : '';
    const head = `<article class="it nt${on ? ' cur' : ''}" data-act="go" data-kind="n" data-id="${esc(n.id)}">`, num = mk('n', n.n);
    if (!on) return head + num + (diff ? `<p class="nt-a"><span class="diff">${diff}</span></p>` : `<p class="nt-a${n.comment ? '' : ' dim'}">${esc(n.comment || place || t('element'))}</p>`) + '</article>';
    return head + '<div class="rp-h">' + num + `<b>${t('note_' + n.kind)}</b><span class="grow"></span>` +
      (mine(n) ? `<button type="button" class="ib sm" data-act="del" data-id="${esc(n.id)}" aria-label="${t('note_delete', { n: n.n })}" data-tip="${t('delete')}">${I('trash')}</button>` : '') + '</div><div class="rp-b">' +
      (place ? `<p class="nt-w">${I(icon)}<span>${esc(place)}</span></p>` : '') + (diff ? `<p class="diff">${diff}</p>` : '') +
      shotHtml(n) + (mine(n) || n.comment ? `<textarea class="fld bare" rows="1" data-in="nc" data-id="${esc(n.id)}" placeholder="${n.kind === 'text' ? t('ph_text_note') : t('comment')}" aria-label="${t('note_n', { n: n.n })}"${mine(n) ? '' : ' readonly'}>${esc(n.comment || '')}</textarea>` : '') +
      '</div></article>';
  }
  /* знаки агентов: из открытого набора Simple Icons (CC0); сами знаки принадлежат своим компаниям, здесь они только подписывают, чей это ответ */
  const BRAND = {
    claude: ['#d97757', 'm4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z'],
    openai: ['#000', 'M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z'],
    gemini: ['#8e75b2', 'M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81'],
    cursor: ['#000', 'M11.503.131 1.891 5.678a.84.84 0 0 0-.42.726v11.188c0 .3.162.575.42.724l9.609 5.55a1 1 0 0 0 .998 0l9.61-5.55a.84.84 0 0 0 .42-.724V6.404a.84.84 0 0 0-.42-.726L12.497.131a1.01 1.01 0 0 0-.996 0M2.657 6.338h18.55c.263 0 .43.287.297.515L12.23 22.918c-.062.107-.229.064-.229-.06V12.335a.59.59 0 0 0-.295-.51l-9.11-5.257c-.109-.063-.064-.23.061-.23'],
    copilot: ['#000', 'M23.922 16.997C23.061 18.492 18.063 22.02 12 22.02 5.937 22.02.939 18.492.078 16.997A.641.641 0 0 1 0 16.741v-2.869a.883.883 0 0 1 .053-.22c.372-.935 1.347-2.292 2.605-2.656.167-.429.414-1.055.644-1.517a10.098 10.098 0 0 1-.052-1.086c0-1.331.282-2.499 1.132-3.368.397-.406.89-.717 1.474-.952C7.255 2.937 9.248 1.98 11.978 1.98c2.731 0 4.767.957 6.166 2.093.584.235 1.077.546 1.474.952.85.869 1.132 2.037 1.132 3.368 0 .368-.014.733-.052 1.086.23.462.477 1.088.644 1.517 1.258.364 2.233 1.721 2.605 2.656a.841.841 0 0 1 .053.22v2.869a.641.641 0 0 1-.078.256Zm-11.75-5.992h-.344a4.359 4.359 0 0 1-.355.508c-.77.947-1.918 1.492-3.508 1.492-1.725 0-2.989-.359-3.782-1.259a2.137 2.137 0 0 1-.085-.104L4 11.746v6.585c1.435.779 4.514 2.179 8 2.179 3.486 0 6.565-1.4 8-2.179v-6.585l-.098-.104s-.033.045-.085.104c-.793.9-2.057 1.259-3.782 1.259-1.59 0-2.738-.545-3.508-1.492a4.359 4.359 0 0 1-.355-.508Zm2.328 3.25c.549 0 1 .451 1 1v2c0 .549-.451 1-1 1-.549 0-1-.451-1-1v-2c0-.549.451-1 1-1Zm-5 0c.549 0 1 .451 1 1v2c0 .549-.451 1-1 1-.549 0-1-.451-1-1v-2c0-.549.451-1 1-1Zm3.313-6.185c.136 1.057.403 1.913.878 2.497.442.544 1.134.938 2.344.938 1.573 0 2.292-.337 2.657-.751.384-.435.558-1.15.558-2.361 0-1.14-.243-1.847-.705-2.319-.477-.488-1.319-.862-2.824-1.025-1.487-.161-2.192.138-2.533.529-.269.307-.437.808-.438 1.578v.021c0 .265.021.562.063.893Zm-1.626 0c.042-.331.063-.628.063-.894v-.02c-.001-.77-.169-1.271-.438-1.578-.341-.391-1.046-.69-2.533-.529-1.505.163-2.347.537-2.824 1.025-.462.472-.705 1.179-.705 2.319 0 1.211.175 1.926.558 2.361.365.414 1.084.751 2.657.751 1.21 0 1.902-.394 2.344-.938.475-.584.742-1.44.878-2.497Z'],
    windsurf: ['#0b100f', 'M23.55 5.067c-1.2038-.002-2.1806.973-2.1806 2.1765v4.8676c0 .972-.8035 1.7594-1.7597 1.7594-.568 0-1.1352-.286-1.4718-.7659l-4.9713-7.1003c-.4125-.5896-1.0837-.941-1.8103-.941-1.1334 0-2.1533.9635-2.1533 2.153v4.8957c0 .972-.7969 1.7594-1.7596 1.7594-.57 0-1.1363-.286-1.4728-.7658L.4076 5.1598C.2822 4.9798 0 5.0688 0 5.2882v4.2452c0 .2147.0656.4228.1884.599l5.4748 7.8183c.3234.462.8006.8052 1.3509.9298 1.3771.313 2.6446-.747 2.6446-2.0977v-4.893c0-.972.7875-1.7593 1.7596-1.7593h.003a1.798 1.798 0 0 1 1.4718.7658l4.9723 7.0994c.4135.5905 1.05.941 1.8093.941 1.1587 0 2.1515-.9645 2.1515-2.153v-4.8948c0-.972.7875-1.7594 1.7596-1.7594h.194a.22.22 0 0 0 .2204-.2202v-4.622a.22.22 0 0 0-.2203-.2203Z']
  };
  const BRAND_OF = [['claude', 'claude'], ['codex', 'openai'], ['openai', 'openai'], ['gpt', 'openai'], ['gemini', 'gemini'], ['cursor', 'cursor'], ['copilot', 'copilot'], ['windsurf', 'windsurf']];
  /* значок агента: по имени из ревью — его знак, у незнакомого — звёздочка */
  function agentGlyph() {
    const name = String((S && S.agent) || '').toLowerCase(), hit = BRAND_OF.find(([k]) => name.includes(k)), b = hit && BRAND[hit[1]];
    return b ? `<span class="glyph brand"><svg viewBox="0 0 24 24" aria-hidden="true" style="fill:${b[0]}"><path d="${b[1]}"/></svg></span>` : `<span class="glyph">${I('spark')}</span>`;
  }
  /* знак пункта ленты: кольцо — ещё не смотрели, галочка — принято, янтарный — с замечанием */
  const SX = {
    todo: '<svg class="sx todo" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="7.1"/></svg>',
    ok: '<svg class="sx ok" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8"/><path d="m5.5 9.3 2.4 2.4 4.6-5"/></svg>',
    back: '<svg class="sx back" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8"/><path d="M6.3 7.4h3.6a2.3 2.3 0 0 1 0 4.6H7.3M6.3 7.4l1.8-1.8M6.3 7.4l1.8 1.8"/></svg>'
  };
  /* ответы по правилу только про сделанное; прежние статусы (частично, не сделано, вопрос) присылают ревью, начатые до этого правила: у них слово перед текстом */
  const REPLY = { partly: 'reply_partly', declined: 'reply_declined', question: 'reply_question' };
  /* слова человека из прошлого круга: правка текста — «было» и «стало», комментарий — в несколько строк, длинный раскрывается кнопкой */
  let fullAt = '';
  function mineHtml(old, key, lines, fallback) {
    if (old.kind === 'text') return `<p class="diff"><del>${esc(old.before)}</del> <ins>${esc(old.after)}</ins></p>` + (old.comment ? `<p class="cl full">${esc(old.comment)}</p>` : '');
    const text = old.comment || old.quote || fallback || '', long = text.length > lines * 44 || /\n/.test(text), full = fullAt === key;
    return `<p class="cl${full ? ' full' : ''}" style="--cl:${lines}">${esc(text)}</p>` + (long ? `<button type="button" class="more" data-act="more" data-id="${esc(key)}">${t(full ? 'show_less' : 'show_full')}</button>` : '');
  }
  /* кнопка под карточкой ленты: принимает пункт и открывает следующий, с последнего ведёт к вопросам; с замечанием в поле она просто «Дальше» */
  const LOST_HTML = () => `<p class="lost" hidden>${I('area')}<span>${t('place_lost')}</span></p>`;
  function walkBtn(said, last) {
    const end = last ? (Q().length ? 'q' : 'end') : '';
    return [said ? 'nx plain' : 'nx', t((said ? 'walk_next' : 'walk_ok') + (end ? '_' + end : ''))];
  }
  function walkBtnSync() {
    const b = panel.querySelector('.it.cur .w-nav .nx'); if (!b || !cur) return;
    const [cls, text] = walkBtn(!!walkNote(cur.kind, cur.id), b.dataset.last === '1'); b.className = cls; b.lastChild.textContent = text;
  }
  /* пункт ленты. Свёрнутый — одна строка: знак, ответ агента или название, справа номер вашего комментария.
     Раскрытый по комментарию — «Вы» и агент; у того, что агент сделал сам, диалога нет: его знак, название и пояснение */
  function walkHtml([kind, i], at, all) {
    const r = kind === 'r' ? S.brief.replies[i] : null, c = r ? null : S.brief.changes[i], on = cur && cur.kind === kind && cur.id === i;
    const raw = r ? D.reopened[r.to] || '' : itemNote(i), said = raw.trim(), state = said ? 'back' : walkOk(kind, i) ? 'ok' : live() ? 'todo' : 'idle';
    const old = r ? oldNote(r.to) || {} : null, lab = r && REPLY[r.state] ? esc(t(REPLY[r.state])) : '', st = r && REPLY[r.state] ? ' st-' + r.state : '';
    const num = !r ? '' : old.item ? mk('q old', old.item) : old.n ? mk(on ? 'n' : 'n soft', old.n) : '';
    const head = `<article class="it rp ${on ? 'cur' : state}${st}" data-act="go" data-kind="${kind}" data-id="${i}">`;
    if (!on) return head + SX[state === 'idle' ? 'todo' : state] + `<p class="rp-a">${lab ? `<b>${lab}</b>` : ''}${esc(r ? r.text || t('reply_done') : c.title)}</p>${num}` +
      (said ? `<p class="rp-own">${I('back')}<span>${esc(said)}</span></p>` : '') + '</article>';
    const ask = r && r.state === 'question' ? 'reply_to_agent' : 'ph_see', [cls, text] = walkBtn(!!said, at === all - 1), LOST = LOST_HTML();
    const comments = r && replyIds(r).map(id => {
      const note = oldNote(id) || {};
      const badge = note.item ? mk('q old',note.item) : note.n ? mk('n',note.n) : '';
      return '<div class="rp-h">' + badge + '<b>' + t('you') + '</b></div><div class="rp-me">' +
        mineHtml(note,'r:' + id, r.also?.length ? 2 : 3, r.title || id) + '</div>';
    });
    const extra = r && comments.length > 1 ? '<details class="related"' +
      (replyIds(r).some(id => fullAt === 'r:' + id) ? ' open' : '') + '><summary>' +
      t('also_related', {n:comments.length - 1}) + '</summary>' + comments.slice(1).join('') + '</details>' : '';
    return head + (r ? '<div class="rp-b">' + comments[0] + extra +
        `<div class="rp-h ag">${agentGlyph()}<b>${esc(S.agent || t('agent'))}</b>${lab ? `<span class="lab">${lab}</span>` : ''}</div><p class="rp-t">${esc(r.text || t('reply_done'))}</p>`
      : `<div class="rp-h own">${agentGlyph()}<b>${esc(c.title)}</b></div><div class="rp-b">` + (c.note ? `<p class="rp-n">${esc(c.note)}</p>` : '')) +
      LOST + (live() || said ? `<textarea class="fld" rows="1" data-in="${r ? 'rc' : 'cc'}" data-id="${r ? esc(r.to) : 'c' + (i + 1)}" placeholder="${t(ask)}" aria-label="${t(r && r.state === 'question' ? ask : 'see_comment')}"${live() ? '' : ' readonly'}>${esc(raw)}</textarea>` : '') +
      (live() && at >= 0 ? `<div class="w-nav"><button type="button" class="${cls}" data-act="w-next" data-last="${at === all - 1 ? 1 : ''}">${I('check')}<span>${text}</span></button><small>${t('walk_of', { k: at + 1, n: all })}</small></div>` : '') +
      '</div></article>';
  }
  /* экран макета: три вида устройства и список моделей; стоит в шапке панели справа */
  function deviceHtml() {
    const d = device();
    return `<div class="dv"><div class="tools" role="group" aria-label="${t('screen')}"><span class="thumb"></span>` + Object.keys(GROUPS).map(g =>
      `<button type="button" data-act="group" data-group="${g}" aria-pressed="${d.group === g}" aria-label="${GROUPS[g]}" data-tip="${GROUPS[g]}">${I(g)}</button>`).join('') + '</div>' +
      `<button type="button" class="size" data-act="devices" aria-haspopup="menu" aria-expanded="false" aria-label="${t('screen_size')}">${I('chev')}</button></div>`;
  }
  /* подсказка от руки над полем: «Всё устраивает? Нажмите сюда» со стрелкой к галочке. Живёт, пока человек ни разу не принял ревью
     (настройка hinted на все ревью, её ставит сервер при «Принять»), и видна, только пока стрелка «Принять»: первое замечание её прячет */
  const hintOn = () => live() && !pref('hinted') && !Q().length;
  function hintHtml() {
    if (!hintOn()) return '';
    return `<div class="hand" aria-hidden="true"${verdict() === 'approve' ? '' : ' hidden'}><span class="hand-t"><span>${t('hint_1')}</span><span>${t('hint_2')}</span></span>` +
      '<svg viewBox="0 0 100 100"><path d="M0 7C36 2 64 16 67 50c2 18 2 32 2 44"/><path d="M59 83c4 5 7 9 10 13 3-6 6-10 10-14"/></svg></div>';
  }
  // итог отправки: короткая подпись у выбора, полное название в подсказке стрелки, значок на стрелке
  const VERDICT_ICON = { changes: 'send', approve: 'check', reject: 'back' };
  function footHtml() {
    /* ревью закрыто агентом: вместо «Агент работает» — итог и подсказка, что вкладка больше не нужна */
    if (gone === 'closed') return `<footer class="pf"><div class="work"><div class="work-h">${I('done')}${S.status === 'approved' ? t('accepted_at', { time: hhmm((S.sent || {}).sentAt) }) : t('closed_head')}</div><small>${t('closed_sub')}</small></div></footer>`;
    const lost = gone === 'lost' ? `<div class="work lost"><div class="work-h">${I('warn')}${t('lost_head')}</div><small>${t('lost_sub')}</small></div>` : '';
    if (lost && after()) return `<footer class="pf">${lost}</footer>`;
    /* После принятия досылки закрыты, даже пока агент ещё забирает ответ. */
    if (S.status === 'approved') return '<footer class="pf"><div class="work"><div class="work-h">' + I('done') + t('accepted') + '</div><small>' + t('approved_sub') + '</small></div></footer>';
    if (S.status === 'working' && S.finished) {
      return `<footer class="pf wk"><div class="work fin"><div class="work-h">${I('done')}${S.status === 'approved' ? t('accepted_at', { time: hhmm((S.sent || {}).sentAt) }) : t('agent_done')}</div><small>${t(S.status === 'approved' ? 'approved_sub' : 'done_sub')}</small></div>` +
        `<div class="cmp"><textarea class="fld bare" rows="1" data-in="xt" placeholder="${t('ph_more')}" aria-label="${t('extra_send')}">${esc(X.text)}</textarea>` +
        `<div class="row"><span class="xn"></span><span class="grow"></span><button type="button" class="arr" data-act="extra" aria-label="${t('extra_send')}" data-tip="${t('extra_send')}" data-key="⌘↵">${I('send')}</button></div></div></footer>`;
    }
    if (S.status === 'working') {
      const sent = S.sent || {};
      /* шаги агента над полем: последний — то, что идёт сейчас; досланное — своими строками */
      const steps = S.progress.length ? S.progress.map(p => p.text) : [S.delivered ? t('agent_working') : t('agent_waiting')];
      return '<footer class="pf wk"><ul class="steps wk">' + steps.map((p, i) => `<li class="${i < steps.length - 1 ? 'done' : 'now'}"><span class="dot"></span><div class="step">${esc(p)}</div></li>`).join('') +
        (sent.extras || []).filter(x => (x.text || '').trim()).map(x => `<li class="xs"><span class="dot"></span><div class="step">${t('extra_at', { time: hhmm(x.at), text: esc(x.text.trim()) })}</div></li>`).join('') + '</ul>' +
        `<div class="cmp"><textarea class="fld bare" rows="1" data-in="xt" placeholder="${t('ph_extra')}" aria-label="${t('extra_send')}">${esc(X.text)}</textarea>` +
        `<div class="row"><span class="xn"></span><span class="grow"></span><span class="orb" role="status" aria-label="${S.delivered ? t('agent_working') : t('agent_waiting')}">` +
        '<svg class="orbit" viewBox="0 0 34 34" aria-hidden="true"><circle class="track" cx="17" cy="17" r="15.5"/><circle class="run" cx="17" cy="17" r="15.5" pathLength="100"/></svg>' +
        `<button type="button" class="arr" data-act="extra" aria-label="${t('extra_send')}" data-tip="${t('extra_send')}" data-key="⌘↵">${I('send')}</button></span></div></div></footer>`;
    }
    const v = verdict(), label = t('v_' + v);
    return `<footer class="pf">${hintHtml()}${lost}<div class="cmp"><textarea class="fld bare" rows="1" data-in="overall" placeholder="${t('ph_overall')}" aria-label="${t('overall_comment')}">${esc(D.overall)}</textarea>` +
      `<div class="row"><span class="stat"></span><span class="saved" role="status"></span><span class="grow"></span>` +
      `<button type="button" class="vsel" data-act="verdict" aria-haspopup="menu" aria-expanded="false" data-v="${v}" aria-label="${t('other_verdict')}">${t('vs_' + v)}${I('chev')}</button>` +
      `<button type="button" class="arr${waiting(v) ? ' wait' : ''}" data-act="send" data-v="${v}" aria-label="${label}" data-tip="${label}" data-key="⌘↵">${I(VERDICT_ICON[v])}</button></div></div></footer>`;
  }
  function draw() {
    if (!S) return;
    const b = S.brief, list = panel.querySelector('.list'), top = list ? list.scrollTop : 0, a = document.activeElement;
    /* шаги агента в подвале прокручиваются сами по себе: держим низ, если человек не листал вверх */
    const wk0 = panel.querySelector('.steps.wk'), wkTop = wk0 && wk0.scrollTop + wk0.clientHeight < wk0.scrollHeight - 4 ? wk0.scrollTop : null;
    const keep = a && panel.contains(a) && a.dataset.in ? { k: a.dataset.in, id: a.dataset.id || '', s: a.selectionStart, e: a.selectionEnd } : null;
    let h = '<header class="ph"><div class="row"><h1 class="title">' + esc(title()) + '</h1>' +
      (S.round > 1 ? `<span class="round" aria-label="${t('round_n', { n: S.round })}">${I('round')}${S.round}</span>` : '') + '<span class="grow"></span>' +
      `<button type="button" class="ib${S.update ? ' upd' : ''}" data-act="menu" aria-haspopup="menu" aria-expanded="false" aria-label="${S.update ? t('panel_view_upd', { v: esc(S.update.latest) }) : t('panel_view')}" data-tip="${S.update ? t('upd_new', { v: esc(S.update.latest) }) : t('panel_view')}">${I('layout')}</button>` +
      `<button type="button" class="ib" data-act="fold" aria-label="${t('fold_panel')}" data-tip="${t('fold')}" data-key="\\">${I(UI.side === 'right' ? 'foldr' : 'foldl')}</button></div>` +
      `<div class="row">${toolsHtml()}${framesHtml()}<span class="grow"></span>${deviceHtml()}</div></header><div class="list">`;
    /* карточка агента: чьё это и общее пояснение к кругу; сами пункты сделанного стоят ниже лентой */
    h += `<section class="agent"><div class="agent-h">${agentGlyph()}<b>${esc(S.agent || t('agent'))}</b><span>${t('done_head')}${S.round > 1 ? t('done_round', { n: S.round }) : ''}</span></div>` +
      (b.summary ? `<p>${esc(b.summary)}</p>` : '') + '</section>';
    /* комментарии, по которым агент спрашивает, ушли в «Вопросы»: справа счёт и переход к первому такому вопросу */
    const inQ = new Set(Q().flatMap(reOf)).size + asks().length, w = walk(), ask = asks();
    if (w.length) h += `<h2 class="gh qh">${t('see_head')}<span class="meter" data-m="w"></span>` +
      (inQ ? `<span class="grow"></span><button type="button" class="toq" data-act="toq">${t('more_in_q', { n: inQ })}</button>` : '') + '</h2>' + w.map((x, at) => walkHtml(x, at, w.length)).join('');
    if (Q().length || ask.length) {
      const all = Q(), left = all.filter(q => !answered(q)).length, many = all.length > MANY;
      if (!many || !left) onlyLeft = false;
      /* одна строка: счёт с полосой и переключатель «Без ответа» */
      h += `<h2 class="gh qh">${t('questions')}<span class="meter" data-m="q"></span><span class="grow"></span>` +
        (many && left ? `<button type="button" class="sw" role="switch" data-act="left" aria-checked="${onlyLeft}" data-tip="${t('only_left_tip')}"><span>${t('only_left')}</span><span class="n">${left}</span><i></i></button>` : '') + '</h2>' +
        ask.map(x => walkHtml(x, -1, 0)).join('');
      let group = null;
      for (const [q, i] of shownQ()) {
        const g = q.group || null;
        if (g && g !== group) { const mine = all.filter(x => x.group === g); h += `<h3 class="sub"><span>${esc(g)}</span><i></i><span class="n">${mine.filter(answered).length}/${mine.length}</span></h3>`; }
        group = g; h += qHtml(q, i);
      }
    }
    /* блок «Комментарии» появляется с первым комментарием: пустой он только занимает место, а как оставить комментарий, подсказывают инструменты в шапке */
    if (D.notes.length) h += `<h2 class="gh">${t('comments')}<span class="n">${D.notes.length}</span></h2>` + D.notes.map(noteHtml).join('');
    panel.innerHTML = h + '</div>' + footHtml();
    panel.querySelector('.list').scrollTop = top;
    const wk = panel.querySelector('.steps.wk'); if (wk) { wk.scrollTop = wkTop === null ? wk.scrollHeight : wkTop; wk.classList.toggle('cut', wk.scrollTop > 0); }
    panel.querySelectorAll('textarea').forEach(fit);
    const head = panel.querySelector('.title'); if (head && head.scrollHeight > head.clientHeight + 1) head.dataset.tip = title();
    if (keep) { const el = panel.querySelector(`[data-in="${keep.k}"]` + (keep.id ? `[data-id="${CSS.escape(keep.id)}"]` : '')); if (el) { el.focus({ preventScroll: true }); try { el.setSelectionRange(keep.s, keep.e); } catch { /* не поле */ } } }
    rail.innerHTML = `<button type="button" class="grip" aria-label="${t('grip')}" data-tip="${t('grip_tip')}">${I('grip')}</button><button type="button" class="ib" data-act="fold" aria-label="${t('open_panel')}" data-tip="${t('open_panel')}" data-key="\\">${I(UI.side === 'right' ? 'foldl' : 'foldr')}</button><hr>` + toolsHtml() + framesHtml() +
      `<hr><span class="cnt" aria-label="${t('answered_label')}"><span data-n="q"></span></span><span class="cnt me" aria-label="${t('comments')}">${I('pin')}<span data-n="n"></span></span>` +
      (S && live() ? (v => `<hr><button type="button" class="arr${waiting(v) ? ' wait' : ''}" data-act="send" data-v="${v}" aria-label="${t('v_' + v)}" data-tip="${t('v_' + v)}" data-key="⌘↵">${I(VERDICT_ICON[v])}</button>`)(verdict()) : '');
    thumbs(); drawFacts(); drawSaved(); drawExtra(); layout();
    document.title = t('title_suffix', { title: title() });
  }
  /* кнопка досылки: активна, когда есть ответ на пропущенный вопрос или текст */
  function drawExtra() {
    const b = panel.querySelector('[data-act="extra"]'); if (!b) return;
    const n = extraN(), m = D.notes.filter(x => x.add).length; b.disabled = !n && !m && !X.text.trim();
    const xn = panel.querySelector('.xn');
    if (xn) {
      xn.textContent = n || m ? t('extra_count', { n: n + m }) : '';
      const tip = [n ? tn('answers_q', n) : '', m ? tn('comments_places', m) : ''].filter(Boolean).join(', ');
      if (tip) xn.dataset.tip = t('extra_tip', { list: tip }); else delete xn.dataset.tip;
    }
  }
  /* счётчики: обновляются и без перерисовки списка, пока человек печатает */
  function drawFacts() {
    const all = Q().length, done = Q().filter(answered).length, notes = D.notes.length;
    /* полосы у заголовков: пройденные пункты сделанного и отвеченные вопросы */
    const wAll = walk().length;
    for (const [m, mDone, mAll, label] of [['w', wAll ? walkDone() : 0, wAll, 'seen_of'], ['q', done, all, 'answered_of']]) {
      const meter = panel.querySelector(`.meter[data-m="${m}"]`); if (!meter) continue;
      meter.innerHTML = !mAll ? '' : `<span class="bar" aria-hidden="true"><i></i></span><span class="${mDone === mAll ? 'ok' : ''}" aria-label="${t(label, { done: mDone, all: mAll })}">${mDone}/${mAll}</span>`;
      const fill = meter.querySelector('.bar i'); if (fill) fill.style.width = Math.round(mDone / mAll * 100) + '%';
    }
    const stat = panel.querySelector('.stat');
    if (stat) {
      const back = Object.values(D.reopened).filter(t => (t || '').trim()).length;
      const said = notes + itemNotesN();
      stat.innerHTML = [said ? tn('comments_n', said) : '', back ? tn('backs_n', back) : ''].filter(Boolean).join(', ');
    }
    /* итог меняется, пока человек печатает: стрелка и подпись выбора догоняют его без перерисовки списка */
    const v = verdict(), vs = panel.querySelector('.vsel');
    if (vs && vs.dataset.v !== v) { vs.dataset.v = v; vs.innerHTML = t('vs_' + v) + I('chev'); }
    const hint = panel.querySelector('.hand'); if (hint) hint.hidden = v !== 'approve';
    panel.classList.toggle('hinted', !!hint && v === 'approve');
    for (const arr of document.querySelectorAll('.panel .arr[data-act="send"], .rail .arr[data-act="send"]')) {
      if (arr.dataset.v !== v) { arr.dataset.v = v; arr.setAttribute('aria-label', t('v_' + v)); arr.dataset.tip = t('v_' + v); arr.innerHTML = I(VERDICT_ICON[v]); }
      arr.classList.toggle('wait', waiting(v));
    }
    const rq = rail.querySelector('[data-n="q"]'), rn = rail.querySelector('[data-n="n"]');
    if (rq) rq.textContent = all ? `${done}/${all}` : ''; if (rn) rn.textContent = notes;
  }
  function fit(t) { t.style.height = 'auto'; t.style.height = Math.min(200, t.scrollHeight + 2) + 'px'; }

  /* ---------- действия ---------- */
  function act(e) {
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    const k = b.dataset.act, id = b.dataset.id;
    if (k === 'go') {
      if (e.target.closest('textarea, button:not(.step), .op') && b.classList.contains('it')) return;
      if (b.classList.contains('nt') && b.classList.contains('cur') && !e.target.closest('.rp-b')) {
        const note = curItem();
        if (note && ((note.view || '/') !== loc() || !noteRectSafe(note))) return go('n',note.id);
      }
      if (b.classList.contains('it') && b.classList.contains('cur')) { if (e.target.closest('.body, .rp-b')) return; return collapse(); }
      if (b.classList.contains('open') && e.target.closest('.body')) return;
      return go(b.dataset.kind, b.dataset.kind === 'c' || b.dataset.kind === 'r' ? +id : id); }
    if (k === 'opt') { const q = Q().find(x => x.id === b.dataset.q); return answer(q, +b.dataset.i); }
    if (k === 'peek') { const q = Q().find(x => x.id === b.dataset.q); cur = {kind:'q', id:q.id}; preview = q.options[+b.dataset.i].view; show(preview); dirty = true; return draw(); }
    if (k === 'accept-send') { for (const q of Q()) if (!answered(q)) D.answers[q.id] = Object.assign(D.answers[q.id] || { comment: '' }, { choice: recOf(q), label: q.options[recOf(q)].title }); D.verdict = 'changes'; changed(); closeMenu(); draw(); return send(); }
    if (k === 'w-next') {
      const list = walk(), at = cur ? list.findIndex(([a, i]) => a === cur.kind && i === cur.id) : -1; if (at < 0) return;
      if (!walkNote(cur.kind, cur.id) && !walkOk(cur.kind, cur.id)) { (D.seen || (D.seen = [])).push(cur.kind + cur.id); changed(); }
      if (list[at + 1]) return go(...list[at + 1]);
      const q = Q().find(x => !answered(x)) || Q()[0];
      return q ? go('q', q.id) : collapse();
    }
    if (k === 'left') { onlyLeft = !onlyLeft; draw(); return panel.querySelector('.sw')?.focus({ preventScroll: true }); }
    if (k === 'retry-shot') {
      const n = D.notes.find(x => x.id === id);
      if (!n || !mine(n) || capturing.has(n.uid)) return;
      scrollToCur();
      const rect = n.view === loc() && noteRectSafe(n);
      if (!rect) return toast(t('shot_restore'));
      attachShot(n, renderShot(rect));
      draw(); return;
    }
    if (k === 'del') return removeNote(id);
    if (k === 'more') { fullAt = fullAt === id ? '' : id; return draw(); }
    if (k === 'toq') { const a = asks()[0], q = Q().find(x => reOf(x).length); return a ? go(...a) : q ? go('q', q.id) : null; }
    if (k === 'tool') return setTool(b.dataset.tool === tool && tool !== 'look' ? 'look' : b.dataset.tool);
    if (k === 'fold') { UI.open = !UI.open; keepUI(); draw(); return (UI.open ? panel : rail).querySelector('[data-act="fold"]')?.focus(); }
    if (k === 'frames') { UI.frames = !UI.frames; keepUI(); dirty = true; return draw(); }
    if (k === 'group') { UI.device = UI.last[b.dataset.group] || DEVICES.find(d => d.group === b.dataset.group).id; keepUI(); draw(); return toast(t('screen_toast', { screen: deviceText() })); }
    if (k === 'menu') return menu(b, viewMenu());
    if (k === 'devices') return menu(b, deviceMenu());
    if (k === 'verdict') return menu(b, [['changes', 'send'], ['approve', 'done'], ['reject', 'back']].filter(([v]) => v !== 'approve' || canApprove()).map(([v, ic]) =>
      `<button type="button" class="mi" role="menuitemradio" aria-checked="${verdict() === v}" data-act="set-verdict" data-v="${v}">${I(ic)}${t('v_' + v)}${I('check', 'check')}</button>`).join('') + (leftN() ? `<hr><button type="button" class="mi" role="menuitem" data-act="accept-send" data-tip="${t('accept_rec_tip')}">${I('spark')}${t('accept_rec')}<small>${leftN()}</small></button>` : ''));
    if (k === 'inspect') {
      closeMenu(); UI.open = true; keepUI(); layout();
      const next = outstanding()[0];
      if (next) { go(...next); panel.querySelector('.it.cur .nx')?.focus({preventScroll:true}); }
      return;
    }
    if (k === 'approve-rest') { closeMenu(); return send('approve'); }
    if (k === 'send') return send(false, b);
    if (k === 'left-send') { closeMenu(); return send('changes'); }
    if (k === 'left-q') { closeMenu(); if (!UI.open) { UI.open = true; keepUI(); draw(); } return nextLeft(); }
    if (k === 'extra') return sendExtra();
    if (k === 'set-verdict') { D.verdict = b.dataset.v; changed(); closeMenu(); return draw(); }
    if (k === 'env') {
      const key = b.dataset.k, e = env(); if (key === 'marks' && !e.chrome) return;
      UI.env = Object.assign(e, { [key]: !e[key] }); keepUI(); layout(); dirty = true;
      menu(panel.querySelector('[data-act="devices"]'), deviceMenu(), true);
      return pop.querySelector(`[data-act="env"][data-k="${key}"]`)?.focus();
    }
    if (k === 'set-device') { UI.device = id; UI.last[device().group] = id; keepUI(); closeMenu(); draw(); return toast(t('screen_toast', { screen: deviceText() })); }
    if (k === 'set') { UI[b.dataset.k] = b.dataset.v; keepUI(); draw(); menu(panel.querySelector('[data-act="menu"]'), viewMenu(), true); return pop.querySelector(`[data-k="${b.dataset.k}"][data-v="${b.dataset.v}"]`)?.focus(); }
    if (k === 'keys') { keysOpen = !keysOpen; return viewMenuAt('[data-act="keys"]'); }
    if (k === 'pref') {
      const key = b.dataset.k, on = b.dataset.v === 'true'; if (pref(key) === on) return;
      setPref(key, on); pop.querySelector(`[data-act="pref"][data-k="${key}"]`)?.focus();
      return fetch(API + 'prefs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ [key]: on }) })
        .then(r => { if (!r.ok) throw 0; return r.json(); }).then(v => { if (v) { S.prefs = v.prefs; S.update = v.update; draw(); if (!pop.hidden && menuFor === 'menu') viewMenuAt(`[data-act="pref"][data-k="${key}"]`); } })
        .catch(() => { setPref(key, !on); toast(t('pros_fail')); });
    }
    if (k === 'update') return update(b);
    if (k === 'check-upd') return checkUpd();
    if (k === 'notes') return notesWin(b.dataset.m);
    if (k === 'copy') { closeMenu(); return copy(); }
    if (k === 'download') { closeMenu(); return download(); }
  }
  panel.addEventListener('click', act); rail.addEventListener('click', act); pop.addEventListener('click', act);
  panel.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('op')) { e.preventDefault(); e.target.click(); } });
  panel.addEventListener('input', e => {
    const t = e.target, k = t.dataset.in; if (!k) return;
    fit(t);
    if (k === 'xt') { if (wasSent(t.value, S.round)) { t.value = ''; fit(t); } X.text = t.value; keepX(); return drawExtra(); }
    if (k === 'qc' && !live()) { (X.answers[t.dataset.id] || (X.answers[t.dataset.id] = { choice: null, label: null, comment: '' })).comment = t.value; keepX(); drawFacts(); return drawExtra(); }
    if (k === 'overall') D.overall = t.value;
    if (k === 'qc') (D.answers[t.dataset.id] || (D.answers[t.dataset.id] = { choice: null, label: null, comment: '' })).comment = t.value;
    if (k === 'nc') { const n = D.notes.find(x => x.id === t.dataset.id); if (n && mine(n)) n.comment = t.value; }
    if (k === 'rc') { D.reopened[t.dataset.id] = t.value; walkBtnSync(); }
    if (k === 'cc') {
      const i = +t.dataset.id.slice(1) - 1, c = S.brief.changes[i], box = D.changeNotes || (D.changeNotes = {});
      if (c && t.value.trim()) box[t.dataset.id] = { item: i + 1, title: c.title, view: c.view || '', comment: t.value }; else delete box[t.dataset.id];
      walkBtnSync();
    }
    changed();
  });

  /* ---------- меню ---------- */
  let menuFor = null;
  /* плюсы и минусы у вариантов: настройка человека на все ревью, хранит сервер, агент её видит (PROS=off) */
  /* все вопросы сразу раскрыты с вариантами: тоже настройка человека на все ревью */
  const PREF_DEF = { pros: true, expand: false, updates: true, hinted: false };
  const pref = k => (S && S.prefs && typeof S.prefs[k] === 'boolean' ? S.prefs[k] : PREF_DEF[k]);
  const pros = () => pref('pros'), expand = () => pref('expand');
  // меняет настройку и перерисовывает панель и открытое меню вида, чтобы выбор в меню совпадал с панелью
  function setPref(k, on) { S.prefs = Object.assign({}, S.prefs, { [k]: on }); if (k === 'updates' && !on) S.update = null; draw(); if (!pop.hidden && menuFor === 'menu') viewMenuAt(`[data-act="pref"][data-k="${k}"]`); }
  /* «Обновить»: сервер делает git pull и перезапускается на том же порту; вкладка ждёт его и перезагружается */
  let updating = false;
  function update(b) {
    if (updating) return; updating = true; b.disabled = true; b.textContent = t('upd_going');
    const fail = text => { updating = false; b.disabled = false; b.textContent = t('upd_btn'); toast(text, 9000); };
    fetch(API + 'update', { method: 'POST' }).then(r => r.json()).then(r => {
      if (!r.ok) return fail(t(r.reason === 'dirty' ? 'upd_dirty' : r.reason === 'not_git' ? 'upd_notgit' : 'upd_fail', { command: r.command || '', detail: r.detail || '' }));
      if (r.version === r.from) { updating = false; S.update = null; closeMenu(); draw(); return toast(t('upd_same', { v: r.version })); }
      try { sessionStorage.setItem('frontkick-updated', r.version); sessionStorage.setItem('frontkick-updated-from', r.from); } catch { /* без хранилища — без тоста */ }
      const ping = () => fetch(API + 'ping', { cache: 'no-store' }).then(x => { if (!x.ok) throw 0; }).then(() => Promise.resolve(live() ? putDraft() : null).finally(() => location.reload()), () => setTimeout(ping, 250));
      setTimeout(ping, 700);
    }, () => fail(t('upd_fail', { command: '', detail: '' })));
  }
  function seg(key, items, label) { return `<div class="seg" role="group"${label ? ` aria-label="${label}"` : ''}><span class="thumb"></span>` + items.map(([v, t, ic]) => `<button type="button" data-act="set" data-k="${key}" data-v="${v}" aria-pressed="${UI[key] === v}">${ic ? I(ic) : ''}${t}</button>`).join('') + '</div>'; }
  // горячие клавиши в меню вида свёрнуты в строку; «?» открывает меню с ними
  let keysOpen = false;
  const KEYS = [[['J', 'K'], 'key_list'], [['N'], 'key_next'], [['1', '2', '3'], 'key_pick'], [['C', 'A', 'T'], 'key_tools'], [['F'], 'key_frames'], [['\\'], 'key_fold'], [['⌘', '↵'], 'key_send']];
  function viewMenu() {
    return `<div class="brand"><img src="logo.svg" alt="" width="20" height="20"><b>FrontKick</b>${S.version ? `<small>${esc(S.version)}</small>` : ''}` +
      `<button type="button" class="chk${chk === 'busy' ? ' busy' : ''}" data-act="check-upd" aria-label="${chk === 'busy' ? t('upd_checking') : t('upd_check_now')}" data-tip="${t('upd_check_now')}"${chk === 'busy' ? ' aria-disabled="true"' : ''}>${I('reload')}</button>` +
      (S.repo ? `<a class="gh-link" href="${esc(S.repo)}" target="_blank" rel="noopener noreferrer">${I('github')}GitHub</a>` : '') + '</div>' +
      (S.update ? `<div class="upd-row"><span class="upd-dot" aria-hidden="true"></span><span class="upd-t"><b>${t('upd_new', { v: esc(S.update.latest) })}</b><button type="button" class="wn-tg" data-act="notes" data-m="next">${t('upd_notes')}</button></span><button type="button" class="upd-b" data-act="update"${updating ? ' disabled' : ''}>${updating ? t('upd_going') : t('upd_btn')}</button></div>` : '') +
      (!S.update && (chk === 'latest' || chk === 'error' || chk === 'old') ? `<div class="chk-slot${chk === 'latest' ? '' : ' bad'}" role="status">${I(chk === 'latest' ? 'check' : 'warn')}<span>${chk === 'error' ? t('upd_check_fail') : chk === 'old' ? t('upd_old') : t('upd_latest')}</span>${chk === 'latest' ? `<small>${t('upd_just')}</small>` : ''}</div>` : '') +
      `<h3>${t('side')}</h3>` + seg('side', [['left', t('side_left'), 'left'], ['right', t('side_right'), 'right']], t('side')) +
      `<h3>${t('mode')}</h3>` + seg('mode', [['dock', t('mode_dock_s'), 'beside'], ['float', t('mode_float_s'), 'over']], t('mode')) +
      `<h3>${t('theme')}</h3>` + seg('theme', [['auto', t('theme_auto_s'), 'desktop'], ['light', t('theme_light'), 'sun'], ['dark', t('theme_dark'), 'moon']], t('theme')) + '<hr>' +
      (S && S.prefs ? `<button type="button" class="mi tg" role="switch" aria-checked="${pros()}" data-act="pref" data-k="pros" data-v="${!pros()}"><span class="pc" aria-hidden="true"><b>+</b><b class="c">−</b></span><span>${t('pros')}</span><span class="track"><span class="knob"></span></span></button>` +
        `<button type="button" class="mi tg" role="switch" aria-checked="${expand()}" data-act="pref" data-k="expand" data-v="${!expand()}">${I('expand')}<span>${t('expand')}</span><span class="track"><span class="knob"></span></span></button>` +
        `<button type="button" class="mi tg" role="switch" aria-checked="${pref('updates')}" data-act="pref" data-k="updates" data-v="${!pref('updates')}">${I('reload')}<span>${t('upd_check')}</span><span class="track"><span class="knob"></span></span></button>` : '') +
      `<button type="button" class="mi" data-act="copy">${I('copy')}${t('copy_answers')}</button><button type="button" class="mi" data-act="download">${I('download')}${t('download_json')}</button><hr>` +
      (S.notes ? `<button type="button" class="mi" data-act="notes" data-m="local">${I('spark')}<span>${t('wn_row', { v: esc(S.version) })}</span></button>` : '') +
      `<button type="button" class="mi kd" data-act="keys" aria-expanded="${keysOpen}">${I('kbd')}<span>${t('keys')}</span><span class="kh"><kbd>?</kbd></span>${I('chevr', 'ch')}</button>` +
      (keysOpen ? '<div class="keys">' + KEYS.map(([ks, l]) => `<span>${ks.map(x => `<kbd>${x}</kbd>`).join('')}</span><span>${t(l)}</span>`).join('') + '</div>' : '');
  }
  /* проверить обновления сейчас: GitHub без суточного кэша; итог — строкой под шапкой меню (вышла версия — прежняя строка «Обновить») */
  let chk = null;
  function checkUpd() {
    if (chk === 'busy') return;
    chk = 'busy'; viewMenuAt('[data-act="check-upd"]');
    /* 404: сервер ревью запущен прежней версией и такого запроса не знает; пробуем перезапустить его новой */
    fetch(API + 'check-update', { method: 'POST' }).then(r => { if (r.status === 404) throw 'old'; return r.json(); }).then(r => { if (!r.ok) throw 0; S.update = r.update || null; chk = r.update ? null : 'latest'; })
      .catch(why => { chk = why === 'old' ? 'old' : 'error'; if (why === 'old') revive(true); })
      .finally(() => { draw(); if (!pop.hidden && menuFor === 'menu') viewMenuAt(S.update ? '.upd-b' : '[data-act="check-upd"]'); });
  }
  /* ---------- «Что нового»: окно с заметками о версиях ----------
     next — вышла версия (зовёт обновиться), done — только что обновились, local — перечитать позже */
  const wn = document.createElement('div'); wn.className = 'wn'; wn.hidden = true; document.body.append(wn);
  let wnBack = null;
  const verNum = v => String(v || '').replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0);
  const verNewer = (a, b) => { const x = verNum(a), y = verNum(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
  const noteDate = d => { try { return new Intl.DateTimeFormat(LANG, { day: 'numeric', month: 'long' }).format(new Date(d + 'T12:00:00')); } catch { return d; } };
  function notesWin(mode, from) {
    closeMenu(); toastEl.hidden = true; clearTimeout(toastT);
    wnBack = document.activeElement;
    const head = mode === 'done' ? t('wn_updated', { v: esc(S.version) }) : t('wn_title');
    const paint = list => {
      const body = list == null ? `<p class="wn-e">${t('wn_loading')}</p>` : !list.length ? `<p class="wn-e">${t('wn_none')}</p>`
        : list.map((r, i) => { const items = r.notes[LANG] || r.notes.en || Object.values(r.notes)[0] || []; return `<section><h4>${esc(r.version)}${r.date ? `<small>${esc(noteDate(r.date))}</small>` : ''}${mode === 'next' && !i ? `<span class="tag">${t('wn_new')}</span>` : ''}</h4><ul>${items.map(x => `<li>${x.title ? `<b>${esc(x.title)}.</b> ` : ''}${esc(x.text)}</li>`).join('')}</ul></section>`; }).join('');
      wn.innerHTML = `<div class="wn-dim" data-act="wn-close"></div><div class="wn-win" role="dialog" aria-modal="true" aria-labelledby="wn-t"><header><img src="logo.svg" alt="" width="22" height="22"><b id="wn-t">${head}</b><button type="button" class="ib" data-act="wn-close" aria-label="${t('wn_close')}">${I('close')}</button></header><div class="wn-body">${body}</div>` +
        `<footer><a href="${esc((S.repo || '') + '/releases')}" target="_blank" rel="noopener noreferrer">${t('wn_all')}${I('ext')}</a>` +
        (mode === 'next' && S.update ? `<button type="button" class="b1" data-act="update"${updating ? ' disabled' : ''}>${updating ? t('upd_going') : t('wn_update', { v: esc(S.update.latest) })}</button>` : `<button type="button" class="b2" data-act="wn-close">${t('wn_ok')}</button>`) + '</footer></div>';
      wn.hidden = false; wn.querySelector('footer button').focus();
    };
    paint(null);
    fetch(API + 'notes', { cache: 'no-store' }).then(r => r.json()).then(r => {
      if (wn.hidden) return;
      const local = r.local || [], since = from ? local.filter(x => verNewer(x.version, from)) : [];
      paint(mode === 'next' ? r.next || [] : since.length ? since : local.slice(0, mode === 'done' ? 1 : 3));
    }, () => { if (!wn.hidden) paint([]); });
  }
  function closeNotes() { if (wn.hidden) return; wn.hidden = true; wn.innerHTML = ''; if (wnBack && wnBack.isConnected) wnBack.focus(); wnBack = null; }
  wn.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; if (b.dataset.act === 'update') return update(b); closeNotes(); });
  function viewMenuAt(focus) { const a = panel.querySelector('[data-act="menu"]'); if (!a) return; menu(a, viewMenu(), true); if (focus) pop.querySelector(focus)?.focus(); }
  function deviceMenu() {
    const list = Object.keys(GROUPS).map((g, i) => (i ? '<hr>' : '') + `<h3 class="dg">${I(g)}${GROUPS[g]}</h3>` + DEVICES.filter(d => d.group === g).map(d =>
      `<button type="button" class="mi dv-i" role="menuitemradio" aria-checked="${d.id === UI.device}" data-act="set-device" data-id="${d.id}"><span class="lb">${esc(d.name)}</span><small>${d.w ? d.w + ' × ' + d.h : ''}</small>${I('check', 'check')}</button>`).join('')).join('');
    if (!framed()) return list;
    /* у компьютера: что ещё на экране; меню не закрывается, макет ужимается сразу */
    const e = env(), d = device(), o = osBars(d);
    return list + `<hr><h3>${t('env_title')}</h3>` + ENV.map(([k, ic, label]) => {
      const off = k === 'marks' && !e.chrome;
      return `<button type="button" class="mi tg env" role="menuitemcheckbox" aria-checked="${e[k] && !off}" data-act="env" data-k="${k}"${off ? ' aria-disabled="true"' : ''}>${I(ic)}<span class="lb">${t(label)}</span><small>${envH(k, d)}</small><span class="track"><span class="knob"></span></span></button>`;
    }).join('') + `<p class="env-left">${t('env_left', { size: `<b>${d.w} × ${d.h - o.top - o.bottom}</b>`, h: d.h })}</p>`;
  }
  function menu(anchor, html, stay) {
    if (!stay && menuFor === anchor.dataset.act && !pop.hidden) return closeMenu();
    pop.innerHTML = html; pop.hidden = false; menuFor = anchor.dataset.act; anchor.setAttribute('aria-expanded', 'true'); thumbs();
    const a = anchor.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    let y = a.bottom + 6; if (y + h > innerHeight - 8) y = Math.max(8, a.top - h - 6);
    put(pop, { l: Math.max(8, Math.min(a.right - w, innerWidth - w - 8)), t: y });
    if (!stay) pop.querySelector('button')?.focus();
  }
  function closeMenu() { if (pop.hidden) return; if (menuFor === 'menu' && chk !== 'busy') chk = null; const wasAsk = pop.classList.contains('ask'); pop.classList.remove('ask','approve'); pop.hidden = true; if (wasAsk) (UI.open ? panel : rail).querySelector('.arr[data-act="send"]')?.focus(); const b = document.querySelector(`[data-act="${menuFor}"][aria-expanded="true"]`); if (b) { b.setAttribute('aria-expanded', 'false'); b.focus(); } menuFor = null; }
  document.addEventListener('pointerdown', e => { if (!pop.hidden && !pop.contains(e.target) && !e.target.closest(`[data-act="${menuFor}"]`)) closeMenu(); });

  /* ---------- подсказки у значков ---------- */
  const tip = Object.assign(document.createElement('div'), { className: 'tip', hidden: true }); document.body.append(tip);
  let tipT = 0;
  document.addEventListener('pointerover', e => {
    const el = e.target.closest?.('[data-tip]'); clearTimeout(tipT); tip.hidden = true; if (!el) return;
    tipT = setTimeout(() => {
      if (!el.isConnected) return;
      tip.innerHTML = esc(el.dataset.tip) + (el.dataset.key ? `<kbd>${esc(el.dataset.key)}</kbd>` : ''); tip.hidden = false;
      const a = el.getBoundingClientRect(), w = tip.offsetWidth; let y = a.bottom + 6; if (y + 26 > innerHeight) y = a.top - 30;
      put(tip, { l: Math.max(6, Math.min(a.left + a.width / 2 - w / 2, innerWidth - w - 6)), t: y });
    }, 450);
  });
  document.addEventListener('pointerdown', () => { clearTimeout(tipT); tip.hidden = true; }, true);

  /* ---------- клавиши: и в этом окне, и когда фокус внутри макета ---------- */
  function onKey(e) {
    const t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if (!wn.hidden) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeNotes(); }
      if (e.key === 'Tab') { const f = [...wn.querySelectorAll('a[href], button:not(:disabled)')], i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
      return;
    }
    if (pop.classList.contains('ask') && !pop.hidden && e.key === 'Tab') {
      e.preventDefault();
      const buttons = [...pop.querySelectorAll('button')];
      buttons[(buttons.indexOf(t) + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length]?.focus();
      return;
    }
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.isComposing && (panel.contains(t) || rail.contains(t)) && pop.hidden) { e.preventDefault(); return S && after() ? sendExtra() : send(); }
    if (typing && t.ownerDocument !== document) return;
    if (e.key === 'Escape') {
      if (!pop.hidden) { e.preventDefault(); return closeMenu(); }
      if (!composer.hidden) { e.preventDefault(); return closeComposer(); }
      if (typing && panel.contains(t)) return t.blur();
      if (tool !== 'look') { e.preventDefault(); e.stopPropagation(); return setTool('look'); }
      if (cur) { e.preventDefault(); return collapse(); }
      return;
    }
    if (typing || e.metaKey || e.ctrlKey || e.altKey || e.isComposing || !S) return;
    const tools = { KeyV: 'look', KeyC: 'pin', KeyA: 'area', KeyT: 'text' };
    let hit = true;
    if (e.code === 'KeyJ') step(1); else if (e.code === 'KeyK') step(-1);
    else if (e.code === 'KeyN') nextLeft();
    else if (e.code === 'KeyF') { UI.frames = !UI.frames; keepUI(); dirty = true; draw(); }
    else if (tools[e.code]) setTool(tools[e.code] === tool ? 'look' : tools[e.code]);
    else if (e.code === 'Backslash') { UI.open = !UI.open; keepUI(); draw(); }
    else if (e.key === '?' && panel.querySelector('[data-act="menu"]')?.offsetParent) { keysOpen = true; viewMenuAt('[data-act="keys"]'); }
    else if (/^Digit[1-9]$/.test(e.code) && cur && cur.kind === 'q') { const q = curItem(), i = +e.code.slice(5) - 1; if (q.options[i]) answer(q, i); }
    else hit = false;
    if (hit) { e.preventDefault(); e.stopPropagation(); }
  }
  window.addEventListener('keydown', onKey, true);
  panel.addEventListener('scroll', e => { if (e.target.classList && e.target.classList.contains('wk')) e.target.classList.toggle('cut', e.target.scrollTop > 0); }, true);

  /* ---------- отправка и круги ---------- */
  const leftN = () => live() ? Q().filter(q => !answered(q)).length : 0;
  let sending = false;
  /* вопросы без ответа: не отправлять молча, а спросить всплывашкой у стрелки (в свёрнутой панели — сбоку от неё) */
  function askLeft(anchor, n) {
    const a = anchor || (UI.open ? panel : rail).querySelector('.arr[data-act="send"]');
    if (!a) return;
    menu(a, `<div class="ask-left" role="alertdialog" aria-labelledby="al-t" aria-describedby="al-s"><b id="al-t">${tn('left_title', n, { all: Q().length })}</b><p id="al-s">${t('left_sub')}</p>` +
      `<div class="ab"><button type="button" class="b2" data-act="left-q">${t('left_toq')}</button><button type="button" class="b1" data-act="left-send">${t('left_send')}<kbd>↵</kbd></button></div></div>`, true);
    pop.classList.add('ask'); a.removeAttribute('aria-expanded');
    const r = a.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    if (rail.contains(a)) put(pop, { l: UI.side === 'left' ? r.right + 8 : r.left - w - 8, t: Math.max(8, Math.min(r.top + r.height / 2 - h / 2, innerHeight - h - 8)) });
    pop.querySelector('[data-act="left-send"]').focus();
  }
  function confirmAll(anchor) {
    const a = anchor || (UI.open ? panel : rail).querySelector('.arr[data-act="send"]');
    if (!a) return;
    pop.classList.add('ask', 'approve');
    menu(a, '<div class="ask-left" role="alertdialog" aria-labelledby="check-title" aria-describedby="check-info"><b id="check-title">' +
      t('approve_title') + '</b><p id="check-info">' + t('approve_info', { done:walkDone(), all:walk().length }) +
      '</p><div class="ab"><button class="b2" data-act="approve-rest">' + t('accept_all') +
      '</button><button class="b1" data-act="inspect">' + t('inspect') + '</button></div></div>', true);
    pop.querySelector('[data-act="inspect"]').focus();
  }
  function send(force, anchor) {
    if (!S || !live() || sending) return;
    const v = verdict(), n = leftN();
    if (v === 'changes' && n && force !== v) return askLeft(anchor, n);
    if (v === 'approve' && outstanding().length && force !== v) return confirmAll(anchor);
    const issue = outcomeIssue(S.brief, D, v);
    if (issue) {
      if (!UI.open) { UI.open = true; keepUI(); draw(); }
      toast(t(issue));
      return panel.querySelector('[data-in="overall"]')?.focus();
    }
    submit(v, force);
  }
  function sendExtra() {
    if (!S || !after() || gone || sending) return;
    if (!extraN() && !X.notes.length && !X.text.trim()) return toast(t('nothing_extra'));
    submit('extra');
  }
  async function submit(v, force) {
    if (capturing.size) return toast(t('capture_wait'));
    sending = true;
    const tag = syncTag(), original = cloneDraft(currentDraft()), extra = v === 'extra';
    try {
      if (!await putDraft()) return toast(t('saved_fail'));
      if (!matches(tag) || JSON.stringify(original) !== JSON.stringify(currentDraft())) return toast(t('updated_check'));
      const payload = extra ? { ...X, notes:X.notes.map(({add,...n}) => n) }
        : { ...D, verdict:v, device:deviceText(), acceptAll:force === 'approve' };
      const res = await fetch(API + (extra ? 'extra' : 'submit'), { method:'POST', headers:{'content-type':'application/json'},
        body:JSON.stringify({ ...payload, _sync:syncTag() }) });
      const data = await res.json();
      if (data.stale) { await receive(data.state); toast(t('updated_check')); return; }
      if (!res.ok) throw new Error(data.error || t('server_refused'));
      if (extra && X.text.trim()) {
        try { localStorage.setItem(sentKey(S.round), JSON.stringify([...sentTexts(S.round), X.text.trim()].slice(-20))); } catch {}
      }
      try { localStorage.removeItem(extra ? extraKey() : draftKey()); } catch {}
      setTool('look');
      if (v === 'approve') {
        S.status = 'approved'; S.sent = payload; S.sent.sentAt = new Date().toISOString();
        draw(); return;
      }
      await load();
      toast(t(!S.delivered ? 'saved_for_agent' : extra ? 'extra_sent' : 'sent_to_agent'));
    } catch (error) { toast(t(extra ? 'extra_failed' : 'not_sent', {error:error.message})); }
    finally {
      sending = false;
      if (refreshPending) { refreshPending = false; refreshDraft(); }
    }
  }
  function load() {
    return fetch(API + 'state').then(r => r.json()).then(state => {
      if (S && state.session !== S.session) { gone = 'closed'; es?.close(); draw(); return; }
      if (S && state.round < S.round) return;
      const fresh = !S || S.round !== state.round;
      if (S && !fresh && S.status === state.status && live()) return receive(state);
      clearTimeout(saveT); closeMenu();
      S = state;
      const lang = pickLang(state.lang || navigator.language); LOCALE = state.lang || navigator.language;
      if (lang !== LANG) { LANG = lang; staticText(); }
      base = cleanDraft(state);
      const rec = read(recoveryKey());
      let d = cloneDraft(base);
      if (rec.tag && matches(rec.tag) && rec.tag.version === S.draftVersion) d = rec.draft;
      X = { answers:{}, notes:[], text:'' };
      if (fresh) { cur = null; preview = ''; lostAt = 0; }
      applyDraft(d);
      if (differs()) scheduleSave();
      if (fresh) {
        /* раскрыт первый ещё не пройденный пункт ленты «Проверьте сделанное» и открыт его экран; лента пройдена или её нет — первый вопрос без ответа */
        const first = Q().find(q => !answered(q)), w0 = live() ? walk().find(([k, i]) => !walkNote(k, i) && !walkOk(k, i)) : null;
        if (w0) cur = { kind: w0[0], id: w0[1] }; else if (first) cur = { kind: 'q', id: first.id };
        if (openedAt) cur = null;
        const start = norm(openedAt || (cur && viewOf(cur.kind, curItem())) || S.entry);
        openedAt = null;
        if (loc() !== start || frame.src === '') { scrollAfterLoad = true; frame.src = new URL(start, location.origin + '/').href; } else fwin().location.reload();
      }
      draw();
      if (fresh && state.round > 1 && live() && (D.notes.length || D.overall)) toast(t('carried'), 5000);
      let upd = null, updFrom = null; try { upd = sessionStorage.getItem('frontkick-updated'); updFrom = sessionStorage.getItem('frontkick-updated-from'); sessionStorage.removeItem('frontkick-updated'); sessionStorage.removeItem('frontkick-updated-from'); } catch { /* пусто */ }
      /* после обновления: сообщение с кнопкой «Что нового» висит, пока его не закроют крестиком или не откроют заметки; потом они остаются в меню вида */
      if (upd) toast(t('upd_done', { v: upd }), 5000, S.notes ? { label: t('upd_notes'), run: () => notesWin('done', updFrom) } : null);
    });
  }
  /* панель обновилась на диске: вкладка перезагружается, но не посреди набора текста и не раньше, чем черновик записан */
  let stale = false;
  function refresh() {
    if (!stale) return;
    const a = document.activeElement;
    if (!composer.hidden || editing || sending || (a && /^(TEXTAREA|INPUT)$/.test(a.tagName))) return;
    stale = false; clearTimeout(saveT);
    reloadWhenUp();
  }
  /* сервер мог как раз перезапускаться: ждём, пока ответит, записываем черновик и только тогда перезагружаем вкладку */
  function reloadWhenUp() {
    fetch(API + 'ping', { cache: 'no-store' }).then(x => { if (!x.ok) throw 0; })
      .then(() => Promise.resolve(S && live() ? putDraft() : null).finally(() => location.reload()), () => setTimeout(reloadWhenUp, 300));
  }
  /* Панель новее сервера: файлы навыка обновили, а сервер этого ревью запущен прежней версией (у него нет api или оно меньше).
     Просим его обновиться: он увидит новую версию на диске и перезапустится ею, вкладка перезагрузится. Один раз на сборку панели. */
  const API_LEVEL = 3;
  function revive(again) {
    if (!S || (S.api || 1) >= API_LEVEL || updating) return;
    const key = 'frontkick-revive-' + S.build;
    try { if (!again && sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1'); } catch { /* без хранилища попробуем один раз за загрузку */ }
    fetch(API + 'update', { method: 'POST' }).then(r => r.json()).then(r => {
      if (!r.ok || r.version === r.from) return;
      updating = true;
      try { sessionStorage.setItem('frontkick-updated', r.version); sessionStorage.setItem('frontkick-updated-from', r.from); } catch { /* без сообщения */ }
      setTimeout(reloadWhenUp, 700);
    }, () => {});
  }
  setInterval(refresh, 1500);
  let es = null, lostT = 0;
  /* сервер вернулся (агент открыл ревью снова, компьютер проснулся): состояние перечитывается, черновик остаётся */
  function back() { clearTimeout(lostT); lostT = 0; if (gone !== 'lost') return; gone = ''; if (es.readyState === 2) listen(); load(); }
  function probe() { if (gone !== 'lost') return; fetch(API + 'ping', { cache: 'no-store' }).then(r => { if (!r.ok) throw 0; back(); }).catch(() => setTimeout(probe, 3000)); }
  function listen() {
    es = new EventSource(API + 'events');
    es.onopen = back;
    /* обрыв: перезапуск после обновления длится пару секунд, поэтому «нет связи» показываем только через десять */
    es.onerror = () => { if (gone || lostT) return; lostT = setTimeout(() => { lostT = 0; if (gone || updating || es.readyState === 1) return; gone = 'lost'; draw(); probe(); }, 10000); };
    es.onmessage = e => {
      const m = JSON.parse(e.data); if (!S) return;
      if (m.closed) { S.status = m.status; gone = 'closed'; clearTimeout(lostT); lostT = 0; es.close(); closeMenu(); if (tool !== 'look') setTool('look'); return draw(); }
      if (gone === 'lost') back();
      if (updating) return;
      /* сервер перезапустился новой версией (обновление навыка): вкладка перезагружается и после этого скажет, до какой версии обновилась */
      if (m.version && S.version && m.version !== S.version) { try { sessionStorage.setItem('frontkick-updated', m.version); sessionStorage.setItem('frontkick-updated-from', S.version); } catch { /* без сообщения */ } stale = true; return refresh(); }
      if (m.build && S.build && m.build !== S.build) { stale = true; return refresh(); }
      if (JSON.stringify(m.update || null) !== JSON.stringify(S.update || null)) { S.update = m.update || null; draw(); if (!pop.hidden && menuFor === 'menu') viewMenuAt(); }
      if (m.session && m.session !== S.session) { gone = 'closed'; es.close(); return draw(); }
      if (m.round !== S.round) return load().then(() => toast(t('round_back', { n: S.round })));
      if ((m.rev || 0) !== (S.rev || 0)) return load().then(() => toast(t('round_amended'), 4000));
      if (m.status !== S.status || m.extraCount !== (S.sent?.extras?.length || 0)) {
        if (sending) { refreshPending = true; return; }
        if (m.status === 'approved') { S.status = m.status; closeMenu(); return draw(); }
        return load();
      }
      if (m.draftVersion > S.draftVersion) refreshDraft();
      if (m.delivered !== S.delivered || !!m.finished !== !!S.finished || m.progress.length !== S.progress.length) { S.status = m.status; S.delivered = m.delivered; S.finished = !!m.finished; S.progress = m.progress; draw(); }
    };
  }
  function answersText() {
    const L = [t('answers_title', { title: title() })];
    Q().forEach((q, i) => { const a = D.answers[q.id] || {}; L.push(`${i + 1}. ${q.title}: ${a.choice == null ? t('no_answer') : q.options[a.choice].title}${(a.comment || '').trim() ? ' (' + a.comment.trim() + ')' : ''}`); });
    D.notes.forEach(n => L.push(`${t('note_n', { n: n.n })} [${n.view}] ${n.path}: ${n.kind === 'text' ? `«${n.before}» → «${n.after}» ` : ''}${n.comment || ''}`));
    if (D.overall.trim()) L.push(t('overall', { text: D.overall.trim() }));
    return L.join('\n');
  }
  function copy() { navigator.clipboard.writeText(answersText()).then(() => toast(t('copied')), () => toast(t('no_clipboard'))); }
  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(D, null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: `${S.id}-round-${S.round}.json` }).click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  /* обычное сообщение уходит само; сообщение с кнопкой (act) висит, пока не нажмут кнопку или крестик */
  let toastT = 0, toastRun = null;
  function toast(text, ms, act) {
    toastRun = act ? act.run : null; toastEl.classList.toggle('act', !!act);
    if (act) toastEl.innerHTML = `<span>${esc(text)}</span><button type="button" class="go">${esc(act.label)}</button><button type="button" class="x" aria-label="${t('wn_close')}">${I('close')}</button>`; else toastEl.textContent = text;
    toastEl.hidden = false; clearTimeout(toastT); if (!act) toastT = setTimeout(() => { toastEl.hidden = true; }, ms || 2600);
  }
  toastEl.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const run = b.classList.contains('go') ? toastRun : null; toastRun = null; toastEl.hidden = true; if (run) run(); });

  staticText(); layout();
  load().then(() => { listen(); revive(); }, () => { panel.innerHTML = `<p class="empty">${t('server_down')}</p>`; });
  requestAnimationFrame(tick);
})();
