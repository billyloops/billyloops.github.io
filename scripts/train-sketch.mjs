// Optional offline trainer. Run from the project root with Node 22.12+.
// No user artwork, third-party data, native libraries or network access.
import {writeFileSync} from 'node:fs';
import {labels, CLASSES as C, UNITS as H, INPUTS as D, toPixels} from '../assets/sketch-pixels.js';

const {PI,sin,cos,max,min,sqrt,exp} = Math, turn = PI*2;
let seed = 0x51a7;
function random() {
  seed = (Math.imul(1664525,seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const r = (lo,hi) => lo + random()*(hi-lo);
const jitter = () => random()+random()+random()-1.5;
const polar = (t,a) => [cos(t)*a,sin(t)*a];
const series = (n,fn) => Array.from({length:n+1},(_,i)=>fn(turn*i/n,i));
const ring = (size) => {
  const start=r(0,turn), span=r(.9,1.09), ecc=r(.83,1.15);
  return series(34,t=>[size*cos(t*span+start),size*ecc*sin(t*span+start)]);
};

function blueprint(label) {
  switch (label) {
    case 'Circle': return [ring(1)];
    case 'Sun': {
      const radius = r(.4,.74), count = Math.floor(r(4,14)), offset=r(0,turn);
      return [ring(radius), ...Array.from({length:count},(_,i)=>{
        const a=offset+i*turn/count+jitter()*.18;
        return [polar(a,r(.93,1.23)*radius),polar(a+jitter()*.11,r(.91,1.13))];
      })];
    }
    case 'Star': {
      const angle=r(-.27,.27)-PI/2;
      if (random()<.55) return [series(5,t=>polar(t*2+angle,r(.82,1.08)))];
      const depth=r(.34,.64);
      return [series(10,(t,i)=>polar(t+angle,i%2?depth:r(.86,1.07)))];
    }
    case 'Heart': {
      const depth=r(.25,.85), tip=r(.82,1.35);
      const half=side=>series(22,a=>{
        const t=a/turn, u=1-t;
        return [side*(3*u*u*t*.87+3*u*t*t*1.86),-depth*u**3-4.65*u*u*t-.36*u*t*t+tip*t**3];
      });
      return [half(1), half(-1)];
    }
    case 'Bolt': {
      const width=r(.25,.82), middle=r(-.19,.19);
      if (random()<.3) return [[[width*.7,-1],[-width,middle],[width,-middle],[-width*.53,1]]];
      const cap = r(-.18,.44);
      return [[[width*.66,-1],[-width,.19+middle],[cap*width,.19+middle],[-width*.7,1],
        [width,-.19+middle],[-cap*width,-.19+middle],[width*.66,-1]]];
    }
    case 'Loop': {
      const offset=r(0,turn), height=r(.29,.72), bend=r(-.22,.22);
      return [series(44,t=>[cos(t+offset),height*sin(2*(t+offset))+bend*cos(t+offset)])];
    }
  }
}

// Warp the entire doodle, then vary the path locally. In particular the
// classifier must tolerate open outlines, bowed edges and imperfect joins.
function sketch(label) {
  const angle=jitter()*(label==='Star'?.32:.245), xscale=r(.78,1.22), shear=jitter()*.23;
  const depth=r(.01,.145), phase=r(0,turn), tilt=r(-.12,.12);
  return blueprint(label).map(path=>{
    let prev=null;
    const points=[];
    for(const [u,v] of path) {
      const x=u*xscale+v*shear+depth*jitter()+.056*sin(v*4+phase);
      const y=v+depth*jitter()+tilt*u*u;
      const b=[x*cos(angle)+y*sin(angle), y*cos(angle)-x*sin(angle)];
      if(prev){
        const count=Math.ceil(Math.hypot(prev[0]-b[0],prev[1]-b[1])*4);
        for(let i=1;i<count;i++){
          const t=i/count;
          points.push([prev[0]*(1-t)+b[0]*t+depth*.62*jitter(),prev[1]*(1-t)+b[1]*t+depth*.62*jitter()]);
        }
      }
      points.push(b); prev=b;
    }
    return points;
  });
}

const generate = n => Array.from({length:n*C},(_,i)=>[toPixels(sketch(labels[i%C])),i%C]);
const train=generate(2000), test=generate(300);
const array = n => new Float64Array(n);
const params = [array(D*H), array(H), array(H*C), array(C)];
const [w,b,v,a]=params;
const gradients=params.map(x=>array(x.length)), [dw,db,dv,da]=gradients;
const first=params.map(x=>array(x.length)),second=params.map(x=>array(x.length));
for(const [m,fanIn] of [[w,D],[v,H]]) for(let j=0;j<m.length;j++) m[j] = jitter()*sqrt(8/fanIn);
const z=array(H), probs=array(C), gradZ=array(H);
function run(x,label,learn) {
  for(let i=0;i<H;i++) {
    let s=b[i];
    for(let j=0;j<D;j++)s+=x[j]*w[i*D+j];
    z[i]=max(0,s);
  }
  let best=0;
  for(let c=0;c<C;c++){
    let s=a[c];
    for(let i=0;i<H;i++) s+=z[i]*v[c*H+i];
    probs[c]=s;
    if(s>probs[best]) best=c;
  }
  if(!learn)return best;
  let sum=0;
  const mx=probs[best];
  for(let c=0;c<C;c++){probs[c]=exp(probs[c]-mx); sum+=probs[c];}
  gradZ.fill(0);
  for(let c=0;c<C;c++) {
    const d=probs[c]/sum-(c===label?1:0);
    da[c]+=d;
    for(let i=0;i<H;i++){
      dv[c*H+i]+=d*z[i];
      gradZ[i]+=d*v[c*H+i];
    }
  }
  for(let i=0;i<H;i++) if(z[i]>0){
    db[i]+=gradZ[i];
    for(let j=0;j<D;j++) dw[i*D+j]+=gradZ[i]*x[j];
  }
}

const batch=80;
let step=0;
function update(rate){
  step++;
  const lr=rate*sqrt(1-.999**step)/(1-.9**step);
  for(let k=0;k<params.length;k++){
    const p=params[k],g=gradients[k],m=first[k],s=second[k];
    for(let j=0;j<p.length;j++){
      const d=g[j]/batch;
      m[j]=.9*m[j]+.1*d;
      s[j]=.999*s[j]+.001*d*d;
      p[j]-=lr*m[j]/(sqrt(s[j])+1e-8);
      g[j]=0;
    }
  }
}
for(let epoch=0;epoch<14;epoch++){
  for(let n=train.length-1;n>0;n--){
    const j=Math.floor(random()*(n+1));
    [train[j],train[n]]=[train[n],train[j]];
  }
  for(let n=0;n<train.length;n++){
    run(...train[n],true);
    if((n+1)%batch===0)update(epoch<8?.004:.0015);
  }
}
// Signed integer encoding keeps the static download small. Validate the
// quantized network too. Do not optimize against the independent evaluation set.
const encode = p => Array.from(p,num=>Math.round(10000*num));
const quant=params.map(encode);
for(let k=0;k<params.length;k++)params[k].set(quant[k].map(num=>num/10000));
const hits=labels.map(()=>0);
for(const [x,c] of test) if(run(x,c,false)===c) hits[c]++;
console.log('Synthetic test correct per 300',Object.fromEntries(labels.map((label,i)=>[label,hits[i]])));
console.log('Total correct',hits.reduce((a,b)=>a+b,0),'of',test.length);
const file='// Generated by node scripts/train-sketch.mjs. Each integer represents units of 0.0001.\n'+
  'export const parameters = [\n'+quant.map(nums=>'  [\n'+nums.map((v,i)=>(i%32===0?'    ':'')+v+(i%32===31?',\n':',')).join('')+'  ],').join('\n')+'\n];\n';
writeFileSync(new URL('../assets/sketch-weights.js',import.meta.url),file);
