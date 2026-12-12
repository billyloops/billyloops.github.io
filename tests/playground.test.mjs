import {test} from 'node:test';
import assert from 'node:assert/strict';
import {maps, labelAt, predict, score} from '../assets/playground-model.js';

test('all three maps can be solved without using any test star as an example',()=>{
  const solutions=[
    [[1,3,0],[7,3,1]],
    [[1,2,0],[7,4,0],[7,2,1],[1,4,1]],
    [[0,3,0],[7,1,0],[7,5,0],[4,3,1]]
  ];
  maps.forEach((map,i)=>{
    const training=solutions[i].reduce((data,[x,y,label])=>labelAt(map,data,[x,y],label),[]);
    assert.equal(training.length,solutions[i].length);
    assert.equal(score(map,training,1,1).filter(r=>r.hit).length,6);
    for(const [x,y,label] of map.stars)assert.equal(labelAt(map,training,[x,y],label),training);
  });
});

test('empty map abstains and each cell has at most one label',()=>{
  assert.equal(predict([], [2,2]).label,null);
  const one=labelAt(maps[0],[],[1,3],0);
  const changed=labelAt(maps[0],one,[1,3],1);
  assert.deepEqual(changed,[[1,3,1]]);
  assert.deepEqual(one,[[1,3,0]]);
  assert.deepEqual(labelAt(maps[0],changed,[1,3],1),[]);
});

test('neighbor count and axis weighting have measurable effects on the actual vote',()=>{
  const examples=[[3,2,1],[2,4,0],[5,6,0]];
  assert.equal(predict(examples,[2,2],1).label,1);
  assert.equal(predict(examples,[2,2],3).label,0);
  assert.equal(predict(examples,[2,2],1,3).label,0);
  assert.equal(predict(examples,[2,2],5).votes.length,3);
  assert.equal(predict(examples.slice(0,2),[2,2],3,2).label,1);
});
