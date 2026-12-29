import { setFamilyPick } from '../assets/family-picks.js?v=pickstats1'
import {noteChallenge} from './challenge-stats.js?v=pickstats1'
import {colors,flows,starter,encodeReef,decodeReef,brief,interpret,drawSub,pearl,jelly,buoy} from './reef.js'
import {courier,pizzaRow} from './duo.js'
import {read,save} from './games-library.js'
import {player as makeAudio} from './audio.js'
const audio=makeAudio()
import {choices,pull,presets,parse,code,decode,speeds,sentence} from './logic.js?v=4'
const $=id=>document.getElementById(id),on=(id,fn)=>$(id).onclick=fn
const sprites={}
for(const key of ['bot','star','rock','ship','alien']){let img=new Image;img.onload=()=>{const bmp=document.createElement('canvas');bmp.width=bmp.height=120;bmp.getContext('2d').drawImage(img,0,0,120,120);sprites[key]=bmp};img.src=key+'.svg'}
let step=1,index=1,r={...presets[1]},motion=matchMedia('(prefers-reduced-motion: reduce)').matches,ac,mode='idle',prior=null
const notes=['Five stars, no rocks. Start here to practice flying.','Pick a flight. I’ll help you turn its rules into a game.','Fast rocks and 15 stars. Can you keep all three hearts?']
function guide(face,text){$('billy').src='assets/character/'+['friendly-wave','curious','excited'][face]+'.webp';$('hint').textContent=text}
import {missions,award,checklist,progress,storageNote} from './missions.js'
let quest=''
function refreshBoard(){
 const ids=Object.keys(missions),count=ids.filter(id=>progress(id)===2).length
 $('challengeHub').innerHTML='Creator Challenges <b>★ '+count+'/3 ›</b>'
 $('missions').innerHTML='<div class="path">'+count+' / 3 badges '+ids.map(id=>'<i class="'+(progress(id)===2?'lit':'')+'"></i>').join('')+'</div>'
 ids.forEach((id,i)=>{
  const m=missions[id],status=progress(id),b=document.createElement('button')
  b.className='missionCard'+(status===2?' done':'')
  b.style.setProperty('--scene','url('+['sky.webp','pizza/skyline.webp','reef.webp'][i]+')')
  b.style.setProperty('--ink',['#a9c7ff','#ffcb90','#87ffe1'][i])
  b.innerHTML='<b>'+m.name+'</b><span>'+m.goal+'</span><i aria-hidden="true">'+m.icon+'</i><small>'+(status===2?'✓ ':'')+m.badge+'<em>'+['Start','Try again','Replay'][status]+' ›</em></small>'
  b.onclick=()=>{
   if(id==='pizza'){location.assign('./pizza/?mode=creator&challenge=pizza');return}
   quest=id;active=prior=null
   if(id==='star'){r={...presets[0]};edit()}else{diveRules={...starter};editDive()}
  }
  $('missions').append(b)
 })
 const note=document.createElement('p');note.textContent=storageNote();$('missions').append(note)
 return count
}
function board(){
 history.replaceState(null,'',location.pathname+'#challenges')
 mode='idle';active=prior=null;page(6)
 const all=refreshBoard()===3
 guide(all?2:0,all?'All three badges! Change one rule and predict what will happen before you play.':'Pick a challenge. Write a prompt or tap the controls, then beat your game to earn its badge.')
}
on('challengeHub',board);on('board',board)
window.addEventListener('pageshow',()=>{if(step===0||step===6)refreshBoard()})
function report(id,d,result){
 if(quest!==id)return
 const ok=award(id,d,result),m=missions[id]
 if(ok){
  noteChallenge(id,'finish')
  $(id==='star'?'status':'result').textContent='★ '+m.badge+' earned!'
  $('board').textContent='View badges ›'
  guide(2,m.learn)
 }else if(id==='star'){
  $('status').textContent='Keep all 3 hearts'
  guide(1,'Try again with asteroids off. Collect 10 stars without losing a heart.')
 }else guide(1,'Keep the strong current. Try switching off jellyfish, then return to the buoy.')
}
function page(n){
 if(n===0||n===6)quest=''
 if(n===0)refreshBoard()
 $('missions').hidden=n!==6
 $('board').hidden=!quest;$('board').textContent='View challenges ›'
 $('back').hidden=!!quest
 for(const id of ['star','reef'])$(id+'Rules').hidden=quest!==id
 $('reefEditor').hidden=n!==4;$('reefRun').hidden=n!==5
 if(n!==5)seaMode='idle'

 audio.stop();audio.silence()
 $('hub').hidden=n!==0;$('templates').hidden=n===0; $('lab').hidden=n!==2;step=n;document.body.dataset.step=n
 ;['pick','edit','play'].forEach((id,i)=>$(id).hidden=i!==n-1)
 $('steps').innerHTML=[1,2,3].map(i=>'<span class="'+(i<=(n>=4?n-2:n)?'on':'')+'"></span>').join('')
 $('steps').setAttribute('aria-label','Step '+(n>=4?n-2:n)+' of 3')
 let title=document.querySelector('h1');title.textContent=n===6?'Creator Challenges':n===0?'Pick a game':['Pick a flight','Set the rules','Star Collector','Coral Quest','Coral Quest'][n-1]
 title.focus({preventScroll:true});scrollTo(0,0)
}
function choose(i){
 active=null;index=i;r={...presets[i]};guide(0,notes[i]);[...$('options').children].forEach((b,j)=>{b.setAttribute('aria-pressed',i===j);b.lastChild.textContent=i===j?'✓':''})
}
presets.forEach((p,i)=>{
 let b=document.createElement('button');b.className='choice'
 b.innerHTML='<i class="'+['star','bot','rock'][i]+'"></i><div><strong>'+['Easy orbit','Classic','Meteor rush'][i]+'</strong><small>'+p.goal+' stars · '+speeds[p.speed]+' · '+(p.rocks?'Asteroids':'Clear skies')+'</small></div><em></em>'
 b.onclick=()=>choose(i);$('options').append(b)
})
function describe(a){return a.goal+(a.goal===1?' star':' stars')+' · Asteroids '+(a.rocks?'on':'off')+' · '+speeds[a.speed]}
const l=$('live').getContext('2d'),craft=['bot','ship','alien'],maps=['','mars','aurora']
const powers=['Fly without a power-up. Every hit costs one heart.','Your shield absorbs the first hit. Then dodge!','The magnet pulls nearby stars toward you.','Boost makes you fly 50% faster. Rocks stay at their usual speed.']
const powerIcon=['M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M6 18L18 6','M12 2L3 5v6q0 6 9 11q9-5 9-11V5z','M3 4h6v9a3 3 0 0 0 6 0V4h6v9a9 9 0 0 1-18 0zM3 8h6m6 0h6','M14 2L4 14h7l-1 8 10-13h-7z']
for(const [key,list] of Object.entries(choices)){
 const row=document.createElement('div');row.id=key;row.className='group';row.setAttribute('role','group');row.setAttribute('aria-label',key==='power'?'Power-up':key)
 list.forEach((name,i)=>{
 const b=document.createElement('button');b.innerHTML=(key==='pilot'?'<i class="'+craft[i]+'"></i>':key==='world'?'<span class="scene '+maps[i]+'"></span>':'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+powerIcon[i]+'"/></svg>')+name
 b.onclick=()=>{r[key]=i;sync(true,'',key)};row.append(b)
 });$('design').append(row)
}
let before
function sync(rewrite=true,error='',key=''){
 for(let name in choices)[...$(name).children].forEach((b,i)=>b.setAttribute('aria-pressed',r[name]===i))
 $('lab').className=$('arena').className=maps[r.world]
 $('badge').textContent=r.goal+(r.goal===1?' star':' stars')+' · '+(r.power?choices.power[r.power]:'No power')
 if(before&&!error){
 const changes=['pilot','world','goal','speed','rocks','power'].filter(n=>before[n]!==r[n])
 const tip={pilot:'You’re flying '+['a robot','a rocket','an alien'][r.pilot]+'. Same controls, new look!',world:choices.world[r.world]+' changes the scenery. Your rules stay the same.',power:!r.rocks&&r.power===1?'Turn on asteroids to give your shield something to block.':powers[r.power],goal:'Now you need '+r.goal+(r.goal===1?' star':' stars')+' to win.',speed:speeds[r.speed]+' changes how fast stars and rocks drift.',rocks:r.rocks?(r.power===1?'Shield ready. Your first hit costs no hearts.':'Dodge the rocks. Three hits cost all your hearts.'):'No rocks! Practice flying without losing hearts.'}
 if(key||changes.length)guide(1,tip[key||changes.at(-1)])
 }
 before={...r}

 if(rewrite)$('prompt').value=sentence(r)
 $('count').textContent=r.goal;$('minus').disabled=r.goal<=1;$('plus').disabled=r.goal>=30
 $('rocks').setAttribute('aria-checked',r.rocks)
 ;[...$('speed').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===r.speed))
 $('detect').textContent=error||describe(r);$('detect').className=error?'warn':''
 $('draft').disabled=$('build').disabled=!!error
 if(quest==='star')$('build').disabled=!checklist($('starRules'),quest,r)||!!error
}
function edit(){
 before=null;mode='idle';page(2);guide(1,prior?'Change one rule and try again. What gets easier?':'Try “Fly an alien over Mars with a magnet.”');sync();if(quest)guide(1,missions[quest].hint)
}
on('use',edit);on('back',()=>{page(1);choose(index)})
on('minus',()=>{r.goal--;sync()});on('plus',()=>{r.goal++;sync()});on('rocks',()=>{r.rocks=!r.rocks;sync()})
speeds.forEach((v,i)=>{let b=document.createElement('button');b.textContent=v;b.onclick=()=>{r.speed=i;sync()};$('speed').append(b)})
$('prompt').oninput=e=>{let {rules,error}=parse(e.target.value,r);if(rules)r=rules;sync(false,error)}
function sound(hz,dur=.11,delay=0){
 if(!ac||!audio.effects)return
 let t=ac.currentTime+delay,o=ac.createOscillator(),g=ac.createGain()
 o.type='sine';o.frequency.value=hz;o.frequency.exponentialRampToValueAtTime(hz*1.45,t+dur)
 g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(.075,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+dur)
 o.connect(g).connect(ac.destination);o.start(t);o.stop(t+dur)
}
function unlock(){try{ac??=new (window.AudioContext||window.webkitAudioContext)();audio.init(ac);if(ac.state==='suspended')ac.resume().catch(()=>{})}catch{}}
const canvas=$('game'),c=canvas.getContext('2d'),p=$('preview').getContext('2d')
function sprite(ctx,name,x,y,size,angle=0){
 let img=sprites[name];if(!img)return
 ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.rotate(angle);ctx.imageSmoothingEnabled=false;ctx.drawImage(img,-size/2,-size/2,size,size);ctx.restore()
}
function robot(ctx,x,y,size,t,dx,dy){
 let a=Math.atan2(-dy,-dx);if(!dx&&!dy)a=2.1
 for(let i=1;i<17;i++){
 ctx.fillStyle=i<5?'#faffff':i%2?'#2cdfff':'#3c87ff';ctx.globalAlpha=(17-i)/17
 let v=i*size*.088,w=Math.sin(i*32+t*10)*i*.43
 ctx.fillRect(x+Math.cos(a)*v-Math.sin(a)*w-4,y+Math.sin(a)*v+Math.cos(a)*w-4,Math.ceil((17-i)*size/82),Math.ceil((17-i)*size/82))}
 ctx.globalAlpha=1;sprite(ctx,craft[r.pilot],x,y,size)
}
function lab(t){
 l.clearRect(0,0,400,140)
 let time=motion?0:t,phase=time*(r.power===3?2.25:1.5),x=170+Math.sin(phase)*24,y=72+Math.cos(phase)*12
 let rate=[.55,.95,1.55][r.speed]
 for(let i=0;i<Math.min(3,r.goal);i++){
 let q=(time*rate*.45+i/3)%1
 let sx=372-105*q,sy=35+i*36+Math.sin(q*6)*9
 if(r.power===2){sx+=(x-sx)*q;sy+=(y-sy)*q}
 sprite(l,'star',sx,sy,26)
 }
 if(r.rocks)for(let i=0;i<r.speed+2;i++)sprite(l,'rock',47+99*i,68+Math.sin(time*rate*2+3*i)*48,27,time*.45)
 if(r.power===1||r.power===2){l.strokeStyle=r.power===1?'#66fcff':'#fe89ff';l.beginPath();l.arc(x,y,r.power===1?38:37+(time%1)*22,0,7);l.lineWidth=2;l.stroke()}
 if(r.power===3){l.fillStyle='#72faff';for(let i=0;i<4;i++)l.fillRect(x-60-i*9,y-14+i*10,36,3)}
 robot(l,x,y,64,time,1,-.25)
}
window.addEventListener('scroll',()=>$('story').classList.toggle('compact',scrollY>($('story').classList.contains('compact')?40:135)),{passive:true})
function preview(t){
 p.clearRect(0,0,400,176);let phase=motion?0:t
 for(let i=0;i<3;i++)sprite(p,'star',303+i*33,101-i*29+4*Math.sin(phase*2+i),29)
 if(r.rocks)sprite(p,'rock',352,149,37,.22*Math.sin(phase))
 if(r.rocks&&r.speed===2)sprite(p,'rock',219,34,32,-.3)
 robot(p,258,80+7*Math.sin(phase*(1.4+r.speed)),84,phase,1,-.75)
}
let shield,player,items,score,hearts,elapsed,immune,fx=[],keys=new Set,drag,clock=0,prev=0
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function spawn(type){
 let o
 for(let i=0;i<45;i++){
 o={type,x:24+Math.random()*352,y:73+Math.random()*301,phase:Math.random()*6.28}
 if(dist(o,player)>105&&items.every(a=>dist(o,a)>63))break}
 let speed=[38,65,100][r.speed]*(type==='star'?.33:1)
 o.dx=Math.cos(o.phase)*speed;o.dy=Math.sin(o.phase)*speed;items.push(o)
}
function hud(){
 $('ability').hidden=!r.power
 $('ability').textContent=r.power===1&&!shield?'Used':choices.power[r.power]

 $('score').textContent=score+' / '+r.goal;$('lives').textContent='♥'.repeat(hearts)+'♡'.repeat(3-hearts);$('lives').setAttribute('aria-label',hearts+' hearts left')
}
function overlay(title,body,cta){
 $('overlay').hidden=false;$('status').textContent=title;$('message').textContent=body;$('resume').textContent=cta;$('pause').hidden=true
}
function start(){
 setFamilyPick($('play'),null)
 $('board').textContent='View challenges ›'
 audio.stop();audio.silence();$('arena').className=maps[r.world]
 if(quest==='star')noteChallenge('star','view')
 shield=r.power===1;mode='ready';score=elapsed=immune=clock=0;hearts=3;fx=[];items=[];keys.clear();drag=null
 player={x:107,y:265,tx:107,ty:265,dx:1,dy:-1}
 items.push({type:'star',x:211,y:201,phase:0,dx:10,dy:-7})
 for(let i=1;i<Math.min(4,r.goal);i++)spawn('star')
 if(r.rocks)for(let i=0;i<2+r.speed;i++)spawn('rock')
 $('overlay').hidden=true;$('pause').hidden=true
 guide(2,'You built it! Drag to fly. '+(r.rocks?'Dodge rocks to keep your hearts.':'Grab the gold stars.'))
 hud();render()
}
function build(){prior={...r};page(3);start()}
on('build',()=>{unlock();build();sound(420)});on('rules',edit)
function fly(){
 if(quest==='star'&&mode==='ready')noteChallenge('star','start')
 unlock();audio.fly();mode='running';$('overlay').hidden=true;$('pause').hidden=false
 guide(0,r.power&&!(r.power===1&&!r.rocks)?powers[r.power]:r.rocks?'Each hit costs a heart. A blue shield keeps you safe.':'Clear skies! Fly through each star to collect it.')
}
function pause(){
 if(step===5){holdDive();return}
 if(mode!=='running')return
 audio.stop(false);mode='paused';drag=null;keys.clear();overlay('Paused',describe(r),'Resume')
}
on('pause',pause);on('resume',()=>{if(mode==='paused')fly();else start()})
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();audio.silence()}});window.addEventListener('blur',pause)
function finish(won){
 mode=won?'won':'lost';drag=null;keys.clear()
 audio.finish(won,()=>sound(810,.22));if(won){guide(2,r.rocks?'You did it! Try changing the speed and compare your time.':'Nice flying! Add asteroids and see how your path changes.')}
 else {guide(1,'Try a slower speed or switch off asteroids. Keep your goal the same.')}
 overlay(won?'Mission complete!':'Out of hearts',score+' / '+r.goal+(r.goal===1?' star in ':' stars in ')+elapsed.toFixed(1)+'s',won?'Play again':'Try again')
 setFamilyPick($('play'),'stars')
 report('star',r,{won,score,hearts})
}
function target(e){
 const a=canvas.getBoundingClientRect()
 player.tx=clamp((e.clientX-a.left)*400/a.width,19,381)
 player.ty=clamp((e.clientY-a.top)*400/a.height,65,380)
}
canvas.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return
 if(mode==='ready')fly()
 if(mode!=='running')return
 drag=e.pointerId;canvas.setPointerCapture(drag);target(e)
}
canvas.onpointermove=e=>{if(drag===e.pointerId)target(e)}
canvas.onlostpointercapture=()=>drag=null
window.onkeydown=e=>{
 if(step!==3||$('box').open)return
 let k=e.key.toLowerCase()
 if((k===' '&&e.target.tagName!=='BUTTON')||k==='escape'){e.preventDefault();if(!e.repeat){if(mode==='paused')fly();else pause()}return}
 if(!['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k))return
 e.preventDefault();if(mode==='ready')fly();if(mode==='running')keys.add(k)
}
window.onkeyup=e=>keys.delete(e.key.toLowerCase())
function burst(o,col){
 for(let i=0;i<(motion?3:14);i++){let a=i*2.4;fx.push({x:o.x,y:o.y,dx:Math.sin(a)*85,dy:Math.cos(a)*85,time:.35,col})}
}
function tick(dt){
 elapsed+=dt;immune=Math.max(0,immune-dt)
 let P=player,down=(a,b)=>+(keys.has(a)||keys.has(b))
 if(keys.size){P.tx=clamp(P.x+70*(down('d','arrowright')-down('a','arrowleft')),19,381);P.ty=clamp(P.y+70*(down('s','arrowdown')-down('w','arrowup')),65,380)}
 let dx=P.tx-P.x,dy=P.ty-P.y,len=Math.hypot(dx,dy)
 if(len>.1){let amount=Math.min(1,(keys.size?220:420)*(r.power===3?1.5:1)*dt/len);P.dx=dx;P.dy=dy;P.x+=dx*amount;P.y+=dy*amount}
 if(keys.size){P.tx=P.x;P.ty=P.y}
 for(let o of [...items]){
 o.x+=o.dx*dt;o.y+=o.dy*dt
 if(o.x<18||o.x>382)o.dx=(o.x<18?1:-1)*Math.abs(o.dx)
 if(o.y<67||o.y>382)o.dy=(o.y<67?1:-1)*Math.abs(o.dy)
 if(r.power===2&&o.type==='star')pull(o,P,dt)
 if(dist(o,P)> (o.type==='rock'?27:30))continue
 if(o.type==='star'){
 items.splice(items.indexOf(o),1);score++;hud();burst(o,'#ffdc4a')
 if(score===r.goal){finish(true);return}
 sound(760);if(items.filter(i=>i.type==='star').length<r.goal-score)spawn('star')
 }else if(!immune){
 if(shield){shield=false;guide(1,'Shield used! You kept all three hearts.')}else hearts--;immune=1.65;hud();burst(o,'#ff679c');sound(100,.21)
 items.splice(items.indexOf(o),1);spawn('rock');if(!hearts){finish(false);return}
 }
 }
}
function render(){
 c.clearRect(0,0,400,400)
 for(let o of items)sprite(c,o.type,o.x,o.y,o.type==='star'?31+2*Math.sin(clock*4+o.phase):37,o.type==='rock'&&!motion?clock*.45+o.phase:0)
 if(r.power===2){c.strokeStyle='#fe8dff88';c.beginPath();c.arc(player.x,player.y,99,0,7);c.stroke()}
 if(r.power===3){c.fillStyle='#67f4ff';for(let i=0;i<3;i++)c.fillRect(player.x-34-i*5,player.y-7+7*i,20,2)}
 if(immune||shield){c.strokeStyle='#63efff';c.lineWidth=2;c.beginPath();c.arc(player.x,player.y,26,0,7);c.stroke()}
 robot(c,player.x,player.y,46,clock,player.dx,player.dy)
 if(immune&&!motion&&Math.sin(clock*19)>0){c.fillStyle='#64ffff55';c.beginPath();c.arc(player.x,player.y,26,0,7);c.fill()}
 if(mode==='ready'){c.fillStyle='#091333e6';c.beginPath();c.roundRect(103,342,194,40,18);c.fill();c.fillStyle='white';c.textAlign='center';c.font='bold 17px Inter, sans-serif';c.fillText('Tap or drag to fly',200,368)}
 for(let f of fx){c.fillStyle=f.col;c.fillRect(f.x,f.y,4,4)}
}
function loop(ms){
 let dt=Math.min(.04,(ms-prev)/1000);prev=ms
 if(step===2)lab(ms/1000)
 if(step===4)reefPreview(motion?0:ms/1000)
 if(step===5)reefFrame(dt)
 if(step===0){
  let t=motion?0:ms/1000,ctx=$('space').getContext('2d')
  ctx.clearRect(0,0,160,100)
  robot(ctx,71,49+Math.sin(t*2)*4,63,t,1,-.7)
  for(let i=0;i<3;i++)sprite(ctx,'star',102+i*16,68-i*21+Math.sin(t*2+i)*3,18)
  courier($('delivery'),t)
  let sub=$('sub').getContext('2d');sub.clearRect(0,0,160,100);drawSub(sub,82,55+4*Math.sin(t*2),82,0,t);pearl(sub,131,32,t)
 }
 if(step===1)preview(ms/1000)
 if(step===3&&mode!=='paused'){
 if(mode==='running'){clock+=dt;tick(dt)}
 fx=fx.filter(f=>{f.x+=f.dx*dt;f.y+=f.dy*dt;f.time-=dt;return f.time>0})
 render()
 }
 requestAnimationFrame(loop)
}
function show(html){pause();$('inside').innerHTML=html;$('box').showModal()}
on('settings',()=>{
 show('<h2>Studio settings</h2><p>On BillyLoops.com, opt in through Play stats on the homepage to share anonymous challenge starts, wins and next-day returns. Prompts and creations stay on this device unless you share them.</p><button id="music"></button><button id="sound"></button><button id="motion"></button><p>In Coral Quest, drag to collect pearls and return to the buoy. Choose a yellow, mint or rose sub, calm, gentle or strong water, and jellyfish on or off.</p><p>In Rooftop Pizza Run, try “Cross 5 rooftops with drones.” In Star Collector, type a goal like “Collect 8 stars.” Use slow, normal or fast speed and add or remove asteroids.</p><p>Star Collector uses a built-in template. Choose a robot, rocket or alien. Fly through the galaxy, over Mars or under the aurora. Add a shield, magnet or boost. It reads only the supported options on your device and ignores other details. No AI service receives your prompt.</p><p>Drag, tap, or use the arrow keys to fly. Collect the stars before losing three hearts. Pause with the pause button or Escape.</p>')
 const labels=()=>{$('music').textContent='Music · '+(audio.music?'On':'Off');$('sound').textContent='Effects & victory · '+(audio.effects?'On':'Off');$('motion').textContent='Reduced motion · '+(motion?'On':'Off')}
 on('music',()=>{audio.toggle('music');labels();unlock()})
 on('sound',()=>{audio.toggle('effects');labels();unlock();sound(450)})
 on('motion',()=>{motion=!motion;labels()});labels()
})
function shareRules(){
 const reef=step===5
 show('<h2>Share rules</h2><p>This preview is private. Only you can open its game links while signed in. Anyone can read a copied prompt.</p><p id="summary"></p><input readonly aria-label="Challenge link" id="url"><button class="primary" id="copy">Copy challenge link</button><button id="copyPrompt">Copy game prompt</button><p role="status" id="notice"></p>')
 $('url').value=location.origin+location.pathname+'#play='+(reef?encodeReef(diveRules):code(r));$('summary').textContent=reef?brief(diveRules):sentence(r)
 async function copy(text,what){try{await navigator.clipboard.writeText(text);$('notice').textContent=what+' copied.'}catch{$('url').value=text;$('url').select();$('notice').textContent='Select and copy the text above.'}}
 const url=$('url').value;on('copy',()=>copy(url,'Link'));on('copyPrompt',()=>copy($('summary').textContent,'Prompt'))
}
on('share',shareRules);on('sendDive',shareRules)
let active=null
function row(item,container){

 const el=document.createElement('article')
 el.className='creation'
 if(item.type==='run'){
  el.innerHTML='<div class="cover delivery" style="background:url(run/city.webp) center / cover"></div><strong></strong><small>Rooftop Pizza Run 3D</small><footer><button class="primary">Play</button><button>Edit</button></footer>'
  el.querySelector('strong').textContent=item.name
  const link='./run/?saved='+encodeURIComponent(item.id)
  const [go,change]=el.querySelectorAll('button')
  go.onclick=()=>location.assign(link+'&play=1');change.onclick=()=>location.assign(link)
  container.append(el);return
 }
 if(item.type==='reef'){reefRow(item,el);container.append(el);return}
 if(item.type==='pizza'){pizzaRow(item,el);container.append(el);return}
 const conf=decode(item.rules)
 el.innerHTML='<div class="cover '+maps[conf.world]+'"><i class="'+craft[conf.pilot]+'"></i></div><strong></strong><small></small><footer><button class="primary">Play</button><button>Edit</button></footer>'
 el.querySelector('strong').textContent=item.name
 el.querySelector('small').textContent=["Star Collector",choices.pilot[conf.pilot],choices.world[conf.world],conf.power?choices.power[conf.power]:'No power',describe(conf)].join(' · ')
 function open(play){quest='';if(location.hash==='#challenges')history.replaceState(null,'',location.pathname);
  $('box').close();active=item;r={...conf};prior=null
  $('arena').className=maps[r.world]
  if(play){unlock();build()}else edit()
 }
 const [play,change]=el.querySelectorAll('button');play.onclick=()=>open(true);change.onclick=()=>open(false);container.append(el)
}
function library(){
 show('<h2>My Creations</h2><p>Saved in this browser only. Clearing site data removes your games.</p><div id="saved"></div>')
 try{
  const list=read()
  if(!list.length){
   $('saved').innerHTML='<p>Create a game and tap Save to keep its rules here.</p><button class="primary" id="returnGame">Back to studio</button>'
   on('returnGame',()=>$('box').close())
  }else for(const item of list)row(item,$('saved'))
 }catch{$('saved').textContent='Saved games are unavailable in this browser. Your current game still works.'}
}
function storeGame(){
 const reef=step>=4
 show('<h2>Save creation</h2><p id="savedRules"></p><label for="title">Game name</label><input id="title" maxlength="40" autocomplete="off"><p>Save the rules on this device. Each replay starts a new round.</p><button class="primary" id="write"></button><div id="alternative"></div><p role="status" id="feedback"></p>')
 $('savedRules').textContent=reef?brief(diveRules):sentence(r)
 let name=reef?colors[diveRules.color]+' Reef':choices.world[r.world]+' '+choices.pilot[r.pilot],i=1
 try{const list=read();while(list.some(x=>x.name===name))name=(reef?colors[diveRules.color]+' Reef':choices.world[r.world]+' '+choices.pilot[r.pilot])+' '+(++i)}catch{}
 $('title').value=active?.name||name
 $('write').textContent=active?'Update saved game':'Save game'
 if(active){$('alternative').innerHTML='<button id="copyGame">Save as new</button>';on('copyGame',()=>write(null))}
 function write(id){
  try{active=save($('title').value,reef?diveRules:r,id,reef?'reef':'star')}
  catch(e){
   $('feedback').textContent=({duplicate:'That name is taken. Give your new game a different name.',name:'Enter a game name.',missing:'The original is unavailable. Save as new instead.'})[e.message]||'Could not save in this browser. Check storage or copy your prompt from Share.'
   $('feedback').className='error';return
  }
  $('inside').innerHTML='<h2>Game saved</h2><p role="status" id="confirmation"></p><button class="primary" id="continueGame"></button><button id="seeAll">My Creations</button>'
  $('confirmation').textContent='“'+active.name+'” is in My Creations on this device.'
  $('continueGame').textContent=seaMode==='paused'?'Resume dive':mode==='paused'?'Resume flight':step===2||step===4?'Keep editing':'Back to game'
  on('continueGame',()=>{$('box').close();if(seaMode==='paused')swim();else if(mode==='paused')fly()})
  on('seeAll',()=>{$('box').close();library()})
 }
 on('write',()=>write(active?.id||null))
 $('title').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('write').click()}
}
on('library',library);on('shelf',library);on('save',storeGame);on('draft',storeGame)

function home(){mode='idle';active=prior=null;page(0);guide(0,'Let’s build a game! Pick a template, change the rules, then play it.')}
on('templates',()=>{if(location.hash)history.replaceState(null,'',location.pathname);home()})
on('stars',()=>{page(1);choose(1)})
on('pizza',()=>location.assign('./pizza/?mode=creator'))
on('gallery',library)
function route(){quest='';active=null;if(location.hash==='#challenges'){board();return}const reef=decodeReef(location.hash.slice(6));if(location.hash.startsWith('#play=')&&reef){diveRules=reef;beginDive();return}let game=decode(location.hash.slice(6));if(location.hash.startsWith('#play=')&&game){r=game;build()}else{home();if(location.hash==='#creations'){history.replaceState(null,'',location.pathname);library()}}}
let diveRules={...starter},seaMode='idle',sea,reefKeys=new Set(),finger=null
const water=$('water'),o=water.getContext('2d'),demo=$('reefLive').getContext('2d')
function reefRow(item,el){
 const d=decodeReef(item.rules)
 el.innerHTML='<div class="cover reef"><canvas width="160" height="100"></canvas></div><strong></strong><small></small><footer><button class="primary">Play</button><button>Edit</button></footer>'
 drawSub(el.querySelector('canvas').getContext('2d'),80,55,78,d.color,0)
 el.querySelector('strong').textContent=item.name
 el.querySelector('small').textContent='Coral Quest · '+summaryDive(d)
 const [go,change]=el.querySelectorAll('button')
 function open(play){quest='';if(location.hash==='#challenges')history.replaceState(null,'',location.pathname);$('box').close();active=item;diveRules=d;if(play){unlock();beginDive()}else editDive()}
 go.onclick=()=>open(true);change.onclick=()=>open(false)
}
function summaryDive(d){return colors[d.color]+' · '+d.goal+(d.goal===1?' pearl':' pearls')+' · '+flows[d.flow]+(d.jelly?' · Jellyfish':' · Clear')}
function updateDive(change={},typed=false,error=''){
 const old=diveRules
 diveRules={...old,...change}
 const d=diveRules
 if(!typed)$('diveText').value=brief(d)
 $('reefBadge').textContent=d.goal+(d.goal===1?' pearl':' pearls')
 $('diveStatus').textContent=error||summaryDive(d)
 $('danger').setAttribute('aria-checked',d.jelly);$('danger').textContent=d.jelly?'On':'Off'
 $('goal').textContent=d.goal;$('more').disabled=d.goal===15;$('less').disabled=d.goal===1
 $('dive').disabled=$('keepDive').disabled=!!error
 if(quest==='reef')$('dive').disabled=!checklist($('reefRules'),quest,d)||!!error
 for(let [key,id] of [['color','hulls'],['flow','flows']])[...$(id).children].forEach((b,i)=>b.setAttribute('aria-pressed',i===d[key]))
 if(old.flow!==d.flow)guide(1,d.flow?'The current pushes sideways. Aim a little against the flow.':'Calm water lets your sub stay still when you lift your finger.')
 else if(old.jelly!==d.jelly)guide(1,d.jelly?'Touching a jellyfish costs one heart.':'No jellyfish! Practice collecting pearls and returning home.')
 else if(old.goal!==d.goal)guide(1,'After '+d.goal+(d.goal===1?' pearl':' pearls')+', head back to the orange buoy.')
 else if(old.color!==d.color)guide(0,'New paint, same speed! Change the current to see how it affects steering.')
}
function editDive(){mode='idle';page(4);guide(1,'Try “Find 3 pearls in calm water with no jellyfish.”');updateDive();if(quest)guide(1,missions[quest].hint)}
for(let [key,id,list] of [['color','hulls',colors],['flow','flows',flows]])list.forEach((label,i)=>{
 const b=document.createElement('button')
 if(key==='color'){const icon=document.createElement('canvas');icon.width=110;icon.height=50;drawSub(icon.getContext('2d'),59,28,51,i,0);b.append(icon)}
 b.append(label);b.onclick=()=>updateDive({[key]:i});$(id).append(b)
})
$('diveText').oninput=e=>{const {rules,error}=interpret(e.target.value,diveRules);updateDive(rules,true,error)}
on('less',()=>updateDive({goal:diveRules.goal-1}));on('more',()=>updateDive({goal:diveRules.goal+1}))
on('danger',()=>updateDive({jelly:!diveRules.jelly}))
on('coral',()=>{active=null;diveRules={...starter};editDive()})
on('remix',editDive);on('dive',()=>{unlock();beginDive()})
on('keepDive',storeGame);on('saveDive',storeGame)
function reefPreview(t){
 const d=diveRules
 demo.clearRect(0,0,400,143)
 drawSub(demo,105+22*d.flow*Math.sin(t),84+5*Math.sin(t*2),78,d.color,t)
 for(let i=0;i<Math.min(d.goal,4);i++)pearl(demo,185+i*54,62+23*Math.sin(i*2),t+i)
 if(d.jelly)jelly(demo,266+35*Math.sin(t),104+12*Math.sin(t*2),t)
}
function addPearl(){
 let q
 for(let i=0;i<60;i++){
 q={x:30+Math.random()*340,y:128+Math.random()*240}
 if(dist(q,sea)>75&&sea.loot.every(l=>dist(l,q)>64))break
 }
 sea.loot.push(q)
}
function beginDive(){
 setFamilyPick($('reefRun'),null)
 mode='idle';page(5);
 if(quest==='reef')noteChallenge('reef','view')
 seaMode='ready';finger=null;reefKeys.clear()
 sea={x:91,y:250,tx:91,ty:250,dir:1,t:0,hp:3,held:0,grace:0,loot:[{x:195,y:202}],hazards:[]}
 while(sea.loot.length<Math.min(4,diveRules.goal))addPearl()
 if(diveRules.jelly)for(let i=0;i<2+diveRules.flow;i++)sea.hazards.push({x:0,y:0,i})
 $('endDive').hidden=true;$('hold').hidden=true
 guide(0,'Drag to collect pearls. Then swim back to the orange buoy at the top.')
 seaHud();moveJellies();drawSea()
}
function seaHud(){
 $('pearls').textContent='Pearls '+sea.held+' / '+diveRules.goal
 $('hearts').textContent='♥'.repeat(sea.hp)+'♡'.repeat(3-sea.hp)
 $('hearts').setAttribute('aria-label',sea.hp+' hearts left')
}
function swim(){
 if(quest==='reef'&&seaMode==='ready')noteChallenge('reef','start')
 unlock();audio.fly();seaMode='swimming';$('hold').hidden=false;$('endDive').hidden=true
 guide(0,sea.loot.length?(diveRules.jelly?'Avoid the pink jellyfish. Look for bright pearls.':'Collect the glowing pearls. You can tap a spot to swim there.'):'All pearls aboard! Swim to the ring around the buoy.')
}
function endCard(title,text,action){
 finger=null;reefKeys.clear();$('hold').hidden=true;$('endDive').hidden=false
 $('result').textContent=title;$('time').textContent=text;$('again').textContent=action
}
function holdDive(){
 if(seaMode!=='swimming')return
 seaMode='paused';audio.stop(false);endCard('Dive paused',summaryDive(diveRules),'Resume dive')
}
function dock(win){
 seaMode=win?'won':'lost';audio.finish(win,()=>sound(810,.22))
 guide(win?2:1,win?'All pearls delivered! Try another dive with a different current.':'Switch off jellyfish or try calm water for an easier dive.')
 endCard(win?'Back at the buoy!':'Out of hearts',sea.held+' / '+diveRules.goal+(diveRules.goal===1?' pearl · ':' pearls · ')+sea.t.toFixed(1)+'s','Dive again')
 setFamilyPick($('reefRun'),'reef')
 report('reef',diveRules,{won:win,held:sea.held,hp:sea.hp})
}
on('hold',holdDive);on('again',()=>seaMode==='paused'?swim():beginDive())
function aim(e){
 const b=water.getBoundingClientRect()
 sea.tx=clamp((e.clientX-b.left)*400/b.width,20,380);sea.ty=clamp((e.clientY-b.top)*400/b.height,70,378)
}
water.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return
 if(seaMode==='ready')swim()
 if(seaMode!=='swimming')return
 finger=e.pointerId;water.setPointerCapture(finger);aim(e)
}
water.onpointermove=e=>{if(finger===e.pointerId)aim(e)}
water.onlostpointercapture=()=>finger=null
window.addEventListener('keydown',e=>{
 if(step!==5||$('box').open)return
 if(e.key==='Escape'||(e.key===' '&&e.target.tagName!=='BUTTON')){e.preventDefault();if(!e.repeat)seaMode==='paused'?swim():holdDive();return}
 if(!e.key.startsWith('Arrow'))return
 e.preventDefault();if(seaMode==='ready')swim();if(seaMode==='swimming')reefKeys.add(e.key)
})
window.addEventListener('keyup',e=>reefKeys.delete(e.key))
function moveJellies(){
 for(const h of sea.hazards){
 h.x=200+155*Math.sin(h.i*2.3+sea.t*(.65+diveRules.flow*.15)+1.5)
 h.y=133+h.i*65+24*Math.cos(h.i+sea.t*1.3)
 }
}
function reefFrame(dt){
 if(seaMode!=='swimming')return
 const s=sea;s.t+=dt;s.grace=Math.max(0,s.grace-dt)
 const key=k=>+reefKeys.has('Arrow'+k)
 if(reefKeys.size){s.tx=s.x+60*(key('Right')-key('Left'));s.ty=s.y+60*(key('Down')-key('Up'))}
 const dx=s.tx-s.x,dy=s.ty-s.y,f=Math.min(1,dt*(reefKeys.size?180:290)/Math.max(.1,Math.hypot(dx,dy)))
 if(Math.abs(dx)>2)s.dir=Math.sign(dx)
 const flow=diveRules.flow*34*Math.sin(1.65*s.t)*dt
 s.x=clamp(s.x+dx*f+flow,21,379);s.y=clamp(s.y+dy*f,68,380)
 if(reefKeys.size){s.tx=s.x;s.ty=s.y}
 else if(finger===null)s.tx=clamp(s.tx+flow,21,379)
 moveJellies()
 for(const q of s.loot.slice())if(dist(s,q)<27){
  s.held++;s.loot.splice(s.loot.indexOf(q),1);sound(640+18*s.held)
  if(s.loot.length<diveRules.goal-s.held)addPearl()
  seaHud();if(!s.loot.length)guide(2,'All pearls aboard! Return to the orange buoy inside the gold ring.')
 }
 if(!s.loot.length&&dist(s,{x:200,y:83})<32){drawSea();dock(true);return}
 if(!s.grace&&s.hazards.some(h=>dist(h,s)<27)){
  s.hp--;s.grace=1.6;seaHud();sound(130,.19)
  if(!s.hp){drawSea();dock(false);return}
 }
 drawSea()
}
function drawSea(){
 const s=sea,t=motion?0:s.t
 o.clearRect(0,0,400,400)
 o.globalAlpha=s.loot.length?.56:1;buoy(o,t);o.globalAlpha=1
 if(!motion)for(let i=0;i<18;i++){
 o.strokeStyle='#abffff99';o.beginPath();o.arc(15+i*43%365+7*Math.sin(i+t),400-(i*91+t*(15+i%7))%400,1+i%4,0,7);o.stroke()
 }
 for(const q of s.loot)pearl(o,q.x,q.y,t)
 for(const h of s.hazards)jelly(o,h.x,h.y,t)
 if(s.grace){o.strokeStyle='#7cfeff';o.lineWidth=2;o.beginPath();o.arc(s.x,s.y,29,0,7);o.stroke()}
 drawSub(o,s.x,s.y,47,diveRules.color,t,s.dir)
 if(seaMode==='ready'){
 o.fillStyle='#041831de';o.beginPath();o.roundRect(103,338,194,40,18);o.fill()
 o.textAlign='center';o.font='bold 17px Inter, sans-serif';o.fillStyle='white';o.fillText('Tap or drag to dive',200,364)
 }
}

window.onhashchange=route;route();requestAnimationFrame(loop)
