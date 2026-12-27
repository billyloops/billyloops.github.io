import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {counter, clean} from '../assets/engagement.js';
import {encode, summarize, loopholeTotals} from '../assets/engagement-schema.js';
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
  assert.equal(env.sent.length,1);
  const [url,opts]=env.sent[0];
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
  assert.equal(env.sent.length,1);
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
  const env={REPORT_TOKEN:'test'.repeat(10), DB:{prepare(sql){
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
  assert.equal((await send(code)).status,503);
  env.COLLECTION='enabled';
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
  for (const key of ['begin','finish','download','open','home','game','lesson']) {
    assert.equal((await send('compact/lesson/loophole/'+key)).status,204);
  }
  assert.equal((await send('compact/lesson/loophole/purchase')).status,400);
  assert.equal((await send('wide/start/loophole')).status,204);
  for (const code of ['compact/bundle/racing','wide/bundle/loophole','wide/bundle/loophole']) {
    assert.equal((await send(code)).status,204);
  }
  assert.equal((await send('wide/bundle/purchase')).status,400);
  const stats=await (await report(env.REPORT_TOKEN)).json();
  assert.deepEqual(stats.all.bundle,{loophole:2,racing:1,total:3});
  assert.deepEqual(stats.compact.bundle,{loophole:0,racing:1,total:1});
  const sources=db.prepare('SELECT * FROM bundle_daily ORDER BY day DESC').all();
  assert.equal(sources.length,30);
  assert.deepEqual({...sources[0],day:null},{day:null,from_loophole:2,from_racing:1});
  assert.deepEqual(stats.all.loophole, {
    plays:1,tutorialStarts:1,tutorialCompletions:1,pdfOpens:1,downloadRequests:1,
    classfulClicks:3,sources:{home:1,game:1,lesson:1},
  });
  assert.equal(stats.wide.loophole.classfulClicks,0);
  assert.equal(stats.compact.loophole.plays,0);
  assert.deepEqual(Object.values(stats.loopholeByDayUTC),[stats.all.loophole]);
  const rows=db.prepare('SELECT * FROM loophole_daily ORDER BY day DESC').all();
  assert.equal(rows.length,30);
  assert.deepEqual({...rows[0],day:null},{day:null,game_starts:1,tutorial_starts:1,tutorial_finishes:1,pdf_opens:1,download_clicks:1,from_home:1,from_game:1,from_lesson:1,classful_clicks:3});
  env.STAGING_DB=env.DB;
  assert.equal((await send(code)).status,503);
  delete env.DB;
  assert.equal((await send(code)).status,403);
  assert.equal((await send(code,{Origin:'https://billyloops-preview.invalid'})).status,204);
  db.exec("INSERT INTO daily VALUES('2000-01-01','wide/start/hand',100)");
  await worker.scheduled({},env);
  assert.equal(db.prepare('SELECT count(*) AS n FROM daily').get().n,11);
});

test('Loophole activity uses existing consent, never uploads past actions and excludes PDF previews from downloads',()=>{
  const env=browser(), stats=counter(env,endpoint);
  stats.track('lesson','loophole','open');
  assert.equal(env.sent.length,0);
  stats.setMode('share');
  stats.track('lesson','loophole','download');
  assert.deepEqual(env.sent.map(([,req])=>req.body),['compact/lesson/loophole/download']);
  stats.setMode('off');
  stats.track('lesson','loophole','game');
  const result=loopholeTotals(summarize(stats.snapshot().days));
  assert.equal(result.pdfOpens,1);
  assert.equal(result.downloadRequests,1);
  assert.equal(result.classfulClicks,0);
});

test('the two game pages attribute the same bundle to distinct sources',()=>{
  for(const [slug,source] of [['neural-racing','racing'],['loophole-bot','loophole']]){
    const html=readFileSync(new URL('../games/'+slug+'/index.html',import.meta.url),'utf8');
    assert.ok(html.includes('href="https://classful.com/product/ai-games-bundle-loophole-bot-neural-racing-2-printable-stem-lessons-for-grades-6-8/" data-bundle="'+source+'"'));
    assert.equal(html.split('data-bundle=').length,2);
    assert.ok(html.includes('Get both lessons &amp; save $1.99'));
    assert.ok(html.includes('id="lessonStats"'));
  }
  const view=renderStats({'2026-12-27':{'wide/bundle/loophole':2,'wide/bundle/racing':1}},'wide');
  assert.match(view,/3 clicks/);
  assert.match(view,/From Neural Racing.*>1</);
});
