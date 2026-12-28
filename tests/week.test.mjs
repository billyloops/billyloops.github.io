import { test } from 'node:test';
import assert from 'node:assert/strict';
import { counter } from '../assets/engagement.js';
import { DAILY_KEY } from '../assets/daily-stats.js';
import { followUps } from '../assets/follow-ups.js';
import { renderWeek, summarizeWeek } from '../assets/week-view.js';

function player(t) {
  const saved = new Map(), sent = [];
  const env = {
    innerWidth:375, navigator:{}, localStorage:{
      getItem:key => saved.get(key) ?? null,
      setItem:(key,value) => saved.set(key,value),
      removeItem:key => saved.delete(key),
    },
    async fetch(url, options) { sent.push(options.body); },
  };
  let now;
  const set = (offset,hour=12) => { now = new Date(2026,11,28+offset,hour); };
  set(0);
  t.mock.method(Date,'now',()=>+now);
  const iso = () => new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())).toISOString().slice(0,10);
  const open = () => counter(env,'https://example.invalid/count',{autoVisit:false});
  const finish = (c,game) => {
    c.noteDaily(game,'view',iso());
    c.noteDaily(game,'finish',iso());
  };
  return {env, saved, sent, open, set, iso, finish};
}

test('rolling seven local dates count distinct finishes across tabs and expire at midnight', t => {
  const {open,set,finish} = player(t);
  const c = open();
  finish(c,'claim');
  finish(open(),'claim');
  for (let i=0; i<7; i++) {
    set(i,23);
    finish(open(),'photo');
  }
  const whole = summarizeWeek(c.weekly());
  assert.equal(whole.played,7);
  assert.equal(whole.rounds,8);
  assert.equal(whole.both,true);
  assert.deepEqual(whole.calendar.map(d=>d.count),[2,1,1,1,1,1,1]);
  const html = renderWeek(c.weekly(), {streak:7});
  assert.match(html,/Weekly medal earned!/);
  assert.match(html,/Double play/);
  assert.match(html,/Dec 28 – Jan 3/);
  set(7,0);
  const next = summarizeWeek(c.weekly());
  assert.equal(next.played,6);
  assert.equal(next.rounds,6);
  assert.equal(next.both,false);
  assert.equal(next.calendar.at(-1).count,0);
  assert.match(renderWeek(c.weekly(),{streak:6}),/1 more day to your next medal/);
});

test('review results never generate analytics or days played and count each skill once', t => {
  const {open,set,iso,sent} = player(t);
  const c = open();
  c.setMode('share');
  const baseline = [...sent];
  c.noteReview('dates','solo',iso());
  c.noteReview('places','solo',iso());
  set(1);
  c.noteReview('dates','solo',iso());
  set(2);
  c.noteReview('tests','guided',iso());
  set(3);
  c.noteReview('places','miss',iso());
  const report = summarizeWeek(c.weekly());
  assert.equal(report.played,0);
  assert.equal(report.rounds,0);
  assert.equal(report.solo,2);
  assert.deepEqual(report.improved,['dates']);
  assert.equal(report.practice,'places');
  assert.match(renderWeek(c.weekly()),/Verifying locations/);
  assert.match(renderWeek(c.weekly(),{followUp:()=>{}}),/data-follow/);
  assert.deepEqual(sent,baseline);
  set(4);
  c.noteReview('places','solo',iso());
  assert.equal(summarizeWeek(c.weekly()).practice,'tests');
  c.setMode('local');
  assert.equal(summarizeWeek(c.weekly()).solo,3);
});

test('privacy pauses, clear actions and invalid events cannot inflate or disclose a summary', t => {
  const {open,env,iso,finish,saved} = player(t);
  const c = open();
  c.noteReview('dates','solo','2001-01-01');
  c.noteReview('places','bogus',iso());
  c.noteReview('<script>','solo',iso());
  assert.equal(saved.size,0);
  for (const signal of [{globalPrivacyControl:true},{doNotTrack:'1'}]) {
    env.navigator=signal;
    c.noteReview('dates','solo',iso());
    finish(c,'photo');
    assert.equal(c.weekly(),null);
    assert.equal(saved.size,0);
  }
  env.navigator={};
  c.setMode('off');
  c.noteReview('dates','solo',iso());
  assert.equal(c.weekly(),null);
  c.setMode('local');
  assert.deepEqual(c.weekly().days,{});
  finish(c,'photo');
  c.noteReview('dates','solo',iso());
  c.clearReviews();
  assert.equal(summarizeWeek(c.weekly()).rounds,1);
  assert.deepEqual(summarizeWeek(c.weekly()).improved,[]);
  c.clear();
  assert.equal(saved.has(DAILY_KEY),false);
  assert.deepEqual(c.weekly().days,{});
});

test('only the exact local date from the old daily format is imported, ignoring unknown and stale fields', t => {
  const {open,saved} = player(t);
  const c=open(), today=c.weekly().date;
  saved.set(DAILY_KEY,JSON.stringify({
    date:today-1, photo:{width:'compact',step:'check'}, claim:{width:'wide',step:'view'},
    week:{[today]:{skill:'<img>',outcome:'solo'},[today-7]:{photo:true},[today+1]:{claim:true}},
  }));
  assert.deepEqual(c.weekly().days,{[today-1]:{photo:true}});
  assert.doesNotMatch(renderWeek(c.weekly()),/<img>/);
});

test('a follow-up hint survives navigation but is discarded with the completed assignment', t => {
  const {env,set,iso} = player(t);
  const open = () => followUps(env.localStorage,iso());
  open().remember('places');
  set(1);
  const item = open().status().due;
  open().markHint(item);
  assert.equal(open().status().due.hinted,true);
  set(2);
  assert.equal(open().status().due.hinted,true);
  assert.equal(open().complete(item),true);
  set(3);
  open().remember('places');
  set(4);
  assert.equal(open().status().due.hinted,undefined);
});

test('a queued review cannot repopulate the week after clear', async t => {
  const {env,open,iso} = player(t);
  env.navigator.locks={request:(_,fn)=>Promise.resolve().then(fn)};
  const c = open();
  const pending = c.noteReview('dates','solo',iso());
  c.clear();
  await pending;
  assert.deepEqual(c.weekly().days,{});
});
