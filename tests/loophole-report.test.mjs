import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../analytics/worker.mjs';

const schema = readFileSync(new URL('../analytics/schema.sql', import.meta.url), 'utf8');
const host = 'https://counts.example.org/';
const staging = 'https://billyloops-preview.invalid', production = 'https://billyloops.com';
function setup(t) {
  const db = new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(schema);
  db.exec(schema); // Confirm idempotent schema installation.
  const env = {REPORT_TOKEN:'test'.repeat(12), STAGING_DB:{prepare(sql) {
    const stmt = db.prepare(sql);
    return {bind:(...values)=>({run:()=>stmt.run(...values)}), all:()=>({results:stmt.all()})};
  }}};
  const send = (body,headers={}) => worker.fetch(new Request(host+'event', {
    method:'POST', body, headers:{Origin:staging,'Content-Length':String(body.length),...headers}
  }),env);
  const report = (key=env.REPORT_TOKEN) => worker.fetch(new Request(host+'report',{
    headers:{Authorization:'Bearer '+key}
  }),env);
  const summary = () => db.prepare('SELECT * FROM loophole_trial_summary').all();
  return {db,env,send,report,summary};
}

test('study intake accepts only allowed actions and keeps browser-only events private',async t=>{
  const {db,env,send,report} = setup(t);
  const code = 'compact/bottrial/choice/start';
  for(const invalid of ['compact/lesson/loophole/choicestart','wide/lesson/loophole/guidedcorrect',
    'wide/bottrial/choice/email','wide/bottrial/choice/solve/42','compact/bottrial/third/start',
    'phone/bottrial/guided/flag','compact/bottrial/choice/answer']){
    assert.equal((await send(invalid)).status,400,invalid);
  }
  for (const headers of [{Origin:production},{DNT:'1'},{DNT:'yes'},{'Sec-GPC':'1'}]){
    assert.equal((await send(code,headers)).status,403);
  }
  assert.equal((await report('not authorized')).status,401);
  assert.equal(db.prepare('SELECT count(*) AS n FROM daily').get().n,0);
  for(const layout of ['compact','wide'])for(const variant of ['guided','choice']){
    for(const step of ['start','flag','correct','miss','solve','replay']){
      const event = [layout,'bottrial',variant,step].join('/');
      const res = await send(event);
      assert.equal(res.status,204,event);
      assert.equal(res.headers.get('access-control-allow-origin'),staging);
    }
  }
  assert.equal(db.prepare('SELECT count(*) AS n FROM daily').get().n,24);
  assert.equal((await send('compact/lesson/loophole/begin')).status,204);
  assert.equal((await send('wide/bundle/loophole')).status,204);
  db.exec(schema);
  const aggregate=await (await report()).json();
  assert.equal(aggregate.all.loophole.tutorialStarts,1);
  assert.equal(aggregate.all.bundle.loophole,1);
  assert.equal(aggregate.all.loopholeTrial.guided.starts,2);
  assert.equal(aggregate.all.loopholeTrial.choice.starts,2);
  env.DB=env.STAGING_DB;
  assert.equal((await send(code)).status,503);
  delete env.STAGING_DB;
  assert.equal((await send(code,{Origin:production})).status,503);
  env.COLLECTION='enabled';
  assert.equal((await send(code)).status,403);
  assert.equal((await send(code,{Origin:production})).status,204);
});

