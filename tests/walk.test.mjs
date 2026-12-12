import test from 'node:test';
import assert from 'node:assert/strict';
import {interval,steps,goal,trial,trainer,poseAt} from '../assets/walk-model.js';

test('deterministic selection trains a walker from a failed start',()=>{
  const a=trainer(), b=trainer();
  assert.ok(a.history[0].fall);
  for(let i=1;i<=30;i++){
    const run=a.train();
    assert.deepEqual(run,b.train());
    assert.ok(run.fitness>=a.history[i-1].fitness);
  }
  assert.ok(a.history[4].won);
  assert.ok(a.history[4].distance>=goal);
  assert.equal(a.history[4].time,steps*interval);
  assert.notDeepEqual(trainer(999).train(),a.history[1]);
});

test('a push on step seven reverses the outcome of generations 3 and 4',()=>{
  const a=trainer();
  a.train();a.train();
  const slower=a.train(), faster=a.train();
  assert.ok(faster.won && !slower.won);
  const pushed=trial(faster,true);
  assert.ok(pushed.fall && trial(slower,true).won);
  assert.deepEqual(faster.path.slice(0,6),pushed.path.slice(0,6));
  assert.ok(Math.abs(pushed.path[6].v-faster.path[6].v-.12)<1e-9);
});

test('custom controllers need feedback and obey the stride limit',()=>{
  assert.equal(trial({pace:.9,gain:.3},true).won,true);
  assert.equal(trial({pace:.9,gain:0},true).won,false);
  for(const pace of [.2,.55,.9,1.3])for(const gain of [0,.3,.75]){
    const run=trial({pace,gain},true);
    for(const s of run.path)assert.ok(s.land-s.foot>=.035-1e-10 && s.land-s.foot<=.38+1e-10);
    for(let t=0;t<=run.time;t+=.02){
      const p=poseAt(run,t);
      assert.ok([p.x,p.v,p.target,p.tilt,...p.feet.flat()].every(Number.isFinite));
      assert.ok(Math.abs(p.x+p.feet[p.support][0]-run.path[p.step-1].foot)<1e-9);
      assert.equal(p.feet[p.support][1],0);
    }
    assert.deepEqual(poseAt(run,100),poseAt(run,run.time));
  }
});
