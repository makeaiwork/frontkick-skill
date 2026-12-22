import test from 'node:test';
import assert from 'node:assert/strict';
import { outcomeIssue, checkResults, replyIds, checkApproval, validateChoices, reconcile, mergeDraft } from '../app/review.mjs';

const options = [{ title: 'Alpha', view: 'a.html' }, { title: 'Beta', view: 'b.html' }];
const brief = { questions: [{id:'test',options}], changes:[], replies:[] };
const d = { answers:{test:{choice:1,label:'Beta',comment:'note'}} };
const amend = options => reconcile(d, brief, { ...brief, questions:[{id:'test',options}] });

test('option follows its identity after amend, even when recommendation moves', () => {
  const flipped = [...options].reverse();
  const after = {...brief, questions:[{id:'test',options:flipped}]};
  assert.equal(validateChoices(after, d), false);
  assert.equal(validateChoices(after, amend(flipped)), true);
  assert.deepEqual(amend(flipped).answers.test,{ choice:0, label:'Beta', comment:'note' });
  assert.deepEqual(amend([options[0]]).answers.test,{choice:null,label:null,comment:'note'});
});

test('amend remaps checks and comments when the checklist is reordered', () => {
  const a = {title:'First'}, b = {title:'Second'};
  const r = reconcile({ seen:['c0'], changeNotes:{ c2:{comment:'edit',title:'Second'} } },
    {...brief,changes:[a,b]}, {...brief,changes:[b,a]});
  assert.deepEqual(r.seen,['c1']);
  assert.equal(r.changeNotes.c1.comment,'edit');
  assert.equal(r.changeNotes.c1.item,1);
});

test('unfinished checklist requires explicit acceptance, comments and questions prevent it', () => {
  const round = { ...brief, questions:[], changes:[{}], replies:[{}] };
  assert.equal(checkApproval(round,{seen:['c0']}),false);
  assert.equal(checkApproval(round,{acceptAll:true}),true);
  assert.equal(checkApproval(round,{seen:['c0','r0']}),true);
  assert.equal(checkApproval(brief,{acceptAll:true}),false);
  for (const extra of [d,{notes:[{}]}, {overall:'change'}, {changeNotes:{c1:{comment:'change'}}}, {reopened:{n1:'change'}}])
    assert.equal(checkApproval(round,{acceptAll:true,...extra}), false);
});

test('simultaneous notes keep unique numbers, independent answers and checks', () => {
  const base = { notes:[], seen:[], answers:{} };
  const n = { n:1,id:'n1' };
  const local = { ...d, notes:[{...n,uid:'a'}],seen:['c0'] };
  const other = { answers:{other:{comment:'hello'}}, notes:[{...n,uid:'b'}],seen:['c1'] };
  const {draft,conflicts} = mergeDraft(base,local,other);
  assert.deepEqual(conflicts,[]);
  assert.deepEqual(draft.notes.map(n => n.id),['n1','n2']);
  assert.deepEqual(draft.answers,{...d.answers,...other.answers});
  assert.deepEqual(draft.seen.sort(),['c0','c1']);
  const deleted = mergeDraft(draft,{...draft,notes:[]},draft);
  assert.deepEqual(deleted.draft.notes,[]);
});

test('a concurrent edit to the same field requires a choice', () => {
  const args = [{overall:''},{overall:'A'},{overall:'B'}];
  assert.deepEqual(mergeDraft(...args).conflicts,['overall']);
  assert.equal(mergeDraft(...args).draft.overall,'A');
  assert.equal(mergeDraft(...args,true).draft.overall,'B');
});

test('one result from several sources needs one OK and retains remarks on amend', () => {
  const b = { questions:[], changes:[], replies:[{to:'n4'},{to:'n6'}] };
  const joined = { ...b, replies:[{to:'n4',also:['n6']}] };
  assert.deepEqual(replyIds(joined.replies[0]), ['n4','n6']);
  const d = reconcile({seen:['r0'],reopened:{n4:'one',n6:'two'}}, b, joined);
  assert.deepEqual(d.reopened, {n4:'one\ntwo'});
  assert.deepEqual(d.seen, []);
  assert.equal(checkApproval(joined, {seen:['r0']}), true);
  assert.equal(checkApproval(joined, {...d,seen:['r0']}), false);
  assert.ok(checkResults({...joined, replies:[...joined.replies,{to:'n6'}]}).errors.length);
});

