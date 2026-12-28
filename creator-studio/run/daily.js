import {course,districts} from './campaign.js?v=17'
export const dailyKey='billy.rooftop.daily.v1'
const DAY=86400000
// Calendar ordinals stay consecutive across both daylight saving transitions.
export function localDay(now=new Date()){
 return Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/DAY
}
export function dateText(day){
 return new Date(day*DAY).toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric',weekday:'short'})
}
const tips=[
 ['Tell AI what success means. Try “Deliver three pizzas in 20 seconds” instead of “Be fast.”','When you ask AI for a plan, name the goal first and list the steps you need.'],
 ['Change one rule at a time. That way you can tell whether a moving roof made the jump harder.','Ask AI for a small test case before building the whole level. Start with one moving roof.'],
 ['Give AI a constraint it can check. Try “Leave a safe gap under every drone.”','Test an AI suggestion on a tricky example. What happens when the drone is at its lowest?'],
 ['Give AI a stopping rule. “Wait if the wind reaches 8 mph” is clearer than “Be careful.”','Ask AI what could go wrong with its plan. Try a headwind as well as a tailwind.'],
 ['Break a complex request into checks. Here, you need safe wind, roof height and drone clearance.','Ask AI to explain one failed test, change one rule, then run that same test again.']
]
export function mission(day=localDay()){
 const n=[3,1,2,0,4][day%5],cycle=Math.floor(day/5)
 const rules=course(n)
 if(n>=3)rules.wind=14+cycle%3
 if(n===2)rules.height=3.58+cycle%4*.06
 if(n===0)rules.wind=[-10,0,10][cycle%3]
 const sky=['../pizza/sunset.webp','skyline.webp','city.webp','tempest.webp','summit.webp'][n]
 const tip=tips[n][cycle%2]
 const guide=['Tap JUMP once on each roof. Jump assist handles the wind.','Watch the lift. Jump on GO when the next rooftop drops.','Wait for GO to slip under the drone. Tap once per roof.','Lightning warns of a gust. Wait for GO and wind below 8 mph.','Watch the wind, lift and drone. Jump when all three lights turn blue.'][n]
 const bonus=[12,18,17,19,23][n]+cycle%4
 return {day,n,name:districts[n].name,sky,tip,guide,rules,bonus,phase:(day*17%47)/10}
}
export function parseDays(raw){
 let data
 try{data=JSON.parse(raw)}catch{}
 const out={}
 for(const [key,r] of Object.entries(data||{})){
  if(!/^\d{5}$/.test(key)||!r||!Number.isInteger(r.best)||r.best<1||r.best>450||!Number.isInteger(r.misses)||r.misses<0||r.misses>45)continue
  out[key]={best:r.best,misses:r.misses}
 }
 return out
}
export function streak(days,day=localDay()){
 let best=0,run=0,last=-1,current=0
 for(const key of Object.keys(days).map(Number).sort((a,b)=>a-b)){
  run=key===last+1?run+1:1
  last=key;best=Math.max(run,best)
  if(key===day||key===day-1)current=run
 }
 return {current,best}
}
export function win(days,day,best,misses){
 const old=days[day]
 const pb=!old||best<old.best||(best===old.best&&misses<old.misses)
 if(pb)days[day]={best,misses}
 return {first:!old,pb,...streak(days,day)}
}
export function ledger(storage){
 let days={},saved=true
 function read(){
  try{
   const remote=parseDays(storage().getItem(dailyKey))
   for(const [day,r] of Object.entries(remote)){
    const old=days[day]
    if(!old||r.best<old.best||r.best===old.best&&r.misses<old.misses)days[day]=r
   }
  }catch{saved=false}
  return days
 }
 function add(day,best,misses){
  read()
  const previous=streak(days,day).best
  const result=win(days,day,best,misses)
  try{storage().setItem(dailyKey,JSON.stringify(days));saved=true}catch{saved=false}
  return {...result,previous,saved}
 }
 read()
 return {read,add,get best(){return streak(days).best},get saved(){return saved}}
}
