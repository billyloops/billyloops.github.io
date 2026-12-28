export const missions={
 star:{name:'Star Collector',icon:'★',badge:'Star Pilot',goal:'Collect 10 stars and keep all 3 hearts.',hint:'Set a goal of 10 stars. Try a magnet to pull stars closer. Keep all three hearts!',learn:'You gave the game a measurable goal. A specific number makes the win easy to test.'},
 pizza:{name:'Rooftop Pizza Run',icon:'⚡︎',badge:'Turbo Courier',goal:'Deliver across 5 rooftops with drones at turbo speed.',hint:'Try “Cross 5 rooftops with drones at turbo speed.” Check all three rules before you jump.',learn:'You combined a distance, an obstacle and a speed. Check each part of a prompt against what the game actually does.'},
 reef:{name:'Coral Quest',icon:'◆',badge:'Reef Explorer',goal:'Gather 8 pearls in a strong current and return to the buoy.',hint:'Ask for 8 pearls in strong water. You can turn off jellyfish while you practice steering.',learn:'You set a condition and a finish line. Try calm water next and compare how the same route feels.'}
}
const cache={},prefix='billy.creator.v1.'
let local=true
export function progress(id){
 try{return Math.max(cache[id]||0,Number(localStorage.getItem(prefix+id))||0)}
 catch{local=false;return cache[id]||0}
}
function mark(id,n){
 if(progress(id)>=n)return
 cache[id]=n
 try{localStorage.setItem(prefix+id,String(n))}catch{local=false}
}
export function storageNote(){return local?'Badges stay in this browser on this device.':'Storage unavailable. Badges may disappear when you leave.'}
export function checks(id,d){
 if(id==='star')return [['10 stars',d.goal===10]]
 if(id==='reef')return [['8 pearls',d.goal===8],['Strong current',d.flow===2]]
 return [['5 rooftops',d.roofs===2],['Drones',d.hazard===2||d.hazard===4],['Turbo',d.speed===2]]
}
export function checklist(el,id,d){
 const list=checks(id,d),ready=list.every(x=>x[1])
 mark(id,1)
 el.innerHTML='<b>'+missions[id].icon+' '+missions[id].badge+'</b> '+list.map(([label,ok])=>'<span class="'+(ok?'met':'')+'">'+(ok?'✓ ':'○ ')+label+'</span>').join(' ')+'<small>'+(ready?missions[id].goal:'Match the rules to unlock play.')+'</small>'
 return ready
}
export function award(id,d,result){
 if(!result.won||!checks(id,d).every(x=>x[1]))return false
 if(!(id==='star'?result.score===10&&result.hearts===3:id==='pizza'?result.delivered===true&&result.roof===4:result.held===8&&result.hp>0))return false
 mark(id,2)
 return true
}
