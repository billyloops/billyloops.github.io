import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {counter} from '../assets/engagement.js';
import {games,missions,shareableCode} from '../assets/engagement-schema.js';
import {pickCards,pickFor,pickSteps} from '../assets/pick-catalog.js';
import worker from '../analytics/worker.mjs';
import {summarizePicks,picksCSV} from '../play-the-news/dashboard/picks.js';
import {widths} from '../play-the-news/dashboard/insights.js';

const url = 'https://test.invalid';
const pref = 'billyloops.activity.preference.v1';
const tabKey = 'billyloops.pick.v1';

function storage() {
  const data = new Map();
  return {data, getItem:k=>data.get(k)??null, setItem:(k,v)=>data.set(k,v), removeItem:k=>data.delete(k)};
}
function client(share=true) {
  const sent=[], listeners={}, watched=new Set();
  const env={
    innerWidth:390, navigator:{}, localStorage:storage(), sessionStorage:storage(),
    document:{visibilityState:'visible', addEventListener:(name,f)=>listeners[name]=f},
    IntersectionObserver:class {
      constructor(fn, options) { assert.equal(options.threshold,0.5); listeners.observe=fn; }
      observe(card) { watched.add(card); }
      unobserve(card) { watched.delete(card); }
    },
    async fetch(endpoint,options) {
      sent.push({endpoint,...options});
    },
  };
  const next=()=>counter(env,url+'/event',{autoVisit:false});
  const stats=next();
  if (share) stats.setMode('share');
  function mount(key='scam') {
    const handlers={};
    const card={isConnected:true,addEventListener:(type,fn,cap)=>{assert.equal(cap,true);handlers[type]=fn;}};
    stats.watchPick(card,key);
    return {
      card,
      show:(ratio=1)=>listeners.observe?.([{target:card,isIntersecting:ratio>0,intersectionRatio:ratio}]),
      click:(opts={})=>handlers[opts.type??'click']?.({button:0,type:'click',isTrusted:true,...opts}),
    };
  }
  const events=()=>sent.map(x=>x.body).filter(code=>code.includes('/pick/'));
  return {env,stats,sent,events,mount,next,watched,listeners};
}

