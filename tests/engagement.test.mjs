import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bindLessonLinks, counter, clean} from '../assets/engagement.js';
import {encode, lessonTotals, summarize} from '../assets/engagement-schema.js';
import {renderStats} from '../assets/engagement-view.js';
import worker from '../analytics/worker.mjs';

const endpoint = 'https://counts.example.org/event';
const storageKey = 'billyloops.activity.v1';
function browser() {
  const data = new Map(), sent = [];
  return {
    data, sent, innerWidth:390, navigator:{},
    localStorage: {
      getItem:k=>data.get(k)??null, setItem:(k,v)=>data.set(k,v), removeItem:k=>data.delete(k),
    },
    async fetch(...args){sent.push(args);},
  };
}

test('only finite event codes survive storage, aggregation and malformed inputs', () => {
  assert.equal(encode('wide','exit','hand','play'),'wide/exit/hand/play');
  for (const invalid of [['start','hand/secret'],['exit','hand/play'],['step','llm','play'],
    ['share','duel','secret'],['visit','return',{}],['quick','toString'],['complete','hand',null]]) {
    assert.equal(encode('wide',...invalid),null);
  }
  const values = {'wide/start/walk':3,'wide/complete/walk':-1,personal:'never'};
  const days = {'2026-02-25':values,'2026-01-01':values,'2026-02-31':values,'2030-01-02':values};
  assert.deepEqual(clean({days,last:Infinity},Date.parse('2026-03-12')),{
    days:{'2026-02-25':{'wide/start/walk':3}},last:0,
  });
});

test('session boundaries, local summaries, width groups, disabling and clearing', () => {
  const env=browser();
  let c=counter(env);
  c.track('start','duel');
  c.track('step','duel','engineer');
  c.track('exit','duel','engineer');
  c.track('share','duel','download');
  c.track('complete','sketch','secret');
  env.innerWidth=1280;
  c=counter(env);
  c.track('lab','arm');
  const stored = JSON.parse(env.data.get(storageKey));
  stored.last-=31;
  env.data.set(storageKey,JSON.stringify(stored));
  c=counter(env);
  const {days}=c.snapshot();
  const sum=summarize(days);
  assert.equal(sum('visit'),2);
  assert.equal(sum('visit/return'),1);
  assert.equal(sum('step/duel/play'),1);
  assert.equal(sum('exit/duel/engineer'),1);
  assert.equal(sum('share/duel/download'),1);
  assert.equal(summarize(days,'compact')('lab/arm'),0);
  assert.equal(summarize(days,'wide')('lab/arm'),1);
  c.setMode('off');
  c.track('start','duel');
  assert.equal(summarize(c.snapshot().days)('start/duel'),1);
  c.clear();
  assert.deepEqual(c.snapshot().days,{});
  assert.equal(env.sent.length,0);
});

test('no sharing by default, after revocation, under GPC/DNT or if storage fails', () => {
  const env=browser(), c=counter(env,endpoint);
  c.track('start','walk');
  c.setMode('share');
  c.track('complete','walk');
  c.track('share','walk','not-an-action');
  assert.deepEqual(env.sent.map(([,o])=>o.body),['compact/visit/first','compact/complete/walk']);
  const [url,opts]=env.sent[1];
  assert.equal(url,endpoint);
  assert.equal(opts.referrerPolicy,'no-referrer');
  assert.equal(opts.credentials,'omit');
  assert.equal(opts.redirect,'error');
  assert.equal(opts.body,'compact/complete/walk');
  c.setMode('local');
  c.track('start','walk');
  c.setMode('share');
  for (const privacy of [{globalPrivacyControl:true},{doNotTrack:'1'}]) {
    env.navigator=privacy;
    c.track('start','walk');
    assert.equal(c.snapshot().setting,'blocked');
  }
  env.navigator={};
  env.localStorage=null;
  c.track('start','walk');
  assert.equal(c.snapshot().temporary,true);
  assert.equal(env.sent.length,2);
  for(const disabled of [undefined,'http://x.com/event','https://x.com/event?q=foo','https://x.com/other']) {
    const b=browser(), counts=counter(b,disabled);
    counts.setMode('share');
    counts.track('lab','arm');
    assert.equal(b.sent.length,0);
  }
});

test('dashboard renders mixed result actions and filters before rendering by width', () => {
  const days = {today:{
    'compact/start/duel':2, 'compact/complete/duel':1,
    'compact/share/duel/copy':1, 'compact/share/duel/download':2,
    'wide/share/duel/share':4, 'compact/exit/duel/discover':1,
    'wide/start/<x>':5,
  }};
  const view = renderStats(days,'compact');
  assert.match(view,/1 \/ 2 · 50%/);
  assert.match(view,/Copied challenges 1 · Downloads 2 · Share actions 0/);
  assert.match(view,/0 views · 1 exit/);
  assert.match(renderStats(days,'all'),/Share actions 4/);
  assert.doesNotMatch(renderStats(days,'wide'),/<x>/);
});

