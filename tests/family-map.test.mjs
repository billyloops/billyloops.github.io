import test from 'node:test';
import assert from 'node:assert/strict';
import {mapProgress} from '../passport/family-map.js';
import {familyTrails} from '../assets/scam-detective.js';
import {loadPassportState} from '../assets/passport-store.js';

test('The map covers all 15 stops, with a valid next step for every possible family passport',()=>{
  assert.deepEqual(familyTrails.map(t=>t.host),['Billy','Kaia','Kip','Lumi','Vega']);
  for (let i=0;i<4**5;i++) {
    const state={earned:{'wingman-pilot':'2026-12-29'},activeDates:[]};
    const counts=familyTrails.map((trail,j)=>{
      const done=Math.floor(i/4**j)%4;
      for (let step=0;step<done;step++) trail.advance(state,step);
      return done;
    });
    const before=structuredClone(state);
    const map=mapProgress(state);
    assert.equal(map.steps,counts.reduce((n,k)=>n+k,0));
    assert.equal(map.total,15);
    assert.equal(map.badges,counts.filter(k=>k===3).length);
    assert.deepEqual(map.islands.map(t=>t.done),counts);
    assert.deepEqual(state,before);
    for (const item of map.islands) {
      if (item.won) assert.equal(item.next,undefined);
      else assert.ok(item.next.url.startsWith('/') && item.next.title);
    }
    const pending=counts.findIndex(n=>n===1 || n===2);
    const index=pending===-1?counts.indexOf(0):pending;
    assert.equal(map.suggested,map.islands[index]);
    assert.equal(map.selected,map.suggested||map.islands[0]);
  }
});

test('Direct links take precedence, replays preserve badges and a partial trail resumes at its own URL',()=>{
  const state={earned:{'ai-investigator':'2026-11-27'},activeDates:[],racing:1,investigator:2};
  const resumed=mapProgress(state,'#family-adventures');
  assert.equal(resumed.steps,4);
  assert.equal(resumed.suggested.next.url,'/games/neural-racing/?adventure=kip&race=2');
  for (const t of familyTrails) {
    assert.equal(mapProgress(state,'#'+t.badge).selected.trail.host,t.host);
  }
  assert.equal(mapProgress(state,'#ai-investigator').selected.won,true);
  assert.equal(mapProgress(state,'#unknown').selected.trail.host,'Kip');
  assert.equal(mapProgress({...state,detective:1}).suggested.next.url,'/agent-lab/?mission=inbox&adventure=kaia');
});

test('No progress is inferred from malformed saves, other game badges or blocked storage',()=>{
  for (const storage of [
    {getItem:()=>'{bad json'},
    {getItem:()=>{throw Error('denied')}},
    {getItem:k=>k.includes('passport')?JSON.stringify({detective:-1,creative:'1',design:3,racing:5,earned:{'wingman-pilot':true}}):null},
  ]) {
    const map=mapProgress(loadPassportState(storage));
    assert.equal(map.steps,0);
    assert.equal(map.badges,0);
    assert.equal(map.suggested.next.url,'/real-or-ai/?adventure=billy');
  }
});