test('fixed pick catalog covers all published hosts, next missions and game IDs, excluding family voting',()=>{
  const hosts = ['Billy','Kaia','Kip','Lumi','Vega'];
  for (const key of ['claim','photo']) for (const name of hosts) {
    assert.equal(pickFor(key,name),pickCards[key+'-'+name.toLowerCase()]);
  }
  for (const source of ['scam','news','weekly','trail','room','stars','reef','pizza',
    'bot','race','wingman','echo','alignment','agent','arena','xray','retrieval','reasoning']) {
    assert.equal(pickFor(source).key,source);
  }
  assert.equal(pickFor('night').key,null);
  assert.equal(Object.keys(pickCards).length,40);
  const entries=readFileSync(new URL('../assets/missions.js',import.meta.url),'utf8');
  const cycle=Array.from(entries.matchAll(/^  (\w+): \{ title: .*?next: '(\w+)'/gm));
  assert.equal(cycle.length,Object.keys(missions).length);
  for (const [,from,to] of cycle) {
    assert.equal(pickFor(to).from,missions[from]);
    assert.ok(pickFor(to).targets.includes(to));
  }
  for (const [key,card] of Object.entries(pickCards)) {
    assert.equal(card.key,key);
    assert.ok(card.from && card.title && hosts.includes(card.name));
    for (const game of card.targets) assert.ok(Object.hasOwn(games,game),game);
    for (const width of ['wide','compact']) for (const step of pickSteps) {
      assert.ok(shareableCode(width+'/pick/'+key+'/'+step));
      assert.equal(shareableCode(width+'/pick/'+key+'/late'+step),step!=='shown');
    }
  }
  for (const name of ['night','unknown','__proto__','claim-anna','foo/bar','scam?player=1']) {
    assert.equal(shareableCode('wide/pick/'+name+'/shown'),false);
  }
});

test('one foreground display, one click and one matching start and finish across pages and rotations',()=>{
  const {stats,env,mount,events,sent,watched,next,listeners}=client();
  const {card,show,click}=mount();
  show(0.49);
  env.document.visibilityState='hidden';
  show();
  assert.deepEqual(events(),[]);
  env.document.visibilityState='visible';
  listeners.visibilitychange();
  assert.ok(watched.has(card));
  show(0.5);
  show();
  assert.equal(watched.has(card),false);
  stats.watchPick(card,'scam');
  env.innerWidth=1100;
  click({isTrusted:false});
  assert.deepEqual(events(),['compact/pick/scam/shown']);
  click();click();
  assert.ok(env.sessionStorage.getItem(tabKey));
  const game=next();
  game.gameView('agentLab');
  game.noteGame('agentLab','finish');
  assert.equal(events().length,2);
  game.noteGame('agentLab','start');
  game.noteGame('agentLab','start');
  game.noteGame('agentLab','finish');
  game.noteGame('agentLab','finish');
  assert.equal(env.sessionStorage.getItem(tabKey),null);
  assert.deepEqual(events(),pickSteps.map(step=>'compact/pick/scam/'+step));
  for (const call of sent.filter(x=>x.body.includes('/pick/'))) {
    assert.equal(call.endpoint,url+'/event');
    assert.equal(call.credentials,'omit');
    assert.equal(call.referrerPolicy,'no-referrer');
    assert.equal(call.keepalive,true);
  }
  assert.ok(!JSON.stringify([...env.localStorage.data]).includes('/pick/'));
});

test('only a genuine same-tab choice can be credited and only for the selected game',()=>{
  for (const flags of [{ctrlKey:true},{metaKey:true},{shiftKey:true},{type:'auxclick',button:1}]) {
    const {stats,mount,events}=client();
    mount().click(flags);
    stats.noteGame('agentLab','start');
    assert.deepEqual(events(),['compact/pick/scam/shown','compact/pick/scam/clicked']);
  }
  const {stats,env,mount,events}=client();
  mount('scam').click();
  stats.noteGame('weekly','start');
  stats.noteGame('agentLab','start');
  assert.equal(events().length,2);
  assert.equal(env.sessionStorage.getItem(tabKey),null);
  mount('claim-billy').click();
  const start=stats.noteNews('start');
  stats.noteNews('finish',start);
  assert.deepEqual(events().slice(2),pickSteps.map(step=>'compact/pick/claim-billy/'+step));
  mount('room').click();
  stats.noteGame('studioPizza','start');
  stats.noteGame('studioReef','finish');
  assert.equal(events().at(-1),'compact/pick/room/started');
  stats.noteGame('studioPizza','finish');
  assert.equal(events().at(-1),'compact/pick/room/completed');
});

test('no opt-in, revoked consent, clear stats, GPC, DNT, invalid codes and unavailable storage fail closed',()=>{
  for(const before of [()=>{}, c=>c.stats.setMode('off'), c=>c.env.navigator.doNotTrack='1',
    c=>c.env.navigator.globalPrivacyControl=true,c=>{c.env.localStorage=null;}]) {
    const c=client(false);
    before(c);
    const action=c.mount();
    action.show();
    action.click();
    c.stats.track('pick','scam','started');
    assert.deepEqual(c.events(),[]);
    assert.equal(c.env.sessionStorage.data.size,0);
  }
  for (const stop of [c=>c.stats.setMode('local'),c=>c.stats.setMode('off'),c=>c.stats.clear()]) {
    const c=client();
    c.mount().click();
    stop(c);
    c.stats.setMode('share');
    c.stats.noteGame('agentLab','start');
    assert.equal(c.env.sessionStorage.data.size,0);
    assert.equal(c.events().length,2);
  }
  const c=client();
  c.mount('night').click();
  c.stats.track('pick','scam','clicked');
  const dismissed=c.mount();
  dismissed.card.isConnected=false;
  dismissed.show();
  assert.deepEqual(c.events(),[]);
  c.env.sessionStorage=null;
  c.mount().click();
  c.stats.noteGame('agentLab','start');
  assert.equal(c.events().length,2);
  c.env.localStorage.removeItem(pref);
  c.mount('arena').click();
  assert.equal(c.events().length,2);
});

test('30-minute time limit, tampered values and interrupted starts cannot credit later play',t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.parse('2027-01-20T16:00Z')});
  const {stats,mount,env,events}=client();
  mount().click();
  const selected=JSON.parse(env.sessionStorage.getItem(tabKey));
  for(const patch of [{day:1},{until:Date.now()+31*60000},{width:'user input'},{key:'constructor'},{game:'arena'}]) {
    env.sessionStorage.setItem(tabKey,JSON.stringify({...selected,...patch}));
    stats.noteGame('agentLab','start');
    assert.equal(events().length,2);
    assert.equal(env.sessionStorage.getItem(tabKey),null);
  }
  mount().click();
  t.mock.timers.tick(30*60000);
  stats.noteGame('agentLab','start');
  assert.equal(events().length,4);
  mount().click();
  stats.noteGame('agentLab','start');
  t.mock.timers.tick(30*60000);
  stats.noteGame('agentLab','finish');
  assert.equal(events().length,7);
});

