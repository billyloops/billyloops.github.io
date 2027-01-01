import test from 'node:test';
import assert from 'node:assert/strict';
import { counter, clean } from '../assets/engagement.js';
import {
  comparisonTotals, encode, layouts, loopholeTotals, shareableCode, summarize, validCode,
} from '../assets/engagement-schema.js';
import { renderStats } from '../assets/engagement-view.js';

const actions = ['start','finish','answer','correct','solve','replay'];
const variants = ['guided','choice'];
const bucket = 'billyloops.activity.v1';
function mock(options = {}) {
  const saved = new Map();
  const requests = [];
  const env = {
    innerWidth: 360,
    navigator: {},
    localStorage: {
      getItem: k => saved.get(k) ?? null,
      setItem: (k,v) => saved.set(k,v),
      removeItem: k => saved.delete(k),
    },
    fetch: async (url, args) => requests.push(args.body),
    ...options,
  };
  const count = counter(env, 'https://unit.invalid/event');
  const record = detail => count.track('lesson','loophole',detail);
  return {saved, requests, env, count, record};
}

test('two widths and twelve precise comparison actions are local only', () => {
  for (const layout of layouts) for (const version of variants) for (const action of actions) {
    const code = encode(layout, 'lesson','loophole',version+action);
    assert.equal(code, layout+'/lesson/loophole/'+version+action);
    assert.ok(validCode(code));
    assert.equal(shareableCode(code), false);
  }
  for (const invalid of ['choice','start','guidedstart2','choiceStart','choice/answer','choiceother','choicecorrect ']) {
    assert.equal(encode('wide','lesson','loophole',invalid), null);
  }
  assert.equal(encode('wide','lesson','racing','choicestart'), null);
  assert.equal(encode('wide','step','loophole','choicestart'), null);
});

test('comparison never posts, ordinary opted-in events still post, no retroactive sharing', () => {
  const {count, record, requests, saved} = mock();
  record('begin');
  count.setMode('share');
  const data = JSON.parse(saved.get(bucket));
  data.last -= 31;
  saved.set(bucket,JSON.stringify(data));
  for (const version of variants) for (const action of actions) record(version+action);
  assert.deepEqual(requests, []);
  record('finish');
  count.track('share','loophole','copy');
  assert.deepEqual(requests, ['compact/visit/first','compact/lesson/loophole/finish','compact/share/loophole/copy']);
  const total = summarize(count.snapshot().days);
  assert.equal(loopholeTotals(total).tutorialStarts,1);
  assert.equal(loopholeTotals(total).tutorialCompletions,1);
  for (const v of variants) assert.deepEqual(comparisonTotals(total,v),
    {start:1,finish:1,answer:1,correct:1,solve:1,replay:1});
});

test('local counts persist through reload and clear, legacy counts remain distinct', () => {
  const {env,count,record} = mock();
  for (const k of ['choicestart','choicefinish','choiceanswer','choicesolve','begin','finish','open','download','lesson']) record(k);
  count.track('bundle','loophole');
  const next = counter(env,'');
  assert.equal(next.snapshot().setting,'local');
  const total = summarize(next.snapshot().days);
  assert.deepEqual(comparisonTotals(total,'choice'),{start:1,finish:1,answer:1,solve:1,correct:0,replay:0});
  assert.deepEqual(loopholeTotals(total),{plays:0,tutorialStarts:1,tutorialCompletions:1,
    pdfOpens:1,downloadRequests:1,classfulClicks:1,sources:{home:0,game:0,lesson:1}});
  assert.equal(total('bundle/loophole'),1);
  next.clear();
  assert.deepEqual(next.snapshot().days,{});
});

test('global privacy signals and local opt-out suppress comparison records', () => {
  for (const opts of [{navigator:{globalPrivacyControl:true}},{navigator:{doNotTrack:'yes'}},{doNotTrack:'1'}]) {
    const {count,record,requests,saved} = mock(opts);
    count.setMode('share');
    record('choicestart');
    assert.deepEqual(count.snapshot().days,{});
    assert.equal(count.snapshot().setting,'blocked');
    assert.equal(saved.size,0);
    assert.deepEqual(requests,[]);
  }
  const {count,record,requests} = mock();
  count.setMode('off');
  const before = count.snapshot();
  record('guidedstart');
  assert.deepEqual(count.snapshot(),before);
  assert.deepEqual(requests,[]);
});

test('unavailable storage uses only memory and does not post', () => {
  const {count,record,requests} = mock({localStorage:null});
  count.setMode('share');
  record('choicestart');
  assert.ok(count.snapshot().temporary);
  assert.equal(summarize(count.snapshot().days)('lesson/loophole/choicestart'),1);
  assert.deepEqual(requests,[]);
});

test('daily limits, strict validation and 30-day expiry apply to comparison actions', () => {
  const code = 'compact/lesson/loophole/choicestart';
  const {days} = clean({days:{
    '2026-11-27':{[code]:2},
    '2026-11-28':{[code]:3,[code+'junk']:9},
    '2026-12-27':{[code]:1000000,'compact/lesson/loophole/guidedstart':-1},
  }}, Date.parse('2026-12-27T08:00:00Z'));
  assert.deepEqual(days,{'2026-11-28':{[code]:3},'2026-12-27':{[code]:999999}});
});

test('rendered comparison is first, denominator counts all starts, filters isolate widths', () => {
  const {count,record,env} = mock();
  for (const key of ['choicestart','choicefinish','choiceanswer','choicecorrect','choicesolve','choicestart','choicereplay']) record(key);
  env.innerWidth=1200;
  for (const key of ['guidedstart','guidedfinish','guidedanswer','guidedsolve']) record(key);
  const render = width => renderStats(count.snapshot().days,width);
  assert.ok(render('all').startsWith('<section class="compare"'));
  assert.ok(render('all').includes('First try correct</th><td>0 / 1</td><td>1 / 2</td>'));
  assert.ok(render('all').includes('Replay starts</th><td>0 / 1</td><td>1 / 2</td>'));
  assert.ok(render('compact').includes('Challenge solved</th><td>—</td><td>1 / 2</td>'));
  assert.ok(render('wide').includes('Challenge solved</th><td>1 / 1</td><td>—</td>'));
  record('choiceanswer');
  assert.ok(render('wide').includes('Challenge tried</th><td>1 / 1</td><td>1 recorded</td>'));
  assert.doesNotMatch(render('wide'), /NaN|Infinity|\/ 0<\/td>/);
});
