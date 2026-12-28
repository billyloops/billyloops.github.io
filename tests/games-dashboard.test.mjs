import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {counter} from '../assets/engagement.js';
import {games, shareableCode} from '../assets/engagement-schema.js';
import worker from '../analytics/worker.mjs';
import {validGames, series, compare, gamesCSV} from '../play-the-news/dashboard/games.js';

const origin='https://billyloops.com', url='https://example.invalid';
const key='games-test-placeholder'.repeat(2);
const day=86400000;
test('only opted-in plays count, once per game, with same-game returns and midnight finishes', t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.parse('2027-01-02')});
  const store=new Map(), sent=[];
  const env={navigator:{},innerWidth:320,localStorage:{
    getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)
  },async fetch(_,options){sent.push(options.body)}};
  const stats=counter(env,url+'/event',{autoVisit:false});
  stats.noteGame('weekly','start');
  assert.equal(store.size,0);
  stats.setMode('share');
  for (const id of ['weekly','guide','guide','other','news']) stats.noteGame(id,'start');
  stats.noteGame('weekly','finish');
  stats.noteGame('weekly','finish');
  t.mock.timers.tick(day);
  env.innerWidth=1024;
  stats.noteGame('guide','finish');
  stats.noteGame('weekly','start');
  stats.noteGame('racing','start');
  assert.deepEqual(sent.filter(code=>!code.includes('/visit/')),[
    'compact/games/weekly/start','compact/games/guide/start','compact/games/weekly/finish',
    'compact/games/guide/late','wide/games/weekly/start','compact/games/weekly/return','wide/games/racing/start'
  ]);
  stats.setMode('local');
  stats.noteGame('racing','finish');
  t.mock.timers.tick(day);
  stats.setMode('share');
  stats.noteGame('racing','start');
  env.navigator.globalPrivacyControl=true;
  stats.noteGame('scam','start');
  assert.equal(sent.filter(c=>c.includes('racing/return') || c.includes('scam/') || c.includes('racing/finish')).length,0);
  stats.clear();
  assert.ok(!Array.from(store.keys()).some(k=>k.startsWith('billyloops.games.')));
});

test('games report isolates read access, strips unrelated events, and credits original dates',async t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  const date='2027-01-05';
  t.mock.timers.enable({apis:['Date'],now:Date.parse(date)});
  db.function('date',{varargs:true},(base,delta='0 days')=>
    new Date(Date.parse(base==='now'?date:base)+parseInt(delta)*day).toISOString().slice(0,10));
  db.exec("CREATE TABLE daily(day TEXT,code TEXT,n INTEGER,PRIMARY KEY(day,code))");
  db.exec("INSERT INTO daily VALUES ('2027-01-03','wide/news/start',4),('2027-01-03','compact/news/return',1),"+
    "('2027-01-03','wide/games/hand/start',3),('2027-01-03','compact/games/hand/start',1),"+
    "('2027-01-03','wide/games/hand/finish',3),('2027-01-03','wide/visit/first',123456),"+
    "('2027-01-03','wide/complete/hand',6),('2027-01-03','wide/echo/launch',2),('2027-01-03','wide/start/hand',9)");
  const DB={prepare(sql){const stmt=db.prepare(sql);return {
    all:()=>({results:stmt.all()}),bind:(...args)=>({run:()=>stmt.run(...args)})};}};
  const env={DB,NEWS_DASHBOARD_KEY:key,COLLECTION:'enabled',REPORT_TOKEN:'admin'.repeat(9)};
  const get=(token,site=origin)=>worker.fetch(new Request(url+'/games-report',{
    headers:{Origin:site,Authorization:'Bearer '+token}}),env);
  assert.equal((await get('')).status,401);
  assert.equal((await get(env.REPORT_TOKEN)).status,401);
  assert.equal((await get(key,'https://other.invalid')).status,403);
  assert.ok(!shareableCode('wide/games/unknown/start'));
  for(const body of ['wide/games/hand/late','wide/games/hand/return','compact/games/guide/start']){
    const response=await worker.fetch(new Request(url+'/event',{method:'POST',body,
      headers:{Origin:origin,'Content-Length':String(body.length)}}),env);
    assert.equal(response.status,204);
  }
  const res=await get(key);
  assert.equal(res.headers.get('Cache-Control'),'no-store');
  assert.equal(res.headers.get('Access-Control-Allow-Origin'),origin);
  const data=await res.json();
  assert.ok(validGames(data));
  assert.doesNotMatch(JSON.stringify(data),/123456|visit|lesson|cohort/);
  const {days}=data;
  assert.equal(days[1].games.hand.finishes,1);
  assert.equal(days[1].games.hand.next_day_returns,null);
  assert.equal(db.prepare("SELECT n FROM daily WHERE code='wide/games/hand/return' AND day='2027-01-04'").get().n,1);
  assert.equal(days[2].events.echo,2);
  assert.equal(days[2].events.hand,9);
  assert.equal(series(days,'all')[2].players,8);
  assert.equal(series(days,'hand')[2].completion_pct,75);
  assert.equal(series(days,'news')[2].next_day_return_pct,25);
  assert.equal(compare(days).find(row=>row.id==='guide').eligible,0);
  assert.equal(gamesCSV(days,'all').trim().split('\r\n').length,1+Object.keys(games).length*days.length);
  assert.match(gamesCSV(days,'hand'),/Fool the Hand,2027-01-03,4,3,75,0,0,9,6/);
  days[0].games.news.players=-1;
  assert.ok(!validGames(data));
});

test('sorts by reach, completion and eligible next-day performance without ranking missing rates first',async t=>{
  const {gamesReport}=await import('../analytics/games-report.mjs');
  t.mock.timers.enable({apis:['Date'],now:Date.parse('2027-01-22')});
  const results=[];
  for(const [game,start,finish,back] of [['hand',40,14,5],['scam',20,15,6],['weekly',5,5,4]]){
    for (const [action,n] of Object.entries({start,finish,return:back})) {
      results.push({day:'2027-01-18',code:'compact/games/'+game+'/'+action,n});
    }
  }
  results.push({day:'2027-01-22',code:'wide/games/wingman/start',n:50});
  const {days}=await gamesReport({prepare:()=>({all:()=>({results})})});
  assert.equal(compare(days)[0].id,'wingman');
  assert.equal(compare(days,'finishes')[0].id,'scam');
  assert.equal(compare(days,'returns')[0].id,'scam');
  assert.equal(compare(days,'completion')[0].id,'weekly');
  assert.equal(compare(days,'retention')[0].id,'weekly');
  assert.equal(compare(days,'retention')[0].retention,80);
  assert.equal(compare(days,'retention').find(g=>g.id==='wingman').retention,null);
});
