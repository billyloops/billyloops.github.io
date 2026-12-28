import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {counter} from '../assets/engagement.js';
import {DAILY_KEY} from '../assets/daily-stats.js';
import {dailyTotals, returnOffsets, shareableCode, summarize} from '../assets/engagement-schema.js';
import {renderStats} from '../assets/engagement-view.js';
import worker from '../analytics/worker.mjs';

const endpoint = 'https://test.invalid/event';
const day = 86400000;
function browser(t) {
  const saved = new Map(), sent = [];
  const env = {innerWidth:390, navigator:{},
    localStorage:{
      getItem:k=>saved.get(k) ?? null,
      setItem:(k,v)=>saved.set(k,v),
      removeItem:k=>saved.delete(k),
    },
    async fetch(url,options){ sent.push({url,...options}); },
  };
  let now = new Date(2027,0,8,12);
  t.mock.method(Date,'now',()=>+now);
  const date = () => new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())).toISOString().slice(0,10);
  const open = () => counter(env,endpoint,{autoVisit:false});
  const play = (c, game='claim') => {
    for (const step of ['view','finish','check']) c.noteDaily(game,step,date());
  };
  const setDay = (offset, hour=12) => { now = new Date(2027,0,8+offset,hour); };
  const totals = (c,width) => dailyTotals(summarize(c.snapshot().days,width));
  const events = () => sent.map(s=>s.body).filter(b=>b.includes('/daily/'));
  return {env,saved,sent,date,open,play,setDay,totals,events};
}

test('one first answer per game, one day played, no replay or duplicate across routes and rotations',t=>{
  const {env,saved,open,date,play,totals,events} = browser(t);
  const home = open();
  assert.equal(saved.size,0);
  for (const [game,step] of [['photo','finish'],['claim','check'],['quiz','view'],['photo','answer/good']]) {
    home.noteDaily(game,step,date());
  }
  home.noteDaily('claim','view','2000-01-01');
  home.noteDaily('claim','view','yesterday');
  home.track('daily','photo','view');
  assert.equal(saved.size,0);
  home.noteDaily('photo','view',date());
  env.innerWidth=980;
  const direct = open();
  play(direct,'photo');
  play(direct);
  play(home,'photo');
  play(open());
  assert.deepEqual(totals(home),{
    views:2,finishes:2,checks:2,daysPlayed:1,completionPct:100,checkPct:100,
    photo:{views:1,finishes:1,checks:1,completionPct:100,checkPct:100},
    claim:{views:1,finishes:1,checks:1,completionPct:100,checkPct:100},
  });
  assert.equal(totals(direct,'wide').claim.finishes,1);
  assert.equal(totals(direct,'compact').photo.checks,1);
  assert.equal(totals(open(),'compact').daysPlayed,1);
  assert.equal(totals(open(),'wide').daysPlayed,0);
  assert.deepEqual(events(),[]);
  assert.equal(JSON.parse(saved.get(DAILY_KEY)).cohort,undefined);
  const stats=renderStats(home.snapshot().days,'all','daily');
  assert.ok(stats.indexOf('Daily challenges') < stats.indexOf('Loophole Bot comparison'));
  assert.match(stats,/1 day played/);
  assert.match(stats,/Answered<\/th><td>1<\/td><td>1<\/td><td>2<\/td>/);
  assert.doesNotMatch(renderStats({},'all','daily'),/NaN|Infinity|undefined%|null%/);
});

test('consent is required from the visible view onward, clear and revocation remove the return marker',t=>{
  const {saved,open,date,play,setDay,events,sent} = browser(t);
  const c=open();
  c.noteDaily('claim','view',date());
  c.setMode('share');
  play(c);
  assert.deepEqual(sent,[]);
  play(c,'photo');
  assert.deepEqual(events(),['compact/daily/photo/view','compact/daily/photo/finish',
    'compact/daily/cohort/first','compact/daily/photo/check']);
  for (const entry of sent) {
    assert.equal(entry.url,endpoint);
    assert.equal(entry.credentials,'omit');
    assert.equal(entry.referrerPolicy,'no-referrer');
    assert.equal(entry.redirect,'error');
    assert.ok(shareableCode(entry.body));
  }
  assert.ok(JSON.parse(saved.get(DAILY_KEY)).cohort);
  open().setMode('local');
  assert.equal(JSON.parse(saved.get(DAILY_KEY)).cohort,undefined);
  setDay(1);
  c.setMode('share');
  c.noteDaily('claim','view',date());
  c.setMode('off');
  c.setMode('share');
  play(c);
  assert.equal(events().length,5);
  play(c,'photo');
  assert.equal(events().filter(x=>x.includes('cohort/first')).length,2);
  c.clear();
  assert.equal(saved.has(DAILY_KEY),false);
  assert.deepEqual(c.snapshot().days,{});
  assert.equal(c.snapshot().setting,'share');
});

