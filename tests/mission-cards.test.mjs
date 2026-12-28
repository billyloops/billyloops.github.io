import test from 'node:test';
import assert from 'node:assert/strict';
import {makeChallenge,wrapResult} from '../assets/mission-cards.js';
import {missionUrl} from '../assets/routes.js';

test('all missions use distinct prompts and clean public URLs',()=>{
  const ids=['hand','racing','sketch','walk','playground','duel','loophole','sculptor','pixel','mountain','compass','forger'];
  const prompts=new Set();
  for(const id of ids){
    const challenge=makeChallenge({id,title:'Mission',summary:'  My   result.\n',ink:'private drawing',name:'private name'});
    assert.equal(challenge.url,missionUrl(id));
    assert.equal(challenge.result,'My result.');
    assert.ok(challenge.text.includes('My result.'));
    assert.ok(!challenge.text.includes('private'));
    prompts.add(challenge.question);
  }
  assert.equal(prompts.size,12);
});

test('invalid IDs and missing summaries cannot become challenge cards',()=>{
  const good={id:'sketch',title:'Sketch Sense',summary:'My drawing'};
  for(const id of ['__proto__','toString','constructor','hand?user=123','duel#game',['hand'],null])
    assert.equal(makeChallenge({...good,id}),null);
  for(const summary of [null,'',{},'   '])assert.equal(makeChallenge({...good,summary}),null);
});

test('result lines wrap without losing words or splitting surrogate pairs',()=>{
  const count=s=>Array.from(s).length;
  for(const sample of ['Tiny result', '🚀'.repeat(81), 'My drawing · Model guess Circle >99%.', 'A'.repeat(500)]){
    const rows=wrapResult(sample,count,10);
    assert.ok(rows.every(row=>count(row)<=10));
    assert.equal(rows.join('').replaceAll(' ',''),sample.replaceAll(' ',''));
  }
});
