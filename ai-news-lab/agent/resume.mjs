import {deals,decide} from './sim.mjs'
export function drawOffers(seed){
 // A saved seed restores identical prices. No stored strings become game HTML.
 return deals(()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296})
}
export function restore(c){
 if(!c||!['receipts','prompt','lesson','limits','live'].includes(c.step))return
 if(!Array.isArray(c.seen)||c.seen.length>3||c.seen.some(i=>![0,1,2].includes(i)))return
 if(c.step!=='receipts'&&new Set(c.seen).size!==3)return
 if(!Number.isInteger(c.budget)||c.budget%100||c.budget<500||c.budget>8000||typeof c.ask!=='boolean'||typeof c.up!=='boolean')return
 const state={step:c.step,budget:c.budget,ask:c.ask,up:c.up,seen:new Set(c.seen),attempts:Number.isSafeInteger(c.attempts)&&c.attempts>0?c.attempts:0}
 if(c.step!=='live')return state
 if(!Number.isInteger(c.seed)||c.seed<0||c.seed>4294967295||!Array.isArray(c.choices)||c.choices.length>2)return
 const r={budget:c.budget,ask:c.ask,up:c.up,items:[],auto:0,seed:c.seed,deals:drawOffers(c.seed),choices:[]}
 for(const choice of c.choices){
  if(!['approve','auto','standard'].includes(choice)||choice==='standard'&&!r.up||!decide(r,choice))return
  r.choices.push(choice)
 }
 return {...state,run:r}
}
