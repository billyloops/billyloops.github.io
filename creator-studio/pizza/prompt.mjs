import {labels,clean} from './maker.mjs'
export function sentence(d){
 const n=k=>labels[k][d[k]]
 return 'Cross '+n('roofs')+' roofs in '+n('world')+' with '+['no hazards','moving lifts','drones','wind','all hazards'][d.hazard]+'. '+n('color')+' bot, '+n('power')+', '+n('speed')+' speed, '+n('jump')+' jump, '+n('gravity')+' gravity, '+n('gaps')+' gaps, '+(d.gates?n('gates'):'no')+' gates. '+n('base')+' points, '+n('bonus')+' bonus.'
}
export function parse(text,base){
 const t=text.toLowerCase().replace(/\b(three|four|five)\b/g,m=>({three:3,four:4,five:5})[m])
 const d=clean(base);let count=0
 const set=(k,v)=>{d[k]=v;count++}
 const roofs=t.match(/(\d+)\s*(?:rooftops?|roofs?)\b/)
 if(roofs){if(![3,4,5].includes(+roofs[1]))return {error:'Choose 3, 4 or 5 rooftops.'};set('roofs',+roofs[1]-3)}
 for(const [key,tests] of Object.entries({
 world:[/sunset/,/neon/,/moon/],color:[/amber|orange/,/mint|green/,/violet|purple/,/rose|pink/],
 power:[/steady/,/jet ?pack/,/shield/,/classic/],speed:[/slow/,/normal(?: speed)?/,/turbo(?! bonus)|fast/],
 jump:[/low jump/,/medium jump/,/high jump/],gravity:[/light gravity/,/earth gravity/,/heavy gravity/],
 gaps:[/short gaps/,/normal gaps/,/wide gaps/],gates:[/no gates|gates off/,/low gates/,/tall gates/]
 })){
 const i=tests.findIndex(re=>re.test(key==='speed'?t.replaceAll('normal gaps',''):t));if(i>=0)set(key,i)
 }
 const h=[/lift|moving (?:roof|platform)/,/drone/,/wind|gust/].map(x=>x.test(t))
 if(/no hazards|without hazards|no drones|no wind|no lifts/.test(t))set('hazard',0)
 else if(/all (?:hazards|three)|storm/.test(t)||h.every(Boolean))set('hazard',4)
 else if(h.filter(Boolean).length>1)return {error:'Pick one hazard or say “all hazards” for lifts, drones and wind.'}
 else if(h.some(Boolean))set('hazard',h.indexOf(true)+1)
 for(let [key,re] of [['base',/(\d+) points/],['bonus',/(\d+) bonus/]]){
 const value=t.match(re)?.[1]
 if(value){let i=labels[key].indexOf(value);if(i<0)return {error:'Choose '+labels[key].join(', ')+' for '+key+'.'};set(key,i)}
 }
 return count?{rules:d}:{error:'Try “Cross 4 rooftops at sunset with drones.”'}
}
