// Shared by the browser and the server. Choice indexes are local to a revision.
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const filled = a => a && (a.choice != null || a.comment?.trim());
const optionKey = o => o.id ? 'id:' + o.id : o.view ? 'view:' + o.view : 'title:' + o.title;

export function validateChoices(brief, draft) {
  return Object.entries(draft.answers || {}).every(([id, a]) => {
    const q = brief.questions.find(x => x.id === id);
    if (!q) return !filled(a);
    if (a?.choice == null) return true;
    const o = q.options[a.choice];
    return Number.isInteger(a.choice) && o && (!a.label || o.title === a.label);
  });
}

export function hasExplanation(d) {
  return !!(d.overall?.trim() || Object.values(d.files || {}).some(list => list?.length) || d.notes?.some(n => n.comment?.trim() || n.ink?.length || n.marks?.length || (n.kind === 'text' && n.before !== n.after)) ||
    Object.values(d.reopened || {}).some(x => x?.trim()) ||
    Object.values(d.changeNotes || {}).some(x => x?.comment?.trim()) ||
    Object.values(d.answers || {}).some(a => a?.comment?.trim()));
}

export function hasFeedback(d) {
  return hasExplanation(d) || !!d.notes?.length || Object.values(d.answers || {}).some(filled);
}

// Explicitly sending skipped questions delegates the remaining choices.
export function outcomeIssue(brief, draft, verdict) {
  if (verdict === 'reject') return hasExplanation(draft) ? null : 'reject_need';
  if (verdict === 'changes') return hasFeedback(draft) || brief.questions.length ? null : 'changes_need';
  return verdict === 'approve' ? null : 'bad_verdict';
}

export function checkApproval(brief, d) {
  if (brief.questions.length || hasFeedback(d)) return false;
  return d.acceptAll === true || ['changes', 'replies'].every(k => brief[k].every((_, i) => d.seen?.includes(k[0] + i)));
}

export function reconcile(draft, before, after) {
  const d = { ...draft, answers: {}, lost: {}, seen: [], changeNotes: {}, reopened: {} };
  /* Files follow the field they belong to. A field that is gone hands them to the overall comment. */
  const files = {}, put = (key, list) => { if (list?.length) files[key] = [...(files[key] || []), ...list]; };
  for (const [key, list] of Object.entries(draft.files || {})) {
    if (/^[cr]:/.test(key)) continue;
    put(!key.startsWith('q:') || after.questions.some(q => 'q:' + q.id === key) ? key : 'overall', list);
  }
  for (const q of after.questions) {
    const answer = draft.answers?.[q.id];
    if (!answer) continue;
    const a = d.answers[q.id] = { ...answer };
    if (a.choice == null) continue;
    const old = before.questions.find(x => x.id === q.id)?.options[a.choice];
    const matches = q.options.filter(o => old && optionKey(o) === optionKey(old));
    const option = matches.length === 1 ? matches[0] : null;
    a.choice = option ? q.options.indexOf(option) : null;
    a.label = option?.title ?? null;
  }
  for (const [k, key] of [['c', 'changes'], ['r', 'replies']]) {
    const identify = x => k === 'r' ? x.to : x.id || JSON.stringify([x.view, x.title]);
    before[key].forEach((item, i) => {
      const j = after[key].findIndex(x => k === 'r' ? replyIds(x).includes(item.to) : identify(x) === identify(item));
      const note = k === 'r' ? draft.reopened?.[item.to] : draft.changeNotes?.['c' + (i + 1)];
      const attached = draft.files?.[k === 'r' ? 'r:' + item.to : 'c:c' + (i + 1)];
      put(j === -1 ? 'overall' : k === 'r' ? 'r:' + after[key][j].to : 'c:c' + (j + 1), attached);
      if (j === -1) {
        if (typeof note === 'string' ? note.trim() : note?.comment?.trim()) d.overall = [d.overall, (item.title || item.to) + ': ' + (typeof note === 'string' ? note : note.comment)].filter(Boolean).join('\n');
        return;
      }
      if (draft.seen?.includes(k + i) && equal(item, after[key][j])) d.seen.push(k + j);
      if (!note) return;
      if (k === 'r') {
        const to = after[key][j].to;
        d.reopened[to] = [d.reopened[to], note].filter(Boolean).join('\n');
      }
      else d.changeNotes['c' + (j + 1)] = { ...note, item: j + 1, title: after[key][j].title, view: after[key][j].view || '' };
    });
  }
  if (draft.files) d.files = files;
  return d;
}