test('the actual collector folds midnight events into the display day and the private report preserves screen filters',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.parse('2026-12-29T23:59Z')});
  const db = new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.function('date',{varargs:true},(day,delta='0 days')=>
    new Date((day==='now'?Date.now():Date.parse(day))+parseInt(delta)*86400000).toISOString().slice(0,10));
  db.exec(readFileSync(new URL('../analytics/schema.sql',import.meta.url),'utf8'));
  const STAGING_DB={prepare(sql) {
    const stmt=db.prepare(sql);
    return {all:()=>({results:stmt.all()}),bind:(...args)=>({run:()=>stmt.run(...args)})};
  }};
  const secret='test-fixture-only-'.repeat(3);
  const config={STAGING_DB,NEWS_DASHBOARD_KEY:secret};
  const Origin='https://billyloops-preview.invalid';
  const write=(body,headers={})=>worker.fetch(new Request(url+'/event',{method:'POST',body,
    headers:{Origin,'Content-Length':String(body.length),...headers}}),config);
  const read=(token=secret)=>worker.fetch(new Request(url+'/games-report',{
    headers:{Origin,Authorization:'Bearer '+token}}),config);
  assert.equal((await read('fake')).status,401);
  assert.equal((await write('wide/pick/night/shown')).status,400);
  assert.equal((await write('wide/pick/scam/name')).status,400);
  assert.equal((await write('wide/pick/scam/shown',{'Sec-GPC':'1'})).status,403);
  assert.equal((await write('wide/pick/scam/shown',{DNT:'1'})).status,403);
  const {mount,stats,events,env}=client();
  const item=mount('claim-kaia');
  item.show();
  assert.equal((await write(events()[0])).status,204);
  t.mock.timers.tick(120000);
  env.innerWidth=1240;
  item.click();
  stats.noteGame('scam','start');
  stats.noteGame('scam','finish');
  for (const body of events().slice(1)) {
    assert.match(body,/^compact\/pick\/claim-kaia\/late/);
    assert.equal((await write(body)).status,204);
  }
  assert.equal((await write('wide/pick/claim-kaia/shown')).status,204);
  assert.equal((await write('wide/pick/arena/shown')).status,204);
  assert.equal((await write('wide/pick/arena/clicked')).status,204);
  assert.equal(db.prepare("SELECT count(*) AS n FROM daily WHERE code LIKE '%/late%'").get().n,0);
  const response=await read();
  assert.equal(response.status,200);
  assert.equal(response.headers.get('cache-control'),'no-store');
  const {days}=await response.json();
  assert.equal(days[2].picks,undefined);
  const complete={shown:1,clicked:1,started:1,completed:1};
  assert.deepEqual(days[1].picks,{'claim-kaia':complete});
  assert.deepEqual(days[1].widths.wide.picks,{});
  assert.deepEqual(days[0].widths.compact.picks,{});
  assert.equal(days[1].games.scam.players,0);
  const summary=summarizePicks(days);
  assert.deepEqual(summary.total,{shown:3,clicked:2,started:1,completed:1,consistent:true});
  assert.equal(summary.hosts.length,5);
  assert.equal(summary.hosts[0].name,'Kaia');
  assert.equal(summary.hosts[0].shown,3);
  assert.equal(summary.cards.length,2);
  assert.equal(summary.cards[0].shown,2);
  assert.equal(summary.since,'2026-12-29');
  assert.equal(summary.through,'2026-12-30');
  const small=summarizePicks(widths(days,'compact'));
  assert.deepEqual(small.total,{...complete,consistent:true});
  assert.equal(summarizePicks(widths(days,'wide')).total.shown,2);
  assert.equal(summarizePicks(days.slice(0,1)).total.completed,0);
  const csv=picksCSV(small,'compact');
  assert.equal(csv.trim().split('\r\n').length,2);
  assert.ok(csv.includes('2026-12-29,compact,"Kaia","Hallucination Hunter","Spot the Scam",1,1,1,1'));
  assert.ok(!csv.includes(secret));
});

