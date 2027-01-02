import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {counter} from '../assets/engagement.js';
import {games, shareableCode} from '../assets/engagement-schema.js';
import worker from '../analytics/worker.mjs';
import {gameFlow,compare,gamesCSV,validGames} from '../play-the-news/dashboard/games.js';
import {widths} from '../play-the-news/dashboard/insights.js';

const url='https://test.invalid';
const day=86400000;
function client() {
  const store=new Map(), sent=[];
  const env={innerWidth:360,navigator:{},document:{visibilityState:'visible'},
    localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
    async fetch(_,options){sent.push(options.body)}};
  const stats=counter(env,url+'/event',{autoVisit:false});
  return {stats,env,store,events:()=>sent.filter(code=>!code.includes('/visit/'))};
}

test('only visible opted-in play controls count, once per game, and view-only days never earn a return', t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.parse('2027-01-01')});
  const {stats,env,store,events}=client();
  stats.gameView('weekly');
  assert.equal(store.size,0);
  stats.setMode('share');
  env.document.visibilityState='hidden';
  stats.gameView('weekly');
  env.document.visibilityState='visible';
  env.navigator.doNotTrack='1';
  stats.gameView('weekly');
  env.navigator.doNotTrack='';
  env.navigator.globalPrivacyControl=true;
  stats.gameView('weekly');
  env.navigator.globalPrivacyControl=false;
  stats.gameView('bad');
  stats.gameView('constructor');
  assert.deepEqual(events(),[]);
  let visible;
  env.document.addEventListener=()=>{};
  env.IntersectionObserver=class {constructor(fn){visible=fn} observe(){}};
  stats.watchGame('weekly',{});
  visible([{isIntersecting:true,intersectionRatio:0.1}]);
  assert.deepEqual(events(),[]);
  visible([{isIntersecting:true,intersectionRatio:0.5}]);
  stats.gameView('weekly');
  stats.noteGame('weekly','finish');
  assert.deepEqual(events(),['compact/games/weekly/view']);
  t.mock.timers.tick(day);
  stats.noteGame('weekly','start');
  stats.gameView('weekly');
  stats.noteGame('weekly','start');
  stats.noteGame('weekly','finish');
  stats.noteGame('weekly','finish');
  assert.deepEqual(events().slice(1),['compact/games/weekly/view','compact/games/weekly/seenstart','compact/games/weekly/seenfinish']);
  stats.setMode('local');
  stats.gameView('scam');
  stats.noteGame('scam','start');
  stats.setMode('off');
  stats.gameView('scam');
  assert.equal(events().length,4);
});

test('Standalone games earn separate player-days and same-game returns', t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.parse('2027-01-01')});
  const {stats,events}=client();
  const play=id=>{
    stats.noteGame(id,'start');
    stats.noteGame(id,'finish');
  };
  const ids = ['alignment','xray','echoTide','agentLab','arena','latent','redTeam'];
  ids.forEach(play);
  assert.deepEqual(events(),[]);
  stats.setMode('share');
  for (const id of ids) {
    play(id);
    play(id);
  }
  t.mock.timers.tick(day);
  play('xray');
  assert.deepEqual(events().filter(e=>e.endsWith('/return')),['compact/games/xray/return']);
  ids.forEach(play);
  for (const id of ids) {
    const prefix='compact/games/'+id+'/';
    assert.deepEqual(events().filter(e=>e.startsWith(prefix)).map(e=>e.slice(prefix.length)),
      ['view','seenstart','seenfinish','view','seenstart','return','seenfinish']);
  }
});

