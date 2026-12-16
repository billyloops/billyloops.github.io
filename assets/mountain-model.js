// Smooth minimum of quadratic basins. The gradient is their weighted average.
// World coordinates are in [-4,4] x [-2.5,2.5]. One unit = 120 canvas pixels.
export const maps=[
  {name:'Polar pass',start:[-1.15,1.68],bowls:[[1.65,-.9,0,.35,.52],[-2.9,-1.4,1.55,1.3,1.25],[3,1.75,1.45,1.5,1.4]]},
  {name:'Twin peaks',start:[-2.8,1.65],bowls:[[2.4,1,0,.48,.72],[-1.45,.65,1.18,.86,.68],[.25,-1.7,1.6,.78,.97]]},
  {name:'Ice chute',start:[2.45,-1.5],bowls:[[-2.3,-.9,0,.22,1.85],[.7,1.23,1.35,.46,.92],[3,1.8,2,.57,1.5]]}
];
export const limit=24, target=.035;
export const clamp=(x,n)=>Math.max(-n,Math.min(n,x));
export function surface(map,x,y){
  let sum=0,gx=0,gy=0;
  for(const [u,v,base,a,b] of map.bowls){
    const dx=x-u,dy=y-v,w=Math.exp(-5*(base+a*dx*dx+b*dy*dy));
    sum+=w;gx+=2*w*a*dx;gy+=2*w*b*dy;
  }
  return {loss:Math.max(0,-Math.log(sum)/5),gx:gx/sum,gy:gy/sum};
}
export function drop(map,[x,y]=map.start){
  return {x,y,...surface(map,x,y),vx:0,vy:0,sx:0,sy:0,n:0};
}
export function descend(map,p,rate,momentum,adam=false){
  const n=p.n+1;
  let vx=momentum*p.vx-(adam?1-momentum:1)*p.gx;
  let vy=momentum*p.vy-(adam?1-momentum:1)*p.gy;
  const sx=.99*p.sx+.01*p.gx*p.gx,sy=.99*p.sy+.01*p.gy*p.gy;
  const delta=(m,s)=>rate*(adam?m/(1-momentum**n)/(Math.sqrt(s/(1-.99**n))+1e-8):m);
  const u=p.x+delta(vx,sx),v=p.y+delta(vy,sy);
  const x=clamp(u,3.85),y=clamp(v,2.35);
  if(u!==x)vx=0;
  if(v!==y)vy=0;
  return {x,y,n,vx,vy,sx,sy,...surface(map,x,y)};
}
