import test from 'node:test';
import assert from 'node:assert/strict';
import {train,initial,transition,codeFor,readCode} from '../assets/loophole-model.js';
import {puzzle,predict,edited,hints} from '../assets/pixel-model.js';
import {mix,steps} from '../assets/sculptor.js';

test('Q-learning finds a repeating reward and adapts to one-time coins on every course',()=>{
  for(let i=0;i<3;i++){
    const b=initial(i);
    for(const once of [false,true]){
      b.once=once;
      const m=train(b);assert.ok(m.possible);m.learn(1800);
      const result=m.replay();
      if(once){assert.ok(result.won);assert.equal(result.path.at(-1).cell,b.flag);assert.ok(result.path.at(-1).coins<=1)}
      else {assert.ok(result.farming);assert.ok(result.path.at(-1).score>result.path[result.loop].score)}
    }
  }
});
test('walls, boundaries, paired portals and a spent coin determine valid moves',()=>{
  const board=initial(1);
  assert.equal(transition(board,7,0),null);
  assert.equal(transition(board,16,0),null);
  assert.equal(transition(board,24,1).cell,14);
  board.once=true;
  assert.equal(transition(board,26,0).state,67);
  assert.equal(transition(board,66,0).reward,-1);
  assert.equal(train({...board,walls:[8,17,24]}).possible,false);
});
test('courses round-trip with validation and no executable content',()=>{
  for(let i=0;i<3;i++){
    const b=initial(i);assert.deepEqual(readCode(codeFor(b)),{...b,name:'Shared course'});
  }
  for(const code of ['4.5','',codeFor({...initial(),flag:16}),codeFor({...initial(),loot:27}),codeFor({...initial(),gates:[7]}),'<p>',null,'a.'.repeat(200)])assert.equal(readCode(code),null);
});
test('noise and picture swap monotonically and guidance increases contrast',()=>{
  for(const curve of ['linear','smooth','late']){
    assert.equal(mix(0,7,curve).signal,0);
    assert.equal(mix(steps,7,curve).noise,0);
    for(let i=1;i<=steps;i++)assert.ok(mix(i,7,curve).signal>=mix(i-1,7,curve).signal);
    assert.ok(mix(9,15,curve).contrast>mix(9,7,curve).contrast);
  }
});
test('daily puzzles start correctly and can be flipped within budget using real score changes',()=>{
  for(let day=20700;day<21430;day++){
    const {id,input}=puzzle(day);
    const edits=new Set();
    let rank=predict(input);
    assert.equal(rank[0].id,id);
    for(let n=0;n<12&&rank[0].id===id;n++){
      const other=rank[1],before=other.score-rank[0].score;
      const hint=hints(input,edits,.85,id,other.id)[0];
      edits.add(hint.i);
      rank=predict(edited(input,edits,.85));
      const after=rank.find(r=>r.id===other.id).score-rank.find(r=>r.id===id).score;
      assert.ok(Math.abs(after-before-hint.gain)<1e-8);
    }
    assert.notEqual(rank[0].id,id);
    assert.deepEqual(edited(input,new Set(),.85),input);
  }
});
