import test from 'node:test';
import assert from 'node:assert/strict';
import {stepPose} from '../assets/walk-art.js';

test('Billy alternates his stride and keeps the supporting foot planted',()=>{
  for(let step=0;step<4;step++){
    const swing=step%2;
    const start=stepPose(step).feet, mid=stepPose(step+.5).feet, end=stepPose(step+1).feet;
    assert.ok(start[swing][0]<0 && end[swing][0]>0);
    assert.ok(mid[swing][1]>0);
    for(const feet of [start,mid,end])assert.equal(feet[1-swing][1],0);
    assert.equal(start[swing][1],0);
    assert.equal(end[swing][1],0);
    for(let i=0;i<2;i++)assert.ok(Math.abs(stepPose(step+.99999).feet[i][0]-end[i][0])<1e-6);
  }
});
