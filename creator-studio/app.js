import {read,save} from './collection.js'
import {player as makeAudio} from './audio.js'
const audio=makeAudio()
import {choices,pull,presets,parse,code,decode,speeds,sentence} from './logic.js?v=4'
const $=id=>document.getElementById(id),on=(id,fn)=>$(id).onclick=fn
const sprites={}
for(const key of ['bot','star','rock','ship','alien']){let img=new Image;img.onload=()=>{const bmp=document.createElement('canvas');bmp.width=bmp.height=120;bmp.getContext('2d').drawImage(img,0,0,120,120);sprites[key]=bmp};img.src=key+'.svg'}
let step=1,index=1,r={...presets[1]},motion=matchMedia('(prefers-reduced-motion: reduce)').matches,ac,mode='idle',prior=null
const notes=['Five stars, no rocks. Start here to practice flying.','Pick a flight. I’ll help you turn its rules into a game.','Fast rocks and 15 stars. Can you keep all three hearts?']
function guide(face,text){$('billy').src='assets/character/'+['friendly-wave','curious','excited'][face]+'.webp';$('hint').textContent=text}
function page(n){
 audio.stop();audio.silence()
 $('lab').hidden=n!==2;step=n;document.body.dataset.step=n
 ;['pick','edit','play'].forEach((id,i)=>$(id).hidden=i!==n-1)
 $('steps').innerHTML=[1,2,3].map(i=>'<span class="'+(i<=n?'on':'')+'"></span>').join('')
 $('steps').setAttribute('aria-label','Step '+n+' of 3')
 let title=document.querySelector('h1');title.textContent=['Pick a flight','Set the rules','Star Collector'][n-1]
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
const powers=['Fly without a power-up. Every hit costs one heart.','Your shield absorbs the first hit. Then dodge!','The pink ring shows your magnet’s reach. Stars inside it slide toward you.','Boost makes you fly 50% faster. Rocks stay at their usual speed.']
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
}
function edit(){
 before=null;mode='idle';page(2);guide(1,prior?'Change one rule and try again. What gets easier?':'Try “Fly an alien over Mars with a magnet.”');sync()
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
// Replay the same three offsets in the rule preview. Use the gameplay pull radius.
function previewStar(index, time, x, y) {
 const star={x:x+[81,153,60][index],y:y+[-28,0,33][index]}
 if(r.power===2){
   const origin={...star}
   pull(star,{x,y},motion?.12:Math.min(.26,(time%1.6)*.33))
   if(star.x!==origin.x){
     l.save();l.strokeStyle='#ffd0ff';l.lineWidth=2;l.setLineDash([3,4])
     l.beginPath();l.moveTo(origin.x,origin.y);l.lineTo(star.x,star.y);l.stroke();l.restore()
   }
 }
 sprite(l,'star',star.x,star.y,26)
}
function lab(t){
 l.clearRect(0,0,400,140)
 let time=motion?0:t,phase=time*(r.power===3?2.25:1.5),x=170+Math.sin(phase)*24,y=72+Math.cos(phase)*12
 let rate=[.55,.95,1.55][r.speed]
 for(let i=0;i<Math.min(3,r.goal);i++){
 previewStar(i,time,x,y)
 }
 if(r.rocks)for(let i=0;i<r.speed+2;i++)sprite(l,'rock',47+99*i,68+Math.sin(time*rate*2+3*i)*48,27,time*.45)
 if(r.power===1||r.power===2){l.strokeStyle=r.power===1?'#66fcff':'#fe89ff';l.beginPath();l.arc(x,y,r.power===1?38:100,0,7);l.lineWidth=2;l.stroke()}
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
 audio.stop();audio.silence();$('arena').className=maps[r.world]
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
 unlock();audio.fly();mode='running';$('overlay').hidden=true;$('pause').hidden=false
 guide(0,r.power&&!(r.power===1&&!r.rocks)?powers[r.power]:r.rocks?'Each hit costs a heart. A blue shield keeps you safe.':'Clear skies! Fly through each star to collect it.')
}
function pause(){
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
 if(motion)return
 for(let i=0;i<14;i++){let a=i*2.4;fx.push({x:o.x,y:o.y,dx:Math.sin(a)*85,dy:Math.cos(a)*85,time:.35,col})}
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
 for(let o of items)sprite(c,o.type,o.x,o.y,o.type==='star'?31+(motion?0:2*Math.sin(clock*4+o.phase)):37,o.type==='rock'&&!motion?clock*.45+o.phase:0)
 if(r.power===2){
  c.save()
  c.strokeStyle='#fe8dffb3';c.lineWidth=1.5;c.beginPath();c.arc(player.x,player.y,100,0,7);c.stroke()
  c.setLineDash([3,5])
  for(const star of items)if(star.type==='star'&&dist(star,player)<100){
   c.beginPath();c.moveTo(star.x,star.y);c.lineTo(player.x,player.y);c.stroke()
  }
  c.restore()
 }
 if(r.power===3){c.fillStyle='#67f4ff';for(let i=0;i<3;i++)c.fillRect(player.x-34-i*5,player.y-7+7*i,20,2)}
 if(immune||shield){c.strokeStyle='#63efff';c.lineWidth=2;c.beginPath();c.arc(player.x,player.y,26,0,7);c.stroke()}
 robot(c,player.x,player.y,46,motion?0:clock,player.dx,player.dy)
 if(immune&&!motion&&Math.sin(clock*19)>0){c.fillStyle='#64ffff55';c.beginPath();c.arc(player.x,player.y,26,0,7);c.fill()}
 if(mode==='ready'){c.fillStyle='#091333e6';c.beginPath();c.roundRect(103,342,194,40,18);c.fill();c.fillStyle='white';c.textAlign='center';c.font='bold 17px Inter, sans-serif';c.fillText('Tap or drag to fly',200,368)}
 for(let f of fx){c.fillStyle=f.col;c.fillRect(f.x,f.y,4,4)}
}
function loop(ms){
 let dt=Math.min(.04,(ms-prev)/1000);prev=ms
 if(step===2)lab(ms/1000)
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
 show('<h2>Studio settings</h2><button id="music"></button><button id="sound"></button><button id="motion"></button><p>Choose a flight, then type a goal like “Collect 8 stars.” Use slow, normal or fast speed and add or remove asteroids.</p><p>Star Collector uses a built-in template. Choose a robot, rocket or alien. Fly through the galaxy, over Mars or under the aurora. Add a shield, magnet or boost. It reads only the supported options on your device and ignores other details. No AI service receives your prompt.</p><p>Drag, tap, or use the arrow keys to fly. Collect the stars before losing three hearts. Pause with the pause button or Escape.</p>')
 const labels=()=>{$('music').textContent='Music · '+(audio.music?'On':'Off');$('sound').textContent='Effects & victory · '+(audio.effects?'On':'Off');$('motion').textContent='Reduced motion · '+(motion?'On':'Off')}
 on('music',()=>{audio.toggle('music');labels();unlock()})
 on('sound',()=>{audio.toggle('effects');labels();unlock();sound(450)})
 on('motion',()=>{motion=!motion;labels()});labels()
})
on('share',()=>{
 show('<h2>Share rules</h2><p>This preview is private. Only you can open its game links while signed in. Anyone can read a copied prompt.</p><p id="summary"></p><input readonly aria-label="Challenge link" id="url"><button class="primary" id="copy">Copy challenge link</button><button id="copyPrompt">Copy game prompt</button><p role="status" id="notice"></p>')
 $('url').value=location.origin+location.pathname+'#play='+code(r);$('summary').textContent=sentence(r)
 async function copy(text,what){try{await navigator.clipboard.writeText(text);$('notice').textContent=what+' copied.'}catch{$('url').value=text;$('url').select();$('notice').textContent='Select and copy the text above.'}}
 const url=$('url').value;on('copy',()=>copy(url,'Link'));on('copyPrompt',()=>copy(sentence(r),'Prompt'))
})
let active=null
function row(item,container){
 const conf=decode(item.rules)
 const el=document.createElement('article')
 el.className='creation'
 el.innerHTML='<div class="cover '+maps[conf.world]+'"><i class="'+craft[conf.pilot]+'"></i></div><strong></strong><small></small><footer><button class="primary">Play</button><button>Edit</button></footer>'
 el.querySelector('strong').textContent=item.name
 el.querySelector('small').textContent=[choices.pilot[conf.pilot],choices.world[conf.world],conf.power?choices.power[conf.power]:'No power',describe(conf)].join(' · ')
 function open(play){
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
   $('saved').innerHTML='<p>Build your first flight and tap Save to keep its rules here.</p><button class="primary" id="returnGame">Back to studio</button>'
   on('returnGame',()=>$('box').close())
  }else for(const item of list)row(item,$('saved'))
 }catch{$('saved').textContent='Saved games are unavailable in this browser. Your current game still works.'}
}
function storeGame(){
 show('<h2>Save creation</h2><p id="savedRules"></p><label for="title">Game name</label><input id="title" maxlength="40" autocomplete="off"><p>Save the rules on this device. Each replay starts a fresh flight.</p><button class="primary" id="write"></button><div id="alternative"></div><p role="status" id="feedback"></p>')
 $('savedRules').textContent=sentence(r)
 let name=choices.world[r.world]+' '+choices.pilot[r.pilot],i=1
 try{const list=read();while(list.some(x=>x.name===name))name=choices.world[r.world]+' '+choices.pilot[r.pilot]+' '+(++i)}catch{}
 $('title').value=active?.name||name
 $('write').textContent=active?'Update saved game':'Save game'
 if(active){$('alternative').innerHTML='<button id="copyGame">Save as new</button>';on('copyGame',()=>write(null))}
 function write(id){
  try{active=save($('title').value,r,id)}
  catch(e){
   $('feedback').textContent=({duplicate:'That name is taken. Give your new game a different name.',name:'Enter a game name.',missing:'The original is unavailable. Save as new instead.'})[e.message]||'Could not save in this browser. Check storage or copy your prompt from Share.'
   $('feedback').className='error';return
  }
  $('inside').innerHTML='<h2>Game saved</h2><p role="status" id="confirmation"></p><button class="primary" id="continueGame"></button><button id="seeAll">My Creations</button>'
  $('confirmation').textContent='“'+active.name+'” is in My Creations on this device.'
  $('continueGame').textContent=mode==='paused'?'Resume flight':step===2?'Keep editing':'Back to game'
  on('continueGame',()=>{$('box').close();if(mode==='paused')fly()})
  on('seeAll',()=>{$('box').close();library()})
 }
 on('write',()=>write(active?.id||null))
 $('title').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('write').click()}
}
on('library',library);on('shelf',library);on('save',storeGame);on('draft',storeGame)

function route(){active=null;let game=decode(location.hash.slice(6));if(location.hash.startsWith('#play=')&&game){r=game;build()}else{mode='idle';page(1);choose(1)}}
window.onhashchange=route;route();requestAnimationFrame(loop)
