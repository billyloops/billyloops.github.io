import { setFamilyPick } from '/assets/family-picks.js?v=pickstats1'
import {mission,streak,localDay,dateText,dailyKey} from './daily.js?v=19'
import {milestones,collections} from './rewards.js?v=19'
const $=id=>document.getElementById(id)
const seconds=n=>n?(n/10).toFixed(1)+' s':'—'
const name=m=>collections[m.tab][m.i][0]
const count=n=>n+' day'+(n===1?'':'s')
export function dailyUI(book,{note,back,start,gear,sound,audio}){
 const dialog=$('daily'),card=$('scorecard')
 let current,summary=null,award,file,url,clockTimer,lastDay
 function refreshButton(){
  const today=localDay()
  lastDay=today
  const done=!!book.read()[today]
  $('dailyBtn').classList.toggle('cleared',done)
  $('dailyBtn').lastElementChild.innerHTML=done?'Daily<br>✓ Done':'Daily<br>Delivery'
 }
 function close(){clearInterval(clockTimer);dialog.close();refreshButton()}
 function map(){close();back()}
 function tick(){
  const now=new Date(),day=localDay(now)
  if(day!==current.day){
   if(summary||card.open){$('dClock').textContent='New route ready';$('dPlay').lastChild.textContent='Play today’s route'}
   else open()
   return
  }
  const midnight=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1)
  const mins=Math.ceil((midnight-now)/60000)
  $('dClock').textContent='Resets in '+Math.floor(mins/60)+'h '+(mins%60)+'m'
 }
 function stat(title,value){
  const cell=document.createElement('div'),key=document.createElement('span'),score=document.createElement('strong')
  key.textContent=title;score.textContent=value;cell.append(key,score);$('dayStats').append(cell)
 }
 function open(report=null){
  clearInterval(clockTimer)
  summary=report
  current=report?.route||mission()
  const {day,sky,tip,guide,bonus}=current
  const days=book.read(),today=days[day],yesterday=days[day-1]
  const series=streak(days,day),best=series.best
  const fresh=report?milestones.filter(m=>report.result.previous<m.days&&m.days<=best):[]
  award=fresh.at(-1)
  dialog.classList.toggle('win',!!report)
  setFamilyPick($('dNote').parentElement,report?'pizza':null)
  dialog.style.setProperty('--sky','url('+sky+')')
  $('dSound').setAttribute('aria-pressed',String(audio()))
  $('dDate').textContent=dateText(day)
  $('dStatus').textContent=report?(report.result.first?'Route complete':report.result.pb?'New personal best':'Delivered again'):today?'Completed today':'Today’s challenge'
  $('dayTitle').innerHTML=report?'Pizza<br><em>delivered!</em>':'Daily<br><em>Delivery</em>'
  $('dRoute').textContent=current.name
  $('dayStats').replaceChildren()
  stat('Streak',count(series.current))
  stat(report?'Your time':'Today’s best',seconds(report?.tenths??today?.best))
  stat(report?'Today’s best':'Yesterday',seconds(report?today.best:yesterday?.best))
  $('dGuide').src='../assets/character/'+(report?'excited':'friendly-wave')+'.webp'
  $('dLabel').textContent=report?'Billy’s AI tip':'3 deliveries · 45 seconds'
  $('dHint').textContent=report?tip:guide
  $('dRecord').textContent=award?name(award)+' unlocked!':'Best · '+count(best)
  $('prizes').replaceChildren()
  for(const m of milestones){
   const b=document.createElement('button'),title=document.createElement('span'),icon=document.createElement('i')
   const unlocked=best>=m.days
   b.setAttribute('aria-label',name(m)+', '+count(m.days)+(unlocked?', unlocked':', preview'))
   b.className=(m.tab?'crate':'skin')+(unlocked?' unlocked':'')+(m===award?' justWon':'')
   const entry=collections[m.tab][m.i]
   b.style.setProperty('--paint',entry[2]);b.style.setProperty('--stripe',entry[3]||entry[2])
   if(m.tab)icon.textContent=m.i===4?'❄':'☄'
   title.textContent=(unlocked?'✓ ':'')+'Day '+m.days
   b.append(icon,title)
   b.onclick=()=>{close();gear(m)}
   $('prizes').append(b)
  }
  $('dPlay').lastChild.textContent=award?'Reveal '+name(award):today?'Beat my time':'Start daily run'
  $('dPlay').onclick=()=>{close();if(award&&localDay()===day)gear(award);else start()}
  $('dGear').textContent=award?'Play again':today?'Robot Garage':'Preview rewards'
  $('dGear').onclick=()=>{close();if(award)start();else gear(today?null:milestones.find(m=>m.days>best)||milestones.at(-1))}
  $('dShare').hidden=!today
  const retry=report?.misses
  const message=report?(retry===0?'Clean run':retry+' retr'+(retry===1?'y':'ies'))+' · '+(report.tenths<=bonus*10?'Speed target met!':'Speed target ≤ '+bonus+' s'):'Speed target ≤ '+bonus+' s · Resets at local midnight'
  $('dNote').textContent=book.saved?message:'Storage unavailable · Session only'
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
  $('dBack').focus({preventScroll:true})
  tick();clockTimer=setInterval(tick,15000)
 }
 dialog.oncancel=e=>{e.preventDefault();map()}
 $('dBack').onclick=map
 $('dSound').onclick=()=>{sound();$('dSound').setAttribute('aria-pressed',String(audio()))}
 $('dailyBtn').onclick=()=>open()
 $('dShare').onclick=async()=>{
  const m=current,days=book.read(),score=days[m.day]
  if(!score)return
  $('dShare').disabled=true
  try{
   const blob=await makeCard(m,score,streak(days,m.day).current)
   if(!dialog.open||m!==current)return
   const filename='BillyLoops-Daily-'+new Date(m.day*86400000).toISOString().slice(0,10)+'.png'
   file=new File([blob],filename,{type:'image/png'})
   url=URL.createObjectURL(file)
   $('cardArt').src=$('cardSave').href=url;$('cardSave').download=filename
   $('cardArt').alt=m.name+' · '+seconds(score.best)+' · '+dateText(m.day)
   $('cardShare').hidden=!navigator.canShare?.({files:[file]})
   $('shareNote').textContent='Your best run. Save the image or press and hold it.'
   card.showModal();note('card')
  }catch{$('dNote').textContent='Scorecard unavailable. Try again.'}
  finally{$('dShare').disabled=false}
 }
 $('cardSave').onclick=()=>note('download')
 $('cardShare').onclick=async()=>{
  try{await navigator.share({files:[file],title:'Rooftop Pizza Run · Daily Delivery'});note('share')}
  catch(e){if(e.name!=='AbortError')$('shareNote').textContent='Use Save PNG to share the image manually.'}
 }
 card.onclose=()=>{URL.revokeObjectURL(url);$('cardArt').removeAttribute('src');file=null;tick()}
 $('cardBack').onclick=()=>card.close()
 function refresh(){
  refreshButton()
  if(dialog.open&&!card.open&&!summary)open()
 }
 window.addEventListener('storage',e=>{if(e.key===dailyKey)refresh()})
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&lastDay!==localDay())refresh()})
 setInterval(()=>{if(lastDay!==localDay())refresh()},30000)
 refreshButton()
 return {open}
}
async function makeCard(m,score,streak){
 const c=document.createElement('canvas');c.width=1080;c.height=1350
 const g=c.getContext('2d')
 const sky=new Image();sky.src=m.sky
 await Promise.all([sky.decode(),$('express').decode(),document.fonts.ready])
 const ratio=Math.max(1080/sky.width,1350/sky.height),w=sky.width*ratio,h=sky.height*ratio
 g.drawImage(sky,(1080-w)/2,(1350-h)/2,w,h)
 const fade=g.createLinearGradient(0,0,0,1350)
 for(const [t,color] of [[0,'#040e26ed'],[.4,'#05102644'],[.66,'#051026e8'],[1,'#020919']])fade.addColorStop(t,color)
 g.fillStyle=fade;g.fillRect(0,0,1080,1350)
 const write=(text,x,y,size,color='#fff',font='850',max=946)=>{
  g.fillStyle=color;g.font=font+' '+size+'px Inter, sans-serif';g.fillText(text,x,y,max)
 }
 const aqua='#65faff',amber='#ffca54'
 g.shadowColor='#010b1a';g.shadowBlur=20
 write('BILLY LOOPS    /    ROOFTOP PIZZA RUN',64,94,38,aqua)
 write('Daily',60,320,166,'white','italic 900')
 write('Delivery',60,462,126,amber,'italic 900',478)
 write(dateText(m.day),67,561,49)
 g.drawImage($('express'),511,260,571,571)
 write('DELIVERED',66,763,46,aqua)
 write(m.name,62,888,91,'white','italic 900')
 for(const [n,k,v] of [[0,'BEST TIME',seconds(score.best)],[1,'STREAK',count(streak)],[2,'RETRIES',String(score.misses)]]){
  write(k,66+n*330,1010,35,aqua);write(v,65+n*330,1106,75,'white','900',301)
 }
 g.fillStyle=amber;g.fillRect(65,1192,952,5)
 write('3 / 3 PIZZAS',66,1281,44,amber)
 g.textAlign='right';write('BillyLoops.com',1018,1281,44)
 return new Promise((resolve,reject)=>c.toBlob(blob=>blob?resolve(blob):reject(Error()),'image/png'))
}
