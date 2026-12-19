import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {counter} from '../assets/engagement.js';
import {summarize, lessonTotals} from '../assets/engagement-schema.js';
import worker from '../analytics/worker.mjs';

const schema = readFileSync(new URL('../analytics/schema.sql', import.meta.url),'utf8');
const preview = 'https://billyloops-preview.invalid';
const origin = 'https://billyloops.com';
const url = 'https://counts.example.org';
const key = 'billyloops.activity.v1';
function setup(t) {
  const sql = new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  sql.exec(schema);
  sql.exec(schema);
  const DB = {prepare(query) {
    const stmt = sql.prepare(query);
    return {all:()=>({results:stmt.all()}),run:()=>stmt.run(),bind:(...args)=>({run:()=>stmt.run(...args)})};
  }};
  const add = (age,code,n) => sql.prepare("INSERT INTO daily VALUES(date('now',?),?,?)").run(-age+' days',code,n);
  const report = () => sql.prepare('SELECT * FROM owner_dashboard').all();
  return {sql,DB,add,report};
}
function send(env, body, headers={}, path='/event') {
  return worker.fetch(new Request(url+path, {method:'POST',body,headers:{
    Origin:origin, 'Content-Length':String(body.length),...headers,
  }}),env);
}
function storage() {
  const data=new Map(), actions=[];
  return {data,actions,innerWidth:1280,navigator:{},localStorage:{
    getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k),
  },async fetch(_url,options){actions.push(options.body)}};
}

test('Studio dashboard and daily report have a fixed schema and show no purchased units',t=>{
  const {sql,report}=setup(t);
  const rows=report();
  assert.deepEqual(rows.map(r=>r['Opted-in activity']),[
    'Website visits','Game launches','Game completions','Classroom lesson clicks',
    'Classful clicks','From lesson card','From game panel','Loophole Bot launches','Loophole Bot completions',
  ]);
  assert.deepEqual(Object.keys(rows[0]),['Opted-in activity','Today UTC','Last 7 days','Last 30 days']);
  assert.ok(rows.every(r=>Object.values(r).slice(1).every(v=>v===0)));
  assert.deepEqual(sql.prepare('PRAGMA table_info(daily)').all().map(c=>c.name),['day','code','n']);
  assert.equal(sql.prepare('SELECT count(*) n FROM owner_daily').get().n,30);
});

test('rolling UTC windows include day 7 and 30, ignore tomorrow, and split the two Classful links',t=>{
  const {sql,add,report}=setup(t);
  add(0,'compact/visit/first',4);
  add(1,'wide/visit/return',6);
  add(6,'compact/launch/loophole',3);
  add(7,'wide/launch/walk',5);
  add(0,'wide/start/loophole',10);
  add(0,'wide/complete/loophole',2);
  add(7,'compact/complete/walk',1);
  add(0,'compact/lesson/hero',7);
  add(6,'compact/classful/home',2);
  add(29,'wide/classful/game',3);
  add(0,'wide/classful/sale',88);
  add(-1,'compact/launch/walk',99);
  const rows=report().map(r=>Object.values(r).slice(1));
  assert.deepEqual(rows,[[4,10,10],[0,3,8],[2,2,3],[7,7,7],[0,2,5],[0,2,2],[0,0,3],[0,3,3],[2,2,2]]);
  const days=sql.prepare('SELECT * FROM owner_daily').all();
  assert.equal(days.length,30);
  assert.equal(days.at(-1).from_game,3);
  assert.equal(days[0].completions,2);
  assert.equal(days[0].launches,0);
});

test('schedule removes only expired dates and the insert trigger is a second cleanup path',async t=>{
  const {sql,DB,add,report}=setup(t);
  add(29,'wide/visit/first',4);
  add(0,'wide/visit/return',1);
  const expire=()=>sql.exec("UPDATE daily SET day=date('now','-30 days') WHERE code='wide/visit/return'");
  const size=()=>sql.prepare('SELECT count(*) c FROM daily').get().c;
  expire();
  assert.equal(size(),2);
  assert.equal(report()[0]['Last 30 days'],4);
  await worker.scheduled({}, {STAGING_DB:DB});
  assert.equal(size(),1);
  add(0,'wide/visit/return',1);
  expire();
  add(0,'compact/complete/walk',1);
  assert.equal(size(),2);
  assert.equal(report()[0]['Last 30 days'],4);
  await assert.rejects(worker.scheduled({}, {DB,STAGING_DB:DB}));
});

