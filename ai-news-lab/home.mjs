import {watch,fire} from '../assets/news-lab-metrics.js'
import {read,visitCount,mode} from './progress.mjs'
const $=id=>document.getElementById(id)
const cards=[...document.querySelectorAll('.episode')]
const stamps=[...document.querySelectorAll('.stamp')]
const meter=[...$('meter').children]
const intro=cards.map(card=>card.querySelector('p').textContent)
const missions=stamps.map(stamp=>stamp.querySelector('p').textContent)
const sheet=$('sheet')
const badges=stamps.map(stamp=>stamp.querySelector('h3').textContent)
const formatTime=ms=>new Date(ms).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})
cards.forEach((el,i)=>watch(i+1,el))
fire(0,'open')
function refresh(){
  let earned=[]
  for(const [i,card] of cards.entries()){
    const d=read(i+1)
    const action=d.active?'Resume':d.done?'Replay':'Play'
    const stamp=stamps[i]
    if(d.done)earned.push(badges[i])
    meter[i].classList.toggle('done',d.done)
    card.querySelector('.badge').toggleAttribute('hidden',!d.done)
    card.querySelector('.cta span').textContent=action
    card.querySelector('.cta use').setAttribute('href',action==='Replay'?'#again':'#play')
    const caption=card.querySelector('p')
    caption.classList.toggle('checkpoint',!!d.label)
    caption.textContent=d.label||intro[i]
    stamp.classList.toggle('earned',d.done)
    stamp.querySelector('b').textContent=action+' episode'
    stamp.querySelector('p').textContent=d.done?'Earned '+formatTime(d.earnedAt):missions[i]
    stamp.querySelector('.medal use').setAttribute('href',!d.done?'#lock':i?'#detect':'#coin')
    const row=sheet.querySelectorAll('tbody tr')[i]
    ;[d.starts,d.finishes,d.replays].forEach((v,k)=>row.querySelectorAll('td')[k].textContent=v)
  }
  const n=earned.length
  $('score').textContent=n+' of 2 complete'
  $('passport').classList.toggle('earned',!!n)
  $('passScore').textContent=['Complete an episode to earn your first badge.','1 of 2 badges earned. One more to go!','Both badges earned. Great work, detective!'][n]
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
  try{await (await import('./achievement.mjs')).openCard(read(1).done?1:2)}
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
  try{await music.play()}catch{showMusic(false);$('notice').textContent='Music unavailable. Both episodes are still playable.'}
}
window.addEventListener('pagehide',()=>{music?.pause();if(sheet.open)sheet.close()})
window.addEventListener('pageshow',refresh)
window.addEventListener('storage',refresh)
document.addEventListener('visibilitychange',()=>{if(document.hidden)music?.pause();else refresh()})
refresh()