test('rejects duplicate checks for the profile example, permits independent checks', () => {
  const a = {to:'n3',view:'/profile',areas:['.card'],text:'Убрал. Под заголовком раздела теперь ничего нет, сразу идёт карточка.'};
  const b = {view:'profile',areas:['.card'],title:'Под заголовком «Профиль» ничего нет',note:'Сразу карточка «Моя подпись»'};
  const check = (x,y) => checkResults({replies:[x],changes:[y]});
  assert.equal(check(a,b).errors.length,1);
  assert.equal(check(a,{...b,areas:['.title']}).warnings.length,1);
  assert.equal(check(a,{...b,view:'/other'}).errors.length,0);
  assert.equal(check({...a,resultId:'remove-help'}, {...b,resultId:'remove-help'}).errors.length,1);
  assert.deepEqual(check({...a,resultId:'remove-help'}, {...b,resultId:'change-size',title:'Size',note:'Taller input'}),{errors:[],warnings:[]});
});

test('work and redo require actionable feedback and never imply approval', () => {
  const clean = {questions:[], changes:[], replies:[]};
  const empty = {overall:'  ', changeNotes:{c1:{comment:' '}}};
  assert.equal(outcomeIssue(clean, empty, 'changes'), 'changes_need');
  assert.equal(outcomeIssue(clean, empty, 'reject'), 'reject_need');
  assert.equal(outcomeIssue(clean, empty, 'something'), 'bad_verdict');
  assert.equal(outcomeIssue(brief, {}, 'changes'), null);
  const choice = {answers:{test:{choice:0}}};
  assert.equal(outcomeIssue(brief, choice, 'reject'), 'reject_need');
  for (const draft of [{overall:'New idea'}, {notes:[{kind:'area',comment:'Larger'}]},
    {notes:[{kind:'text',before:'a',after:'b'}]}, {reopened:{n1:'Try again'}},
    {changeNotes:{c1:{comment:'Different layout'}}}, {answers:{test:{comment:'Other'}}}]) {
    assert.equal(outcomeIssue(clean,draft,'reject'), null);
    assert.equal(outcomeIssue(clean,draft,'changes'), null);
    assert.equal(checkApproval(clean,{...draft,acceptAll:true}), false);
  }
});

test('attached files count as feedback, survive tabs and follow their field on amend', () => {
  const f = file => ({file, name:file}), clean = {questions:[], changes:[], replies:[]};
  assert.equal(outcomeIssue(clean, {files:{overall:[f('a')]}}, 'reject'), null);
  assert.equal(outcomeIssue(clean, {files:{}}, 'changes'), 'changes_need');
  assert.equal(checkApproval(clean, {acceptAll:true, files:{overall:[f('a')]}}), false);
  const base = {files:{overall:[f('a'),f('b')]}};
  const {draft,conflicts} = mergeDraft(base, {files:{overall:[f('a'),f('mine')]}}, {files:{overall:[f('a'),f('b'),f('theirs')], 'q:x':[f('q')]}});
  assert.deepEqual(conflicts, []);
  assert.deepEqual(draft.files.overall.map(x => x.file), ['a','theirs','mine']);
  assert.deepEqual(draft.files['q:x'], [f('q')]);
  const a = {title:'First'}, b = {title:'Second'}, gone = {title:'Gone'};
  const d = reconcile({files:{'c:c2':[f('second')],'c:c3':[f('gone')],'n:u1':[f('note')],'q:test':[f('q')],'q:old':[f('old')]}},
    {...brief,changes:[a,b,gone]}, {...brief,changes:[b,a]});
  assert.deepEqual(d.files, {'c:c1':[f('second')], overall:[f('old'),f('gone')], 'n:u1':[f('note')], 'q:test':[f('q')]});
});

test('a drawing without words is feedback, on the page and on a snapshot', () => {
  const clean = {questions:[], changes:[], replies:[]}, stroke = {k:'pen',c:'red',p:[[0,0],[5,5]]};
  for (const note of [{kind:'area',ink:[stroke]},{kind:'area',marks:[{...stroke,w:3}]}]) {
    assert.equal(outcomeIssue(clean,{notes:[note]},'reject'), null);
    assert.equal(checkApproval(clean,{notes:[note],acceptAll:true}), false);
  }
  assert.equal(outcomeIssue(clean,{notes:[{kind:'area',ink:[]}]},'reject'), 'reject_need');
});