// Three-way merge after a version conflict. Independent edits commute. Two
// different edits of the same field require an explicit choice in the panel.
export function mergeDraft(base, local, remote, preferRemote = false) {
  const conflicts = [];
  function merge(b, l, r, key) {
    if (equal(l, b)) return r;
    if (equal(r, b) || equal(l, r)) return l;
    if ([l, r].every(x => x && typeof x === 'object' && !Array.isArray(x))) {
      return Object.fromEntries([...new Set([...Object.keys(l), ...Object.keys(r)])]
        .map(k => [k, merge(b?.[k], l[k], r[k], key + '.' + k)]).filter(([,v]) => v !== undefined));
    }
    conflicts.push(key);
    return preferRemote ? r : l;
  }
  const d = {};
  for (const key of ['answers','changeNotes','reopened','overall','text','verdict','lost']) {
    if (key in local || key in remote) d[key] = merge(base[key], local[key], remote[key], key);
  }
  // Files added to one field in two tabs are all kept, removed ones stay removed.
  if (local.files || remote.files) {
    d.files = {};
    for (const key of new Set([...Object.keys(local.files || {}), ...Object.keys(remote.files || {})])) {
      const of = x => x.files?.[key] || [], has = (x, f) => of(x).some(y => y.file === f.file);
      const list = [...of(remote).filter(f => has(local, f) || !has(base, f)), ...of(local).filter(f => !has(remote, f) && !has(base, f))];
      if (list.length) d.files[key] = list;
    }
  }
  if (local.seen) d.seen = [...new Set([...(remote.seen || []), ...local.seen])];
  const byId = x => Object.fromEntries((x.notes || []).map(n => [n.uid || n.id, n]));
  const notes = merge(byId(base), byId(local), byId(remote), 'notes');
  const used = new Set();
  let next = Math.max(0, ...Object.values(notes).map(n => n.n));
  d.notes = Object.values(notes).map(n => {
    if (used.has(n.id)) n = { ...n, n: ++next, id: 'n' + next };
    used.add(n.id);
    return n;
  });
  return { draft: d, conflicts };
}

// A reply has one stable key for edits and can cover several original remarks.
export const replyIds = reply => [reply.to, ...(Array.isArray(reply.also) ? reply.also : [])];

export function checkResults(brief, entry = '/') {
  const errors = [], warnings = [], sources = new Set(), results = new Map(), prior = [];
  const words = s => (s || '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  const normalized = s => words(s).join(' ');
  for (const kind of ['replies','changes']) {
    for (const [index,item] of (brief[kind] || []).entries()) {
      const label = kind + '[' + index + ']';
      if (kind === 'replies') {
        if (item.also != null && !Array.isArray(item.also)) errors.push(label + ': "also" must be an array of related comment IDs.');
        for (const id of replyIds(item)) {
          if (typeof id !== 'string' || !id.trim()) errors.push(label + ': expected a comment ID.');
          else if (sources.has(id)) errors.push(label + ': repeated comment ' + id + '. Answer once and combine related remarks with "also".');
          sources.add(id);
        }
      }
      const key = normalized(String(item.resultId || ''));
      if (key && results.has(key)) errors.push(label + ' repeats the result of ' + results.get(key) + '. Keep one check per outcome, preferring the reply.');
      if (key) results.set(key, label);
      let view = item.view || entry || '/';
      try { view = new URL(view, 'http://localhost/').href; } catch { /* checked separately */ }
      const areas = [].concat(item.areas || []).map(x => JSON.stringify(x)).sort();
      const text = normalized(kind === 'replies' ? item.text : [item.title,item.note].join(' '));
      const terms = new Set(words(text));
      for (const old of prior) {
        if (view !== old.view || (key && key === old.key)) continue;
        const samePlace = areas.length && equal(areas, old.areas);
        const overlap = [...terms].filter(x => old.terms.has(x)).length;
        const similar = overlap >= 4 && overlap >= Math.min(terms.size,old.terms.size) * 0.6;
        const message = old.label + ' and ' + label + ': possible duplicate. Keep the reply instead of repeating it in changes. Group related comments with "also".';
        if (text && text === old.text && equal(areas,old.areas)) errors.push(message);
        else if (key && old.key) continue; // author explicitly distinguished the outcomes
        else if (samePlace && (similar || kind !== old.kind)) errors.push(message + ' For independent checks on the same target, give each a distinct resultId.');
        else if (similar || samePlace) warnings.push(message + ' Check whether these need separate approval.');
      }
      prior.push({label,kind,key,areas,view,text,terms});
    }
  }
  return { errors, warnings };
}
