import {test} from 'node:test';
import assert from 'node:assert/strict';
import {predict, match, ROUNDS, TARGET, depths} from '../assets/duel-model.js';

test('duel learns alternation and falls back to the longest familiar ending', () => {
  assert.deepEqual(predict('LRLRL',2,'L'), {pattern:'RL', L:0, R:1, tied:false, guess:'R'});
  assert.deepEqual(predict('LRLRL',0,'L'), {pattern:'', L:3, R:2, tied:false, guess:'L'});
  assert.deepEqual(predict('LRL',3,'L'), {pattern:'L', L:0, R:1, tied:false, guess:'R'});
  assert.deepEqual(predict('LLLR',3,'R'), {pattern:'', L:3, R:1, tied:false, guess:'L'});
  assert.deepEqual(predict('LLLL',2,'R'), {pattern:'LL', L:2, R:0, tied:false, guess:'L'});
});

test('duel predictions and tie breaks are locked before a move', () => {
  let count=0;
  const g=match(2,()=>++count%2);
  assert.equal(count,ROUNDS);
  assert.equal(g.play('skip'),false);
  assert.equal(g.history,'');
  for(let i=0;i<ROUNDS;i++){
    const guess=g.locked.guess;
    g.locked.guess='fake';
    const evade=guess==='L'?'R':'L';
    assert.ok(g.play(i<TARGET?evade:guess));
    assert.equal(g.moves[i].guess,guess);
  }
  assert.deepEqual(g.score,{human:5,ai:4,best:5,won:true,done:true});
  assert.equal(g.play('L'),false);
  assert.equal(g.locked,null);
  assert.equal(count,ROUNDS);
});

test('duel replay matches fresh training on every possible nine-move sequence',()=>{
  const coin=i=>i%2 ? .75 : .25;
  for(let i=0;i<2**ROUNDS;i++){
    const sequence=i.toString(2).padStart(ROUNDS,'0').replaceAll('0','L').replaceAll('1','R');
    function run(depth){
      let n=0;
      const game=match(depth,()=>coin(n++));
      for(const pick of sequence)game.play(pick);
      return game;
    }
    const g=run(2);
    const before=g.moves;
    for(const n of depths)assert.deepEqual(g.replay(n),run(n).moves);
    assert.deepEqual(g.moves,before);
    assert.equal(g.score.won,g.score.human>g.score.ai);
    assert.equal(g.score.best,Math.max(...before.map(m=>m.escaped?'1':'0').join('').split('0').map(s=>s.length)));
  }
});