test('empty, unavailable and interrupted reports stay distinct',()=>{
  const row=picks=>({day:'2026-12-29',picks});
  const complete={shown:1,clicked:1,started:1,completed:1};
  assert.equal(summarizePicks([row()]),null);
  for(const bad of [[],null,{personal:complete},{scam:{...complete,clicked:-1}},{scam:{...complete,shown:'1'}}]) {
    assert.equal(summarizePicks([row(bad)]),null);
  }
  assert.equal(summarizePicks([row({})]).total.shown,0);
  const partial=summarizePicks([row({scam:{...complete,clicked:0},news:complete})]);
  assert.equal(partial.total.consistent,false);
  assert.equal(partial.cards.find(r=>r.key==='scam').consistent,false);
  assert.equal(partial.hosts.find(r=>r.name==='Billy').consistent,true);
});

test('every eligible card and destination credits exactly once without duplicating existing player-day totals',()=>{
  for (const {key,targets} of Object.values(pickCards)) for (const id of targets) {
    const {mount,stats,events,sent}=client();
    const run=()=>{
      if (id==='news') stats.noteNews('finish',stats.noteNews('start'));
      else {
        stats.noteGame(id,'start');
        stats.noteGame(id,'finish');
      }
    };
    run(); // A direct play of the same game earlier today.
    mount(key).click();
    run();
    run();
    assert.deepEqual(events(),pickSteps.map(step=>'compact/pick/'+key+'/'+step),key+' → '+id);
    assert.equal(sent.filter(x=>x.body.endsWith('/seenstart')).length,1);
    assert.equal(sent.filter(x=>x.body.endsWith('/seenfinish')).length,1);
  }
});

test('clearing consent from another tab and browser storage failures stop the handoff',()=>{
  const {env,mount,next,events}=client();
  const handlers={};
  env.addEventListener=(type,fn)=>handlers[type]=fn;
  const game=next();
  mount().click();
  handlers.storage({key:pref,newValue:'off'});
  assert.equal(env.sessionStorage.data.size,0);
  game.noteGame('agentLab','start');
  assert.equal(events().length,2);
  mount().click();
  handlers.storage({key:null});
  assert.equal(env.sessionStorage.data.size,0);
  Object.defineProperty(env,'sessionStorage',{get(){throw Error('unavailable')}});
  mount().click();
  game.noteGame('agentLab','start');
  assert.equal(events().length,6);
});
