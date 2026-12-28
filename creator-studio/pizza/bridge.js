import {read,save} from '../games-library.js'
import {encode} from './links.mjs'
import {labels,profile} from './maker.mjs'
import {parse,sentence} from './prompt.mjs'
const $=id=>document.getElementById(id)
export function connect(get,set){
 const field=$('brief'),message=$('understood'),saveButton=$('save-route')
 let item=null
 const params=new URLSearchParams(location.search)
 try{item=read().find(x=>x.type==='pizza'&&x.id===params.get('saved')&&x.rules===(params.get('run')||params.get('build')))}catch{}
 function sync(state){
  const d=state.design
  $('compose').hidden=state.phase!=='design'
  saveButton.hidden=!d||!['design','result','invited'].includes(state.phase)
  if(!d)return
  if(document.activeElement!==field)field.value=sentence(d)
  message.textContent=[labels.world[d.world],(d.roofs+3)+' roofs',d.hazard?labels.hazard[d.hazard]:'No hazards',labels.power[d.power]].join(' · ')
  saveButton.disabled=profile(d).blocked
  if(saveButton.disabled)message.textContent='Tune your jump before saving this course.'
  saveButton.textContent=item?'Save changes':'Save game'
 }
 field.oninput=()=>{
  const {rules,error}=parse(field.value,get())
  if(error){message.textContent=error;saveButton.disabled=true;document.querySelector('[data-do="try"]').disabled=true;return}
  set(rules)
 }
 saveButton.onclick=()=>{
  const d=get(),base=labels.world[d.world]+' Delivery'
  $('route-details').textContent=sentence(d)
  let name=base,n=1
  try{const existing=read();while(existing.some(x=>x.name===name))name=base+' '+(++n)}catch{}
  $('route-name').value=item?.name||name
  $('new-copy').hidden=!item
  $('commit').textContent=item?'Update saved game':'Save game'
  $('feedback').textContent=''
  $('name-form').hidden=false;$('done').hidden=true
  $('save-box').showModal()
 }
 function write(id){
  try{item=save($('route-name').value,get(),id,'pizza')}
  catch(e){$('feedback').textContent=({name:'Enter a game name.',duplicate:'Choose another name for this game.',blocked:'Tune your jump before saving.'})[e.message]||'Could not save. Check browser storage or copy your game prompt.';return}
  $('name-form').hidden=true;$('done').hidden=false
  $('saved-name').textContent='“'+item.name+'” is in My Creations.'
  saveButton.textContent='Save changes'
 }
 $('commit').onclick=()=>write(item?.id||null)
 $('new-copy').onclick=()=>write(null)
 $('route-name').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)write(item?.id||null)}
 return sync
}