test('a return requires a later local date, uses the original width and is sent only once in seven days',t=>{
  const {env,saved,open,play,setDay,events,totals} = browser(t);
  const c=open();
  c.setMode('share');
  play(c);
  env.innerWidth=1200;
  play(open(),'photo');
  assert.deepEqual(events().filter(x=>x.includes('cohort')),['compact/daily/cohort/first']);
  setDay(7);
  play(open(),'photo');
  play(c);
  setDay(8);
  play(c);
  assert.deepEqual(events().filter(x=>x.includes('cohort')),['compact/daily/cohort/first','compact/daily/cohort/seven']);
  assert.equal(JSON.parse(saved.get(DAILY_KEY)).cohort.returned,true);
  assert.equal(totals(c).daysPlayed,3);
  assert.doesNotMatch(JSON.stringify(c.snapshot().days),/cohort/);
  setDay(30);
  play(open());
  assert.equal(events().filter(x=>x.includes('cohort')).at(-1),'wide/daily/cohort/first');
  assert.equal(totals(c).daysPlayed,3);
});

test('a first return after day seven does not qualify, and stale and malformed dates do not backfill',t=>{
  const {saved,open,play,setDay,date,events} = browser(t);
  const c=open(); c.setMode('share'); play(c);
  setDay(8); play(open());
  assert.equal(events().filter(x=>x.includes('cohort/')).length,1);
  const old=date();
  setDay(9); c.noteDaily('claim','view',old);
  assert.equal(events().filter(x=>x.includes('claim/view')).length,2);
  saved.set(DAILY_KEY,'{"cohort":{"utc":"invalid","width":"private"}}');
  play(c);
  assert.deepEqual(events().filter(x=>x.includes('cohort/')),['compact/daily/cohort/first','compact/daily/cohort/first']);
  assert.equal(saved.get(DAILY_KEY).includes('private'),false);
});

test('local dates govern the follow-up even if midnight or daylight saving shifts the UTC lag', t=>{
  const {open,play,setDay,events,saved} = browser(t);
  for(const [startHour,endHour,offset] of [[23,0,1],[0,23,7],[23,0,8]]){
    saved.clear();
    const c=open();
    c.setMode('share');
    setDay(0,startHour);
    const start=Math.floor(Date.now()/day);
    play(c);
    const before=events().length;
    setDay(offset,endHour);
    play(open());
    const returns=events().slice(before).filter(x=>x.includes('cohort/'));
    assert.deepEqual(returns,offset===8?[]:['compact/daily/cohort/'+returnOffsets[Math.floor(Date.now()/day)-start]]);
  }
});

test('DNT, GPC, disabled stats and blocked storage leave no shared daily contributions',t=>{
  const {env,saved,sent,open,play,totals} = browser(t);
  const c=open(); c.setMode('share');
  for (const signal of [{doNotTrack:'1'},{doNotTrack:'yes'},{globalPrivacyControl:true}]) {
    env.navigator=signal;
    play(c);
    assert.equal(saved.has(DAILY_KEY),false);
    assert.equal(totals(c).views,0);
  }
  env.navigator={};
  c.setMode('off');
  play(c);
  assert.equal(saved.has(DAILY_KEY),false);
  env.localStorage=null;
  const tmp=open();
  tmp.setMode('share');
  play(tmp); play(tmp);
  assert.equal(tmp.snapshot().temporary,true);
  assert.equal(totals(tmp).finishes,1);
  assert.equal(sent.length,0);
});

test('two tabs serialize first answers and a queued contribution is discarded after clear', async t=>{
  const {env,open,date,events,totals}=browser(t);
  let tail=Promise.resolve();
  env.navigator.locks={request(key,cb){assert.equal(key,DAILY_KEY);return tail=tail.then(cb);}};
  const a=open(),b=open();
  a.setMode('share');
  const actions=[];
  for(const step of ['view','finish','check'])for(const tab of [a,b]) actions.push(tab.noteDaily('claim',step,date()));
  await Promise.all(actions);
  assert.equal(totals(a).finishes,1);
  assert.equal(events().filter(e=>e.includes('/claim/')).length,3);
  const pending=a.noteDaily('photo','view',date());
  a.clear();
  await pending;
  assert.equal(totals(b).views,0);
  assert.equal(events().filter(e=>e.includes('/photo/')).length,0);
});