test('all game views, starts and finishes preserve original totals and share one width and date',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.parse('2027-01-02T23:59Z')});
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.function('date',{varargs:true},(base,delta='0 days')=>
    new Date((base==='now'?Date.now():Date.parse(base))+parseInt(delta)*day).toISOString().slice(0,10));
  db.exec('CREATE TABLE daily(day TEXT,code TEXT,n INTEGER,PRIMARY KEY(day,code)) WITHOUT ROWID');
  const DB={prepare(sql){const stmt=db.prepare(sql);return {
    all:()=>({results:stmt.all()}),bind:(...args)=>({run:()=>stmt.run(...args)})};}};
  const key='fixture-only-'.repeat(4);
  const config={DB,COLLECTION:'enabled',NEWS_DASHBOARD_KEY:key};
  const origin='https://billyloops.com';
  const {stats,env,events}=client();
  stats.setMode('share');
  let offset=0;
  async function flush(){
    for(const body of events().slice(offset)){
      const res=await worker.fetch(new Request(url+'/event',{method:'POST',body,
        headers:{Origin:origin,'Content-Length':String(body.length)}}),config);
      assert.equal(res.status,204,body);
      offset++;
    }
  }
  for(const id in games) stats.gameView(id);
  env.innerWidth=1200;
  const started=stats.noteNews('start');
  for(const id in games) if(id!=='news') stats.noteGame(id,'start');
  await flush();
  t.mock.timers.tick(120000);
  stats.noteNews('finish',started);
  for(const id in games) if(id!=='news') stats.noteGame(id,'finish');
  stats.noteGame('scam','start');
  await flush();
  assert.ok(events().includes('compact/games/scam/return'));
  assert.equal(stats.snapshot().days['2027-01-02']['compact/news/start'],1);
  assert.equal(stats.snapshot().days['2027-01-03']['compact/news/late'],1);
  db.exec("INSERT INTO daily VALUES('2027-01-02','wide/news/start',4),('2027-01-02','pv/page/news',999)");
  const res=await worker.fetch(new Request(url+'/games-report',{headers:{Origin:origin,Authorization:'Bearer '+key}}),config);
  const data=await res.json();
  assert.ok(validGames(data));
  for(const id in games) {
    assert.deepEqual(data.days[1].widths.compact.exposure[id],{views:1,starts:1,finishes:1});
    assert.equal(data.days[1].games[id].finishes,1);
    assert.equal(data.days[1].games[id].players,id==='news'?5:1);
  }
  assert.equal(gameFlow(data.days,'news').startRate,100);
  assert.equal(gameFlow(widths(data.days,'wide'),'news').startRate,null);
  assert.equal(gameFlow(data.days,'all').views,Object.keys(games).length+1);
  assert.match(gamesCSV(data.days,'news'),/Play the News,2027-01-02,5,1,20,.*1,1,1,100,100/);
  for (const [id, name] of [
    ['alignment','Alignment Protocol'], ['xray','Prompt X-Ray'],
    ['echoTide','Echo Tide: Abyssal Swarm 3D'], ['agentLab','Glass-Box AI Agent Lab'],
    ['arena','Blind Frontier Model Arena'], ['latent','Latent Odyssey 3D'],
    ['redTeam','AI Safety Red-Team Gauntlet'],
  ]) {
    assert.equal(games[id],name);
    assert.ok(gamesCSV(data.days,id).includes(name+',2027-01-02,1,1,100,'));
    assert.ok(!shareableCode('wide/games/'+id+'/start/private'));
  }
  assert.ok(!shareableCode('wide/games/unknown/view'));
  assert.ok(!shareableCode('compact/news/view/private'));
  assert.equal(compare(data.days,'views')[0].id,'scam');
  data.days[0].exposure.news.starts=3;
  assert.equal(gameFlow(data.days,'news').startRate,null);
  data.days[0].exposure.news.starts=-1;
  assert.equal(validGames(data),false);
});

test('late opt-in, revoked consent, storage errors and pending locks cannot backfill views',async()=>{
  const {stats,env,events}=client();
  const d=stats.noteNews('start');
  stats.setMode('share');
  stats.gameView('news');
  stats.noteNews('finish',d);
  assert.deepEqual(events(),[]);
  const queue=[];
  env.navigator.locks={async request(_,fn){queue.push(fn)}};
  stats.gameView('weekly');
  stats.setMode('local');
  stats.setMode('share');
  queue.shift()();
  delete env.navigator.locks;
  env.localStorage.setItem=()=>{throw Error('storage full')};
  stats.gameView('bot');
  assert.deepEqual(events(),[]);
  assert.equal(gameFlow([{games:{}}],'all'),null);
});

test('a privacy change in another tab cancels queued counts even after sharing resumes', t=>{
  t.mock.timers.enable({apis:['Date'], now:new Date(2027,0,1,12).getTime()});
  for (const action of ['clear','clear empty stats','withdraw then enable']) {
    const {stats:other,env,events,store}=client();
    const queue=[];
    let receive;
    env.navigator.locks={async request(_,apply){queue.push(apply)}};
    env.addEventListener=(type,fn)=>{if(type==='storage')receive=fn};
    const tab=counter(env,url+'/event',{autoVisit:false});
    other.setMode('share');
    const play=()=>{
      tab.noteGame('xray','start');
      tab.noteNews('start');
      tab.noteDaily('claim','view','2027-01-01');
    };
    if(action!=='clear empty stats') tab.track('start','hand');
    const initial=events();
    play();
    assert.equal(queue.length,3);
    if(action.startsWith('clear')){
      // Browsers omit storage events for keys that didn't exist.
      const removed=[];
      env.localStorage.removeItem=key=>{if(store.delete(key)) removed.push(key)};
      other.clear();
      for(const key of removed) receive({key,newValue:null});
    } else {
      other.setMode('local');
      other.setMode('share');
      receive({key:'billyloops.activity.preference.v1',newValue:''});
    }
    const reset=[...store];
    for(const apply of queue.splice(0))apply();
    assert.deepEqual(events(),initial,action);
    assert.deepEqual([...store],reset,action);
    play();
    for(const apply of queue)apply();
    assert.deepEqual(events().slice(initial.length),[
      'compact/games/xray/view','compact/games/xray/seenstart',
      'compact/news/view','compact/news/seenstart','compact/daily/claim/view',
    ],action);
  }
});
