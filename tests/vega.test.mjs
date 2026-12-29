import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  freshDesign, choose, hint, restoreDesign, finalPrompt, walls, rugs, times, buddies,
} from '../passport/vega/design.js';
import {lumi, vega, kip, billy} from '../assets/scam-detective.js';
import {
  PASSPORT_STORAGE_KEY, awardPassportBadge, loadPassportState, savePassportState,
  formatPassportShareText,
} from '../assets/passport-store.js';

const fixed = {change:'specific',keep:'window'};
const draft = {...freshDesign(), ...fixed, step:2};

test('Vega asks for a concrete edit and a constraint before comparing the rooms',()=>{
  const start=freshDesign();
  assert.equal(choose(start,'wall','mint'),start);
  assert.match(hint(start),/Choose/);
  const vague=choose(choose(start,'change','vague'),'keep','vague');
  assert.match(hint(vague),/color/);
  const change=choose(vague,'change','specific');
  assert.match(hint(change),/favorite/);
  const ready=choose(change,'keep','window');
  assert.equal(hint(ready),'');
  const edit={...ready,step:1};
  assert.equal(choose(edit,'side','left'),edit);
  assert.match(hint(edit,'wall'),/daylight/);
  assert.match(hint(edit,'rug'),/stripes/);
  assert.ok(hint(edit));
  assert.equal(hint(edit,'window'),'');
});

test('Every finished design preserves the original window and has its own matching prompt',()=>{
  const unique=new Set();
  for (const wall of Object.keys(walls)) for (const rug of Object.keys(rugs))
    for (const time of Object.keys(times)) for (const buddy of Object.keys(buddies)) {
      const edit={...draft,wall,rug,time,buddy};
      assert.match(hint(edit),/left/);
      const room=choose(edit,'side','left');
      if (wall==='ocean' && rug==='stripes' && time==='day' && buddy==='cat') {
        assert.match(hint(room),/make this room yours/);
        continue;
      }
      assert.equal(hint(room),'');
      const prompt=finalPrompt(room);
      assert.match(prompt,/Keep the window on the left/);
      assert.ok(prompt.includes(buddies[buddy].toLowerCase()));
      unique.add(prompt);
      const done={...room,step:3};
      assert.deepEqual(restoreDesign(JSON.parse(JSON.stringify(done)),3),done);
    }
  assert.equal(unique.size,107);
});

test('Only valid choices and steps backed by passport progress are restored',()=>{
  const done={...draft,step:3,side:'left',time:'night',buddy:'dog'};
  assert.deepEqual(restoreDesign(null,3),freshDesign());
  for (let progress=0;progress<=3;progress++)
    assert.equal(restoreDesign(done,progress).step,progress);
  assert.equal(restoreDesign({...done,keep:'vague'},3).step,0);
  assert.equal(restoreDesign({...done,side:'right'},3).step,2);
  const broken={...done,wall:'<img>',rug:'toString',time:[],buddy:'__proto__'};
  assert.deepEqual(restoreDesign(broken,3),{...draft,side:'left'});
  for (const key of ['step','keep','constructor','__proto__','bogus','wall'])
    assert.equal(choose(draft,key,'__proto__'),draft);
});

test('Vega’s stamp requires ordered steps, coexists with Lumi and keeps its original date on replay',()=>{
  const data=new Map();
  const storage={getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)};
  assert.equal(awardPassportBadge(vega.badge,{storage}),null);
  assert.equal(vega.completeCase(2,storage),0);
  assert.equal(data.has(PASSPORT_STORAGE_KEY),false);
  const state=loadPassportState(storage);
  state.postcard={subject:'kite'};
  state.room={...draft,step:1};
  vega.advance(state,0);
  savePassportState(state,storage);
  for (const trail of [kip,billy,lumi]) trail.completeCase(0,storage);
  const loaded=loadPassportState(storage);
  assert.equal(loaded.design,1);
  assert.deepEqual(loaded.room,state.room);
  assert.deepEqual(loaded.postcard,state.postcard);
  assert.equal(vega.completeCase(2,storage),1);
  assert.equal(vega.completeCase(1,storage),2);
  assert.equal(vega.completeCase(2,storage),3);
  const winner=loadPassportState(storage);
  assert.ok(winner.earned[vega.badge]);
  assert.equal(winner.design,undefined);
  assert.ok(winner.activeDates.includes(winner.earned[vega.badge]));
  assert.match(formatPassportShareText(winner),/🏡🟩/);
  for (const trail of [kip,billy,lumi]) assert.equal(trail.detectiveProgress(winner),1);
  winner.earned[vega.badge]='2026-01-02';
  for(let i=0;i<3;i++) vega.advance(winner,i);
  assert.equal(winner.earned[vega.badge],'2026-01-02');
});
