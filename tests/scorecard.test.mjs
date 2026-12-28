import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cardData} from '../assets/scorecard.js';
test('guide and open play link back to the right game, independently of the current URL',()=>{
 const r={id:'loophole',won:true,points:39,steps:11};
 assert.equal(cardData(r).url,'https://billyloops.com/games/loophole-bot/');
 const guide=cardData({...r,guided:true});
 assert.equal(guide.url,'https://billyloops.com/games/loophole-bot/#tutorial');
 assert.match(guide.text,/39 PTS.*11 steps/);
 assert.equal(cardData({...r,won:false,farming:true}).badge,'Loophole hunter');
});
test('photo results omit answer, caption, identity and private URL',()=>{
 for(const won of [true,false]){
  const data=cardData({id:'real',won,side:'Photo A',name:'TESTNAME',url:'private.example'});
  assert.equal(data.score,won?'1 / 1':'0 / 1');
  assert.doesNotMatch(JSON.stringify(data),/Photo A|TESTNAME|private.example/);
  assert.equal(data.url,'https://billyloops.com/real-or-ai/');
 }
});
test('racing card distinguishes tests, failures and finishes',()=>{
 const r={id:'racing',gates:12,alive:false,gen:3};
 assert.equal(cardData(r).url,'https://billyloops.com/games/neural-racing/');
 assert.match(cardData(r).text,/12 GATES.*Gen 3.*Crashed/);
 assert.equal(cardData({...r,alive:true}).badge,'Curve master');
 assert.equal(cardData({...r,sensor:true}).badge,'Sensor tester');
 assert.throws(()=>cardData({...r,gates:-1}));
 assert.throws(()=>cardData({id:'unknown'}));
});
