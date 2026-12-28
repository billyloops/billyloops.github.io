import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {arcadeTotals, encode, shareableCode, summarize} from '../assets/engagement-schema.js';
import worker from '../analytics/worker.mjs';

const rounds = ['start','finish','retry','replay','home'];
const actions = {loophole:rounds, prompt:[...rounds,'copycozy','copymovie']};
const invalid = [
  'compact/arcade/loophole/copycozy', 'wide/arcade/loophole/copymovie',
  'compact/arcade/prompt/copy', 'compact/arcade/prompt/copyother',
  'compact/arcade/prompt/start/Billy', 'compact/arcade/prompt/https://example.invalid',
  'compact/arcade/prompt/start?text=cozy', 'compact/arcade/prompt/start\n',
  'compact/arcade/Billy/start', 'mobile/arcade/prompt/start', 'wide/arcade/prompt',
];

test('arcade labels use the same fixed vocabulary for local counts and sharing', () => {
  for (const width of ['compact','wide']) {
    for (const [game, keys] of Object.entries(actions)) {
      for (const action of keys) {
        const code = [width,'arcade',game,action].join('/');
        assert.equal(encode(width,'arcade',game,action),code);
        assert.equal(shareableCode(code),true);
      }
    }
  }
  for (const code of invalid) assert.equal(shareableCode(code),false);
  assert.equal(encode('compact','arcade','loophole','copycozy'),null);
  assert.equal(encode('compact','arcade','prompt','a living room'),null);
  const ignored = Object.fromEntries(invalid.map(code => [code,42]));
  assert.deepEqual(arcadeTotals(summarize({day:ignored})), {
    loophole:{start:0,finish:0,retry:0,replay:0,home:0},
    prompt:{start:0,finish:0,retry:0,replay:0,home:0,copycozy:0,copymovie:0},
  });
});

test('synthetic collector and private SQL view agree by game, UTC day and layout', async t => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const schema = readFileSync(new URL('../analytics/schema.sql',import.meta.url),'utf8');
  db.exec(schema);
  db.exec("INSERT INTO daily VALUES(date('now'),'wide/bottrial/guided/start',3)");
  db.exec(schema);
  const env = {
    REPORT_TOKEN:'local-test-only'.repeat(3),
    STAGING_DB:{prepare(sql) {
      const stmt = db.prepare(sql);
      return {
        all:() => ({results:stmt.all()}),
        bind:(...args) => ({run:() => stmt.run(...args)}),
      };
    }},
  };
  const post = (body, extra={}) => worker.fetch(new Request('https://counts.invalid/event', {
    method:'POST',body,headers:{Origin:'https://billyloops-preview.invalid',
      'Content-Type':'text/plain','Content-Length':String(body.length),...extra},
  }),env);
  const report = (headers={}) => worker.fetch(new Request('https://counts.invalid/report',{headers}),env);
  assert.equal((await report()).status,401);
  for (const code of invalid) assert.equal((await post(code)).status,400,code);
  const start = 'compact/arcade/prompt/start';
  for (const headers of [{DNT:'1'},{'Sec-GPC':'1'},{Origin:'https://other.invalid'}]) {
    assert.equal((await post(start,headers)).status,403);
  }
  assert.equal(db.prepare('SELECT count(*) AS n FROM daily').get().n,1);

  for (const [game, keys] of Object.entries(actions)) {
    for (const action of keys) {
      for (const width of ['wide','compact']) {
        assert.equal((await post([width,'arcade',game,action].join('/'))).status,204);
      }
    }
  }
  assert.equal((await post(start)).status,204);
  assert.equal((await post('wide/arcade/loophole/retry')).status,204);
  db.exec(`INSERT INTO daily VALUES
    (date('now','-1 day'),'wide/arcade/prompt/copymovie',4),
    (date('now'),'compact/arcade/loophole/copycozy',99),
    (date('now','+1 day'),'wide/arcade/prompt/start',99)`);
  const response = await report({Authorization:'Bearer '+env.REPORT_TOKEN});
  assert.equal(response.status,200);
  assert.equal(response.headers.get('Cache-Control'),'no-store');
  assert.equal(response.headers.has('Access-Control-Allow-Origin'),false);
  const data = await response.json();
  assert.deepEqual(data.all.arcade,{
    loophole:{start:2,finish:2,retry:3,replay:2,home:2},
    prompt:{start:3,finish:2,retry:2,replay:2,home:2,copycozy:2,copymovie:6},
  });
  assert.equal(data.wide.arcade.loophole.retry,2);
  assert.equal(data.compact.arcade.prompt.start,2);
  assert.equal(data.all.loopholeTrial.guided.starts,3);
  assert.equal(data.all.missions.loophole.launches,0);
  assert.equal(data.all.missions.loophole.finishes,0);

  const rows = db.prepare('SELECT * FROM arcade_daily ORDER BY day DESC').all();
  assert.equal(rows.length,30*2*2);
  const today = rows[0].day;
  assert.equal(data.arcadeByDayUTC[today].all.prompt.copymovie,2);
  assert.equal(Object.keys(data.arcadeByDayUTC).length,2);
  for (const {day,layout,game,starts,finishes,retries,replays,home_starts,cozy_copies,movie_copies} of rows) {
    const counts = {start:starts,finish:finishes,retry:retries,replay:replays,home:home_starts};
    if (game==='prompt') Object.assign(counts,{copycozy:cozy_copies,copymovie:movie_copies});
    else assert.deepEqual([cozy_copies,movie_copies],[null,null]);
    if (day in data.arcadeByDayUTC) assert.deepEqual(counts,data.arcadeByDayUTC[day][layout][game]);
    else assert.ok(Object.values(counts).every(n => n===0));
  }
});