test('collection defaults off and staging and real events cannot cross environments',async t=>{
  const {DB,sql}=setup(t);
  const body='wide/launch/loophole';
  for(const env of [{},{DB},{DB,COLLECTION:'disabled'},{DB,STAGING_DB:DB,COLLECTION:'enabled'}]){
    assert.equal((await send(env,body)).status,503);
  }
  assert.equal((await send({STAGING_DB:DB},body)).status,403);
  const live={DB,COLLECTION:'enabled'};
  assert.equal((await send(live,body,{Origin:preview})).status,403);
  const response=await send({STAGING_DB:DB},body,{Origin:preview});
  assert.equal(response.status,204);
  assert.equal(response.headers.get('access-control-allow-origin'),preview);
  assert.equal(response.headers.get('access-control-allow-credentials'),null);
  assert.equal(sql.prepare('SELECT sum(n) n FROM daily').get().n,1);
});

test('refuse unrecognized event bodies, browser privacy signals, query text and non-simple requests',async t=>{
  const {DB,sql}=setup(t);
  const live={DB,COLLECTION:'enabled'};
  const good='wide/visit/first';
  for(const [headers,status] of [
    [{Origin:'null'},403],[{Origin:origin+'.example.org'},403],[{'Sec-GPC':'1'},403],
    [{DNT:'yes'},403],[{DNT:'1'},403],[{'Content-Encoding':'gzip'},413],
    [{'Content-Type':'application/json'},415],[{'Content-Length':'0'},413],[{'Content-Length':'100'},413],
    [{'Content-Length':'1'},400],
  ]) assert.equal((await send(live,good,headers)).status,status);
  for(const body of ['wide/purchase/order','wide/classful/sale','wide/classful/home?name','wide/lesson/hero\n','wide/start/name']){
    assert.equal((await send(live,body)).status,400);
  }
  assert.equal((await send(live,good,{},'/event?ref=test')).status,400);
  assert.equal(sql.prepare('SELECT count(*) n FROM daily').get().n,0);
  const broken=await send({DB:{prepare(){throw Error('SQL detail')}},COLLECTION:'enabled'},good);
  assert.equal(broken.status,503);
  assert.equal(await broken.text(),'');
});

test('private report never accepts a URL key and has no cache, referrer, cookie or CORS access',async t=>{
  const {DB,add}=setup(t);
  const token='only-in-memory-test-input'.repeat(2);
  const get=(secret,auth,path='/report')=>worker.fetch(new Request(url+path,{
    headers:{Authorization:'Bearer '+auth,Origin:origin},
  }),{DB,REPORT_TOKEN:secret});
  for (const [secret,auth] of [[undefined,'undefined'],['short','short'],[token,'wrong']]) {
    const r=await get(secret,auth);
    assert.equal(r.status,401);
    assert.equal(await r.text(),'');
  }
  assert.equal((await get(token,token,'/report?key='+token)).status,400);
  add(0,'wide/complete/loophole',2);
  add(0,'compact/complete/hand',3);
  add(-1,'compact/complete/walk',77);
  const res=await get(token,token);
  assert.equal(res.status,200);
  assert.equal(res.headers.get('cache-control'),'no-store');
  assert.equal(res.headers.get('referrer-policy'),'no-referrer');
  assert.equal(res.headers.get('access-control-allow-origin'),null);
  assert.equal(res.headers.get('set-cookie'),null);
  const report=await res.json();
  assert.equal(report.daily.length,1);
  assert.equal(report.daily[0].completions,5);
  assert.equal(report.all.lesson.loopholeCompletions,2);
  assert.equal(report.compact.lesson.completions,3);
  assert.equal(report.wide.lesson.completions,2);
  assert.doesNotMatch(JSON.stringify(report),/orderId|customer|purchase|revenue|only-in-memory/);
});

