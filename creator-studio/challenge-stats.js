// Only a real play and a validated victory are eligible. Nothing from the prompt or save is passed.
const ids={star:'studioStar',pizza:'studioPizza',reef:'studioReef'}
export function challengeStats(load){
 let pending
 const running=new Set()
 return (id,step)=>{
  if(!Object.hasOwn(ids,id))return
  if(step==='start'){
   running.add(id)
  }else if(step!=='finish'||!running.delete(id))return
  pending??=Promise.resolve().then(load)
  pending.then(stats=>stats?.noteGame(ids[id],step)).catch(()=>{})
 }
}
export const noteChallenge=challengeStats(async()=>{
 if(globalThis.location?.origin!=='https://billyloops.com')return
 const {counter}=await import('/assets/engagement.js?v=studio1228')
 return counter(window,undefined,{autoVisit:false})
})
