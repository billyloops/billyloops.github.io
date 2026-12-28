import {initial,wind,height,roofs,plan,startX,drone,gravity,velocity} from './route.js?v=17'
export const districts=[
 {name:'Sunset District',color:'#ffbd55',tag:'First flight',tip:'Tap JUMP once per rooftop. Aim for all three pizza markers without a retry.',prompt:'Add moving rooftops',rules:{count:0,wind:0,weather:1,moving:false}},
 {name:'Neon Heights',color:'#53f4ff',tag:'Moving rooftops',tip:'Jump on GO so the moving roof is low enough when you land.',prompt:'Set the wind to 12 mph',rules:{count:0,wind:0,weather:0,moving:true}},
 {name:'Drone Alley',color:'#ff83d2',tag:'Drone patrol',tip:'Jump under the drone when you see GO and the blue path.',prompt:'Add two drones at 4.6 m',rules:{count:1,height:3.65,wind:0,weather:2,moving:false}},
 {name:'Storm City',color:'#65efff',tag:'Lightning & gusts',tip:'Lightning means a gust is coming. Jump on GO when the wind drops below 8 mph.',prompt:'Set the wind to −12 mph',rules:{count:0,wind:16,weather:2,moving:false}},
 {name:'Skyline Summit',color:'#ffcb63',tag:'Final delivery',tip:'Time the lift, wind and drone together. When all three lights turn blue, jump!',prompt:'Add two drones at 4.4 m',rules:{count:1,height:3.65,wind:16,weather:1,moving:true}}
]
export function course(i){return {...initial,...districts[i].rules,district:i}}
export const storeKey='billy.rooftop.campaign.v1'
export function records(data){
 let list
 try{list=JSON.parse(data)}catch{}
 return districts.map((_,i)=>{
  const row=list?.[i]
  return row&&Number.isInteger(row.stars)&&row.stars>=1&&row.stars<=3&&Number.isFinite(row.best)&&row.best>0&&row.best<=45?{stars:row.stars,best:row.best}:null
 })
}
export function record(list,i,landings,misses,time){
 const stars=1+Number(misses<=1)+Number(misses===0&&landings.every(x=>x===3))
 const prev=list[i]
 list[i]={stars:Math.max(prev?.stars||0,stars),best:Math.min(prev?.best||Infinity,time)}
 return {stars,pb:!prev||time<prev.best}
}
export const available=(list,n)=>n===0||!!list[n-1]
// Predict the position at impact, just as jump assist does. Validate the entire
// narrow crossing interval at physics tick resolution on the patrol route.
export function hazards(d,i,t,x=startX(i)){
 const flags={wind:false,lift:false,drone:false}
 if(d.district>=3)flags.wind=Math.abs(wind(d,i,t))>=(d.district===3?7.5:10)
 if(d.district===0||d.district===3)return flags
 const f=plan(d,i,x,t)
 if(d.moving)flags.lift=height(d,i+1,t+f.end)-roofs[i+1].h>(d.district===4?.15:.12)
 if(!d.count)return flags
 for(let k=1;k<=Math.ceil(f.end*120);k++){
  const dt=k/120,px=x+dt*(f.speed+dt*f.a/2)
  const [dx,dy]=drone(d,i,0,t+dt)
  if(Math.abs(px-dx)<.71&&Math.abs(dy-f.base-dt*(velocity-gravity*dt/2)-.81)<.94){flags.drone=true;break}
 }
 return flags
}
export function signal(d,i,t,x){
 const risks=hazards(d,i,t,x)
 return !risks.wind&&!risks.lift&&!risks.drone
}
// Local, deliberately bounded prompt vocabulary for the guided remixes.
export function remix(n,input){
 const text=input.trim().toLowerCase().replace(/−/g,'-').replace(/\btwo\b/g,'2').replace(/\bone\b/g,'1')
 const {district,...rules}=course(n)
 if(!text)return null
 rules.height=4
 if(/^(?:add |use |enable )?moving (?:roofs|rooftops|platforms)[.!]?$/.test(text))return {...rules,moving:true}
 const wind=text.match(/^(?:(?:add|set) )?(?:the )?wind(?: to)? (-?\d{1,2})\s*mph[.!]?$/)
 if(wind&&Math.abs(+wind[1])<=16)return {...rules,wind:+wind[1]}
 const bots=text.match(/^(?:add )?([12]) drones? at ([45](?:\.\d)?)\s*m(?:eters)?[.!]?$/)
 if(bots&&+bots[2]<=5)return {...rules,count:+bots[1],height:+bots[2]}
 return null
}
// Keep personal bests if another tab has finished a route since this one opened.
export function combine(local,other){
 return local.map((r,i)=>{
  const q=other[i]
  if(!r||!q)return r||q
  return {stars:Math.max(r.stars,q.stars),best:Math.min(r.best,q.best)}
 })
}