test('mid-visit consent starts with a fresh participating action, follows 30 minute boundaries and stops across tabs',()=>{
  const env=storage();
  const counts=counter(env,url+'/event');
  counts.track('page','home');
  counts.track('lesson','hero');
  counts.setMode('share');
  assert.deepEqual(env.actions,[]);
  counts.track('launch','loophole');
  const another=counter(env,url+'/event');
  another.track('complete','loophole');
  const stored=JSON.parse(env.data.get(key));
  stored.last-=30;
  env.data.set(key,JSON.stringify(stored));
  counts.track('classful','game');
  another.setMode('local');
  counts.track('classful','home');
  assert.deepEqual(env.actions,[
    'wide/visit/first','wide/launch/loophole','wide/complete/loophole','wide/visit/return','wide/classful/game',
  ]);
  assert.equal(lessonTotals(summarize(counts.snapshot().days)).visits,2);
  assert.equal(JSON.parse(env.data.get(key)).shared,undefined);
  assert.equal(counter(env,'https://new.example.org/event').snapshot().setting,'local');
});

test('never infer a shared return from older private visits, even when storage fails on revocation',()=>{
  const env=storage(), c=counter(env,url+'/event');
  const previous=JSON.parse(env.data.get(key));
  previous.last-=60;
  env.data.set(key,JSON.stringify(previous));
  c.setMode('share');
  c.track('lesson','hero');
  assert.deepEqual(env.actions,['wide/visit/first','wide/lesson/hero']);
  const setter=env.localStorage.setItem;
  env.localStorage.setItem=()=>{throw Error('quota exceeded')};
  c.setMode('local');
  env.localStorage.setItem=setter;
  const after=counter(env,url+'/event');
  assert.equal(after.snapshot().setting,'local');
  after.track('classful','game');
  assert.equal(env.actions.length,2);
});

test('enabling contributions from off is silent until the first new action',()=>{
  const env=storage(), c=counter(env,url+'/event');
  c.setMode('off');
  c.setMode('share');
  assert.deepEqual(env.actions,[]);
  c.track('classful','home');
  assert.deepEqual(env.actions,['wide/visit/first','wide/classful/home']);
});

test('a changed collector needs a fresh opt-in and a new browser defaults to local counting',()=>{
  const env=storage(), c=counter(env,url+'/event');
  c.setMode('share');
  const alternate=counter(env,'https://different.example.org/event');
  alternate.track('page','home');
  assert.equal(alternate.snapshot().setting,'local');
  const current=counter(env,'');
  current.track('launch','loophole');
  assert.equal(current.snapshot().collector,'');
  assert.equal(current.snapshot().setting,'local');
  assert.deepEqual(env.actions,[]);
  const fresh=storage(), defaults=counter(fresh);
  defaults.track('launch','loophole');
  assert.equal(defaults.snapshot().setting,'local');
  assert.deepEqual(fresh.actions,[]);
});

test('opting into a changed endpoint on the stats page starts an independent visit',()=>{
  const env=storage(), c=counter(env,url+'/event');
  c.setMode('share');
  c.track('lesson','hero');
  const other=counter(env,'https://different.example.org/event',false);
  assert.equal(other.snapshot().setting,'local');
  other.setMode('share');
  assert.deepEqual(env.actions,['wide/visit/first','wide/lesson/hero']);
  other.track('classful','home');
  assert.deepEqual(env.actions.slice(2),['wide/visit/first','wide/classful/home']);
  c.track('classful','game');
  assert.equal(env.actions.length,4);
});

test('opening stats or a paused site expires old browser data without a visit or upload',()=>{
  const env=storage(), now=Date.now();
  const ago=days=>new Date(now-days*86400000).toISOString().slice(0,10);
  const previous={last:Math.floor((Date.parse(ago(30))+86340000)/60000),shared:true,
    days:{[ago(30)]:{'wide/launch/walk':1},[ago(29)]:{'wide/lesson/hero':1}}};
  env.data.set(key,JSON.stringify(previous));
  const c=counter(env,url+'/event',false);
  assert.deepEqual(JSON.parse(env.data.get(key)),{last:0,days:{[ago(29)]:{'wide/lesson/hero':1}}});
  c.setMode('off');
  delete previous.days[ago(29)];
  env.data.set(key,JSON.stringify(previous));
  counter(env,url+'/event');
  assert.equal(env.data.has(key),false);
  env.navigator.globalPrivacyControl=true;
  env.localStorage.getItem=()=>assert.fail('no storage reads under GPC');
  const blocked=counter(env,url+'/event',false);
  assert.equal(blocked.snapshot().temporary,false);
  assert.deepEqual(env.actions,[]);
});
