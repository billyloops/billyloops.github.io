import test from 'node:test';
import assert from 'node:assert/strict';
import {freshCard, play, predict, restoreCard, palettes, trained} from '../passport/lumi/model.js';
import {lumi, billy, kip, completeCase} from '../assets/scam-detective.js';
import {
  loadPassportState, savePassportState, awardPassportBadge, formatPassportShareText,
} from '../assets/passport-store.js';

function prompt(stars=4) {
  const vehicle=play(freshCard(),'subject','kite');
  const scene=play(vehicle,'place','bay');
  return play(play(scene,'stars',stars),'next');
}

test('Lumi needs a full prompt, two distinct examples, a prediction, a remix and a credit',()=>{
  const blank=freshCard();
  assert.equal(play(blank,'next'),blank);
  assert.equal(play(blank,'subject','unknown'),blank);
  assert.equal(play(blank,'stars',6),blank);
  const same=play(play(prompt(),'few','berry'),'many','berry');
  assert.equal(trained(same),false);
  assert.equal(predict(same),null);
  assert.equal(play(same,'next'),same);
  const labeled=play(same,'many','tide');
  assert.equal(play(labeled,'predict','tide'),labeled);
  assert.equal(play(labeled,'next'),labeled);
  const solved=play(labeled,'predict','berry');
  assert.equal(play(solved,'few','blue').matched,false);
  const remix=play(solved,'next');
  assert.equal(remix.step,2);
  assert.equal(play(remix,'stars',4).remixed,false);
  assert.equal(play(remix,'credit','together'),remix);
  const swapped=play(remix,'stars',8);
  assert.equal(predict(swapped).color,'tide');
  assert.equal(play(swapped,'credit','together'),swapped);
  const ready=play(swapped,'greeting','dream');
  assert.equal(play(ready,'credit','model'),ready);
  const finished=play(ready,'credit','together');
  assert.equal(finished.step,3);
  assert.deepEqual(restoreCard(finished,3),finished);
  assert.deepEqual(play(finished,'again'),blank);
});

test('Every pair of distinct labels follows the nearest example in both directions',()=>{
  for (const few of Object.keys(palettes)) for (const many of Object.keys(palettes)) {
    if (few===many) continue;
    for (const stars of [4,8]) {
      const examples=play(play(prompt(stars),'few',few),'many',many);
      assert.deepEqual(predict(examples),stars===4?{stars:2,color:few}:{stars:10,color:many});
      assert.equal(play(examples,'predict',stars===4?few:many).matched,true);
    }
  }
});

test('Resuming a partial or malformed draft never skips a required choice',()=>{
  assert.deepEqual(restoreCard(null,2),freshCard());
  assert.deepEqual(restoreCard({step:3,subject:'__proto__',place:'<img>',stars:5},3),freshCard());
  const dirty={...prompt(),step:3,matched:true,remixed:true,greeting:'hello',few:'constructor',many:'tide'};
  assert.equal(restoreCard(dirty,3).step,1);
  assert.equal(restoreCard(dirty,0).step,0);
  assert.equal(restoreCard({...dirty,few:'blue'},1).step,1);
  const draft=play(play(prompt(),'few','blue'),'many','tide');
  assert.deepEqual(restoreCard(draft,1),draft);
  assert.equal(play(draft,'back').step,0);
});

test('Only ordered studio progress earns Lumi’s badge. Other passports and replays remain intact',()=>{
  const db=new Map();
  const storage={getItem:key=>db.get(key)??null,setItem:(key,value)=>db.set(key,value)};
  assert.equal(awardPassportBadge(lumi.badge,{storage}),null);
  completeCase(0,storage);
  billy.completeCase(0,storage);
  kip.completeCase(0,storage);
  assert.equal(lumi.completeCase(2,storage),0);
  const state=loadPassportState(storage);
  state.postcard=prompt();
  lumi.advance(state,0);
  assert.equal(savePassportState(state,storage),true);
  const prior=awardPassportBadge('wingman-pilot',{storage});
  assert.deepEqual(prior.postcard,prompt());
  assert.equal(lumi.detectiveProgress(prior),1);
  assert.equal(lumi.completeCase(2,storage),1);
  assert.equal(lumi.completeCase(1,storage),2);
  assert.equal(loadPassportState(storage).earned[lumi.badge],undefined);
  assert.equal(lumi.completeCase(2,storage),3);
  const earned=loadPassportState(storage);
  assert.deepEqual([earned.detective,earned.investigator,earned.racing],[1,1,1]);
  assert.equal(earned.earned[lumi.badge],prior.earned['wingman-pilot']);
  assert.equal(earned.activeDates.length,1);
  assert.match(formatPassportShareText(earned),/🎨🟩/);
  for(const n of [0,1,2]) assert.equal(lumi.completeCase(n,storage),3);
  assert.deepEqual(loadPassportState(storage),earned);
  savePassportState({},storage);
  assert.equal(loadPassportState(storage).postcard,undefined);
  assert.equal(lumi.detectiveProgress(loadPassportState(storage)),0);
});
