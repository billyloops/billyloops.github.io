// Only the production origin can import the consent-aware Billy Loops counter.
// There are no player IDs, course names, prompts, URLs or per-player histories in events.
export const previewKey='billy.rooftop.preview.v1'
export const demo=globalThis.location?.origin!=='https://billyloops.com'
export const labels={start:'Runs started',finish:'Runs completed',retry:'Retried jumps',restart:'Run restarts',timeout:'Time expired',daily:'Daily starts',delivered:'Daily wins',dayone:'First daily win',daythree:'3-day streak',dayfive:'5-day streak',dayseven:'7-day streak',return:'Next-day returns',tutorial:'Guided starts',guided:'Guided finishes',skip:'Guide skipped',equipped:'Gear equipped',card:'Scorecards made',download:'PNG save requests',share:'Shares handed to device'}
const permitted=key=>Object.hasOwn(labels,key)
export const milestoneCode=n=>({1:'dayone',3:'daythree',5:'dayfive',7:'dayseven'})[n]
export function loadCounts(store){
 let result={}
 try{result=JSON.parse(store().getItem(previewKey))||{}}catch{}
 return Object.fromEntries([...Object.keys(labels),'lastDay'].map(k=>[k,Number.isSafeInteger(result[k])&&result[k]>0?result[k]:0]))
}
export function recorder({store=()=>localStorage,privateMode=demo,day=()=>Math.floor(Date.now()/86400000),load=async()=>{
 const {counter}=await import('/assets/engagement.js?v=pickstats1')
 return counter(window,undefined,{autoVisit:false})
}}={}){
 let playing=false,guided=false,daily=false,stats,queue=Promise.resolve(),memory=null
 function note(action){
  if(!permitted(action))return
  if(privateMode){
   let data=memory||loadCounts(store)
   data[action]++
   if(action==='start'){
    const today=day()
    if(data.lastDay&&data.lastDay===today-1)data.return++
    data.lastDay=today
   }
   try{store().setItem(previewKey,JSON.stringify(data))}catch{memory=data}
   return
  }
  queue=queue.then(async()=>{
   stats??=await load()
   if(action==='start'||action==='finish')stats.noteGame('rooftop',action)
   stats.track('arcade','rooftop',action)
  }).catch(()=>{})
 }
 return {
  note,
  start(mode,guide=false){
   playing=['daily','campaign'].includes(mode)
   daily=mode==='daily';guided=guide
   if(playing){note('start');if(guide)note('tutorial');if(daily)note('daily')}
  },
  retry(){if(playing)note('retry')},
  restart(){if(playing)note('restart')},
  skip(){if(playing&&guided)note('skip');guided=false},
  end(success){
   if(!playing)return
   playing=false
   note(success?'finish':'timeout')
   if(success&&guided)note('guided')
   if(success&&daily)note('delivered')
  },
  settled:()=>queue
 }
}