test('collector validates events and authenticates reports against the actual SQLite schema', async t => {
  const { DatabaseSync } = await import('node:sqlite');
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(readFileSync(new URL('../analytics/schema.sql',import.meta.url),'utf8'));
  const env={COLLECTION:'enabled', REPORT_TOKEN:'test'.repeat(10), DB:{prepare(sql){
    const stmt=db.prepare(sql);
    return {bind:(...args)=>({run:()=>stmt.run(...args)}),run:()=>stmt.run(),all:()=>({results:stmt.all()})};
  }}};
  const send = (body,headers={})=>worker.fetch(new Request(endpoint,{
    method:'POST',body,headers:{'Content-Length':String(body.length),Origin:'https://billyloops.com',...headers},
  }),env);
  const report = token=>worker.fetch(new Request('https://counts.example.org/report',{
    headers:{Authorization:'Bearer '+token},
  }),env);
  const code='wide/start/playground';
  assert.equal((await send(code,{Origin:'https://elsewhere.example'})).status,403);
  assert.equal((await send(code,{'Sec-GPC':'1'})).status,403);
  assert.equal((await send(code+'/private')).status,400);
  assert.equal((await send(code)).status,204);
  assert.equal((await send(code)).status,204);
  assert.equal((await report('wrong')).status,401);
  const result=await (await report(env.REPORT_TOKEN)).json();
  assert.equal(result.all.missions.playground.starts,2);
  assert.equal(result.compact.missions.playground.starts,0);
  assert.equal(result.wide.missions.playground.views.play,2);
  for (const event of ['wide/page/home','compact/page/night','wide/launch/loophole','wide/start/loophole',
    'wide/start/loophole','compact/lesson/hero','compact/classful/home','wide/classful/game']) {
    assert.equal((await send(event)).status,204);
  }
  assert.equal((await send('wide/classful/sale')).status,400);
  assert.equal((await send('wide/classful/home',{DNT:'1'})).status,403);
  const updated=await (await report(env.REPORT_TOKEN)).json();
  assert.equal(updated.all.lesson.launches,1);
  assert.equal(updated.all.missions.loophole.starts,2);
  assert.equal(updated.all.missions.loophole.launches,1);
  assert.equal(updated.all.lesson.classfulClicks,2);
  assert.equal(updated.compact.lesson.fromHomepage,1);
  assert.equal(updated.wide.lesson.fromGame,1);
  assert.equal(updated.daily[0].classfulClicks,2);
  assert.equal(updated.daily[0].lessonJumps,1);
  assert.equal(updated.daily[0].homepageViews,1);
  assert.equal(updated.daily[0].gameNightViews,1);
  db.exec("INSERT INTO daily VALUES('2000-01-01','wide/start/hand',100)");
  await worker.scheduled({},env);
  assert.equal(db.prepare('SELECT count(*) AS n FROM daily').get().n,8);
});

test('page views, launches, restarts and store actions use distinct counters', () => {
  const env=browser(), c=counter(env);
  c.track('page','home');
  c.track('start','loophole');
  c.track('launch','loophole');
  c.track('start','loophole');
  c.track('lesson','hero');
  c.track('classful','game');
  c.track('classful','home');
  c.track('classful','https://classful.com/?test');
  c.track('launch','invented');
  c.track('sale','game');
  const days=c.snapshot().days;
  assert.deepEqual(lessonTotals(summarize(days)),{
    visits:1,homepageViews:1,gameNightViews:0,launches:1,completions:0,loopholeLaunches:1,loopholeCompletions:0,
    lessonJumps:1,classfulClicks:2,fromHomepage:1,fromGame:1,
  });
  assert.equal(summarize(days)('start'),2);
  assert.match(renderStats(days,'compact'),/2<\/strong>Classful clicks/);
  assert.match(renderStats(days,'wide'),/0<\/strong>Classful clicks/);
  assert.equal(env.sent.length,0);
});

test('lesson links accept keyboard, left and middle clicks, skipping canceled or synthetic actions', () => {
  const handlers=[], events=[];
  const doc={querySelector(selector) {
    const el={selector}; handlers.push(el);
    return {addEventListener(type,fn){el[type]=fn;}};
  }};
  bindLessonLinks(doc,(...args)=>events.push(args));
  for(const el of handlers){
    el.click({type:'click',button:0,isTrusted:true,detail:0});
    el.click({type:'click',button:0,isTrusted:false});
    el.click({type:'click',button:0,defaultPrevented:true});
    el.auxclick({type:'auxclick',button:2});
  }
  handlers[2].auxclick({type:'auxclick',button:1});
  assert.deepEqual(events,[['lesson','hero'],['classful','home'],['classful','game'],['classful','game']]);
  bindLessonLinks({querySelector(){return null;}},()=>assert.fail());
});

test('no retroactive reporting or reporting after opt-out, and dashboard entry adds no visit',()=>{
  const env=browser(), c=counter(env,endpoint,false);
  assert.deepEqual(c.snapshot().days,{});
  c.track('page','home');
  c.setMode('share');
  c.track('classful','game');
  c.setMode('off');
  c.track('classful','home');
  assert.deepEqual(env.sent.map(([,o])=>o.body),['compact/visit/first','compact/classful/game']);
  assert.equal(summarize(c.snapshot().days)('classful'),1);
});
