import {plan,drone,velocity,gravity,aimX,roofs,clamp} from './route.js?v=17'

// Both renderers use this forecast. One landing solution feeds the entire dotted line.
export function trajectory(s,d,time){
 const {i,x,y,air}=s
 const f=air?{base:y,a:s.acc,speed:s.speed,end:Math.max(0,s.flight-s.jumpAge)}:plan(d,i,x,time)
 const steps=air?Math.min(23,Math.ceil(22*f.end)):23
 const vy=air?s.vy:velocity
 let blocked=false,points=[],end=x
 for(let n=1;n<=steps;n++){
  const dt=n*f.end/steps
  end=x+dt*(f.speed+f.a*dt*.5)
  const py=f.base+dt*(vy-gravity*dt*.5)
  points.push([end,py+.18])
  if(!air)for(let k=0;k<d.count;k++){
   const [dx,dy]=drone(d,i,k,time+dt)
   if(Math.abs(dx-end)<.65&&Math.abs(dy-py-.81)<.88)blocked=true
  }
 }
 const roof=roofs[i+1]
 return {points,end,blocked,safe:end>=roof.l&&end<=roof.r}
}
export function rate(quality,fps,slow,auto){
 if(fps<18)slow++
 else slow=0
 const lite=auto&&slow>=2
 if(fps<43)quality=Math.max(.8,quality-.25)
 else if(fps>56)quality=Math.min(1.6,quality+.08)
 return {quality,slow,lite}
}
export function shot(s,reduced){
 const leg=s.air?clamp(s.jumpAge/s.flight,0,1):0
 const peak=Math.sin(Math.PI*leg)
 const landed=s.landed?Math.min(1,s.age/.38):1
 const squash=Math.sin(Math.PI*landed)*(1-landed)
 const final=s.landed&&s.i===2
 const wave=final?Math.sin(Math.PI*clamp((s.age-.16)/.83,0,1)):0
 const zoom=reduced?1:1+.105*peak*peak+.09*wave
 return {peak,squash,wave,zoom,slow:!reduced&&s.i===2&&leg>.38&&leg<.60,tilt:reduced?0:peak*.046}
}
export function landingGrade(i,x){
 const gap=Math.abs(aimX(i)-x)
 return gap<=.28?3:gap<=.72?2:1
}
export function result(stars,misses){
 const score=stars.reduce((n,v)=>n+v,0)-misses
 return score===9?'Perfect delivery':score>=6?'Express delivery':'Delivery complete'
}