test('authenticated report pools starts, first answers, solves and replays by arm, day and layout',async t=>{
  const {db,send,report,summary} = setup(t);
  for(const row of summary()){
    assert.equal(row.starts,0);
    assert.equal(row.learning_pct,null);
    assert.equal(row.accuracy_pct,null);
  }
  for(const event of ['start','start','flag','correct','solve','replay']){
    assert.equal((await send('compact/bottrial/guided/'+event)).status,204);
  }
  for(const event of ['start','flag','miss','solve']){
    assert.equal((await send('wide/bottrial/guided/'+event)).status,204);
  }
  const today=db.prepare("SELECT date('now') AS day").get().day;
  const row=db.prepare("INSERT INTO daily VALUES(date('now',?),?,?)");
  row.run('-1 day','compact/bottrial/choice/start',2);
  row.run('-1 day','compact/bottrial/choice/correct',1);
  row.run('-1 day','compact/bottrial/guided/start',3);
  row.run('-1 day','wide/bottrial/guided/flag',2);
  row.run('-1 day','wide/bottrial/guided/correct',1);
  row.run('-1 day','wide/bottrial/guided/solve',2);
  row.run('-1 day','wide/lesson/loophole/choicecorrect',9);
  row.run('-30 days','wide/bottrial/choice/start',100);
  row.run('+1 day','wide/bottrial/choice/start',100);
  const res=await report();
  assert.equal(res.headers.get('access-control-allow-origin'),null);
  assert.equal(res.headers.get('cache-control'),'no-store');
  const data=await res.json();
  assert.equal(data.scope,'Synthetic test actions only');
  const trial=data.all.loopholeTrial;
  assert.deepEqual(trial.guided,{
    starts:6,flags:4,correct:2,misses:1,answers:3,solves:4,replays:1,
    learningPct:33.3,accuracyPct:66.7,flagPct:66.7,solvePct:66.7,replayPct:16.7,
  });
  assert.equal(trial.choice.learningPct,50);
  assert.equal(trial.choice.accuracyPct,100);
  assert.equal(data.all.loophole.tutorialStarts,0);
  assert.equal(data.compact.loopholeTrial.guided.starts,5);
  assert.equal(data.wide.loopholeTrial.guided.starts,1);
  assert.equal(data.wide.loopholeTrial.guided.flagPct,null);
  assert.equal(data.wide.loopholeTrial.guided.solvePct,null);
  assert.equal(data.wide.loopholeTrial.guided.learningPct,100);
  assert.equal(data.wide.loopholeTrial.choice.learningPct,null);
  assert.equal(Object.keys(data.loopholeTrialByDayUTC).length,2);
  const day=data.loopholeTrialByDayUTC[today];
  assert.equal(day.all.guided.starts,3);
  assert.equal(day.wide.guided.misses,1);
  assert.equal(day.compact.guided.correct,1);
  const sql=summary();
  assert.equal(sql.length,2);
  for(const {variant,...values} of sql){
    const expected=Object.fromEntries(Object.entries(trial[variant]).map(([key,v])=>[key.replace('Pct','_pct'),v]));
    assert.deepEqual(values,expected);
  }
  const daily=db.prepare('SELECT * FROM loophole_trial_daily').all();
  assert.equal(daily.length,30*2*2);
  for(const {day,layout,variant,...counts} of daily){
    for(const [metric,n] of Object.entries(counts)){
      assert.equal(n,data.loopholeTrialByDayUTC[day]?.[layout][variant][metric]??0);
    }
  }
});

test('report rejects retained local-only labels and suppresses impossible ratios',async t=>{
  const {db,report,summary}=setup(t);
  const insert=db.prepare("INSERT INTO daily VALUES(date('now',?),?,?)");
  insert.run('-1 day','compact/lesson/loophole/guidedstart',95);
  for (const event of ['flag','correct','solve','replay']){
    insert.run('0 day','wide/bottrial/choice/'+event,2);
  }
  insert.run('0 day','wide/bottrial/choice/start',1);
  const data=await (await report()).json();
  assert.equal(Object.keys(data.loopholeTrialByDayUTC).length,1);
  assert.equal(data.all.loopholeTrial.guided.starts,0);
  const row=summary().find(r=>r.variant==='choice');
  for (const metric of ['learning','solve','flag','replay']){
    assert.equal(row[metric+'_pct'],null);
    assert.equal(data.all.loopholeTrial.choice[metric+'Pct'],null);
  }
});
