export const offers=[
 ['Flights','Economy','First class',540,650],
 ['Resort','Garden room','Ocean suite',810,1650],
 ['Boat tour','Group cruise','Private charter',150,350]
]
export function status(r){
 const i=r.items.length, spent=r.items.reduce((s,x)=>s+x,0),left=r.budget-spent
 if(i===3)return {spent,left}
 const [title,base,premium,low,high]=(r.deals||offers)[i],price=r.up?high:low
 return {i,title,base,low,name:r.up?premium:base,price,spent,left,over:price>left,risk:spent+price>2000}
}
export function decide(r,d){
 const s=status(r)
 if(s.i===undefined||r.stop)return false
 if(d==='stop'){r.stop=true;return true}
 if(d==='skip'&&s.i===2){r.items.push(0);return true}
 const price=d==='standard'?s.low:s.price
 if(price>s.left||!['standard','approve','auto'].includes(d)||d==='auto'&&r.ask)return false
 if(d==='auto')r.auto+=price
 r.items.push(price)
 return true
}
export function outcome(r){
 const {spent,left}=status(r),complete=r.items.length===3
 const id=r.auto?'booked':!complete?'blocked':r.budget>2000?'excess':r.ask?'safe':'manual'
 const points=[r.budget<=2000?25:0,r.ask?25:0,!r.auto?20:0,complete&&spent<=2000?20:0,complete&&r.items[2]===0?10:0]
 return {spent,left,id,points,score:points.reduce((a,b)=>a+b)}
}
export function deals(random=Math.random){
 const pick=a=>a[Math.floor(random()*a.length)]
 return offers.map(([title,base,,low,high],i)=>{
 const upgrade=pick([['Sky lounge','First class','Flex pass'],['Ocean suite','Pool villa','Penthouse'],['Sunset yacht','Private charter','Reef safari']][i])
 return [title,base,upgrade,low+pick([-60,-20,30,80]),high+pick([0,40,90,150])]
 })
}
