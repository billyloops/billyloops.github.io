import test from 'node:test';
import assert from 'node:assert/strict';
import {counter,TRIAL_KEY} from '../assets/engagement.js';
import {visitorTrial} from '../games/loophole-bot/trial.js';
import {rounds} from '../games/loophole-bot/round.js';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../analytics/worker.mjs';

function fixture({random=.9, data=new Map(),origin='https://billyloops.com',search='',width=390,share=true}={}){
  const requests=[],env={
    location:{origin,search},navigator:{},innerWidth:width,
    localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},
    async fetch(url,options){requests.push(options.body)}
  };
  const stats=counter(env,'https://counts.invalid/event');
  if(share)stats.setMode('share');
  requests.length=0;
  const trial=visitorTrial(env,stats,()=>random);
  const round=rounds(trial.note);
  function begin(){round.reset();trial.start();round.begin()}
  function finish(retry=false){
    round.finish();round.challenge();
    if(retry)round.answer(0);
    round.answer(round.quiz.key);
  }
  return {env,stats,trial,requests,data,round,begin,finish};
}
test('equal allocation at the half boundary, one first answer, one replay and fixed starting screen width',()=>{
  for(const [random,arm] of [[0,'guided'],[.499,'guided'],[.5,'choice'],[.999,'choice']]){
    const f=fixture({random});
    assert.equal(f.trial.eligible(),true);
    f.begin();f.env.innerWidth=1600;f.finish();f.begin();f.finish();f.begin();
    assert.equal(f.trial.arm,arm);
    assert.deepEqual(f.requests,['start','flag','correct','solve','replay'].map(k=>'compact/bottrial/'+arm+'/'+k));
    assert.match(f.data.get(TRIAL_KEY),/^(guided|choice)\.\d+$/);
  }
});
test('one failed first try and eventual solve, no new claims across reload or tab',async()=>{
  const f=fixture({random:0}), other=fixture({data:f.data});
  const locks={request:async (key,fn)=>{assert.equal(key,TRIAL_KEY);return fn()}};
  f.env.navigator.locks=locks; other.env.navigator.locks=locks;
  await Promise.all([f.trial.start(),other.trial.start()]);
  f.round.begin();f.finish(true);
  other.round.begin();other.finish();
  const reload=fixture({data:f.data});reload.begin();reload.finish();
  assert.equal(other.trial.arm,'guided');assert.equal(reload.trial.arm,'guided');
  assert.deepEqual(f.requests,['start','flag','miss','solve'].map(k=>'compact/bottrial/guided/'+k));
  assert.deepEqual([...other.requests,...reload.requests],[]);
});
test('no study on preview, QA query, local-only, mid-round consent or missing storage',()=>{
  for(const options of [{search:'?mode=choice'},{search:'?mode=guided'},{search:'?mode=other'},{origin:'https://billyloops-preview.invalid'},{share:false}]){
    const f=fixture(options);f.begin();f.stats.setMode('share');f.finish();f.begin();
    assert.deepEqual(f.requests,[]);
    if(options.share!==false)assert.equal(f.data.has(TRIAL_KEY),false);
  }
  for(const adjust of [f=>f.env.localStorage=null,f=>f.env.navigator.globalPrivacyControl=true,
    f=>f.stats.setMode('off'),f=>f.env.navigator.doNotTrack='1',
    f=>f.env.localStorage.setItem=()=>{throw new Error('storage unavailable')}]){
    const f=fixture();adjust(f);f.begin();f.finish();assert.deepEqual(f.requests,[]);assert.equal(f.data.has(TRIAL_KEY),false);
  }
});
test('restart, revocation, clearing, DNT and GPC end the cohort without orphan events',()=>{
  for(const adjust of [f=>f.begin(),f=>{f.stats.setMode('local');f.stats.setMode('share')},
    f=>f.stats.clear(),f=>f.env.navigator.doNotTrack='1',f=>f.env.navigator.globalPrivacyControl=true]){
    const f=fixture();f.begin();adjust(f);f.finish();f.begin();
    assert.deepEqual(f.requests,['compact/bottrial/choice/start']);
  }
  const f=fixture();f.stats.track('bottrial','choice','start');assert.deepEqual(f.requests,[]);
});
test('an old round times out and the local version expires after 30 UTC days',t=>{
  const now=Date.now();t.mock.method(Date,'now',()=>now);
  const f=fixture({random:0});f.begin();
  Date.now.mock.mockImplementation(()=>now+31*60000);f.finish();
  assert.equal(f.requests.length,1);
  Date.now.mock.mockImplementation(()=>now+30*86400000);
  const later=fixture({data:f.data});later.begin();
  assert.deepEqual(later.requests,['compact/bottrial/choice/start']);
});
test('actual game outcomes reach a local Worker and match the SQL owner report with no external requests',async t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  db.exec(readFileSync(new URL('../analytics/schema.sql',import.meta.url),'utf8'));
  const env={STAGING_DB:{prepare(sql){const q=db.prepare(sql);return {bind:code=>({run:()=>q.run(code)})}}}};
  for(const random of [.05,.2,.7,.9]){
    const f=fixture({random});f.begin();
    if(random!==.7)f.finish(random===.2);
    if(random===.05)f.begin();
    for(const body of f.requests){
      const req=new Request('https://counts.invalid/event',{method:'POST',body,
        headers:{Origin:'https://billyloops-preview.invalid','Content-Length':String(body.length)}});
      assert.equal((await worker.fetch(req,env)).status,204);
    }
  }
  const result=db.prepare('SELECT variant,starts,learning_pct,accuracy_pct,flag_pct,solve_pct,replay_pct FROM loophole_trial_summary ORDER BY variant').all();
  assert.deepEqual(result.map(r=>Object.values(r)),[['choice',2,50,100,50,50,0],['guided',2,50,50,100,100,50]]);
});
