import { setFamilyPick } from '/assets/family-picks.js?v=pickstats1'
import {recorder,milestoneCode,demo} from './metrics.js'
import {lite} from './lite.js?v=19'
import {dailyUI} from './dayview.js?v=pickstats1'
import {ledger,mission,localDay} from './daily.js?v=19'
import {garageUI} from './garage.js?v=19'
import {rewards,gearKey,sprite} from './rewards.js?v=19'
import {combine,course,hazards,signal,records,record,available,districts,storeKey,remix} from './campaign.js?v=17'
import {trajectory,rate,shot,landingGrade,result} from './motion.js?v=17'
import {soundscape} from './foley.js?v=17'
import {initial,unpack,clamp,plan,gravity,velocity,roofs,height,startX,drone,wind,phase} from './route.js?v=17'
import {save,read} from '../games-library.js'
const $=id=>document.getElementById(id)
const icons={
 calendar:'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M9 15l2 2 4-4',
 snow:'M12 2v20M3 7l18 10M3 17L21 7M9 4l3 3 3-3M9 20l3-3 3 3',
 planet:'M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0M5 13C-8 26 32 5 19 10',
 share:'M12 15V2m-5 5 5-5 5 5M6 10H4v11h16V10h-2',
 star:'M12 2l3 6.7 7 .8-5.3 5 .9 7-5.6-3.3-6 3.3 1.2-7-5.2-5 7-.8z',
 bolt:'M15 2L4 14h7l-2 8 11-13h-7z',
 sun:'M2 15h20M5 12a7 7 0 1 1 14 0M4 18h16M7 21h10',
 lock:'M6 10h12v10H6zM8 10V7a4 4 0 1 1 8 0v3M12 14v2',
 map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16',
 back:'M15 5 8 12l7 7',next:'M9 5l7 7-7 7',up:'M5 15l7-7 7 7',save:'M6 3h12a1 1 0 0 1 1 1v17l-7-5-7 5V4a1 1 0 0 1 1-1z',
 expand:'M14 4h6v6m0-6-6 6M4 14v6h6m-6 0 6-6',shrink:'M20 10h-6V4m0 6 7-7M4 14h6v6m0-6-7 7',
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 drone:'M9 9l6 6M9 15l6-6M10 6a4 4 0 1 0 0 .1M22 6a4 4 0 1 0 0 .1M10 18a4 4 0 1 0 0 .1M22 18a4 4 0 1 0 0 .1',
 bot:'M12 7V3H9M5 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2M8 13v2m8-2v2M1 12v3m22-3v3',
 note:'M9 17V6l12-3v12M9 17a3.5 3 0 1 1-7 0 3.5 3 0 0 1 7 0M21 15a3.5 3 0 1 1-7 0 3.5 3 0 0 1 7 0',
 play:'M6 4v16l14-8z',pause:'M7 5h2v14H7zM15 5h2v14h-2z',drag:'M12 2v20m-5-5 5 5 5-5M7 7l5-5 5 5',
 pizza:'M4 4q10-3 17 5L7 21zM5 8q7-2 13 4M10 12l.2.1M9 16l.2.1M14 13h.2',
 time:'M22 12a10 10 0 1 0 0 .1M12 6v6l4 2',
 wind:'M3 7h10a2.5 2.5 0 1 0-2.5-2.5M2 12h18a2 2 0 1 0-2-2M4 17h9a2 2 0 1 1-2 2'
}
function icon(el,k){el.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path '+(['play','pause'].includes(k)?'style="fill:currentColor" ':'')+'d="'+icons[k]+'"/></svg>'}
document.querySelectorAll('[data-i]').forEach(el=>icon(el,el.dataset.i))
const args=new URLSearchParams(location.search)
const metrics=recorder()
const fromPage=document.referrer.split(/[?#]/)[0].replace(/(\.html|\/)$/,'')
if(demo&&(args.has('preview')||['launch','trailer'].some(name=>fromPage===new URL('../'+name,location.href).href))){
 for(const a of document.querySelectorAll('a[aria-label="Back to Creator Studio"]')){
  a.href='../launch.html'
  a.setAttribute('aria-label','Back to private preview')
 }
}
const tutorialKey='billy.rooftop.tutorial.v1'
let lesson=false,firstTap=false,seen=false,forceGuide=args.has('guide')
try{seen=localStorage.getItem(tutorialKey)==='done'}catch{}
function guideStep(){
 const active=lesson&&s.playing&&!won&&!s.air&&!landTime
 view.classList.toggle('lesson',active)
 $('mentor').hidden=!active
 if(!active)return
 $('cueStep').textContent='Billy · '+(s.i+1)+' of 3'
 $('cue').textContent=['Follow the blue dots. Tap JUMP to reach the pizza.','Nice landing! Tap JUMP again when you see GO.','One to go! On harder routes, wait for GO before jumping.'][s.i]
 $('mentor').querySelector('img').src='../assets/character/'+(s.i?'excited':'friendly-wave')+'.webp'
}
function learned(){
 seen=true;forceGuide=false;lesson=false;firstTap=false
 try{localStorage.setItem(tutorialKey,'done')}catch{}
 guideStep()
}
$('skipGuide').onclick=()=>{metrics.skip();learned();clock();prev=performance.now();$('jump').focus({preventScroll:true})}
function teach(){return selected===0&&(forceGuide||!seen&&!list[0])}
let saved
try{saved=read().find(s=>s.type==='run'&&s.id===args.get('saved'))}catch{}
const d=unpack(saved?.rules)||{...initial}
const s={playing:false,expanded:false,i:0,x:startX(0),y:0,air:false,speed:0,cam:1.48,camY:0,facing:1,tab:'obstacles',jumpAge:0}
let paused=false,won=false,draw,t=0,prev=0,seconds=45,left=0,right=0,vy=0,acc=0,landTime=0,misses=0,notice,raf,editing=false
const motion=matchMedia('(prefers-reduced-motion: reduce)').matches
const down=new Set()
function toast(str,ms=1600){
 clearTimeout(notice);$('toast').textContent=str;$('toast').style.opacity=str?'1':'0'
 notice=setTimeout(()=>$('toast').style.opacity='0',ms)
}
function popup(title,text,buttons,input=false){
 $('name').setAttribute('aria-label','Game name');$('title').textContent=title;$('desc').textContent=text;$('choices').replaceChildren();$('name').hidden=!input
 for(let [txt,fn] of buttons){
  let b=document.createElement('button');b.textContent=txt;b.type='button'
  b.onclick=()=>{$('modal').close();fn()};$('choices').append(b)
 }
 $('form').onsubmit=e=>{e.preventDefault();$('choices').firstChild.click()}
 if(!$('modal').open)$('modal').showModal()
}
$('modal').oncancel=e=>{e.preventDefault();if(paused)resume();else if(won){if(inCampaign)openMap();else edit()}else $('modal').close()}
function saveGame(){
 let name=saved?.name||'Neon delivery'
 try{
  const names=read().map(x=>x.name.toLowerCase())
  if(!saved)for(let n=2;names.includes(name.toLowerCase());n++)name='Neon delivery '+n
 }catch{}
 function write(id){
  try{saved=save($('name').value,d,id,'run');history.replaceState(null,'','?saved='+encodeURIComponent(saved.id));toast('Saved in My Creations')}
  catch(e){showSave(e.message==='duplicate'?'That name is in use. Choose another.':e.message==='name'?'Enter a name.':'Storage unavailable. Check browser settings.')}
 }
 function showSave(text){
  const items=[[saved?'Update game':'Save game',()=>write(saved?.id)]]
  if(saved)items.push(['Save a copy',()=>write(null)])
  items.push(['Cancel',()=>{}]);popup('My Creations',text,items,true)
 }
 $('name').value=name;showSave('Save this course in this browser.');$('name').select()
}
$('save').onclick=saveGame
let song=true,effects=true,ac,source,previewing=false,request=0
try{song=localStorage.getItem('star.music')!=='off';effects=localStorage.getItem('star.effects')!=='off'}catch{}
let foley,trackOffset=0,trackAt=0,tracking=false
const audioCache={}
let landings=[],samples=[],queued=false
s.quality=1.35
s.age=0
s.shot=shot(s,motion)
s.path=trajectory(s,d,0)
const storm=$('storm')
const readout=$('fps')
const sky=$('sky')
const view=$('view')
let list=records(),persistent=true,selected=0,ready=false
try{list=records(localStorage.getItem(storeKey))}catch{persistent=false}
selected=list.findIndex(r=>!r)
if(selected<0)selected=districts.length-1
const requested={sunset:0,neon:1,drone:2,storm:3,summit:4}[args.get('district')]
if(Number.isInteger(requested))selected=requested
if(forceGuide)selected=0
let practice=false
const lastZone=[Math.min(selected,2),Math.max(3,selected)]
const districtArt=['','','','tempest.webp','summit.webp']
const warmImages=new Map()
function warm(url){
 if(!url||warmImages.has(url))return
 const img=new Image()
 img.src=url
 warmImages.set(url,img)
}
const draft={...d}
let inCampaign=false,gearRun=false,dailyRun=null
const book=ledger(()=>localStorage)
s.map=!saved&&!args.has('edit')
s.layoutId=0
const starString=n=>'★'.repeat(n)+'☆'.repeat(3-n)
function choose(n){
 selected=s.mapIndex=n
 s.layoutId++
 const high=n>=3,zone=Number(high)
 lastZone[zone]=n
 press($('harbor'),!high);press($('heights'),high)
 $('atlas').classList.toggle('high',high)
 $('road').firstChild.setAttribute('d',high?'M27 69 C24 43 79 48 68 21':'M28 77 C23 47 78 69 72 46 C71 34 25 47 29 16')
 warm(districtArt[n])
 const info=districts[n],open=available(list,n),row=list[n]
 const preview=high&&!open
 $('atlas').style.setProperty('--ink',info.color)
 $('total').textContent='★ '+list.reduce((k,r)=>k+(r?.stars||0),0)+' / '+(3*districts.length)
 $('districtName').textContent=info.name
 $('briefing').textContent=open||preview?info.tip:'Finish '+districts[n-1].name+' to unlock this route. '+info.tip
 $('best').textContent='0'+(n+1)+'  /  '+(preview?'Stars unlock after '+districts[n-1].name:info.tag)+(row?'  ·  Best '+row.best.toFixed(1)+' s':'')
 $('stars').textContent=starString(row?.stars||0)
 $('stars').setAttribute('aria-label',(row?.stars||0)+' of 3 stars')
 $('launch').disabled=(!open&&!preview)||!ready
 $('launch').lastElementChild.textContent=preview?(ready?'Practice '+info.name:'Loading…'):!open?'Finish '+districts[n-1].name+' first':!ready?'Loading…':teach()?'First delivery with Billy':row?'Replay district':'Start delivery'
 icon($('launch').firstElementChild,open||preview?'play':'lock')
 $('local').hidden=persistent
 ;[...$('pins').children].forEach((pin,k)=>{
  pin.hidden=(k>=3)!==high
  const locked=!available(list,k)
  press(pin,k===n)
  pin.setAttribute('aria-label',districts[k].name+(locked?', locked':''))
  pin.classList.toggle('blocked',locked)
  if(locked)icon(pin.firstChild,'lock')
  else pin.firstChild.textContent=k+1
  pin.lastChild.textContent=districts[k].name+(list[k]?'  '+'★'.repeat(list[k].stars):'')
 })
}
for(const [n,info] of districts.entries()){
 const button=document.createElement('button')
 button.style.cssText='--pin:'+info.color+';--x:'+[28,72,29,27,68][n]+'%;--y:'+[77,46,16,69,21][n]+'%'
 button.append(document.createElement('i'),document.createElement('span'))
 button.onclick=()=>choose(n)
 $('pins').append(button)
}
$('harbor').onclick=()=>choose(lastZone[0])
$('heights').onclick=()=>choose(lastZone[1])
function setRules(rules){
 delete d.district
 Object.assign(d,rules)
 view.dataset.district=d.district??''
}
function openMap(n=selected){
 lesson=firstTap=false;guideStep()
 if(dailyRun){n=dailyRun.from;dailyRun=null}
 gearRun=false;s.outfit=garage.read()
 $('app').style.setProperty('--courier','url('+sprite(s.outfit)+')')
 if(!inCampaign)Object.assign(draft,d)
 stop();s.playing=s.expanded=won=paused=false;resetKeys();toast('')
 s.map=true;inCampaign=false;s.i=0
 setRules(draft);checkpoint();sync();layout();choose(n)
 $('pins').children[n].focus({preventScroll:true})
}
function editor(){
 s.outfit=[0,0]
 s.map=false;inCampaign=false;setRules(draft);edit()
 $('test').focus({preventScroll:true})
}
function launch(){
 if(!ready||(!available(list,selected)&&selected<3))return
 gearRun=false;s.outfit=garage.read()
 practice=!available(list,selected)
 inCampaign=true;s.map=false;setRules(course(selected));sync()
 if(three&&!manual&&!low)graphics(false)
 start()
}
function promptCourse(n){
 const example=districts[n].prompt
 function ask(message){
  popup('Remix with Billy',message,[
   ['Apply prompt',()=>{
    const r=remix(n,$('name').value)
    if(!r){ask('Try “'+example+'”. You can change the wind from −16 to 16 mph or set 1–2 drones at 4 to 5 m.');return}
    saved=undefined;history.replaceState(null,'','?edit')
    s.outfit=[0,0];Object.assign(draft,r);s.tab=r.count?'obstacles':'world';editor()
    $('tip').textContent='Your remix is ready. Test it, then tap the bookmark to save.'
   }],['City map',()=>openMap(n)]],true)
  $('name').setAttribute('aria-label','Remix prompt')
  $('name').select()
 }
 $('name').value=example
 ask('Try my prompt or edit it. This local builder understands moving rooftops, wind in mph and drone height. Your stars stay safe.')
}
function signalNow(){return signal(d,s.i,t,s.x)}
function showSignal(){
 const el=$('traffic')
 if(!inCampaign||!s.playing){el.hidden=true;return}
 el.hidden=false
 const location=(dailyRun?'Daily · ':'')+districts[selected].name
 if(el.firstChild.textContent!==location)el.firstChild.textContent=location
 const newRoute=selected>=3
 const danger=s.air||landTime?{}:hazards(d,s.i,t,s.x)
 const go=s.air||landTime||!(danger.lift||danger.wind||danger.drone)
 if(newRoute){
  const v=s.air||landTime?s.acc/.128:wind(d,s.i,t)
  const k=Math.round(Math.abs(v))
  const meter=$('gust').lastElementChild
  const text=k+' mph'+(k? v<0?' ←':' →':'')
  if(meter.textContent!==text)meter.textContent=text
  if(!s.air&&!landTime){
   for(const [id,key] of [['gust','wind'],['lift','lift'],['patrol','drone']]){
    $(id).classList.toggle('danger',danger[key])
   }
  }
  $('hazards').classList.toggle('flying',!!(s.air||landTime))
  const flash=selected===3&&!motion&&!s.air&&!landTime&&Math.cos(phase(d,s.i,t)+1.98)>.963
  storm.classList.toggle('surge',flash)
  if(flash&&!s.bolt&&effects)foley?.thunder()
  s.bolt=flash
 }
 el.classList.toggle('wait',!go)
 const label=s.air?'In flight':landTime?'Delivered':go?'GO · Jump now':danger.wind?'WAIT · Strong gust':danger.lift?'WAIT · Lift too high':'WAIT · Drone crossing'
 if(el.lastChild.textContent!==label)el.lastChild.textContent=label
 if(!s.air&&!landTime)s.path.blocked=!go
}
$('launch').onclick=launch
$('returnMap').onclick=()=>openMap()
$('maker').onclick=editor
$('sound').onclick=()=>{
 song=effects=!(song||effects)
 try{localStorage.setItem('star.music',song?'on':'off');localStorage.setItem('star.effects',song?'on':'off')}catch{}
 sync()
}
window.addEventListener('storage',e=>{
 if(e.key===gearKey&&s.map&&!s.garage){s.outfit=garage.read();s.layoutId++;return}
 if(e.key!==storeKey||!e.newValue)return
 list=combine(list,records(e.newValue))
 if(s.map)choose(selected);garage.refresh()
})
new ResizeObserver(()=>s.layoutId++).observe($('bay'))
choose(selected)

function statistics(){
 return [false,true].map(mode=>{
  const group=samples.filter(sample=>sample.lite===mode).map(sample=>sample.fps).sort((a,b)=>a-b)
  const middle=Math.floor(group.length/2)
  const fps=group.length%2?group[middle]:Math.round((group[middle-1]+group[middle])/2)
  return group.length?(mode?'Lite':'3D')+' · '+fps+' FPS median':''
 }).filter(Boolean).join('   /   ')
}

function stop(hold=false){
 if(!hold)trackOffset=0
 else if(tracking&&source)trackOffset=(trackOffset+ac.currentTime-trackAt)%source.buffer.duration
 tracking=false;foley?.stop()
 request++;if(source){source.stop();source.disconnect();source=null}
 previewing=false;icon($('listen'),'play');$('listen').setAttribute('aria-label','Preview soundtrack')
}
function clip(name){
 if(!audioCache[name])audioCache[name]=fetch('../pizza/'+name+'.mp3').then(r=>r.arrayBuffer()).then(bytes=>ac.decodeAudioData(bytes)).catch(e=>{delete audioCache[name];throw e})
 return audioCache[name]
}
async function play(cheer=false,demo=false,hold=false){
 stop(hold)
 if(!demo&&!(cheer?effects:song)&&!effects)return
 const id=request
 try{
  ac??=new (window.AudioContext||window.webkitAudioContext)()
  if(ac.state!=='running')await ac.resume()
  if(id!==request)return
  if(effects&&!demo&&!cheer){
   foley??=soundscape(ac);foley.start(d)
   clip('delivery-cheer').catch(()=>{})
  }
  if(!demo&&!(cheer?effects:song))return
  if(demo){previewing=true;icon($('listen'),'pause');$('listen').setAttribute('aria-label','Stop preview')}
  const buf=await clip(cheer?'delivery-cheer':'midnight-lane-change')
  if(id!==request)return
  source=ac.createBufferSource();source.buffer=buf;source.loop=!cheer;source.connect(ac.destination)
  tracking=!cheer&&!demo;trackAt=ac.currentTime
  source.start(0,tracking?trackOffset:0)
 }catch{if(id===request){stop();toast('Audio unavailable. Try again.')}}
}
$('listen').onclick=()=>previewing?stop():play(false,true)
function press(el,on){el.setAttribute('aria-pressed',String(on))}
function hints(){
 const tips={world:'Wind switches direction on the second jump. Watch the arrow.',robot:d.assist?'Jump assist aims for the marker. Steer in the air to adjust.':'Use the arrows to steer. Jump near the striped edge.',music:'Preview your track. The music stops at the final delivery.',obstacles:!d.count?'Add a drone or try a clear route.':d.height<3.4?'The drone is low. Raise it above the dotted path.':'Drag the drone above the jump path.'}
 $('tip').textContent=tips[s.tab]
}
function sync(){
 for(let el of document.querySelectorAll('[data-tab]')){
  let active=el.dataset.tab===s.tab;press(el,active);$(el.dataset.tab).hidden=!active
 }
 for(let el of document.querySelectorAll('[data-weather]'))press(el,+el.dataset.weather===d.weather)
 ;[...$('paints').children].forEach((el,i)=>press(el,d.paint===i))
 for(let id of ['moving','assist'])press($(id),d[id])
 press($('sound'),song||effects);press($('song'),song);press($('effects'),effects)
 $('sky').style.filter=inCampaign?['none','hue-rotate(-18deg) saturate(1.4) brightness(.82)','hue-rotate(27deg) saturate(1.36) brightness(.73)','none','none'][selected]:['none','brightness(1.15) saturate(.85)','brightness(.72) saturate(1.25) hue-rotate(-14deg)'][d.weather]
 $('count').value=d.count;$('minus').disabled=!d.count;$('plus').disabled=d.count===2
 $('height').disabled=!d.count;$('height').value=Math.round(d.height*10);$('meters').value=d.height+' m'
 $('height').setAttribute('aria-valuetext',d.height+' meters')
 $('wind').value=d.wind;$('mph').value=d.wind+' mph'
 for(let id of ['height','wind']){const el=$(id);el.style.setProperty('--v',100*(el.value-el.min)/(el.max-el.min)+'%')}
 hints()
}
for(let el of document.querySelectorAll('[data-tab]'))el.onclick=()=>{if(previewing)stop();s.tab=el.dataset.tab;sync()}
for(let el of document.querySelectorAll('[data-weather]'))el.onclick=()=>{d.weather=+el.dataset.weather;sync()}
for(let [n,c] of ['#ffa014','#22e7cc','#aa78ff','#ff538d'].entries()){
 const b=document.createElement('button');b.style.background=c;b.setAttribute('aria-label',['Orange','Mint','Violet','Coral'][n]);b.onclick=()=>{d.paint=n;sync()};$('paints').append(b)
}
for(let id of ['moving','assist'])$(id).onclick=()=>{d[id]=!d[id];sync()}
for(let id of ['song','effects'])$(id).onclick=()=>{
 let on=id==='song'?song=!song:effects=!effects
 if(previewing)stop()
 try{localStorage.setItem(id==='song'?'star.music':'star.effects',on?'on':'off')}catch{}
 sync()
}
$('wind').oninput=e=>{d.wind=+e.target.value;sync()}
$('height').oninput=e=>{d.height=e.target.value/10;sync()}
$('minus').onclick=()=>{d.count--;sync()};$('plus').onclick=()=>{d.count++;sync()}
const selector=$('select')
selector.onpointerdown=e=>{
 selector.setPointerCapture(e.pointerId);editing={y:e.clientY,h:d.height,scale:+selector.dataset.scale}
}
selector.onpointermove=e=>{
 if(!editing||!selector.hasPointerCapture(e.pointerId))return
 d.height=clamp(Math.round(10*(editing.h+(editing.y-e.clientY)/editing.scale)),12,50)/10;sync()
}
selector.onlostpointercapture=()=>editing=false
function layout(){
 $('app').classList.toggle('mapping',s.map)
 $('atlas').hidden=!s.map
 $('traffic').hidden=!s.playing||!inCampaign
 $('left').hidden=$('right').hidden=inCampaign
 $('windLabel').hidden=inCampaign
 $('hazards').hidden=!s.playing||!inCampaign||selected<3
 $('lift').hidden=$('patrol').hidden=selected!==4
 if(!inCampaign||selected!==3)storm.classList.remove('surge')
 $('view').classList.toggle('arrive',s.playing&&inCampaign)
 $('view').setAttribute('aria-hidden',String(s.map))
 $('scene').hidden=s.map?!three:low
 $('lite').hidden=s.map||!low
 $('app').classList.toggle('full',s.playing||s.expanded)
 $('hud').hidden=$('controls').hidden=!s.playing;$('editorHud').hidden=s.playing
 icon($('expand'),s.expanded?'shrink':'expand');$('expand').setAttribute('aria-label',s.expanded?'Back to editing':'Expand preview')
}
$('expand').onclick=()=>{s.expanded=!s.expanded;layout()}
function resetKeys(){down.clear();left=right=0}
function checkpoint(){
 resetKeys();s.x=startX(s.i);s.y=height(d,s.i,t);s.air=false;s.speed=0;s.facing=1
 s.age=0;s.landed=false;queued=false;s.cam=s.x+2.37;s.camY=s.y*.55;landTime=0;vy=0
 $('num').textContent=(s.i+1)+'/3';$('progress').style.setProperty('--p',s.i*50+'%')
 ;[...$('progress').children].forEach((el,n)=>el.classList.toggle('lit',n<=s.i))
 let v=wind(d,s.i);$('windLabel').lastChild.textContent=Math.abs(v)+' mph '+(v>0?'→':v<0?'←':'')
}
function clock(){if(firstTap){$('timer').textContent='Ready';return}const sec=Math.max(0,Math.ceil(seconds));const str='00:'+String(sec).padStart(2,'0');if($('timer').textContent!==str)$('timer').textContent=str}
function start(){
 if(dailyRun&&localDay()!==dailyRun.day){openMap();daily.open();return}
 lesson=inCampaign&&!dailyRun&&!gearRun&&!practice&&teach()
 firstTap=lesson
 metrics.start(!inCampaign||gearRun||practice?'practice':dailyRun?'daily':'campaign',lesson)
 if(inCampaign)warm(sprite(s.outfit))
 landings=[];samples=[];prev=performance.now();slow=0
 readout.textContent=(low?'Lite':'3D')+' · … FPS';tick=frames=0;s.i=misses=0;s.playing=true;s.expanded=won=paused=false;seconds=45;clock();checkpoint();layout()
 if(inCampaign){
  t=dailyRun?.phase??0;s.bolt=false;checkpoint();showSignal()
  $('jump').focus({preventScroll:true})
 }
 guideStep()
 play();toast(lesson?'':dailyRun?'Daily Delivery · Three jumps in 45 seconds':gearRun?'Garage practice · Stars unchanged':inCampaign?['Tap JUMP for each pizza.','Jump on GO. Wait for the lift.','Jump on GO to dodge the drone.','Wait for wind below 8 mph.','Jump when all three lights are blue.'][selected]:d.assist?'Tap JUMP to deliver.':'Jump from the edge. Steer in the air.',2100)
}
function edit(){
 s.i=0;s.playing=won=paused=s.expanded=false;stop();checkpoint();layout();sync();toast('')
}
function pause(){
 if(!s.playing||won||paused)return
 if(s.i===2&&landTime){finish(true);stop();return}
 paused=true;queued=false;stop(true);resetKeys()
 popup('Run paused','Delivery '+(s.i+1)+' of 3 · '+Math.ceil(seconds)+' seconds left',[
 ['Resume',resume],[$('fps').hidden?'Show FPS':'Hide FPS',()=>{$('fps').hidden=!$('fps').hidden;resume()}],...(three?[[low?'Try 3D':'Use Lite',()=>{graphics(!low,true);resume()}]]:[]),['Restart run',()=>{metrics.restart();start()}],...(dailyRun?[["Daily challenge",()=>{openMap();daily.open()}]]:[]),...(gearRun?[['Back to garage',returnGarage]]:[]),['City map',()=>openMap()],...(inCampaign?[[song||effects?'Mute audio':'Enable audio',()=>{$('sound').click();resume()}]]:[['Edit course',edit],['Classic game',()=>location.assign('../pizza/?mode=creator')]])])
}
function resume(){$('modal').close();paused=false;tick=frames=0;prev=performance.now();play(false,false,true)}
$('test').onclick=start;$('pause').onclick=pause
function jump(){
 if(!s.playing||paused||won||s.air)return
 if(landTime){
  if(s.i<2){
   if(!inCampaign&&landTime<.23){queued=true;toast('Next jump queued',350)}
   else toast(inCampaign?'Wait for GO':'Wait for landing',500)
  }
  return
 }
 if(inCampaign&&!signalNow()){
   if(effects)foley?.bump()
   const danger=hazards(d,s.i,t,s.x)
   metrics.retry();misses++;seconds-=1;toast((danger.wind?'Strong gust':danger.lift?'Lift too high':'Drone crossing')+' · Wait for GO · +1 s',1200);return
 }
 if(firstTap){firstTap=false;prev=performance.now();clock()}
 if(effects)foley?.jump(d)
 const f=plan(d,s.i,s.x,t);vy=velocity;s.speed=f.speed;acc=f.a;s.flight=f.end;s.acc=f.a;s.jumpAge=0;s.air=true;s.facing=1;toast('');guideStep()
}
$('jump').onpointerdown=e=>{if(e.button===0){e.preventDefault();jump()}}
$('jump').onclick=e=>{if(e.detail===0)jump()}
for(let id of ['left','right']){
 let el=$(id)
 el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);if(id==='left')left=1;else right=1}
 el.onlostpointercapture=el.onpointercancel=el.onpointerup=()=>{if(id==='left')left=0;else right=0}
}
window.addEventListener('keydown',e=>{
 if(!s.playing||won||paused)return
 if(s.i===2&&landTime){finish(true);stop();return}
 if(e.target===$('skipGuide')&&(e.code==='Space'||e.code==='Enter'))return
 if(['ArrowLeft','ArrowRight','ArrowUp','Space','KeyA','KeyD','KeyW','Escape','KeyP'].includes(e.code))e.preventDefault()
 if(e.repeat)return
 if(['Escape','KeyP'].includes(e.code))pause()
 else if(['Space','ArrowUp','KeyW'].includes(e.code))jump()
 else down.add(e.code)
})
window.addEventListener('keyup',e=>down.delete(e.code))
function hidden(){if(previewing||won)stop();pause()}
window.addEventListener('blur',hidden);document.addEventListener('visibilitychange',()=>{if(document.hidden)hidden();else if(ready&&!raf)raf=requestAnimationFrame(loop)})
window.addEventListener('pagehide',()=>{stop();pause()})
let flakes=[]
function confetti(){
 const c=$('confetti'),ctx=c.getContext('2d')
 c.width=c.clientWidth;c.height=c.clientHeight
 flakes=Array.from({length:85},()=>[Math.random()*c.width,-Math.random()*c.height,Math.random()*5+3,Math.random()*6])
 let frame=0
 function rain(){
  ctx.clearRect(0,0,c.width,c.height)
  if(!won||frame++>160)return
  for(let [n,p] of flakes.entries()){
   p[1]+=p[2];p[0]+=Math.sin(frame*.1+p[3])*2;ctx.fillStyle=['#2effff','#ffb228','#ed5796','#63a6ff'][n%4];ctx.fillRect(p[0],p[1],5,8*Math.cos(frame*.08+p[3]))
  }
  requestAnimationFrame(rain)
 }
 if(!motion)rain()
}
function finish(success){
 metrics.end(success)
 won=true;if(success&&lesson)learned();guideStep();resetKeys();if(!success)stop();toast('')
 if(success)confetti()
 const time=(45-seconds-(inCampaign?0:misses)).toFixed(1)
 const score=landings.filter(n=>n===3).length
 const msg=success?score+'/3 on target · '+time+' s · '+misses+(misses===1?' retry':' retries'):'Time ran out. Raise the drone or turn on jump assist.'
 const stats=statistics()
 if(dailyRun){
  const route=dailyRun
  if(success){
   const tenths=Math.min(450,Math.max(1,Math.round((45-seconds)*10)))
   const result=book.add(route.day,tenths,misses)
   if(result.best>result.previous&&milestoneCode(result.best))metrics.note(milestoneCode(result.best))
   daily.open({route,tenths,misses,result})
  }else popup('Time’s up','Wait for GO on each roof. You can try again today without losing your streak.',[['Try again',start],['Daily challenge',()=>{openMap();daily.open()}],['City map',()=>openMap()]])
  return
 }
 if(inCampaign){
  const n=selected,next=n+1
  if(!success){
   popup('Time’s up','Watch for GO before each jump.',[['Try again',start],...(gearRun?[['Back to garage',returnGarage]]:[]),['City map',()=>openMap()]])
  }else{
   const before=list.slice()
   const {stars,pb}=record(practice?list.slice():list,n,landings,misses,Math.round((45-seconds)*10)/10)
   if(!practice){
    try{
     list=combine(list,records(localStorage.getItem(storeKey)))
     localStorage.setItem(storeKey,JSON.stringify(list));persistent=true
    }catch{persistent=false}
   }
   const unlocked=practice?[]:rewards(before,list)
   const note=practice?'Practice only · Campaign unchanged':(pb?'New best':'Best '+list[n].best.toFixed(1)+' s')+(misses?' · +1 s per retry':'')
   popup(districts[n].name+' complete',msg+' · '+note+(!practice&&!persistent?' · Session only':''),[
    ...(gearRun?[['Back to garage',returnGarage]]:[]),
    ...(unlocked.length?[['Reveal '+unlocked[0].name,()=>enterGarage(unlocked[0])]]:[]),
    ...(!gearRun&&next<districts.length?[[districts[next].name,()=>openMap(next)]]:[]),
    ...(gearRun?[]:[['Remix with Billy',()=>promptCourse(n)]]),['Play again',start],['City map',()=>openMap(n)]])
   const row=document.createElement('strong');row.className='score';row.textContent=starString(stars);$('desc').prepend(row)
   if(unlocked.length>1){
    const info=document.createElement('small');info.className='report';info.textContent='Also earned · '+unlocked.slice(1).map(r=>r.name).join(' · ');$('desc').append(info)
   }
   if(n===4&&!practice){
    const award=document.createElement('strong');award.className='award'
    const total=list.reduce((k,r)=>k+(r?.stars||0),0)
    award.textContent=(total===15?'Perfect campaign':'All 5 districts delivered')+' · '+total+'/15 ★'
    $('desc').prepend(award)
   }
  }
 }else{
 const buttons=[[success?'Play again':'Try again',start],['Edit course',edit],['Save to My Creations',()=>{edit();saveGame()}]]
 popup(success?result(landings,misses)+'!':'Time’s up',msg,buttons)
 }
 if(success)setFamilyPick($('choices'),'pizza')
 if(stats){const b=document.createElement('small');b.className='report';b.textContent=stats;$('desc').append(b)}
}
function miss(reason){
 if(effects)foley?.bump();metrics.retry();misses++;checkpoint();guideStep();seconds-=1;toast(reason+(reason==='Drone contact'?' · Wait for the drone to pass':' · Aim for the striped edge'),1400)
}
function step(delta){
 if(s.playing&&!firstTap&&!(landTime&&s.i===2)){seconds-=delta;if(seconds<=0)return finish(false)}
 const dt=s.air&&s.i===2&&!motion&&s.jumpAge/s.flight>.38&&s.jumpAge/s.flight<.6 ? delta*.58 : delta
 if(!motion||s.playing)t+=dt
 if(!s.playing)return
 const i=s.i,base=roofs[i]
 const steering=inCampaign?0:Number(right||down.has('ArrowRight')||down.has('KeyD'))-Number(left||down.has('ArrowLeft')||down.has('KeyA'))
 if(landTime){
  s.y=height(d,i+1,t);landTime-=dt;s.age+=dt
  const advance=clamp((s.age-.14)/.55,0,1)
  if(i<2){
   const target=startX(i+1)
   s.x=s.touchX+(target-s.touchX)*advance*advance*(3-2*advance)
   s.speed=advance>0&&advance<1?target-s.touchX:0
  }
  if(landTime<=0){
   if(i===2)return finish(true)
   const cam=s.cam,cy=s.camY,next=queued
   s.i++;checkpoint();guideStep();s.cam=cam;s.camY=cy
   if(next)jump()
   else if(!inCampaign)toast('Delivery '+(i+2)+' · '+(wind(d,s.i)<0?'Headwind':wind(d,s.i)>0?'Tailwind':'Calm'),900)
  }
 }else if(!s.air){
  s.speed=steering*3.65
  if(steering)s.facing=steering
  s.x=clamp(s.x+dt*s.speed,base.l+.4,base.r-.12);s.y=height(d,i,t)
 }else{
  s.jumpAge+=dt
  const speed=s.speed
  s.speed=clamp(speed+(acc+steering*5.4)*dt,1,10);s.x+=(speed+s.speed)*dt*.5
  let last=s.y;s.y+=dt*(vy-gravity*dt/2);vy-=gravity*dt
  for(let j=0;j<d.count;j++){
   const [dx,dy]=drone(d,i,j,t)
   if(Math.abs(dx-s.x)<.65&&Math.abs(dy-s.y-.81)<.88)return miss('Drone contact')
  }
  const y=height(d,i+1,t),next=roofs[i+1]
  if(vy<0&&last>=height(d,i+1,t-dt)&&s.y<=y&&s.x>next.l-.06&&s.x<next.r+.05){
   s.y=y;s.speed=0;s.air=false;landTime=i===2?1.08:.7;s.touchX=s.x;s.age=0
   landings.push(landingGrade(i,s.x))
   if(i===2)play(true)
   else if(effects)foley?.land(d.weather!==1)
   toast(landings.at(-1)===3?'On target!':'Delivered!',550)
  }else if(s.y<y-1.4)return miss('Missed roof')
 }
 const blend=1-Math.exp(-7.3*dt)
 const lead=s.air?2.37-1.8*clamp(s.jumpAge/s.flight,0,1):landTime?(i===2 ? .16 : .57+1.8*clamp(s.age/.64,0,1)):2.37
 s.cam+=blend*(s.x+lead-s.cam);s.camY+=blend*(s.y*.5-s.camY)
}
let three,flat,low=false,manual=false,tick=0,frames=0,slow=0
function enterGarage(award=null){
 if(!ready)return
 if(!s.map)openMap()
 garage.open(award)
}
function returnGarage(){
 openMap();garage.restore()
}
const garage=garageUI(s,{note:metrics.note,progress:()=>list,days:()=>book.best,icon,reduced:motion,leave:openMap,has3D:()=>!!three,
 playSound:()=>{if(effects)play(true)},stopSound:stop,
 preview:pair=>{
  gearRun=practice=inCampaign=true;s.map=false;s.outfit=pair
  setRules(course(selected));sync();start()
 }
})
$('app').style.setProperty('--courier','url('+sprite(s.outfit)+')')
if(!s.map)s.outfit=[0,0]
const daily=dailyUI(book,{note:metrics.note,
 sound:()=>$('sound').click(),audio:()=>song||effects,
 back:()=>{openMap();$('dailyBtn').focus({preventScroll:true})},
 gear:award=>{openMap();enterGarage(award)},
 start:()=>{
  const from=dailyRun?.from??selected
  dailyRun={...mission(),from}
  gearRun=practice=false;inCampaign=true;s.map=false
  selected=dailyRun.n;s.outfit=garage.read()
  setRules(dailyRun.rules);sync();start()
 }
})
$('garageBtn').disabled=true
$('garageBtn').onclick=()=>enterGarage()
function graphics(lite,force=false){
 low=lite;manual=force;slow=frames=tick=0;s.fps=0;s.quality=1.35
 draw=low?flat:three
 $('lite').hidden=!low;$('scene').hidden=low
 $('mode').hidden=!low;$('mode').textContent=three?'Lite · Try 3D':'Lite'
 $('mode').disabled=!three
 $('fps').textContent=(low?'Lite':'3D')+' · … FPS'
}
$('mode').onclick=()=>graphics(false,true)
function renderSafe(renderer,time){
 try{renderer(s,time)}
 catch(error){
  if(renderer===flat)throw error
  console.warn('Falling back to Lite',error)
  three=null;lost=true;graphics(true);$('app').classList.remove('webgl')
  if(s.garage)garage.upgrade()
  else layout()
 }
}
function loop(ms){
 if(document.hidden){prev=tick=frames=raf=0;return}
 if($('daily').open||$('scorecard').open){prev=tick=frames=0;raf=requestAnimationFrame(loop);return}
 if(s.garage){
  garage.update(ms,three?(_,time)=>renderSafe(three,time):null);prev=tick=frames=0;raf=requestAnimationFrame(loop);return
 }
 if(s.map){
  if(three&&(!s.lastMap||s.seenId!==s.layoutId||(!motion&&ms-s.lastMap>=110))){
   renderSafe(three,ms*.001);s.seenId=s.layoutId;s.lastMap=ms
  }
  prev=tick=frames=0;raf=requestAnimationFrame(loop);return
 }
 s.lastMap=0
 if(!prev)prev=ms-16.67
 const elapsed=Math.max(0,(ms-prev)/1000)
 if(s.playing&&!won&&!paused&&elapsed<.015){raf=requestAnimationFrame(loop);return}
 if((!s.playing||paused||won)&&elapsed<.041){raf=requestAnimationFrame(loop);return}
 const dt=Math.min(elapsed,.5);prev=ms
 if(s.playing&&!firstTap&&!paused&&!won&&!(landTime&&s.i===2)&&elapsed>dt)seconds-=elapsed-dt
 if(!paused&&!won&&!editing){
  const n=Math.max(1,Math.ceil(dt*120))
  for(let j=0;j<n&&!won;j++)step(dt/n)
 }
 if(s.playing&&!paused&&!won)clock()
 if(!document.hidden&&(!paused&&!won||$('view').clientWidth!==s.oldWidth)){
  s.landed=landTime>0;s.vy=vy;s.oldWidth=view.clientWidth
  s.shot=shot(s,motion)
  if(!s.landed)s.path=trajectory(s,d,t)
  s.wind=s.air?s.acc/.128:wind(d,s.i,t)
  showSignal()
  storm.hidden=motion||d.weather!==2
  if(!tick)tick=ms
  frames++
  if(ms-tick>=1300){
   s.fps=Math.round(1000*(frames-1)/(ms-tick));tick=ms;frames=1
   $('fps').textContent=(low?'Lite':'3D')+' · '+s.fps+' FPS'
   if(demo&&s.playing&&!paused&&!won)try{sessionStorage.setItem('roof.frame',$('fps').textContent)}catch{}
   if(s.playing&&!paused&&!won)samples.push({fps:s.fps,lite:low})
   const adaptation=rate(s.quality,s.fps,slow,!low&&!manual)
   slow=adaptation.slow
   if(s.playing)s.quality=adaptation.quality
   if(adaptation.lite){graphics(true);toast('Lite mode for smoother play')}
  }
  sky.style.transform=motion||low?'':'translate3d('+(-s.cam*.116)+'%,'+(s.camY*.72)+'%,0) scale('+(1+(s.shot.zoom-1)*.3)+')'
  renderSafe(draw,t)
 }
 raf=requestAnimationFrame(loop)
}
sync();layout()
// The interface and Lite course are playable without waiting for WebGL or its models.
flat=lite($('lite'),d)
graphics(true)
ready=true;choose(selected);layout()
$('loading').hidden=true;$('test').disabled=false;raf=requestAnimationFrame(loop)
$('dailyBtn').disabled=$('garageBtn').disabled=false
const liteOnly=args.has('lite')||navigator.connection?.saveData===true

function timing(stage){
 if(!demo)return
 try{sessionStorage.setItem('roof.'+stage,Math.round(performance.now()))}catch{}
}
if(demo)try{for(const key of ['3d','frame'])sessionStorage.removeItem('roof.'+key)}catch{}
timing('ready')
if(s.map&&args.has('daily'))daily.open()
else if(s.map&&args.has('garage'))enterGarage(args.get('garage')==='gold'?{tab:0,i:5}:null)
if(saved&&args.has('play'))popup(saved.name,'Your course is ready.',[['Start run',start],['Edit course',edit]])
let lost=false
$('scene').addEventListener('webglcontextlost',e=>{
 e.preventDefault();lost=true;three=null;$('app').classList.remove('webgl');graphics(true)
 if(s.garage)garage.upgrade()
 else layout()
 toast('Switched to Lite mode')
})
async function upgrade(){
 try{
  const {city}=await import('./engine.min.js?v=21')
  const render=await city($('scene'),d)
  if(lost)return
  three=render
  $('app').classList.add('webgl')
  if(!manual)graphics(false)
  if(s.garage)garage.upgrade()
  else layout()
  s.layoutId++;s.lastMap=0
  timing('3d')
 }catch{
  three=null;$('app').classList.remove('webgl');graphics(true)
  if(s.garage)garage.upgrade()
  else layout()
 }
}
if(!liteOnly)upgrade()
else{
 warm(sprite(s.outfit))
 warm('stand.webp')
}
