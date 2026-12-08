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
  let saved = { st: '', at: '' }, saveT = 0, scale = 1, reopening = '';
  const UI = Object.assign({ side: 'right', mode: 'dock', open: true, device: 'fit', last: { desktop: 'fit', tablet: 'ipad', phone: 'iphone' }, frames: true, theme: 'auto' }, read('frontkick-ui'));
  function blank() { return { answers: {}, notes: [], reopened: {}, seen: [], changeNotes: {}, overall: '', verdict: '' }; }
  function read(key) { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } }
  function keepUI() { try { localStorage.setItem('frontkick-ui', JSON.stringify(UI)); } catch { /* без хранилища настройки живут до закрытия вкладки */ } }
  /* связь с сервером ревью: closed — агент закрыл ревью (команда stop), отвечать больше некому; lost — сервер не отвечает дольше десяти секунд */
  let gone = '';
  const live = () => S.status === 'review' && gone !== 'closed';
  /* заголовок и имя агента: без них в review.json — слова на языке панели */
  const title = () => S.title || t('review');
  const Q = () => S.brief.questions;
  /* круг без вопросов: смотреть надо сделанное, поэтому оно идёт карточками «Посмотрите» в главном списке, как вопросы;
     в круге с вопросами сделанное остаётся списком в карточке агента */
  const canShow = c => !!(c.view || (c.areas && c.areas.length));
  const lookMode = () => !Q().length && S.brief.changes.some(canShow);
  const seenC = i => (D.seen || []).includes(i);
  /* комментарий к пункту сделанного: ключ c<номер>, агент отвечает на него в replies так же, как на комментарий к месту */
  const itemNote = i => (((D.changeNotes || {})['c' + (i + 1)] || {}).comment || '');
  const itemNotesN = () => Object.values(D.changeNotes || {}).filter(x => (x.comment || '').trim()).length;
  let cmAt = -1;   /* карточка, в которой поле комментария открыто значком */
  function markSeen(i) { if (!live() || !lookMode() || seenC(i)) return false; (D.seen || (D.seen = [])).push(i); return true; }
  /* ответ на вопрос: выбранный вариант или свой текст в поле «Свой вариант или комментарий» */
  const has = a => !!a && (a.choice != null || !!(a.comment || '').trim());
  /* досылка: пока агент работает, на вопрос, ушедший без ответа, можно ответить; такие ответы копятся в X до кнопки «Дослать агенту» */
  /* круг отправлен: агент работает над ним, закончил или человек его принял; дописать можно во всех трёх случаях */
  const after = () => S.status === 'working' || S.status === 'approved';
  const canAdd = q => after() && gone !== 'closed' && !has(D.answers[q.id]);
  const ansOf = q => (canAdd(q) ? X.answers[q.id] : D.answers[q.id]) || {};
  const answered = q => has(ansOf(q));
  const extraKey = () => `frontkick-extra:${S.id}:${S.round}`;
  const keepX = () => { try { localStorage.setItem(extraKey(), JSON.stringify(X)); } catch { /* останется в памяти вкладки */ } };
  const extraN = () => Q().filter(q => canAdd(q) && has(X.answers[q.id])).length;
  /* ставить комментарии можно и в открытом круге, и пока агент работает: новые уйдут досылкой */
  const canMark = () => (S.status === 'review' || after()) && gone !== 'closed';
  const mine = n => live() || !!n.add;
  const recOf = q => q.recommended == null ? 0 : q.recommended;
  const device = () => DEVICES.find(d => d.id === UI.device) || DEVICES[0];
  const draftKey = () => `frontkick-draft:${S.id}:${S.round}`;

  /* ---------- сохранение черновика ---------- */
  function changed() {
    if (!live()) { X.notes = D.notes.filter(n => n.add); keepX(); drawFacts(); return drawExtra(); }
    try { localStorage.setItem(draftKey(), JSON.stringify(D)); } catch { /* останется запись на диск */ }
    clearTimeout(saveT); saveT = setTimeout(putDraft, 500);
    drawFacts();
  }
  function putDraft() {
    return fetch(API + 'draft', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(D) })
      .then(r => { if (!r.ok) throw 0; saved = { st: 'ok', at: hhmm() }; }, () => { saved = { st: 'fail', at: '' }; }).then(drawSaved);
  }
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
  const norm = view => { const u = new URL(view || '', location.origin + '/'); return u.pathname.slice(1) + u.search + u.hash; };
  function loc() { try { const l = fwin().location; return l.pathname.slice(1) + l.search + l.hash; } catch { return ''; } }
  let scrollAfterLoad = false;
  function show(view) {
    if (!view || loc() === norm(view)) return false;
    const u = new URL(view, location.origin + '/'), l = fwin().location;
    scrollAfterLoad = true;
    /* тот же файл с другим хвостом: страница перечитывается, чтобы вариант точно применился */
    if (l.pathname === u.pathname && l.search === u.search) { fwin().history.replaceState(null, '', u.href); l.reload(); } else l.replace(u.href);
    return true;
  }
  let watcher = null;
  frame.addEventListener('load', () => {
    try {
      fwin().addEventListener('keydown', onKey, true);
      watcher?.disconnect(); watcher = new MutationObserver(() => { dirty = true; });
      watcher.observe(fdoc().documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'style'] });
      fwin().addEventListener('scroll', () => { dirty = true; }, true);
      fwin().addEventListener('hashchange', () => { dirty = true; draw(); });
    } catch { toast(t('frame_foreign')); }
    reapplyText(); dirty = true; drawOs();
    if (scrollAfterLoad) { scrollAfterLoad = false; setTimeout(scrollToCur, 60); }
    draw();
  });

  /* место в макете: путь к элементу, его текст, прямоугольник в координатах этой страницы */
  function pathOf(el) {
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
  function find(path) {
    if (!path) return null;
    /* классы в макете меняются с состоянием (ответ, раскрытие): тогда ищем по строению — те же теги и номера, без классов; только потом первый похожий */
    const q = p => { try { return fdoc().querySelector(p); } catch { return null; } };
    return q(path) || q(path.replace(/(^|[\s>])([a-z][\w-]*)(?:\.(?:\\.|[\w-])+)+/gi, '$1$2')) || q(path.replace(/:nth-of-type\(\d+\)/g, ''));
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
  function noteRect(n) {
    const el = find(n.path); if (!el) return null;
    let a = el.getBoundingClientRect();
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
  function scrollToCur() {
    const item = curItem(); if (!item) return;
    const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
    try {
      const el = cur.kind === 'n' || cur.kind === 'r' ? find((cur.kind === 'r' ? oldNote(item.to) : item)?.path) : (areasOf(item)[0] || [])[0];
      if (el) reveal(el, quiet ? 'auto' : 'smooth');
    } catch { /* другая страница макета */ }
  }
  /* показать место: крутится только ближайшая прокручиваемая область макета, а не вся его страница */
  function reveal(el, behavior) {
    const w = fwin(), r = el.getBoundingClientRect();
    for (let p = el.parentElement; p; p = p.parentElement) {
      const root = p === fdoc().documentElement, cs = w.getComputedStyle(p);
      if (!(root ? cs.overflowY !== 'hidden' : /(auto|scroll)/.test(cs.overflowY)) || p.scrollHeight <= p.clientHeight + 1) continue;
      const b = root ? { top: 0, height: w.innerHeight } : p.getBoundingClientRect();
      if (r.top >= b.top + 8 && r.bottom <= b.top + b.height - 8) return;
      return (root ? w : p).scrollBy({ top: r.top + r.height / 2 - (b.top + b.height / 2), behavior });
    }
  }

  /* ---------- метки поверх макета: каждый кадр ---------- */
  let dirty = true, cache = { rings: [], tag: '', notes: [] };
  const ringEls = [], noteEls = {};
  const hov = mark('hov'), drag = mark('box');
  const ghost = Object.assign(document.createElement('span'), { className: 'pin cur new', hidden: true }); ghost.setAttribute('aria-hidden', 'true'); pinsEl.append(ghost);
  function mark(cls) { const el = document.createElement('div'); el.className = cls; el.hidden = true; marks.append(el); return el; }
  function recache() {
    dirty = false; cache = { rings: [], tag: '', notes: [] };
    if (!S) return;
    try {
      const item = curItem(), here = loc();
      if (item && UI.frames && (cur.kind === 'q' || cur.kind === 'c' || (cur.kind === 'r' && item.areas))) {
        cache.rings = areasOf(item); cache.tag = cur.kind === 'q' ? String(Q().indexOf(item) + 1) : '';
      }
      const list = D.notes.slice();
      if (cur?.kind === 'r') { const old = oldNote(item.to); if (old) list.push(Object.assign({ old: true }, old)); }
      cache.notes = list.filter(n => n.view === here);
    } catch { /* фрейм ещё грузится */ }
  }
  function tick() {
    if (dirty) recache();
    let used = 0;
    try {
      for (const els of cache.rings) {
        const r = rectOf(els), c = r && inter(r, clipOf(els[0])); if (!c) continue;
        const el = ringEls[used] || (ringEls[used] = Object.assign(mark('ring'), { innerHTML: '<span class="tag"></span>' }));
        const o = out(c, 4); put(el, o); el.hidden = false;
        el.firstChild.textContent = cache.tag; el.firstChild.hidden = !cache.tag || used > 0;
        el.classList.toggle('in', o.t < 30);
        used++;
      }
      const seen = {};
      for (const n of cache.notes) {
        const c = noteRect(n); if (!c) continue;
        const k = noteEls[n.id] || (noteEls[n.id] = { pin: Object.assign(document.createElement('button'), { type: 'button', className: 'pin' }), box: mark('box') });
        if (!k.pin.isConnected) pinsEl.append(k.pin);
        const o = out(c), on = !picking && cur && (cur.id === n.id || (cur.kind === 'r' && n.old));
        seen[n.id] = 1; k.pin.hidden = false; k.pin.dataset.id = n.id; k.pin.textContent = n.n; k.pin.classList.toggle('cur', !!on);
        k.pin.setAttribute('aria-label', t('note_n', { n: n.n }));
        put(k.pin, pinAt(o));
        k.box.hidden = n.kind === 'pin' && !on; k.box.className = (n.kind === 'area' ? 'box' : n.kind === 'text' ? 'edit' : 'hov') + (on ? ' cur' : '');
        if (!k.box.hidden) put(k.box, out(c, n.kind === 'area' ? 0 : 2));
      }
      for (const id in noteEls) if (!seen[id]) { noteEls[id].pin.hidden = true; noteEls[id].box.hidden = true; }
      /* место, к которому человек пишет заметку прямо сейчас: рамка и номер будущей заметки сразу на нём */
      const pr = picking ? pickRect() : null, area = !!(picking && picking.box);
      const hr = picking ? (area ? null : editing ? pickRect(true) : pr) : hovEl && hovEl.isConnected ? inter(rectOf([hovEl]) || { l: 0, t: 0, r: 0, b: 0 }, clipOf(hovEl)) : null;
      hov.hidden = !hr; if (hr) put(hov, out(hr, 2));
      if (area) { drag.hidden = !pr; if (pr) put(drag, out(pr)); } else if (!dragFrom) drag.hidden = true;
      const nr = picking && !(editing && editing.was) ? (editing ? pickRect(true) : pr) : null;
      ghost.hidden = !nr;
      if (nr) { const o = out(nr); ghost.textContent = nextN(); put(ghost, pinAt(o)); }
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
    tool = next; hovEl = null; closeComposer();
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
  capture.addEventListener('pointerup', e => {
    if (!dragFrom) return;
    const r = dragFrom.rect; dragFrom = null; drag.hidden = true;
    if (!r || r.r - r.l < 8 || r.b - r.t < 8) return;
    /* область держится за самый глубокий элемент, который её целиком содержит: так рамка едет вместе с прокруткой */
    let el = fdoc().elementFromPoint((r.l + r.r) / 2, (r.t + r.b) / 2) || fdoc().body;
    for (; el.parentElement && el !== fdoc().body; el = el.parentElement) { const b = el.getBoundingClientRect(); if (b.left <= r.l && b.top <= r.t && b.right >= r.r && b.bottom >= r.b) break; }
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
    picking = target; hovEl = null;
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
      const pk = picking, note = addNote({ kind: pk.kind, path: pathOf(pk.el), quote: pk.kind === 'pin' ? textOf(pk.el) : '', comment: text, box: pk.box });
      closeComposer(); cur = { kind: 'n', id: note.id }; changed(); draw(); toast(t('note_saved', { n: note.n }));
    }
  });
  const nextN = () => Math.max(0, ...D.notes.map(x => x.n), ...((S.previous && S.previous.notes) || []).map(x => x.n)) + 1;
  function addNote(fields) {
    const n = nextN();
    const note = Object.assign({ id: 'n' + n, n, view: loc(), device: deviceText(), at: new Date().toISOString() }, fields);
    if (!live()) note.add = true;
    D.notes.push(note); dirty = true; return note;
  }
  const flat = text => String(text || '').replace(/\s+/g, ' ').trim();
  function startEdit(el) {
    const path = pathOf(el), was = D.notes.find(n => mine(n) && n.kind === 'text' && n.path === path && n.view === loc());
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
    try { for (const n of D.notes) if (n.kind === 'text' && n.view === loc()) { const el = find(n.path); if (el && !el.children.length && flat(el.innerText) === flat(n.before)) el.textContent = n.after; } } catch { /* другая страница */ }
  }
  function removeNote(id) {
    const n = D.notes.find(x => x.id === id); if (!n || !mine(n)) return;
    if (n.kind === 'text' && n.view === loc()) { const el = find(n.path); if (el && !el.children.length) el.textContent = n.before; else fwin().location.reload(); }
    D.notes = D.notes.filter(x => x.id !== id); if (cur && cur.id === id) cur = null;
    dirty = true; changed(); draw();
  }
  pinsEl.addEventListener('click', e => {
    const pin = e.target.closest('.pin'); if (!pin) return;
    const id = pin.dataset.id, old = !D.notes.some(n => n.id === id);
    if (old) {
      const i = S.brief.replies.findIndex(r => r.to === id); if (i < 0) return;
      if (cur && cur.kind === 'r' && cur.id === i) return collapse();
      if (!UI.open) { UI.open = true; keepUI(); layout(); }
      return go('r', i, true);
    }
    if (!UI.open) { UI.open = true; keepUI(); layout(); }
    cur = { kind: 'n', id }; draw();
    const field = panel.querySelector('.it.cur textarea'); if (field && !field.readOnly) field.focus();
  });

  /* ---------- список: что выбрано и куда смотреть ---------- */
  const oldNote = id => ((S.previous && S.previous.notes) || []).find(n => n.id === id) || ((S.previous && S.previous.changeNotes) || {})[id];
  function curItem() {
    if (!cur || !S) return null;
    if (cur.kind === 'q') return Q().find(q => q.id === cur.id);
    if (cur.kind === 'c') return S.brief.changes[cur.id];
    if (cur.kind === 'r') return S.brief.replies[cur.id];
    return D.notes.find(n => n.id === cur.id);
  }
  function viewOf(kind, item) {
    if (kind === 'q') { const a = D.answers[item.id], o = a && a.choice != null ? item.options[a.choice] : null; return (o && o.view) || item.view; }
    if (kind === 'r') return item.view || (oldNote(item.to) || {}).view;
    return item.view;
  }
  /* свернуть открытую строку: подсветка места на макете гаснет вместе с ней */
  function collapse() {
    cur = null; preview = ''; reopening = ''; dirty = true; draw();
  }
  function go(kind, id, keepScroll) {
    cur = { kind, id }; preview = ''; reopening = '';
    if (!(kind === 'c' && id === cmAt)) cmAt = -1;
    const item = curItem(); if (!item) { cur = null; return draw(); }
    if (kind === 'c' && markSeen(id)) changed();
    const moved = show(viewOf(kind, item));
    dirty = true; draw();
    if (!moved && !keepScroll) scrollToCur();
    panel.querySelector('.it.cur, .step[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
  }
  /* вопросов много: список можно сузить до тех, что без ответа; открытый вопрос остаётся на месте и после ответа */
  const MANY = 1; let onlyLeft = false;   /* переключатель «Без ответа» есть, когда вопросов два и больше */
  const isCurQ = q => !!cur && cur.kind === 'q' && cur.id === q.id;
  const shownQ = () => Q().map((q, i) => [q, i]).filter(([q]) => !onlyLeft || !answered(q) || isCurQ(q));
  function order() { return [...S.brief.replies.map((_, i) => ['r', i]), ...(lookMode() ? S.brief.changes.map((_, i) => ['c', i]) : []), ...shownQ().map(([q]) => ['q', q.id]), ...D.notes.map(n => ['n', n.id])]; }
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
  function qHtml(q, i) {
    const on = cur && cur.kind === 'q' && cur.id === q.id, open = on || expand(), a = ansOf(q), edit = live() || canAdd(q), done = a.choice != null, own = !done && !!(a.comment || '').trim(), rec = recOf(q), here = loc();
    let h = `<article class="it${on ? ' cur' : answered(q) ? ' ok' : edit ? ' todo' : ''}${open && !on ? ' open' : ''}" data-act="go" data-kind="q" data-id="${esc(q.id)}"><span class="mk q">${i + 1}</span><div><h3 class="it-t">${esc(q.title)}</h3>` +
      (!open && done ? `<p class="it-s">${esc(q.options[a.choice].title)}</p>` : !open && own ? `<p class="it-s">${esc(a.comment.trim())}</p>` : '') + `</div><span class="st${done ? ' ok' : own ? ' own' : ''}">${done || own ? I('check') : ''}</span>`;
    if (open) {
      h += '<div class="body">' + (q.text ? `<p class="qq">${esc(q.text)}</p>` : '') + '<div class="ops">' + q.options.map((o, k) => {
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
  /* пункт сделанного карточкой: номер, название, в открытой — пояснение агента и «Дальше» к следующему пункту */
  function seeHtml(c, i) {
    const on = cur && cur.kind === 'c' && cur.id === i, seen = seenC(i), next = S.brief.changes[i + 1];
    /* поле комментария: открывается значком справа от «Дальше»; с текстом оно видно и без значка, а у закрытой карточки текст стоит строкой под названием */
    const note = itemNote(i), said = !!note.trim(), field = on && (said || (live() && cmAt === i));
    let h = `<article class="it see${on ? ' cur' : seen ? ' ok' : live() ? ' todo' : ''}" data-act="go" data-kind="c" data-id="${i}"><span class="mk q">${i + 1}</span><div><h3 class="it-t">${esc(c.title)}</h3>` +
      (!on && said ? `<p class="it-s own">${I('pin')}${esc(note.trim())}</p>` : '') + `</div><span class="st${seen && !on ? ' ok' : ''}">${seen && !on ? I('check') : ''}</span>`;
    if (on) {
      h += '<div class="body">' + (c.note ? `<p class="qq">${esc(c.note)}</p>` : '') +
        (field ? `<textarea class="fld" rows="1" data-in="cc" data-id="c${i + 1}" placeholder="${t('ph_see')}" aria-label="${t('see_comment')}"${live() ? '' : ' readonly'}>${esc(note)}</textarea>` : '') + '<div class="see-nav">' +
        (next ? `<button type="button" class="nx" data-act="see-next">${t('see_next')}${I('fwd')}</button><small>${esc(next.title)}</small>` : `<small>${t('see_last')}</small>`) +
        (live() ? `<span class="grow"></span><button type="button" class="eye cm" data-act="see-cm" aria-pressed="${!!field}" aria-label="${t('see_comment')}" data-tip="${t('see_comment')}">${I('pin')}</button>` : '') + '</div></div>';
    }
    return h + '</article>';
  }
  function noteHtml(n) {
    const on = cur && cur.kind === 'n' && cur.id === n.id, icon = { pin: 'pin', area: 'area', text: 'text' }[n.kind];
    const head = n.kind === 'text' ? n.after : n.comment || (n.kind === 'area' ? t('area') : n.quote);
    const sub = n.kind === 'text' ? t('was', { text: n.before }) : n.kind === 'area' ? t('area_size', { w: n.box.w, h: n.box.h }) : n.quote;
    const where = n.kind === 'text' ? t('text_edit') : n.kind === 'area' ? t('area_size', { w: n.box.w, h: n.box.h }) : n.quote || t('element');
    let h = `<article class="it${on ? ' cur note' : ''}" data-act="go" data-kind="n" data-id="${esc(n.id)}"><span class="mk n">${n.n}</span><div>` +
      (on ? `<p class="it-s where">${I(icon)}${esc(where)}</p>` : `<h3 class="it-t">${esc(head)}</h3><p class="it-s">${I(icon)}${esc(sub)}</p>`) + '</div>' +
      (on && mine(n) ? `<button type="button" class="ib sm" data-act="del" data-id="${esc(n.id)}" aria-label="${t('note_delete', { n: n.n })}" data-tip="${t('delete')}">${I('trash')}</button>` : '<span class="st"></span>');
    if (on) {
      h += '<div class="body">' + (n.kind === 'text' ? `<p class="diff"><del>${esc(n.before)}</del> <ins>${esc(n.after)}</ins></p>` : '') +
        (mine(n) || n.comment ? `<textarea class="fld bare" rows="1" data-in="nc" data-id="${esc(n.id)}" placeholder="${n.kind === 'text' ? t('ph_text_note') : t('comment')}" aria-label="${t('note_n', { n: n.n })}"${mine(n) ? '' : ' readonly'}>${esc(n.comment || '')}</textarea>` : '') + '</div>';
    }
    return h + '</article>';
  }
  const REPLY = { done: ['done', 'reply_done'], partly: ['back', 'reply_partly'], declined: ['back', 'reply_declined'], question: ['q', 'reply_question'] };
  function replyHtml(r, i) {
    const on = cur && cur.kind === 'r' && cur.id === i, old = oldNote(r.to) || {}, kind = REPLY[r.state] || REPLY.done, back = (D.reopened[r.to] || '').trim(), open = on && (reopening === r.to || back);
    const mine = old.kind === 'text' ? `«${old.before}» → «${old.after}»` : old.comment || r.title || r.to;
    let h = `<article class="it${on ? ' cur' : ''}" data-act="go" data-kind="r" data-id="${i}">${old.item ? `<span class="mk q old">${old.item}</span>` : `<span class="mk n old">${old.n || ''}</span>`}<div><h3 class="it-t">${esc(mine)}</h3>` +
      (on ? '' : `<p class="it-s">${I(kind[0])}${esc(t(kind[1]))}${r.text ? ': ' + esc(r.text) : ''}</p>`) + `</div><span class="st${back ? ' own' : r.state === 'done' ? ' ok' : ''}">${I(back ? (r.state === 'question' ? 'pin' : 'back') : r.state === 'done' ? 'check' : 'q')}</span>`;
    if (on) {
      h += `<div class="body"><div class="reply${kind[0] === 'done' ? '' : ' back'}">${I(kind[0])}<span><b>${esc(t(kind[1]))}.</b> ${esc(r.text || '')}</span></div>` +
        (open ? `<textarea class="fld" rows="1" data-in="rc" data-id="${esc(r.to)}" placeholder="${r.state === 'question' ? t('reply_to_agent') : t('what_else')}" aria-label="${r.state === 'question' ? t('reply_to_agent') : t('send_back')}"${live() ? '' : ' readonly'}>${esc(D.reopened[r.to] || '')}</textarea>`
          : live() ? `<div class="acts"><button type="button" class="link quiet" data-act="reopen" data-id="${esc(r.to)}">${r.state === 'question' ? t('reply') : t('send_back')}</button></div>` : '') + '</div>';
    }
    return h + '</article>';
  }
  /* экран макета: три вида устройства и список моделей; стоит в шапке панели справа */
  function deviceHtml() {
    const d = device();
    return `<div class="dv"><div class="tools" role="group" aria-label="${t('screen')}"><span class="thumb"></span>` + Object.keys(GROUPS).map(g =>
      `<button type="button" data-act="group" data-group="${g}" aria-pressed="${d.group === g}" aria-label="${GROUPS[g]}" data-tip="${GROUPS[g]}">${I(g)}</button>`).join('') + '</div>' +
      `<button type="button" class="size" data-act="devices" aria-haspopup="menu" aria-expanded="false" aria-label="${t('screen_size')}">${I('chev')}</button></div>`;
  }
  // итог отправки: короткая подпись у выбора, полное название в подсказке стрелки, значок на стрелке
  const VERDICT_ICON = { changes: 'send', approve: 'check', reject: 'back' };
  function footHtml() {
    /* ревью закрыто агентом: вместо «Агент работает» — итог и подсказка, что вкладка больше не нужна */
    if (gone === 'closed') return `<footer class="pf"><div class="work"><div class="work-h">${I('done')}${S.status === 'approved' ? t('accepted_at', { time: hhmm((S.sent || {}).sentAt) }) : t('closed_head')}</div><small>${t('closed_sub')}</small></div></footer>`;
    const lost = gone === 'lost' ? `<div class="work lost"><div class="work-h">${I('warn')}${t('lost_head')}</div><small>${t('lost_sub')}</small></div>` : '';
    if (lost && after()) return `<footer class="pf">${lost}</footer>`;
    /* агент закончил или человек принял: кольцо не крутится, но поле остаётся, можно дописать, и ревью снова уйдёт агенту */
    if (S.status === 'approved' || (S.status === 'working' && S.finished)) {
      return `<footer class="pf wk"><div class="work fin"><div class="work-h">${I('done')}${S.status === 'approved' ? t('accepted_at', { time: hhmm((S.sent || {}).sentAt) }) : t('agent_done')}</div><small>${t('done_sub')}</small></div>` +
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
    const v = D.verdict || 'changes', label = t('v_' + v);
    return `<footer class="pf">${lost}<div class="cmp"><textarea class="fld bare" rows="1" data-in="overall" placeholder="${t('ph_overall')}" aria-label="${t('overall_comment')}">${esc(D.overall)}</textarea>` +
      `<div class="row"><span class="stat"></span><span class="saved" role="status"></span><span class="grow"></span>` +
      `<button type="button" class="vsel" data-act="verdict" aria-haspopup="menu" aria-expanded="false" aria-label="${t('other_verdict')}">${t('vs_' + v)}${I('chev')}</button>` +
      `<button type="button" class="arr" data-act="send" data-v="${v}" aria-label="${label}" data-tip="${label}" data-key="⌘↵">${I(VERDICT_ICON[v])}</button></div></div></footer>`;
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
    /* Блок «что сделано». В круге с вопросами он свёрнут: две строки пояснения и кнопка «Показать N изменений»; раскрытость помнится на этот круг.
       В раскрытом у пункта с экраном кнопка-глаз, как у вариантов вопроса. В круге без вопросов пункты уходят в карточки «Посмотрите», здесь остаётся пояснение целиком */
    const look = lookMode(), folded = !look && b.changes.length > 0 && UI.agentOpen !== S.id + ':' + S.round, doneN = b.changes.filter(c => c.state === 'done').length;
    const fold = !look && b.changes.length > 0, headIn = `<span class="glyph">${I('spark')}</span><b>${esc(S.agent || t('agent'))}</b>` +
      `<span>${t('done_head')}${S.round > 1 ? t('done_round', { n: S.round }) : ''}</span><span class="grow"></span>` + (b.changes.length ? `<span class="n" aria-label="${t('done_of', { done: doneN, all: b.changes.length })}">${doneN}/${b.changes.length}</span>` : '');
    h += `<section class="agent${folded ? ' folded' : ''}">` + (fold ? `<button type="button" class="agent-h" data-act="agent" aria-expanded="${!folded}" data-tip="${folded ? t('show_done') : t('fold')}">${headIn}${I('chev')}</button>` : `<div class="agent-h">${headIn}</div>`) +
      (b.summary ? `<p${folded ? ' class="one"' : ''}>${esc(b.summary)}</p>` : '') +
      (folded ? `<button type="button" class="show-done" data-act="agent">${I('eye')}${tn('show_changes', b.changes.length)}</button>` : '') +
      (fold && !folded ? '<ul class="steps">' + b.changes.map((c, i) => {
        const can = canShow(c), on = cur && cur.kind === 'c' && cur.id === i;
        const inner = esc(c.title) + (c.note ? `<small>${esc(c.note)}</small>` : '');
        return `<li class="${c.state === 'done' ? 'done' : ''}"><span class="dot"></span>` + (can ? `<button type="button" class="step" data-act="go" data-kind="c" data-id="${i}" aria-current="${!!on}">${inner}</button>` +
          `<button type="button" class="eye" data-act="go" data-kind="c" data-id="${i}" aria-pressed="${!!on}" aria-label="${t('show_in_mockup_x', { title: esc(c.title) })}" data-tip="${t('show_in_mockup')}">${I('eye')}</button>` : `<div class="step">${inner}</div>`) + '</li>';
      }).join('') + '</ul>' : '') + '</section>';
    if (b.replies.length) h += `<h2 class="gh">${t('your_edits', { n: S.round - 1 })}<span class="n">${b.replies.length}</span></h2>` + b.replies.map(replyHtml).join('');
    if (look) h += `<h2 class="gh qh">${t('see_head')}<span class="meter"></span></h2>` + b.changes.map(seeHtml).join('');
    if (Q().length) {
      const all = Q(), left = all.filter(q => !answered(q)).length, many = all.length > MANY;
      if (!many || !left) onlyLeft = false;
      /* одна строка: счёт с полосой и переключатель «Без ответа» */
      h += `<h2 class="gh qh">${t('questions')}<span class="meter"></span><span class="grow"></span>` +
        (many && left ? `<button type="button" class="sw" role="switch" data-act="left" aria-checked="${onlyLeft}" data-tip="${t('only_left_tip')}"><span>${t('only_left')}</span><span class="n">${left}</span><i></i></button>` : '') + '</h2>';
      let group = null;
      for (const [q, i] of shownQ()) {
        const g = q.group || null;
        if (g && g !== group) { const mine = all.filter(x => x.group === g); h += `<h3 class="sub"><span>${esc(g)}</span><i></i><span class="n">${mine.filter(answered).length}/${mine.length}</span></h3>`; }
        group = g; h += qHtml(q, i);
      }
    }
    h += `<h2 class="gh">${t('comments')}<span class="n">${D.notes.length || ''}</span></h2>` + (D.notes.length ? D.notes.map(noteHtml).join('')
      : canMark() ? `<p class="empty">${t('empty_mark')}</p>` : `<p class="empty">${t('empty_none')}</p>`);
    panel.innerHTML = h + '</div>' + footHtml();
    panel.querySelector('.list').scrollTop = top;
    const wk = panel.querySelector('.steps.wk'); if (wk) { wk.scrollTop = wkTop === null ? wk.scrollHeight : wkTop; wk.classList.toggle('cut', wk.scrollTop > 0); }
    panel.querySelectorAll('textarea').forEach(fit);
    const head = panel.querySelector('.title'); if (head && head.scrollHeight > head.clientHeight + 1) head.dataset.tip = title();
    if (keep) { const el = panel.querySelector(`[data-in="${keep.k}"]` + (keep.id ? `[data-id="${CSS.escape(keep.id)}"]` : '')); if (el) { el.focus({ preventScroll: true }); try { el.setSelectionRange(keep.s, keep.e); } catch { /* не поле */ } } }
    rail.innerHTML = `<button type="button" class="grip" aria-label="${t('grip')}" data-tip="${t('grip_tip')}">${I('grip')}</button><button type="button" class="ib" data-act="fold" aria-label="${t('open_panel')}" data-tip="${t('open_panel')}" data-key="\\">${I(UI.side === 'right' ? 'foldl' : 'foldr')}</button><hr>` + toolsHtml() + framesHtml() +
      `<hr><span class="cnt" aria-label="${t('answered_label')}"><span data-n="q"></span></span><span class="cnt me" aria-label="${t('comments')}">${I('pin')}<span data-n="n"></span></span>` +
      (S && live() ? (v => `<hr><button type="button" class="arr" data-act="send" data-v="${v}" aria-label="${t('v_' + v)}" data-tip="${t('v_' + v)}" data-key="⌘↵">${I(VERDICT_ICON[v])}</button>`)(D.verdict || 'changes') : '');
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
    /* полоса у заголовка списка: отвеченные вопросы, а в круге без вопросов — просмотренные пункты сделанного */
    const look = lookMode(), mAll = look ? S.brief.changes.length : all, mDone = look ? S.brief.changes.filter((_, i) => seenC(i)).length : done;
    const meter = panel.querySelector('.meter');
    if (meter) {
      meter.innerHTML = !mAll ? '' : `<span class="bar" aria-hidden="true"><i></i></span><span class="${mDone === mAll ? 'ok' : ''}" aria-label="${t(look ? 'seen_of' : 'answered_of', { done: mDone, all: mAll })}">${mDone}/${mAll}</span>`;
      const fill = meter.querySelector('.bar i'); if (fill) fill.style.width = Math.round(mDone / mAll * 100) + '%';
    }
    const stat = panel.querySelector('.stat');
    if (stat) {
      const back = Object.values(D.reopened).filter(t => (t || '').trim()).length;
      const said = notes + itemNotesN();
      stat.innerHTML = [said ? tn('comments_n', said) : '', back ? tn('backs_n', back) : ''].filter(Boolean).join(', ');
    }
    for (const arr of document.querySelectorAll('.panel .arr[data-act="send"], .rail .arr[data-act="send"]')) arr.classList.toggle('wait', done < all && (D.verdict || 'changes') === 'changes');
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
      if (b.classList.contains('it') && b.classList.contains('cur')) { if (e.target.closest('.body')) return; return collapse(); }
      if (b.classList.contains('open') && e.target.closest('.body')) return;
      return go(b.dataset.kind, b.dataset.kind === 'c' || b.dataset.kind === 'r' ? +id : id); }
    if (k === 'opt') { const q = Q().find(x => x.id === b.dataset.q); return answer(q, +b.dataset.i); }
    if (k === 'peek') { const q = Q().find(x => x.id === b.dataset.q); preview = q.options[+b.dataset.i].view; show(preview); dirty = true; return draw(); }
    if (k === 'accept-send') { for (const q of Q()) if (!answered(q)) D.answers[q.id] = Object.assign(D.answers[q.id] || { comment: '' }, { choice: recOf(q), label: q.options[recOf(q)].title }); D.verdict = 'changes'; changed(); closeMenu(); draw(); return send(); }
    if (k === 'agent') { const key = S.id + ':' + S.round; UI.agentOpen = UI.agentOpen === key ? '' : key; keepUI(); draw(); return panel.querySelector('.agent-h')?.focus({ preventScroll: true }); }
    if (k === 'see-cm') { if (!cur || cur.kind !== 'c') return; cmAt = cmAt === cur.id && !itemNote(cur.id).trim() ? -1 : cur.id; draw(); return panel.querySelector('[data-in="cc"]')?.focus(); }
    if (k === 'see-next') { const n = cur && cur.kind === 'c' ? cur.id + 1 : 0; return S.brief.changes[n] ? go('c', n) : null; }
    if (k === 'left') { onlyLeft = !onlyLeft; draw(); return panel.querySelector('.sw')?.focus({ preventScroll: true }); }
    if (k === 'del') return removeNote(id);
    if (k === 'reopen') { reopening = id; draw(); return panel.querySelector('[data-in="rc"]')?.focus(); }
    if (k === 'tool') return setTool(b.dataset.tool === tool && tool !== 'look' ? 'look' : b.dataset.tool);
    if (k === 'fold') { UI.open = !UI.open; keepUI(); draw(); return (UI.open ? panel : rail).querySelector('[data-act="fold"]')?.focus(); }
    if (k === 'frames') { UI.frames = !UI.frames; keepUI(); dirty = true; return draw(); }
    if (k === 'group') { UI.device = UI.last[b.dataset.group] || DEVICES.find(d => d.group === b.dataset.group).id; keepUI(); draw(); return toast(t('screen_toast', { screen: deviceText() })); }
    if (k === 'menu') return menu(b, viewMenu());
    if (k === 'devices') return menu(b, deviceMenu());
    if (k === 'verdict') return menu(b, [['changes', 'send'], ['approve', 'done'], ['reject', 'back']].map(([v, ic]) =>
      `<button type="button" class="mi" role="menuitemradio" aria-checked="${(D.verdict || 'changes') === v}" data-act="set-verdict" data-v="${v}">${I(ic)}${t('v_' + v)}${I('check', 'check')}</button>`).join('') + (leftN() ? `<hr><button type="button" class="mi" role="menuitem" data-act="accept-send" data-tip="${t('accept_rec_tip')}">${I('spark')}${t('accept_rec')}<small>${leftN()}</small></button>` : ''));
    if (k === 'send') return send(false, b);
    if (k === 'left-send') { closeMenu(); return send(true); }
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
    if (k === 'xt') { X.text = t.value; keepX(); return drawExtra(); }
    if (k === 'qc' && !live()) { (X.answers[t.dataset.id] || (X.answers[t.dataset.id] = { choice: null, label: null, comment: '' })).comment = t.value; keepX(); drawFacts(); return drawExtra(); }
    if (k === 'overall') D.overall = t.value;
    if (k === 'qc') (D.answers[t.dataset.id] || (D.answers[t.dataset.id] = { choice: null, label: null, comment: '' })).comment = t.value;
    if (k === 'nc') { const n = D.notes.find(x => x.id === t.dataset.id); if (n && mine(n)) n.comment = t.value; }
    if (k === 'rc') D.reopened[t.dataset.id] = t.value;
    if (k === 'cc') {
      const i = +t.dataset.id.slice(1) - 1, c = S.brief.changes[i], box = D.changeNotes || (D.changeNotes = {});
      if (c && t.value.trim()) box[t.dataset.id] = { item: i + 1, title: c.title, view: c.view || '', comment: t.value }; else delete box[t.dataset.id];
    }
    changed();
  });

  /* ---------- меню ---------- */
  let menuFor = null;
  /* плюсы и минусы у вариантов: настройка человека на все ревью, хранит сервер, агент её видит (PROS=off) */
  /* все вопросы сразу раскрыты с вариантами: тоже настройка человека на все ревью */
  const PREF_DEF = { pros: true, expand: false, updates: true };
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
  function closeMenu() { if (pop.hidden) return; if (menuFor === 'menu' && chk !== 'busy') chk = null; const wasAsk = pop.classList.contains('ask'); pop.classList.remove('ask'); pop.hidden = true; if (wasAsk) (UI.open ? panel : rail).querySelector('.arr[data-act="send"]')?.focus(); const b = document.querySelector(`[data-act="${menuFor}"][aria-expanded="true"]`); if (b) { b.setAttribute('aria-expanded', 'false'); b.focus(); } menuFor = null; }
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
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !composer.contains(t)) { e.preventDefault(); return S && after() ? sendExtra() : send(); }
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
  let sending = false, carried = false;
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
  function send(force, anchor) {
    if (!S || !live() || sending) return;
    const v = D.verdict || 'changes', n = leftN();
    if (v === 'changes' && n && !force) return askLeft(anchor && anchor.matches && anchor.matches('.arr') ? anchor : null, n);
    if (v === 'reject' && !D.overall.trim()) { toast(t('reject_need')); return panel.querySelector('[data-in="overall"]')?.focus(); }
    sending = true; clearTimeout(saveT);
    fetch(API + 'submit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({}, D, { verdict: v, device: deviceText() })) })
      .then(r => r.json().then(data => { if (!r.ok) throw new Error(data.error || t('server_refused')); return data; }))
      .then(() => { try { localStorage.removeItem(draftKey()); } catch { /* пусто */ } setTool('look'); return load(); })
      .then(() => toast(v === 'approve' ? t('accepted') : t('sent_to_agent')), error => toast(t('not_sent', { error: error.message })))
      .finally(() => { sending = false; });
  }
  function sendExtra() {
    if (!S || !after() || gone || sending) return;
    const answers = {}; for (const q of Q()) if (canAdd(q) && has(X.answers[q.id])) answers[q.id] = X.answers[q.id];
    const notes = D.notes.filter(n => n.add).map(n => { const c = Object.assign({}, n); delete c.add; return c; });
    if (!Object.keys(answers).length && !notes.length && !X.text.trim()) return toast(t('nothing_extra'));
    sending = true; setTool('look');
    fetch(API + 'extra', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ answers, notes, text: X.text }) })
      .then(r => r.json().then(data => { if (!r.ok) throw new Error(data.error || t('server_refused')); return data; }))
      .then(() => { X = { answers: {}, notes: [], text: '' }; try { localStorage.removeItem(extraKey()); } catch { /* пусто */ } return load(); })
      .then(() => toast(t('extra_sent')), error => toast(t('extra_failed', { error: error.message })))
      .finally(() => { sending = false; });
  }
  function load() {
    return fetch(API + 'state').then(r => r.json()).then(state => {
      const fresh = !S || S.round !== state.round;
      S = state;
      const lang = pickLang(state.lang || navigator.language); LOCALE = state.lang || navigator.language;
      if (lang !== LANG) { LANG = lang; staticText(); }
      if (fresh) X = Object.assign({ answers: {}, notes: [], text: '' }, after() ? read(extraKey()) : null);
      if (!live()) { D = Object.assign(blank(), state.sent || {}); if (after()) { const sentIds = new Set(D.notes.map(n => n.id)); D.notes = [...D.notes, ...X.notes.filter(n => !sentIds.has(n.id))]; } }
      else if (fresh) {
        D = Object.assign(blank(), state.draft || read(draftKey())); cur = null;
        /* недосланное из прошлого круга не теряется: комментарии и текст переезжают в новый черновик */
        const key = `frontkick-extra:${state.id}:${state.round - 1}`, old = state.round > 1 ? read(key) : {}, ids = new Set(D.notes.map(n => n.id));
        const carry = (old.notes || []).filter(n => !ids.has(n.id)).map(n => { const c = Object.assign({}, n); delete c.add; return c; });
        if (carry.length || (old.text || '').trim()) {
          D.notes.push(...carry); if ((old.text || '').trim()) D.overall = [D.overall, old.text.trim()].filter(Boolean).join('\n');
          try { localStorage.removeItem(key); } catch { /* пусто */ }
          carried = true;
        }
      }
      if (fresh) {
        const first = Q().find(q => !answered(q)); if (first && !S.brief.replies.length) cur = { kind: 'q', id: first.id };
        /* круг без вопросов: смотреть надо сделанное, поэтому раскрыта первая карточка «Посмотрите» и открыт её экран,
           а не прежняя страница; ответы агента на прошлые правки стоят в списке выше */
        const ci = live() && lookMode() ? S.brief.changes.findIndex(canShow) : -1;
        if (ci >= 0) { cur = { kind: 'c', id: ci }; markSeen(ci); }
        const start = norm((first && cur && viewOf('q', first)) || (ci >= 0 && S.brief.changes[ci].view) || S.entry);
        if (loc() !== start || frame.src === '') { scrollAfterLoad = true; frame.src = '/' + start; } else fwin().location.reload();
      }
      draw();
      if (carried) { carried = false; changed(); toast(t('carried'), 5000); }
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
  const API_LEVEL = 2;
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
      if (m.closed) { gone = 'closed'; clearTimeout(lostT); lostT = 0; es.close(); closeMenu(); if (tool !== 'look') setTool('look'); return draw(); }
      if (gone === 'lost') back();
      if (updating) return;
      /* сервер перезапустился новой версией (обновление навыка): вкладка перезагружается и после этого скажет, до какой версии обновилась */
      if (m.version && S.version && m.version !== S.version) { try { sessionStorage.setItem('frontkick-updated', m.version); sessionStorage.setItem('frontkick-updated-from', S.version); } catch { /* без сообщения */ } stale = true; return refresh(); }
      if (m.build && S.build && m.build !== S.build) { stale = true; return refresh(); }
      if (JSON.stringify(m.update || null) !== JSON.stringify(S.update || null)) { S.update = m.update || null; draw(); if (!pop.hidden && menuFor === 'menu') viewMenuAt(); }
      if (m.round !== S.round) return load().then(() => toast(t('round_back', { n: S.round })));
      if ((m.rev || 0) !== (S.rev || 0)) return load().then(() => toast(t('round_amended'), 4000));
      if (m.status !== S.status || m.delivered !== S.delivered || !!m.finished !== !!S.finished || m.progress.length !== S.progress.length) { S.status = m.status; S.delivered = m.delivered; S.finished = !!m.finished; S.progress = m.progress; draw(); }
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
