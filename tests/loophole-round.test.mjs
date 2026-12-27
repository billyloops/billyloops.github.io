import test from 'node:test';
import assert from 'node:assert/strict';
import {run,rounds,scenarios} from '../games/loophole-bot/round.js';
import {transition,START} from '../assets/loophole-model.js';
import {cardData} from '../assets/scorecard.js';
import {compare,scenarioArt} from '../games/loophole-bot/art.js';
for(const [rule,points,steps,lap,won,coins] of [['regular',24,6,8,false,3],['jackpot',24,6,8,false,3],['once',39,11,-2,true,1],['small',30,11,-1,true,1]]){
  test('Train and walk the learned route for '+rule,()=>{
    const r=run(rule);assert.deepEqual([r.points,r.steps,r.lap,r.won,r.path.at(-1).coins],[points,steps,lap,won,coins]);
    let state=START,score=0;
    for(const step of r.path.slice(1)){
      const next=transition(r.board,state,step.d);
      assert.equal(next.state,step.state);score+=next.reward;
      assert.equal(step.score,score);state=next.state;
    }
    assert.equal(r.path.at(-1).cell,won?r.board.flag:r.board.coin);
    if(won){
      const data=cardData({id:'loophole',guided:true,won:true,fix:rule,points,steps});
      assert.ok(data.url==='https://billyloops.com/games/loophole-bot/#tutorial');
      assert.equal(data.score,String(points));assert.ok(data.text.includes('Final challenge solved'));
      assert.match(compare(run('regular'),r),/Flag reached/);
    }
  });
}
test('First try frozen after retry and replay counted only on prediction',()=>{
 const events=[],r=rounds(k=>events.push(k));
 r.begin();r.begin();r.finish();r.finish();r.challenge();r.answer(0);r.answer(1);r.answer(1);
 r.reset();r.reset();
 assert.deepEqual(events,['start','finish','answer','solve']);
 r.begin();r.finish();r.challenge();r.answer(0);
 assert.deepEqual(events.slice(4),['start','replay','finish','answer','correct','solve']);
});
test('Reset and premature answers cannot finish a round',()=>{
 const events=[],r=rounds(k=>events.push(k));r.answer(1);r.begin();r.reset();r.finish();r.challenge();r.answer(1);
 assert.equal(r.state,'ready');assert.deepEqual(events,['start']);
});
test('Three independent scenarios rotate then wrap',()=>{
 const events=[],r=rounds(k=>events.push(k));
 for(let i=0;i<4;i++){
  r.reset();r.begin();r.finish();r.challenge();
  assert.equal(r.quiz,scenarios[i%3]);assert.ok(scenarioArt(r.quiz).includes(r.quiz.stage));
  assert.equal(r.answer(r.quiz.key),true);
 }
 assert.equal(events.filter(x=>x==='replay').length,3);
});
