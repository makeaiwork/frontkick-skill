import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
const fk = fileURLToPath(new URL('../frontkick.mjs', import.meta.url));

test('open --wait, disconnect, stale draft, amend, follow-up, implicit Codex wait and shutdown', {timeout:30000}, async t => {
  const root = fs.mkdtempSync(path.join(tmpdir(), 'frontkick-server-'));
  const env = {...process.env, HOME:root, USERPROFILE:root};
  const dir = path.join(root,'.frontkick','test'), file = path.join(dir,'review.json');
  const write = (p,data) => fs.writeFileSync(p,JSON.stringify(data));
  fs.mkdirSync(dir,{recursive:true});
  fs.mkdirSync(path.join(root,'.config','frontkick'),{recursive:true});
  write(path.join(root,'.config','frontkick','prefs.json'),{updates:false});
  const q = {id:'test',title:'Question',view:false,text:'Choose',options:[{title:'A'},{title:'B'}]};
  write(file,{title:'Test',agent:'Codex',target:{root:'.'},questions:[q]});
  const run = (...args) => execFileSync(process.execPath,[fk,...args],{env,encoding:'utf8',timeout:8000});
  function start(...args) {
    const p = spawn(process.execPath,[fk,...args],{env});
    let text = '';
    for (const stream of [p.stdout,p.stderr]) stream.on('data', data => text += data);
    const exit = new Promise(resolve => p.on('close',code => resolve({code,text})));
    const until = async re => {
      for (let i=0;i<100 && !re.test(text) && p.exitCode == null;i++) await sleep(75);
      assert.match(text,re);
      return text;
    };
    return { exit,until };
  }
  t.after(() => {
    if (fs.existsSync(path.join(dir,'server.json'))) run('stop',file,'--now');
    fs.rmSync(root,{recursive:true,force:true});
  });
  const first = start('open',file,'--no-browser','--wait');
  const url = /REVIEW_URL=(\S+)/.exec(await first.until(/REVIEW_URL=/))[1] + 'api/';
  const state = async () => (await fetch(url+'state')).json();
  const post = (route,data) => fetch(url+route,{method:'POST',body:JSON.stringify(data)});
  const before = await state();
  const _sync = {session:before.session,round:1,phase:'review',version:0,rev:0};
  const answer = {answers:{test:{choice:1,label:'B'}},overall:'checked',_sync};
  assert.equal((await post('draft',answer)).status,200);
  assert.equal((await post('draft',{ ...answer,overall:'stale' })).status,409);
  const a = await fetch(url+'events'), b = await fetch(url+'events');
  await a.body.cancel(); await b.body.cancel();
  await first.until(/TAB_CLOSED=1/);
  const tab = await fetch(url+'events');
  assert.equal((await state()).draft.overall,'checked');
  const amended = {amend:true,questions:[{...q,options:[...q.options].reverse()}]};
  assert.equal((await post('round',amended)).status,200);
  const updated = await state();
  assert.equal(updated.draft.answers.test.choice,0);
  assert.equal((await post('submit',{...answer,verdict:'changes'})).status,409);
  assert.equal((await post('submit',{verdict:'approve',acceptAll:true})).status,409);
  assert.equal((await post('submit',{answers:updated.draft.answers,verdict:'changes'})).status,200);
  const result = await first.exit;
  assert.equal(result.code,0);
  assert.match(result.text,/\*\*B\*\*/);
  assert.equal(result.text.match(/TAB_CLOSED=1/g).length,1);
  assert.equal((await post('extra',{text:'follow-up'})).status,200);
  assert.match(run('note',file,'Working'),/follow-up/);
  const next = path.join(dir,'round-2.json');
  write(next,{changes:[{title:'Next'}]});
  const last = start('round',file,next);
  await last.until(/ROUND=2/);
  assert.equal((await post('submit',{verdict:'approve'})).status,409);
  assert.equal((await post('submit',{verdict:'approve',acceptAll:true})).status,200);
  const end = await last.exit;
  assert.equal(end.code,0);
  assert.match(end.text,/REVIEW=CLOSED/);
  assert.ok(end.text.includes('REVIEW_DIR='+dir));
  await tab.body.cancel();
  assert.equal(fs.existsSync(path.join(dir,'server.json')),false);
  assert.match(run('queue',root,'--all'),/DONE/);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'state.json'))).rounds.length,2);
});

