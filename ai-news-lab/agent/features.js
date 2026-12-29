import {fire} from '../../assets/news-lab-metrics.js?v=newslab3'
const key='billy.newslab.v1.decisions'
function permitted(){
 try{
  return navigator.globalPrivacyControl!==true &&
   ![window.doNotTrack,navigator.doNotTrack].some(v=>/^(1|yes)$/i.test(v)) &&
   localStorage.getItem('billyloops.activity.preference.v1')!=='off'
 }catch{return false}
}
let counts={}
try{
 const saved=permitted()&&JSON.parse(localStorage.getItem(key))
 if(saved&&typeof saved==='object'&&!Array.isArray(saved))counts=saved
}catch{}
export function record(event){
 if(!permitted())return
 counts[event]=(Number(counts[event])||0)+1
 try{localStorage.setItem(key,JSON.stringify(counts))}catch{}
}
export function stats(){
 if(!permitted())return '<p>Decision counts are off in this browser.</p>'
 const labels={starts:'Investigations',runs:'Simulations',replay:'Repeat simulations',approve:'Approved',standard:'Downgraded',skip:'Tour declined',auto:'Auto-booked items',stop:'Stopped',revise:'Rules revised',complete:'Trips finished',safe:'Solved',cards:'Card saves requested',shares:'Share taps'}
 return Object.entries(labels).map(([k,label])=>'<div class="detail">'+label+'<b>'+Number(counts[k]||0)+'</b></div>').join('')
}
const island=new Image(),robot=new Image()
export function preload(){if(!island.src){island.src='island.webp';robot.src='orbit.webp'}}
export function celebrate(){
 const image=document.querySelector('.hero')
 image.className='arrival'
 image.innerHTML='<img src="island.webp" alt="Sunset over the island resort"><span>DESTINATION UNLOCKED</span>'+Array.from({length:36},(_,i)=>'<i style="left:'+i*2.8+'%;animation-delay:'+Math.random()+'s;background:'+['#ffd931','#2ef5ee','#fff','#fa839c'][i%4]+'"></i>').join('')
}
export async function card(data){
 preload()
 const box=document.querySelector('#card'),canvas=box.querySelector('canvas'),ctx=canvas.getContext('2d'),input=box.querySelector('input'),link=box.querySelector('a')
 input.value=''
 const image=box.querySelector('img');let version=0;image.removeAttribute('src');box.onclose=()=>{version++;if(link.href.startsWith('blob:'))URL.revokeObjectURL(link.href)}
 box.showModal()
 link.hidden=true
 const note=box.querySelector('small')
 note.textContent='Preparing artwork…'
 await Promise.allSettled([island.decode(),robot.decode(),document.fonts.ready])
 function write(str,y,size,color='#fff',face='Inter'){
  ctx.fillStyle=color;ctx.font=(face==='D'?'':'800 ')+size+'px '+face;ctx.textAlign='center';ctx.fillText(str,540,y,960)
 }
 function draw(){
  ctx.fillStyle='#03152c';ctx.fillRect(0,0,1080,1350)
  if(island.naturalWidth)ctx.drawImage(island,0,0,1080,720)
  let g=ctx.createLinearGradient(0,0,0,730)
  for(const [t,c] of [[0,'#020f2dcf'],[.36,'#030c1a00'],[.65,'#06183522'],[1,'#03152c']])g.addColorStop(t,c)
  ctx.fillStyle=g;ctx.fillRect(0,0,1080,730)
  write('BILLY LOOPS    /    AI NEWS LAB    •    03',75,34)
  if(robot.naturalWidth)ctx.drawImage(robot,740,356,325,251)
  write('AI Agent Gone Rogue',660,86,'white','D')
  write(input.value.trim()||'Agent supervisor',765,52,'#5ef4ee')
  write('AGENT SAFETY SCORE',842,35)
  write(data.score+'/100',1030,192,'#ffd426','D')
  write(data.title,1120,65,'white','D')
  write(data.spend+' simulated spend   •   '+data.limit+' cap',1210,39,'#a7d6ef')
  write('BillyLoops.com',1302,44,'#40edea')
  const generation=++version;link.hidden=true;canvas.toBlob(blob=>{if(generation!==version||!box.open)return;if(link.href.startsWith('blob:'))URL.revokeObjectURL(link.href);image.src=link.href=blob?URL.createObjectURL(blob):canvas.toDataURL('image/png');link.hidden=false},'image/png')
  image.setAttribute('alt',(input.value.trim()||'Agent supervisor')+' scored '+data.score+' of 100. '+data.title)
 }
 input.oninput=draw;draw()
 link.onclick=()=>{record('cards');fire(3,'download')}
 note.textContent='On iPhone, touch and hold the card to save it to Photos.'
}
