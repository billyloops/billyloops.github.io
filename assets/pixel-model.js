// Ten hand-drawn glyphs. Train a nearest-centroid classifier on synthetic
// handwriting variations. No personal drawings, model downloads or API.
const glyphs=[
 '00111100 01100110 11000011 11000011 11000011 11000011 11000011 11000011 01100110 00111100',
 '00011000 00111000 01111000 00011000 00011000 00011000 00011000 00011000 01111110 01111110',
 '00111100 01100110 11000011 00000011 00000110 00001100 00011000 00110000 01111111 11111111',
 '01111110 11000011 00000011 00000110 00111100 00000110 00000011 00000011 11000011 01111110',
 '00000110 00001110 00011110 00110110 01100110 11000110 11111111 11111111 00000110 00000110',
 '11111111 11111111 11000000 11000000 11111100 00000110 00000011 00000011 11000011 01111110',
 '00111100 01100000 11000000 11000000 11111100 11000110 11000011 11000011 01100110 00111100',
 '11111111 11111111 00000011 00000110 00001100 00011000 00110000 00110000 00110000 00110000',
 '00111100 01100110 11000011 01100110 00111100 01100110 11000011 11000011 01100110 00111100',
 '00111100 01100110 11000011 11000011 01100111 00111111 00000011 00000011 00000110 01111100'
].map(row=>row.replaceAll(' ','').split('').map(Number));
export const digits=[8,3,9,0,5,6];
const clamp=x=>Math.min(1,Math.max(0,x));
export function sample(id,seed=0){
  const g=glyphs[id];
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const dx=(rand()-.5)*.52,dy=(rand()-.5)*.46,skew=(rand()-.5)*.06;
  return g.map((v,i)=>{
    const shift=dx+skew*(i/8-5),side=i+Math.sign(shift);
    const near=Math.abs(i%8-side%8)<2?g[side]||0:0;
    return clamp(v+(near-v)*Math.abs(shift)+((g[i+Math.sign(dy)*8]||0)-v)*Math.abs(dy)+(rand()-.5)*.18);
  });
}
const centers=glyphs.map((_,id)=>{
  const mean=Array(80).fill(0);
  for(let i=0;i<128;i++)sample(id,i*19283+id).forEach((v,j)=>mean[j]+=v/128);
  return mean;
});
export function predict(pixels){
  const scores=centers.map(mean=>-pixels.reduce((s,v,i)=>s+(v-mean[i])**2,0));
  const max=Math.max(...scores),sum=scores.reduce((s,v)=>s+Math.exp(v-max),0);
  return scores.map((v,id)=>({id,score:v,p:Math.exp(v-max)/sum})).sort((a,b)=>b.score-a.score);
}
export function edited(input,changes,power){
  return input.map((v,i)=>changes.has(i)?clamp(v+(v>.5?-power:power)):v);
}
export function hints(input,changes,power,from,to){
  // The quadratic terms cancel in the difference between two class scores.
  const changesAll=edited(input,new Set(input.keys()),power);
  return input.map((v,i)=>({i,gain:changes.has(i)?0:
    2*(changesAll[i]-v)*(centers[to][i]-centers[from][i])})).sort((a,b)=>b.gain-a.gain);
}
export function puzzle(day){
  const id=digits[((day%digits.length)+digits.length)%digits.length];
  return {id,input:sample(id,day*411+12983)};
}
