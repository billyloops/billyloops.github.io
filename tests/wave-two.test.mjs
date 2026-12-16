import test from 'node:test';
import assert from 'node:assert/strict';
import {maps,drop,descend,limit,target,surface} from '../assets/mountain-model.js';
import {cosine,words,project,puzzles,combine,answer} from '../assets/compass-model.js';
import {start,measure,sample,boost,round,galleries} from '../assets/forger-model.js';

test('downhill gradients agree with numerical differences',()=>{
  const h=.00001;
  for(const map of maps)for(const [x,y] of [map.start,[0,0],[.83,-1.45]]){
    const {gx,gy}=surface(map,x,y);
    const f=(x,y)=>surface(map,x,y).loss;
    assert.ok(Math.abs(gx-(f(x+h,y)-f(x-h,y))/(2*h))<1e-5);
    assert.ok(Math.abs(gy-(f(x,y+h)-f(x,y-h))/(2*h))<1e-5);
  }
});
test('mountains demonstrate convergence, trapping, overshoot and escape',()=>{
  function run(i,r=.42,m=.35){
    let p=drop(maps[i]);
    while(p.n<limit&&p.loss>target)p=descend(maps[i],p,r,m);
    return p;
  }
  assert.equal(run(0).n,5);
  assert.ok(run(1).loss>1);
  assert.ok(run(1,1.5,.8).loss<=target);
  assert.ok(run(2).loss<=target);
  assert.ok(run(2,1.5,.8).loss>target);
});
test('both optimizers stay finite and within the playable map at extreme settings',()=>{
  for(const map of maps)for(const adam of [true,false])for(const rate of [.05,1.8]){
    let p=drop(map,[3.85,-2.35]);
    for(let n=1;n<=limit;n++){
      p=descend(map,p,rate,.95,adam);
      assert.ok(Object.values(p).every(Number.isFinite));
      assert.ok(Math.abs(p.x)<=3.85&&Math.abs(p.y)<=2.35);
    }
  }
});
test('the secret word alone gives a perfect score at every permitted weight',()=>{
  for(const a of words)for(const b of words)for(let w=.25;w<=4;w+=.25){
    const n=cosine(a.vec,b.vec,w);
    assert.equal(n===1,a===b);
    assert.equal(n,cosine(b.vec,a.vec,w));
  }
  assert.equal(cosine(words[0].vec,words[1].vec),.5);
  assert.equal(cosine(words[1].vec,words[3].vec),0);
});
test('all word chains translate exactly in seven dimensions and on the map',()=>{
  assert.equal(answer(puzzles[0]),4);
  for(const p of puzzles){
    const result=words[answer(p)].vec,vec=p.map(i=>words[i].vec);
    assert.deepEqual(combine(...vec),result);
    assert.deepEqual(combine(...vec.map(project)),project(result));
  }
});
test('every collection supports a stable match and overdrive collapse',()=>{
  for(let g=0;g<galleries.length;g++)for(const fast of [false,true]){
    let s=start(g),m=measure(s);
    while(s.n<100&&!m.collapse&&m.match<.95){
      s=round(s,fast?20:2,fast?5:2);m=measure(s);
      assert.ok(Math.abs(m.p.reduce((a,b)=>a+b)-1)<1e-12);
      assert.ok(m.d.every(v=>v>0&&v<1));
    }
    assert.equal(m.collapse,fast);assert.equal(m.match>=.95,!fast);
  }
});
test('manual boosts and deterministic samples respect the distribution',()=>{
  const s=start(),next=boost(s,2);
  assert.ok(measure(next).p[2]>measure(s).p[2]);
  assert.equal(sample(s.real,.249),0);
  assert.equal(sample(s.real,.25),1);
  assert.equal(sample(s.real,.999),3);
  assert.deepEqual(s,start());
});
