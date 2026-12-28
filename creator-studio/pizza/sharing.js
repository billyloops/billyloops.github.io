import {studio} from "./studio.js";

import {labels,rewards} from './maker.mjs';
import {invitation} from './links.mjs';
import {titles} from './hazards.mjs';
const $=q=>document.querySelector(q);
const live=location.origin==='https://billyloops.com';
export function configureTracking(){
 studio.canCount=()=>true
 return ()=>{}
}
export function share(d,track){
 const url=invitation(location.href,d),field=$('#route-url'),message=$('#share-status');
 const name=labels.world[d.world];
 $('#course-art').className='scene-'+d.world;
 $('#tagline').textContent=d.hazard?titles[d.hazard]:name;
 $('#course-label').textContent=(d.roofs+3)+' roofs · '+labels.speed[d.speed]+' · '+labels.power[d.power];
 $('#target').textContent=rewards(d).total+' pts';
 field.value=url;message.textContent='';
 $('#test-route').href=url;
 field.onclick=()=>field.select();
 $('#copy-route').onclick=async()=>{
   try{
     await navigator.clipboard.writeText(url);
     message.textContent=live?'Challenge link copied.':'Link copied. Access is still private.';
     track('link_copy');
   }catch{
     field.focus();field.select();field.setSelectionRange(0,url.length);
     message.textContent='Press and hold the selected link, then choose Copy.';
   }
 };
 $('#invite').showModal();
}