const sql = readFileSync(new URL('../analytics/schema.sql',import.meta.url),'utf8');
function reports(t) {
  const db = new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(sql);
  db.exec(sql);
  const env={REPORT_TOKEN:'test'.repeat(12),STAGING_DB:{prepare(query){
    const stmt=db.prepare(query);
    return {bind:(...args)=>({run:()=>stmt.run(...args)}),run:()=>stmt.run(),all:()=>({results:stmt.all()})};
  }}};
  const send=(body,headers={})=>worker.fetch(new Request(endpoint,{
    method:'POST',body,headers:{Origin:'https://billyloops-preview.invalid','Content-Length':String(body.length),...headers},
  }),env);
  const report=(token=env.REPORT_TOKEN)=>worker.fetch(new Request('https://test.invalid/report',{
    headers:{Authorization:'Bearer '+token}
  }),env);
  const summary=(audience='all')=>db.prepare('SELECT * FROM daily_challenge_summary WHERE audience=?').get(audience);
  const add=(lag,code,n)=>db.prepare("INSERT INTO daily VALUES(date('now',?),?,?)").run('-'+lag+' days',code,n);
  return {db,env,send,report,summary,add};
}

test('only fixed daily actions reach D1. UTC offsets become aggregate counts on the original day',async t=>{
  const {db,send,report,summary}=reports(t);
  assert.equal((await report('wrong')).status,401);
  assert.equal(summary().completion_pct,null);
  assert.equal(summary().seven_day_return_pct,null);
  assert.equal(db.prepare('SELECT count(*) AS n FROM daily_challenge_days').get().n,60);
  for (const code of ['wide/daily/photo/right','wide/daily/photo/view/42','wide/daily/cohort/returned',
    'compact/daily/cohort/nine','wide/daily/cohort/9','wide/daily/claim/secret','wide/daily/claim/view?who=me',
    'wide/daily/day/replay','wide/lesson/loophole/choicefinish']){
    assert.equal((await send(code)).status,400,code);
  }
  for(const headers of [{DNT:'1'},{'Sec-GPC':'1'},{Origin:'https://billyloops.com'}]){
    assert.equal((await send('wide/daily/photo/finish',headers)).status,403);
  }
  assert.equal(db.prepare('SELECT count(*) AS n FROM daily').get().n,0);
  for(const event of ['photo/view','photo/finish','photo/check','day/played','cohort/first']){
    assert.equal((await send('wide/daily/'+event)).status,204);
  }
  assert.equal((await send('compact/daily/claim/view')).status,204);
  for (const [i,delay] of returnOffsets.entries()) {
    assert.equal((await send('wide/daily/cohort/'+delay)).status,204);
    const count=db.prepare("SELECT n FROM daily WHERE day=date('now',?) AND code='wide/daily/cohort/returned'")
      .get('-'+i+' days');
    assert.equal(count.n,1);
  }
  const codes=db.prepare("SELECT DISTINCT code FROM daily WHERE code LIKE '%/cohort/%' ORDER BY code").all();
  assert.deepEqual(codes.map(r=>r.code),['wide/daily/cohort/first','wide/daily/cohort/returned']);
  const r=await report();
  assert.equal(r.headers.get('access-control-allow-origin'),null);
  assert.equal(r.headers.get('cache-control'),'no-store');
  const result=await r.json();
  assert.equal(result.all.dailyChallenge.completionPct,50);
  assert.equal(result.compact.dailyChallenge.completionPct,0);
  assert.equal(result.wide.dailyChallenge.photo.checkPct,100);
  assert.equal(result.all.dailyChallenge.daysPlayed,1);
  assert.equal(result.all.dailyChallenge.eligibleFirstFinishes,0);
  assert.equal(result.all.dailyChallenge.pendingFirstFinishes,1);
  assert.equal(result.all.dailyChallenge.sevenDayReturnPct,null);
  assert.equal(summary().seven_day_returns,0);
  assert.equal(summary().pending_first_finishes,1);
  assert.equal(summary().completion_pct,50);
  assert.equal(summary('wide').evidence_check_pct,100);
});