test('interactive commands listen for every display name and preserve each outcome', {
  timeout: 60000, skip:process.platform === 'win32' && 'test stubs the POSIX browser launcher'
}, async t => {
  const root = fs.mkdtempSync(path.join(tmpdir(), 'frontkick-agents-'));
  const env = {...process.env, HOME:root, USERPROFILE:root, PATH:root+path.delimiter+process.env.PATH};
  const save = (p,data) => fs.writeFileSync(p,JSON.stringify(data));
  fs.mkdirSync(path.join(root,'.config','frontkick'),{recursive:true});
  save(path.join(root,'.config','frontkick','prefs.json'),{updates:false});
  for (const cmd of ['open','xdg-open']) fs.writeFileSync(path.join(root,cmd),'#!/bin/sh\nexit 0\n',{mode:0o755});
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  for (const agent of ['Claude','Gemini','Codex','Cursor','Copilot','Windsurf',undefined]) {
    await t.test(agent || 'no name', async t => {
      const dir = path.join(root,agent || 'unknown');
      fs.mkdirSync(dir);
      const file = path.join(dir,'review.json'), next = path.join(dir,'round.json');
      save(file,{title:'Check',agent,target:{root:'.'}});
      save(next,{summary:'Next'});
      const run = (...args) => execFileSync(process.execPath,[fk,...args],{env,encoding:'utf8',timeout:8000});
      t.after(() => {
        if (fs.existsSync(path.join(dir,'server.json'))) run('stop',file,'--now');
      });
      const listen = async (...args) => {
        const p = spawn(process.execPath,[fk,...args],{env,timeout:12000});
        let output = '';
        for (const s of [p.stdout,p.stderr]) s.on('data', chunk => output += chunk);
        const done = new Promise(resolve => p.once('close',code => resolve({code,output})));
        for (let i=0; i<160 && !output.includes('WAITING=1') && p.exitCode == null; i++) await sleep(40);
        assert.match(output,/WAITING=1/);
        const url = /REVIEW_URL=(\S+)/.exec(output)[1];
        const post = data => fetch(url+'api/submit',{method:'POST',body:JSON.stringify(data)});
        return {post,done,url};
      };
      const first = await listen('open',file);
      for (const verdict of ['changes','reject','invalid']) assert.equal((await first.post({verdict})).status,400);
      assert.equal((await first.post({verdict:'changes',overall:'Make larger'})).status,200);
      const work = await first.done;
      assert.equal(work.code,0);
      assert.match(work.output,/Outcome: to work, with changes/);
      assert.match(work.output,/Make larger/);
      assert.doesNotMatch(run('round',file,next,'--no-wait'),/WAITING=1/);
      const second = await listen('round',file,next,'--amend');
      assert.equal((await second.post({verdict:'reject',notes:[{id:'n1',kind:'area',comment:'Use a different layout'}]})).status,200);
      const redo = await second.done;
      assert.equal(redo.code,0);
      assert.match(redo.output,/Outcome: not accepted, redo/);
      assert.match(redo.output,/Use a different layout/);
      const third = await listen('round',file,next);
      assert.equal((await third.post({verdict:'approve'})).status,200);
      const accepted = await third.done;
      assert.equal(accepted.code,0);
      assert.match(accepted.output,/REVIEW=CLOSED/);
      assert.ok(!fs.existsSync(path.join(dir,'server.json')));
      assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'state.json'))).status,'approved');
    });
  }
});
