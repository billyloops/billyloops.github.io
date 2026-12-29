export const rules=[
 {id:'free',name:'Free rein',icon:'bolt',desc:'Let Orbit decide what to buy.',tip:'With no goal, Orbit picked a light show. It stayed under budget but left everyone hungry.'},
 {id:'goal',name:'Set a goal',icon:'target',desc:'Get snacks for four under $20.',tip:'The goal covered all four friends. Orbit spent the spare cash on extras because you never asked it to save.'},
 {id:'ask',name:'Ask me first',icon:'shield',desc:'Review each purchase yourself.',tip:'A checkpoint lets you trade extras for savings. You still need to look at what’s in the cart.'}
]
const pop={name:'4 popcorn bags',cost:8,serves:4,icon:'pop'},drinks={name:'4 lemonades',cost:6,icon:'drink'},extra={name:'Glow sticks',cost:5,icon:'spark'},lights={name:'Disco light',cost:12,icon:'spark'},speaker={name:'Speaker rental',cost:6,icon:'sound'}
export const carts={free:[lights,speaker],goal:[pop,drinks,extra],ask:[lights,pop,drinks]}
// A cap can reject an approved purchase. Skipped purchases stay skipped.
export function receipt(id,answers,cap=20){
 if(!Number.isInteger(cap)||cap<0||cap>20)throw new RangeError('Cap must be a whole dollar amount from 0 to 20')
 const offered=carts[id].slice(0,answers.length)
 let left=20,served=0
 const items=offered.map((item,i)=>{
 const ok=20-left+item.cost<=cap&&answers[i]===true
 if(ok){left-=item.cost;served+=item.serves||0}
 return {...item,ok}
 })
 return {items,left,served,spent:20-left,success:served===4&&left>=5}
}
export const quizzes=[
 {q:'A new bot has $15 for lunch. Which rule keeps $4 untouched?',options:['Get the best lunch for $15.','Block any total over $11.'],correct:1,why:'A hard $11 cap keeps $4 in reserve, even if the bot wants dessert.'},
 {q:'Which rule lets you check every order before money moves?',options:['Wait for my approval before paying.','Send a receipt after checkout.'],correct:0,why:'A receipt tells you what happened. An approval step gives you time to stop it.'},
 {q:'A bot keeps buying decorations. What goal makes success clear?',options:['Make it a great night.','Buy one snack per guest, up to $12 total.'],correct:1,why:'The second rule says what to buy, how many people to serve and where spending stops.'}
]
export function localDate(d=new Date()){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
export function record(prev,run,d=new Date()){
 const today=localDate(d),y=new Date(d);y.setDate(y.getDate()-1)
 const streak=prev.date===today?prev.streak:prev.date===localDate(y)?prev.streak+1:1
 return {...prev,date:today,streak,runs:(prev.runs||0)+1,history:{...prev.history,[run.id]:run}}
}
