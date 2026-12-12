import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {labels, example, toPixels, UNITS, INPUTS, CLASSES} from '../assets/sketch-pixels.js';
import {readInk, evaluate, inspectUnit, supporters} from '../assets/sketch-model.js';
import {parameters} from '../assets/sketch-weights.js';
import {prefix,timeline} from '../assets/sketch-replay.js';
import sketches from './fixtures/sketch-examples.mjs';

const close = (a,b,eps=.00001) => assert.ok(Math.abs(a-b)<eps, a+' and '+b+' should be close');
const guess = paths => labels[readInk(paths).winner];

test('empty ink, a tap and an accidental jitter do not trigger a guess', () => {
  for (const paths of [[],[[]],[[[.1,.2]]],[[[.1,.2],[.1,.21]]]]) {
    assert.equal(readInk(paths),null);
  }
});

test('rasterizer centers, scales and connects sparse strokes without joining different paths',()=>{
  const path = [[.1,.1],[.65,.82],[.78,.24]];
  const a=toPixels([path]);
  const b=toPixels([path.map(([x,y])=>[.02+x*.4,.17+y*.4]).reverse()]);
  assert.equal(a.length,256);
  for (let k=0;k<256;k++) {
    close(a[k],b[k]);
    assert.ok(a[k]>=0 && a[k]<=1);
  }
  assert.deepEqual(toPixels([path,path]),a);
  const corners=[[0,0],[1,1]];
  assert.ok(toPixels([corners])[8*16+8]>.9);
  assert.equal(toPixels(corners.map(p=>[p]))[8*16+8],0);
});

test('all sample names go through the same trained network and softmax',()=>{
  assert.deepEqual(parameters.map(p=>p.length),[INPUTS*UNITS,UNITS,UNITS*CLASSES,CLASSES]);
  for(const label of labels) {
    const trace=readInk(example(label));
    assert.equal(labels[trace.winner],label);
    assert.equal(trace.hidden.length,32);
    assert.ok(trace.hidden.every(n=>Number.isFinite(n)&&n>=0));
    close(trace.scores.reduce((a,b)=>a+b),1);
    assert.ok(trace.scores.every(n=>n>=0 && n<=1));
    assert.deepEqual(trace,evaluate(trace.pixels));
  }
});

test('the six-point surprise emerges from the weights',()=>{
  const t=readInk(example('Spark'));
  assert.equal(labels[t.winner],'Sun');
  assert.ok(t.scores[t.winner]>.99);
  assert.equal(guess(example('Star')),'Star');
});

test('independently specified fixture suite includes familiar and difficult variants',()=>{
  assert.equal(sketches.length,48);
  const misses=sketches.filter(({label,strokes})=>guess(strokes)!==label);
  assert.deepEqual(misses.map(item=>item.style).sort(),['Four point sparkle','Two overlapping triangles']);
  for(const item of misses) assert.equal(guess(item.strokes),'Sun');
});

test('inspector numbers reconstruct every neuron and all six logits',()=>{
  for (const label of labels) {
    const trace=readInk(example(label));
    for(let c=0;c<CLASSES;c++) {
      let sum=parameters[3][c]/10000;
      for(let i=0;i<UNITS;i++) {
        const u=inspectUnit(trace,i,c);
        const inner=u.inputWeights.reduce((s,w,p)=>s+w*trace.pixels[p],u.bias);
        close(inner,u.sum);
        close(Math.max(0,inner),u.activation);
        sum+=u.contribution;
      }
      close(sum,trace.logits[c]);
    }
  }
});

test('turning off two neurons flips one decision with the same ink and restores cleanly',()=>{
  const star=readInk(example('Star'));
  const rank=supporters(star);
  assert.ok(rank.every(i=>inspectUnit(star,i).contribution>0));
  const one=evaluate(star.pixels,[rank[0]]);
  const two=evaluate(star.pixels,rank.slice(0,2));
  assert.equal(labels[one.winner],'Star');
  assert.equal(labels[two.winner],'Sun');
  assert.equal(star.pixels,two.pixels);
  assert.equal(two.hidden[rank[0]],0);
  assert.equal(two.hidden[rank[1]],0);
  for(let c=0;c<CLASSES;c++) {
    const removed=rank.slice(0,2).reduce((sum,i)=>sum+inspectUnit(star,i,c).contribution,0);
    close(star.logits[c]-removed,two.logits[c]);
  }
  assert.deepEqual(star,evaluate(two.pixels));
});

test('replay uses actual stroke length and supports multiple separate paths',()=>{
  const paths=[[[0,0],[0,.5]],[[.5,.5],[.5,1]]];
  const t=timeline(paths);
  assert.deepEqual(prefix(t,0),[]);
  assert.deepEqual(prefix(t,.25),[[[0,0],[0,.25]]]);
  assert.deepEqual(prefix(t,.75),[paths[0],[[.5,.5],[.5,.75]]]);
  assert.equal(prefix(t,1),paths);
  for(const shape of labels) {
    const stream=timeline(example(shape));
    for (let n=0;n<=100;n++) {
      const p=prefix(stream,n/100);
      close(timeline(p).length,stream.length*n/100);
      const trace=readInk(p);
      if(trace)assert.ok(trace.scores.every(Number.isFinite));
    }
  }
});

test('production drawing code has no remote prediction, storage or tracking calls',()=>{
  for(const file of ['sketch','sketch-art','sketch-model','sketch-pixels','sketch-replay']) {
    const src=readFileSync(new URL('../assets/'+file+'.js',import.meta.url),'utf8');
    assert.doesNotMatch(src,/\b(fetch|WebSocket|sendBeacon|XMLHttpRequest|localStorage|sessionStorage|indexedDB)\b/);
  }
});
