import {paints,boxes,badges,collections,gearKey,total,goalFor,earned as qualifies,sanitize,sprite} from './rewards.js?v=19'
const $=id=>document.getElementById(id)
export function garageUI(s,{note,progress,days,icon,reduced,preview,leave,has3D,playSound,stopSound}){
 const earned=(list,tab,i)=>qualifies(list,tab,i,days())
 let tab=0,spot=0,drag=null,previewOnly=false,session=false
 let saved=[0,0],pair=[0,0],returnTo=null
 const stage=$('turntable'),canvas=$('scene'),next=canvas.nextElementSibling,courseLabel=canvas.getAttribute('aria-label')
 function read(){
  if(!session)try{saved=sanitize(progress(),localStorage.getItem(gearKey),days())}catch{session=true}
  return saved.slice()
 }
 s.outfit=read()
 function rotate(a){s.target=a;s.repaint=true;if(reduced)s.angle=a}
 function part(el,cls,name){
  const i=document.createElement('i');i.className=cls;icon(i,name);el.append(i)
 }
 function render(){
  const list=progress(),points=total(list),set=collections[tab],item=set[spot]
  const unlocked=earned(list,tab,spot),chosen=tab<2&&saved[tab]===spot
  const left=item[1]-points,goal=goalFor(tab,spot)
  const requirement=goal?(goal===1?'1 daily win':goal+'-day streak'):item[1]+' stars'
  const prize=s.reveal,legend=prize&&tab===0&&spot===5
  $('gCount').textContent=points+' / 15'
  $('garage').classList.toggle('revealing',prize)
  $('gTabs').hidden=$('gSelection').hidden=prize
  $('spinGuide').hidden=prize||!has3D()
  $('gHeadline').hidden=$('ribbon').hidden=!prize
  $('gHeadline').firstChild.textContent=previewOnly?'Reward preview':legend?'Campaign complete':tab===2?'Badge earned':'New reward'
  $('gHeadline').lastChild.textContent=item[0]
  $('ribbon').lastChild.textContent=legend?'Skyline Legend':tab===2?badges[spot][1]:requirement
  $('gTitle').firstChild.textContent=item[0]
  const lock=$('gTitle').lastChild
  lock.textContent=chosen?'✓ Equipped':unlocked?(tab===2?'✓ Earned':'✓ Unlocked'):tab===2?'Locked':goal?requirement:item[1]+' ★'
  lock.classList.toggle('locked',!unlocked)
  ;[...$('gTabs').children].forEach((b,k)=>b.setAttribute('aria-pressed',String(k===tab)))
  const bar=$('swatches')
  bar.className=['colors','boxes','badges'][tab];bar.replaceChildren()
  set.forEach(([name,,color,band],i)=>{
   const b=document.createElement('button')
   const active=earned(list,tab,i)
   b.setAttribute('aria-label',name+(active?'':', locked'))
   b.setAttribute('aria-pressed',String(i===spot))
   if(tab<2)b.style.setProperty('--coat',color)
   if(tab===1){
    b.style.setProperty('--band',band);part(b,'pack',['pizza','sun','bolt','star','snow','planet'][i])
   }else if(tab===2)part(b,'symbol',color)
   if(!active){b.className='blocked';part(b,'lock','lock')}
   else if(tab<2&&saved[tab]===i){
    const tick=document.createElement('i');tick.className='check';tick.textContent='✓';b.append(tick)
   }
   b.onclick=e=>{select(tab,i);if(!e.detail)bar.children[i].focus({preventScroll:true})}
   bar.append(b)
  })
  bar.scrollLeft=bar.children[spot].offsetLeft-bar.offsetLeft-(bar.clientWidth-bar.children[spot].offsetWidth)/2
  let hint=''
  if(tab===2)hint=(unlocked?'You earned this for ':'Earn this by ')+(spot===5?'collecting all 15 stars.':'finishing '+item[1]+'.')
  else if(goal)hint=unlocked?'Daily reward earned! Your best streak keeps this unlocked.':goal===1?'Finish one Daily Delivery to unlock the Frost Box.':'Win Daily Delivery '+goal+' days in a row to earn this reward.'
  else if(!unlocked)hint='Earn '+left+' more star'+(left===1?'':'s')+' to unlock this '+(tab?'box':'finish')+'. Try it in practice now!'
  else if(tab===1)hint=spot===2?'Your new box is ready for Storm City!':has3D()?'Drag the robot to inspect the box from every angle.':'Try this box on the rooftops in a practice run.'
  else{
   const goal=paints.find(r=>r[1]!==null&&r[1]>points)
   hint=goal?(goal[1]-points)+' more star'+(goal[1]-points===1?'':'s')+' for '+goal[0]+'!':'All five districts. All 15 stars. You did it!'
  }
  if(prize&&previewOnly&&!goal)hint='Preview only. Earn '+item[1]+' stars to unlock '+item[0]+'.'
  if(!prize)$('bits').replaceChildren()
  if(prize&&legend&&!previewOnly)hint='All five districts. All 15 stars. You did it!'
  $('gHint').textContent=hint
  $('gCoach').firstChild.src='../assets/character/'+(prize?'excited':'friendly-wave')+'.webp'
  const action=$('equip')
  action.textContent=tab===2?(unlocked?'Back to map':'View challenge'):!unlocked?'Try in practice':chosen?'Back to map':'Equip '+item[0]
  action.onclick=()=>{
   if(tab===2||chosen){close(tab===2&&!unlocked&&spot<5?spot:undefined);return}
   if(!earned(progress(),tab,spot)){trial();return}
   saved=read();saved[tab]=spot;note('equipped')
   try{localStorage.setItem(gearKey,JSON.stringify(saved));session=false}catch{session=true}
   stopSound();s.reveal=false;previewOnly=false
   render()
   $('gHint').textContent=item[0]+' equipped'+(session?' for this session. Storage is unavailable.':'. Ready for your next delivery!')
  }
  $('testGear').hidden=!unlocked||tab===2||prize
  $('showAward').textContent=prize?'Back to garage':tab===2?(unlocked?'Replay badge':'View rewards'):unlocked?'Preview Gold':'Preview unlock'
  $('showAward').onclick=()=>{
   if(prize){stopSound();select(tab,spot);return}
   if(tab===2&&!unlocked){select(0,saved[0]);return}
   if(tab===2)reveal(tab,spot)
   else if(unlocked)reveal(0,5)
   else reveal(tab,spot)
  }
  s.outfit=pair.slice()
  if(legend)s.outfit=[5,3]
  $('garageFallback').style.backgroundImage='url('+sprite(s.outfit)+')'
  s.repaint=true
 }
 function select(k,index){
  s.reveal=false;previewOnly=false
  tab=k;spot=index
  if(k<2)pair[k]=spot
  rotate(tab===1?2.52:.65);render()
 }
 function reveal(k,i){
  tab=k;spot=i;previewOnly=!earned(progress(),tab,i);s.reveal=true
  if(k<2)pair[k]=i
  rotate(k===1?2.45:.59);if(!reduced)s.angle=k===1?-.92:-2.65
  render()
  const sky=$('bits');sky.replaceChildren()
  if(!reduced)for(let j=0;j<53;j++){
   const flake=document.createElement('i')
   flake.style.cssText='left:'+Math.random()*100+'%;animation-delay:'+Math.random()*1.6+'s;animation-duration:'+(1.5+Math.random()*1.9)+'s'
   sky.append(flake)
  }
  playSound()
 }
 function open(award=null,restore=null){
  saved=read();pair=restore?.pair.slice()||saved.slice()
  s.garage=true;s.angle=.65;s.repaint=true;s.lastMap=0
  $('app').classList.add('parking');$('garage').hidden=false
  s.garageWidth=0;canvas.setAttribute('aria-label','3D delivery robot')
  stage.prepend(canvas);canvas.hidden=!has3D();$('garageFallback').hidden=has3D()
  stage.tabIndex=has3D()?0:-1
  if(!has3D())stage.setAttribute('aria-label','Delivery robot preview')
  if(award)reveal(award.tab,award.i)
  else select(restore?.tab??0,restore?.spot??pair[0])
  $('exitGarage').focus({preventScroll:true})
 }
 function exit(){
  stopSound();drag=null;s.garage=false;s.reveal=false
  $('garage').hidden=true;$('app').classList.remove('parking')
  canvas.setAttribute('aria-label',courseLabel)
  $('view').insertBefore(canvas,next);s.outfit=saved.slice()
  s.layoutId++;s.lastMap=0;$('bits').replaceChildren()
 }
 function close(n){exit();leave(n)}
 function trial(){
  const copy=s.outfit.slice()
  returnTo={pair:pair.slice(),tab,spot}
  exit();preview(copy)
 }
 function restore(){open(null,returnTo);returnTo=null}
 $('exitGarage').onclick=()=>close()
 $('testGear').onclick=trial
 ;[...$('gTabs').children].forEach((b,k)=>b.onclick=()=>select(k,k===2?Math.max(0,badges.findLastIndex((_,n)=>earned(progress(),2,n))):pair[k]))
 stage.onpointerdown=e=>{
  if(!has3D()||e.button!==0)return
  stage.setPointerCapture(e.pointerId);drag={x:e.clientX,yaw:s.angle,id:e.pointerId}
 }
 stage.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return
  rotate(drag.yaw+(e.clientX-drag.x)*6.28/stage.clientWidth);s.angle=s.target
 }
 stage.onlostpointercapture=()=>drag=null
 stage.onkeydown=e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();rotate(s.target+(e.key==='ArrowLeft'?-.47:.47))}
 }
 window.addEventListener('keydown',e=>{if(s.garage&&e.key==='Escape'){e.preventDefault();close()}})
 new ResizeObserver(()=>s.repaint=true).observe(stage)
 let prev=0
 function update(ms,draw){
  if(!draw){
   if(stage.tabIndex!==-1){stage.tabIndex=-1;render()}
   $('garageFallback').hidden=false;stage.setAttribute('aria-label','Delivery robot preview');return
  }
  const delta=Math.max(0,Math.min(90,ms-prev))
  const turning=Math.abs(s.target-s.angle)>.002
  if(!s.repaint&&((!turning&&(reduced||delta<65))||delta<15))return
  prev=ms
  s.angle=turning?s.angle+(s.target-s.angle)*(1-Math.exp(-delta*.009)):s.target
  s.repaint=false;draw(s,ms*.001)
 }
 function refresh(){
  if(s.garage)render()
  else if(s.map)s.outfit=read()
 }
 function upgrade(){
  stage.tabIndex=has3D()?0:-1
  canvas.hidden=!has3D();$('garageFallback').hidden=has3D()
  stage.setAttribute('aria-label',has3D()?'Rotate robot by dragging or using the left and right keys':'Delivery robot preview')
  render()
 }
 return {open,restore,update,read,refresh,upgrade}
}
