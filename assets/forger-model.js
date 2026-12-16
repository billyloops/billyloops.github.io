// A discrete adversarial game with four possible outputs. Both models
// train on the complete distribution, not on the decorative sample cards.
export const symbols=['Orbit','Prism','Bloom','Spark'];
export const galleries=[
  {name:'Museum',real:[.25,.25,.25,.25]},
  {name:'Observatory',real:[.48,.15,.24,.13]},
  {name:'Botanical',real:[.1,.24,.51,.15]}
];
const sigmoid=x=>1/(1+Math.exp(-x));
function softmax(values){
  const max=Math.max(...values),w=values.map(v=>Math.exp(v-max)),sum=w.reduce((a,b)=>a+b,0);
  return w.map(v=>v/sum);
}
export function start(gallery=0){
  return {real:galleries[gallery].real,g:[1.8,-.6,-.35,.05],d:[-.4,.62,-.23,.21],n:0};
}
export function measure(state){
  const p=softmax(state.g),d=state.d.map(sigmoid);
  const mismatch=p.reduce((s,v,i)=>s+Math.abs(v-state.real[i]),0)/2;
  const peak=Math.max(...p);
  return {p,d,match:1-mismatch,peak,collapse:peak>.86,leader:p.indexOf(peak)};
}
export function round(state,speed,detective){
  const {p,d}=measure(state);
  // D ascends E(real) log D + E(fake) log(1-D). G ascends E(fake) log D.
  const gain=d.map(v=>Math.log(v)),avg=gain.reduce((s,v,i)=>s+v*p[i],0);
  const g=state.g.map((v,i)=>v+speed*p[i]*(gain[i]-avg));
  const next=state.d.map((v,i)=>v+detective*(state.real[i]*(1-d[i])-p[i]*d[i]));
  return {real:state.real,g,d:next,n:state.n+1};
}
export function boost(state,i){
  return {...state,g:state.g.map((v,j)=>v+Number(i===j)*.85)};
}
export function sample(p,u){
  let s=0;
  for(let i=0;i<p.length;i++)if((s+=p[i])>u)return i;
  return p.length-1;
}
