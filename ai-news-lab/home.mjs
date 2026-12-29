import {watch,fire} from '../assets/news-lab-metrics.js?v=newslab3'
import {read,visitCount,mode} from './progress.mjs?v=newslab3'
const $=id=>document.getElementById(id)
const cards=[...document.querySelectorAll('.episode')]
const stamps=[...document.querySelectorAll('.stamp')]
const meter=[...$('meter').children]
const intro=cards.map(card=>card.querySelector('p').textContent)
const missions=stamps.map(stamp=>stamp.querySelector('p').textContent)
const sheet=$('sheet')
const formatTime=ms=>new Date(ms).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})
cards.forEach(el=>watch(Number(el.dataset.episode),el))
fire(0,'open')
function refresh(){
  let earned=[]
  for(const [slot,card] of cards.entries()){
    const ep=Number(card.dataset.episode),i=ep-1
    const d=read(ep)
    const action=d.active?'Resume':d.done?'Replay':'Play'
    const stamp=stamps[i]
    if(d.done)earned.push(ep)
    card.querySelector('.premiere')?.toggleAttribute('hidden',d.starts>0)
    meter[slot].classList.toggle('done',d.done)
    card.querySelector('.badge').toggleAttribute('hidden',!d.done)
    card.querySelector('.cta span').textContent=action
    card.querySelector('.cta use').setAttribute('href',action==='Replay'?'#again':'#play')
    const caption=card.querySelector('p')
    caption.classList.toggle('checkpoint',!!d.label)
    caption.textContent=d.label||intro[slot]
    stamp.classList.toggle('earned',d.done)
    stamp.querySelector('b').textContent=action+' episode'
    stamp.querySelector('p').textContent=d.done?'Earned '+formatTime(d.earnedAt)+(ep===3 && d.bestScore?' · Best '+d.bestScore+'/100':''):missions[i]
    stamp.querySelector('.medal use').setAttribute('href',!d.done?'#lock':['#coin','#detect','#shield'][i])
    const row=sheet.querySelectorAll('tbody tr')[i]
    ;[d.starts,d.finishes,d.replays].forEach((v,k)=>row.querySelectorAll('td')[k].textContent=v)
  }
  const n=earned.length
  $('score').textContent=n+' of '+cards.length+' complete'
  $('passport').classList.toggle('earned',!!n)
  $('passScore').textContent=['Complete an episode to earn your first badge.','1 of 3 badges earned.','2 of 3 badges earned. One more to go!','All three badges earned. Great work, detective!'][n]
  $('shareResult').hidden=!n

  const storeInfo=mode==='localStorage'?'Progress saves in this browser.':mode==='sessionStorage'?'Progress lasts only in this tab.':'Storage is blocked. Leaving an episode will lose progress.'
  for(const el of document.querySelectorAll('.storage'))el.textContent=storeInfo
}
function updateVisits(){
  const visits=visitCount()
  $('visits').textContent='Return visits · '+Math.max(0,visits-1)
}
$('passport').onclick=()=>{
  refresh()
  updateVisits()
  $('feedback').textContent=''
  sheet.showModal()
  sheet.scrollTop=0
}
for(const link of stamps)link.addEventListener('click',()=>sheet.close())
sheet.addEventListener('click',event=>{if(event.target===sheet)sheet.close()})
$('shareResult').onclick=async()=>{
  try{await (await import('./achievement.mjs?v=newslab3')).openCard([1,2,3].find(n=>read(n).done))}
  catch{$('feedback').textContent='The card could not load. Your badges are saved.'}
}
let music
function showMusic(on){
  $('music').setAttribute('aria-pressed',String(on))
  $('music').querySelector('use').setAttribute('href',on?'#soundOn':'#soundOff')
}
$('music').onclick=async()=>{
  $('notice').textContent=''
  if(!music){
    music=new Audio('detective/audio/lab.mp3')
    music.loop=true
    music.addEventListener('pause',()=>showMusic(false))
    music.addEventListener('playing',()=>showMusic(true))
  }
  if(!music.paused){music.pause();return}
  try{await music.play()}catch{showMusic(false);$('notice').textContent='Music unavailable. All episodes are still playable.'}
}
window.addEventListener('pagehide',()=>{music?.pause();if(sheet.open)sheet.close()})
window.addEventListener('pageshow',refresh)
window.addEventListener('storage',refresh)
document.addEventListener('visibilitychange',()=>{if(document.hidden)music?.pause();else refresh()})
refresh()