test('D1 and private JSON pool counts by width and exclude partial follow-up, expired and impossible rates',async t=>{
  const {db,report,summary,add,env}=reports(t);
  for(const [lag,width,first,returned] of [[29,'compact',4,2],[9,'wide',6,1],[8,'wide',8,7],[0,'compact',2,1]]){
    add(lag,width+'/daily/cohort/first',first);
    add(lag,width+'/daily/cohort/returned',returned);
    add(lag,width+'/daily/claim/view',first*2);
    add(lag,width+'/daily/claim/finish',first);
    add(lag,width+'/daily/claim/check',returned);
  }
  add(30,'wide/daily/cohort/first',2000);
  add(3,'wide/daily/photo/view',10);
  add(3,'compact/daily/photo/finish',4);
  add(3,'compact/daily/photo/check',1);
  add(0,'compact/daily/claim/view/unknown',75);
  add(0,'small/daily/claim/finish',75);
  add(0,'compact/bottrial/guided/start',2);
  db.exec(sql);
  await worker.scheduled({},env);
  const pooled=summary();
  assert.deepEqual({...pooled},{
    audience:'all',views:50,first_answers:24,completion_pct:48,evidence_checks:12,evidence_check_pct:50,
    eligible_first_finishes:10,seven_day_returns:3,seven_day_return_pct:30,pending_first_finishes:10,
    browser_days:0,photo_views:10,photo_answers:4,photo_checks:1,claim_views:40,claim_answers:20,claim_checks:11,
  });
  const result=await (await report()).json();
  assert.equal(result.all.loopholeTrial.guided.starts,2);
  assert.equal(result.compact.dailyChallenge.sevenDayReturnPct,50);
  assert.equal(result.wide.dailyChallenge.sevenDayReturnPct,16.7);
  assert.equal(result.all.dailyChallenge.sevenDayReturnPct,30);
  assert.equal(result.all.dailyChallenge.checkPct,50);
  assert.equal(result.all.dailyChallenge.completionPct,48);
  assert.equal(result.all.dailyChallenge.claim.views,40);
  assert.equal(result.all.dailyChallenge.photo.finishes,4);
  assert.equal(result.compact.dailyChallenge.photo.completionPct,null);
  assert.equal(Object.values(result.dailyChallengeByDayUTC).reduce((n,v)=>n+v.finishes,0),24);
  add(10,'compact/daily/cohort/returned',20);
  add(10,'compact/daily/photo/finish',60);
  add(10,'compact/daily/photo/check',140);
  const impossible=summary();
  assert.equal(impossible.seven_day_return_pct,null);
  assert.equal(impossible.completion_pct,null);
  assert.equal(impossible.evidence_check_pct,null);
  assert.equal((await (await report()).json()).all.dailyChallenge.checkPct,null);
});

test('news counts first answers and finishes once across tabs, and only consecutive UTC days return',t=>{
  const {open,env,sent,setDay}=browser(t);
  const c=open();
  c.setMode('share');
  const start=c.noteNews('start');
  env.innerWidth=1000;
  open().noteNews('start');
  c.noteNews('finish',start);
  open().noteNews('finish',start);
  setDay(1);
  open().noteNews('start');
  open().noteNews('start');
  setDay(3);
  c.noteNews('start');
  assert.deepEqual(sent.map(r=>r.body).filter(s=>s.includes('/news/')),[
    'compact/news/start','compact/news/finish','wide/news/start','compact/news/return','wide/news/start'
  ]);
  assert.match(renderStats(c.snapshot().days,'all','news'), /Next-day returns/);
});

test('news honors opt-in, revocation, clearing, blocked storage and privacy signals', t=>{
  const {open,env,sent,setDay}=browser(t);
  const c=open();
  const day=c.noteNews('start');
  c.setMode('share');
  c.noteNews('finish',day);
  assert.equal(sent.length,0);
  setDay(1);
  c.noteNews('start');
  c.setMode('local');
  c.setMode('share');
  setDay(2);
  c.noteNews('start');
  c.clear();
  setDay(3);
  c.noteNews('start');
  for(const flag of [{globalPrivacyControl:true},{doNotTrack:'1'}]){
    env.navigator=flag;
    setDay(4);
    c.noteNews('start');
  }
  env.navigator={};
  env.localStorage=null;
  c.noteNews('start');
  assert.deepEqual(sent.map(r=>r.body).filter(s=>s.includes('/news/')),Array(3).fill('compact/news/start'));
});

test('news collector credits midnight finishes to start day and excludes unfinished return windows',async t=>{
  const {send,report,add}=reports(t);
  assert.equal((await send('compact/news/start')).status,204);
  assert.equal((await send('wide/news/score')).status,400);
  add(1,'compact/news/start',1);
  for(const action of ['late','return']) assert.equal((await send('compact/news/'+action)).status,204);
  add(2,'wide/news/start',4);
  add(2,'wide/news/finish',3);
  add(2,'wide/news/return',2);
  const {days,summary}=(await (await report()).json()).playTheNews;
  assert.equal(days.length,30);
  assert.equal(days[1].finishes,1);
  assert.equal(days[0].next_day_returns,null);
  assert.equal(days[1].next_day_return_pct,null);
  assert.equal(days[2].completion_pct,75);
  assert.equal(days[2].next_day_return_pct,50);
  assert.equal(days[3].next_day_return_pct,null);
  assert.deepEqual(summary,{player_days:6,finishes:4,completion_pct:66.7,eligible_player_days:4,
    next_day_returns:2,next_day_return_pct:50});
});
