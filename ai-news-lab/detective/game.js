import {fire,watch} from '../../assets/news-lab-metrics.js?v=newslab3'
import {begin,save,finish,read} from '../progress.mjs?v=newslab3'
import {tools,evidence,files,verdicts,solve,nextTool} from './case.mjs'
import {makeNova} from './nova.js'
import {lens} from './lens.js'
import {Deck} from './audio.js'
import {timing} from './timing.js'
const $=id=>document.getElementById(id)
const icon=k=>'<svg aria-hidden="true"><use href="#'+k+'"/></svg>'
const deck=new Deck(true)
watch(2,$('actions'))
fire(2,'open')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const hints=['Tap the gold marker over Nova’s mouth. Compare her lips to the highlighted word.','Tap the second part of the waveform. What does the viral clip say?','Which source recorded the mission before others shared it?']
let reaction,step='intro',tab=0,clues=[false,false,false],heard=[false,false],loaded=false
let found=false,locked=false,selected=null
let id='viral',position=0,running=false,limit=0,playbackStart=0,beginAt=0,callback,frameId
const cels=new Image(),ctx=$('movie').getContext('2d')
const renderNova=makeNova(cels,ctx)
const magnifier=lens($('picture'),$('movie'),$('target'),$('leader'),$('loupe'))
let speed=1,rate=1,sequence=0,origin=null,lastGuide=null,noticeTimer,firstVisit=true
function notify(message){
 clearTimeout(noticeTimer);$('notice').textContent=message;$('notice').hidden=false
 noticeTimer=setTimeout(()=>$('notice').hidden=true,2100)
}
function updateSpeed(){
 $('speed').textContent=speed===1?'1×':'½×'
 $('speed').setAttribute('aria-pressed',String(speed!==1))
 $('speedFlag').hidden=speed===1
 $('pairSpeed').textContent=speed===1?'1× · Normal speed':'½× · Slow motion'
 $('pairSpeed').setAttribute('aria-pressed',String(speed!==1))
}
$('pairSpeed').onclick=$('speed').onclick=()=>{
 const active=running
 speed=speed===1 ? .5 : 1;updateSpeed();checkpoint()
 if(active)play(id,position,limit,callback)
 else notify(speed===1?'Normal playback':'Slow motion · Half speed')
}
function narrator(cue,role='Billy',wait=0){
 lastGuide=cue?[cue,role]:null
 $('speak').hidden=!cue||!deck.guides
 $('speak').innerHTML=icon('on')
 $('speak').setAttribute('aria-label','Replay '+role+'’s voice')
 if(cue&&!running)deck.speak(cue,role,wait)
}
$('speak').onclick=()=>{
 if(!lastGuide)return
 if(running){pause();if(step==='compare')compareHelp()}
 deck.unlock()
 if(!deck.sound){deck.setSound(true);soundLabel()}
 if(lastGuide)deck.speak(...lastGuide)
}
$('mix').onclick=()=>{
 if(step==='compare')compareHelp()
 const s=sheet('Audio settings')
 s.insertAdjacentHTML('beforeend','<p>Captions stay on. The speaker at the top mutes everything.</p>')
 const control=(name,key)=>{
   const b=button('',()=>{
    deck.unlock()
    deck[key]=!deck[key]
    if(deck[key]&&!deck.sound){deck.setSound(true);soundLabel()}
    if(key==='music'){deck.duck();if(deck.music&&deck.room==='lab')deck.ambient('lab')}
    if(key==='guides')$('speak').hidden=!lastGuide||!deck.guides
    show()
   },'alt')
   function show(){b.textContent=name+(deck[key]?' · On':' · Off');b.setAttribute('aria-pressed',String(deck[key]))}
   show();s.append(b)
 }
 control('Background music','music')
 control('Billy & Orbit voices','guides')
 s.append(button('Done',dismiss))
}

cels.onload=draw;cels.src='art/cels.webp'
function say(name,line,cue='',wait=0){
 $('who').textContent=name;$('line').textContent=line
 if(!running)deck.quiet()
 narrator(cue,name,wait)
}
function button(name,fn,cls='main',symbol='',label=''){
 const b=document.createElement('button');b.type='button';b.className=cls
 b.innerHTML=(symbol?icon(symbol):'')+name
 if(label)b.setAttribute('aria-label',label)
 b.onclick=fn
 return b
}
function link(text,href,cls='main'){
 const a=document.createElement('a')
 a.className=cls;a.href=href;a.textContent=text
 return a
}
function actions(...items){$('actions').replaceChildren(...items)}
function toggle(){
 deck.unlock();deck.setSound(!deck.sound);soundLabel()
 if(deck.sound)deck.ping()
}
function soundLabel(){
 $('sound').setAttribute('aria-label','Game sound')
 $('sound').innerHTML=icon(deck.sound?'on':'off')
 $('sound').setAttribute('aria-pressed',String(deck.sound))
 $('sound').title=deck.sound?'Mute sound':'Turn sound on'
}
$('sound').onclick=toggle;soundLabel()
function screen(which){
 pause();step=which;document.body.dataset.step=which
 $('intro').hidden=which!=='intro';$('solved').hidden=which!=='solved'
 $('lab').hidden=which==='solved'||which==='intro'
 $('pairSpeed').hidden=which!=='compare'
 $('station').hidden=which==='compare';$('pair').hidden=which!=='compare'
 $('chapter').textContent=which==='solved'?'3 / 3 clues':'Episode 02'
 $('caseTitle').textContent=which==='compare'?'Compare clips':'The launch clip'
 $('mix').hidden=which==='intro'
 deck.ambient(which==='compare'?'lab':which)
 if(which==='solved')deck.ping(true)
 if(which==='intro')$('notice').hidden=true
 window.scrollTo(0,0)
}
let restoring=false,attempt=null,segment=null
function valid(p){
 const flags=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(b=>typeof b==='boolean')
 return p&&['lab','compare'].includes(p.step)&&[0,1,2].includes(p.tab)&&flags(p.clues,3)&&flags(p.heard,2)
   &&[null,0,1,2].includes(p.selected)&&typeof p.locked==='boolean'&&typeof p.found==='boolean'
   &&(!p.clues[0]||p.found)&&(!p.clues[2]||p.heard.every(Boolean))&&(p.step!=='compare'||p.locked)
}
function checkpoint(){
 if(restoring||!['lab','compare'].includes(step))return
 const run=read(2)
 if(!run.active||run.starts!==attempt)return
 const label=clues.every(Boolean)?'Verdict':step==='compare'?'Compare':tools[tab]
 save(2,{step,tab,clues:[...clues],heard:[...heard],found,locked,selected,segment,speed},
   clues.filter(Boolean).length+'/3 clues · '+label)
}
function home(){
 screen('intro')
 const {active,checkpoint:p,done}=read(2)
 if(active&&valid(p)){
  const n=p.clues.filter(Boolean).length
  say('Billy',n===3?'You found all three clues. Ready for your verdict?':'We saved your case with '+n+' of 3 clues. Let’s keep going.')
  actions(button('Resume case',()=>open(p),'main','play'),button('',confirmRestart,'square','again','Restart case'))
 }else{
  say('Billy','An astronaut says the launch is off. Can we trust this clip?')
  actions(button(done?'Replay case':'Open case',()=>open(),'main',done?'again':'zoom'))
 }
}
function confirmRestart(){
 const s=sheet('Restart case?')
 s.insertAdjacentHTML('beforeend','<p>Starting over clears the clues from this attempt.</p>')
 s.append(button('Keep my clues',dismiss),button('Restart case',()=>{dismiss();open()},'alt','again'))
}
function open(p=null){
 deck.unlock()
 if(!p)begin(2)
 else fire(2,'resume')
 attempt=read(2).starts
 restoring=!!p
 for(const key of ['hello','viral','original','viral-slow','watch','slow','delay','wave','compare','win'])deck.load(key)
 clearTimeout(reaction);$('billy').src='art/friendly-wave.webp';reaction=setTimeout(()=>$('billy').src='art/curious.webp',2700)
 firstVisit=!p;speed=p?.speed===.5 ? .5 : 1;updateSpeed();deck.ping()
 clues=p?[...p.clues]:[false,false,false];heard=p?[...p.heard]:[false,false]
 found=p?.found??false;locked=p?.locked??false;selected=p?.selected??null;tab=p?.tab??0
 segment=[0,1].includes(p?.segment)?p.segment:null
 screen('lab')
 if(!loaded){loaded=true;const boot=()=>import('./scene.js').catch(()=>{});if(window.requestIdleCallback)window.requestIdleCallback(boot,{timeout:1100});else setTimeout(boot,300)}
 if(p?.step==='compare'){setGems();compare()}else showTool(tab)
 restoring=false
 $('caseTitle').focus({preventScroll:true})
}
function wave(){window.dispatchEvent(new Event('orbit'))}
function setGems(){
 $('count').textContent=clues.filter(Boolean).length+'/3 clues'
 $('gems').innerHTML=clues.map(c=>'<i class="gem '+(c?'yes':'')+'"></i>').join('')
 $('notes').setAttribute('aria-label','Clue notebook, '+$('count').textContent)
}
function update(){
 setGems()
 $('tabs').replaceChildren(...tools.map((s,i)=>{
   const b=button(s,()=>showTool(i),'tab'+(clues[i]?' done':''),s.toLowerCase())
   b.setAttribute('aria-pressed',String(i===tab));return b
 }))
}
function collect(index){
 $('billy').src='art/excited.webp';clearTimeout(reaction);reaction=setTimeout(()=>$('billy').src='art/curious.webp',1600)
 if(clues[index])return
 clues[index]=true;deck.ping(true);wave();update();checkpoint()
}
function sheet(title){
 pause()
 $('details').innerHTML='<h3 id="sheetTitle">'+title+'</h3>'
 if(!$('sheet').open)$('sheet').showModal()
 return $('details')
}
const dismiss=()=>$('sheet').close()
$('closeSheet').innerHTML=icon('close')
$('closeSheet').onclick=dismiss
$('sheet').onclick=e=>{if(e.target===$('sheet')&&(e.clientX<$('sheet').getBoundingClientRect().left||e.clientX>$('sheet').getBoundingClientRect().right))dismiss()}
function notebook(){
 if(step==='compare')compareHelp()
 const s=sheet('Your clues')
 s.insertAdjacentHTML('beforeend','<p>Case 02 · Fictional mission</p>'+evidence.map(([name,fact],i)=>'<div class="checkline">'+icon(clues[i]?'verified':name.toLowerCase())+'<p><b>'+name+'</b>'+(clues[i]?fact:hints[i])+'</p></div>').join(''))
 s.append(button('Keep investigating',dismiss),button('Restart case',confirmRestart,'alt','again'))
}
$('notes').onclick=notebook
$('character').onclick=()=>{
 wave();deck.ping()
 if(running){pause();if(step==='compare')compareHelp()}
 if(heard.every(Boolean)&&step==='compare'){say('Orbit','The words are different. Which part changed?');return}
 if(tab===0&&found&&!clues[0]&&step==='lab'){say('Orbit','Try slow motion. You can drag the lens, too!','slow');return}
 const msg=step==='compare'?'Play both recordings. Check the word after “launch.”':clues[tab]?'Check your clues at the top, or move on to the next tool.':hints[tab]
 say('Orbit',msg,step==='compare'?'compare':tab===0?(found?'slow':''):tab===1?'wave':'file')
}
function path(data){
 let d=''
 data.forEach((a,i)=>{let x=(i+.5)*100/data.length;let h=Math.max(1,a*15);d+='M'+x.toFixed(2)+' '+(16-h).toFixed(1)+'v'+(2*h).toFixed(1)})
 return '<svg class="wave" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true"><path d="'+d+'" stroke="currentColor" stroke-width="'+(67/data.length)+'"/></svg>'
}
function paint(t){
 if(!cels.complete||!cels.naturalWidth)return
 renderNova(t,timing.original.visemes,reduced.matches)
 magnifier.update()
}
function showWords(el,t,sec){
 const words=sec<t.launch?t.words.slice(0,-2):t.words.slice(-2)
 const content=words.map(([s,e,w])=>sec>=s&&sec<=e?'<span class="word">'+w+'</span>':w).join(' ')
 if(el.innerHTML!==content)el.innerHTML=content
}
function draw(){
 if(step==='compare'||step==='solved'){
  paint(position)
  const thumb=document.querySelector(step==='compare'?'#pair .isPlaying .thumb canvas':'#result .isPlaying .thumb canvas')
  if(thumb&&cels.naturalWidth)thumb.getContext('2d').drawImage($('movie'),0,0,416,232)
  if(thumb){
   const current=thumb.closest('.record')
   current.querySelector('.mini').style.setProperty('--at',position/limit*100+'%')
   const t=timing[id]
   const summary=position<t.launch?'Nova reporting…':position<t.word?'Launch…':id==='viral'?'Launch canceled.':'Launch confirmed.'
   if(current.querySelector('strong').textContent!==summary)current.querySelector('strong').textContent=summary
   if(step==='compare')showWords($('line'),t,position)
  }
  return
 }
 if(step!=='lab'||tab===2)return
 const t=timing.viral
 paint(position)
 const playing=running||position>0
 const caption=position>=t.start
 $('subtitle').hidden=!caption||!playing
 if(playing&&tab===0)showWords($('subtitle'),t,position)
 $('seek').value=position
 const stamp=position.toFixed(1)+' / '+t.duration+'s'
 if($('time').textContent!==stamp)$('time').textContent=stamp
 if(tab===1){
  if(playing&&document.querySelector('.transcript'))showWords(document.querySelector('.transcript'),t,position)
  for(const b of document.querySelectorAll('.audioWave button'))b.classList.toggle('active',playing&&(position<t.launch?b===document.querySelector('.audioWave button'):b!==document.querySelector('.audioWave button')))
 }
}
function playIcon(){
 $('player').innerHTML=icon(running?'pause':'play')
 $('player').setAttribute('aria-label',running?'Pause clip':'Play clip')
 for(const b of document.querySelectorAll('.record')){
   const active=b.dataset.track===id&&running&&!b.closest('[hidden]')
   b.classList.toggle('isPlaying',active)
   b.querySelector('.soundIcon').innerHTML=icon(active?'pause':'play')
   b.setAttribute('aria-pressed',String(active))
 }
}
function pause(){
 sequence++
 cancelAnimationFrame(frameId);running=false;deck.stop();playIcon();captions()
 $('player').removeAttribute('aria-busy')
}
function advance(){
 if(!running)return
 const dt=origin!==null&&deck.ctx?.state==='running'?deck.ctx.currentTime-origin:(performance.now()-playbackStart)/1000
 position=Math.min(limit,beginAt+Math.max(0,dt)*rate)
 draw()
 if(position>=limit){
  pause()
  if(callback)callback()
 }else frameId=requestAnimationFrame(advance)
}
async function play(key='viral',at=0,to=timing[key].duration,after=null){
 pause();deck.unlock()
 const seq=sequence
 id=key;position=at;limit=to;callback=after
 rate=step==='solved'?1:speed
 running=true;playIcon();draw()
 $('player').setAttribute('aria-busy','true')
 const source=key+(rate===.5?'-slow':'')
 const buffer=await Promise.race([deck.load(source),new Promise(r=>setTimeout(()=>r(null),3500))])
 if(seq!==sequence)return
 $('player').removeAttribute('aria-busy')
 origin=deck.start(buffer,at,to,rate)
 if(origin===null&&deck.sound)notify('Use the captions while audio is unavailable.')
 beginAt=at;playbackStart=performance.now();advance()
}
function toggleMovie(){
 if(running){pause();return}
 play('viral',position>=timing.viral.duration-.08?0:position)
}
$('player').onclick=toggleMovie
$('seek').max=timing.viral.duration
let resumeSeek=false
$('seek').oninput=e=>{
 resumeSeek=resumeSeek||running;pause();position=Number(e.target.value);draw()
}
$('seek').onchange=()=>{if(resumeSeek&&position<timing.viral.duration)play('viral',position);resumeSeek=false}
function showTool(i){
 if(step==='compare')screen('lab')
 pause();tab=i;position=0;resumeSeek=false
 $('viewer').hidden=i===2;$('picture').hidden=i!==0;$('mixer').hidden=i!==1;$('archive').hidden=i!==2
 $('trace').innerHTML=path(timing.viral.peaks)
 $('slice').hidden=i===0&&!found
 $('slice').style.left=100*timing.viral.launch/timing.viral.duration+'%'
 $('slice').style.width=100*(timing.viral.end-timing.viral.launch)/timing.viral.duration+'%'
 update()
 if(i===0)video()
 if(i===1)audioTool()
 if(i===2)archive()
 draw();checkpoint()
}
function forward(){
 if(clues.every(Boolean))return button('Give verdict',verdict,'main','verified')
 if(clues[0]&&clues[1])return button('Compare original',compare,'main','compare')
 const i=nextTool(clues)
 return button('Inspect '+tools[i].toLowerCase(),()=>showTool(i),'main',tools[i].toLowerCase())
}
function video(){
 $('spots').replaceChildren()
 magnifier.show(found)
 if(found&&!clues[0]){checkLips();return}
 if(found){
  say('Orbit','A delay is a clue. We still need to check the source.','delay')
  actions(button('Replay ending',()=>{magnifier.reset();play('viral',timing.viral.launch)},'alt'),forward())
  return
 }
 const markers=[['Window',85,21],['Mouth',51,56],['Collar',35,83]]
 for(const [name,x,y] of markers){
  const b=button('',()=>inspect(name),'spot','',name)
  b.style.cssText='left:'+x+'%;top:'+y+'%';$('spots').append(b)
 }
 say('Billy',firstVisit?'Let’s investigate. Play the clip, then tap a gold marker.':'Look closely, detective. Do the words match her lips?',firstVisit?'hello':'watch')
 firstVisit=false
 actions(button('Play clip',()=>{play('viral',0,timing.viral.duration,()=>{if(!found)say('Billy','Look closely, detective. Do the words match her lips?','watch')});say('Orbit','Which marker helps you check the timing of her speech?')},'main','play'))
}
function inspect(name){
 if(name!=='Mouth'){
  if(running)pause()
  say('Orbit',name==='Window'?'The window shows the cabin. Which part of her face moves as she speaks?':'Her collar looks steady. Look a little higher for a clue about speech.')
  return
 }
 found=true;checkpoint()
 $('spots').replaceChildren()
 magnifier.show(true);$('slice').hidden=false
 checkLips()
}
function checkLips(){
 const t=timing.viral
 say('Orbit','Are her lips moving on “canceled”? Drag the lens to check.')
 actions(button('Still moving',()=>{say('Billy','Watch again. “Canceled” lights up after her mouth closes.');magnifier.reset();play('viral',t.launch)},'alt'),
 button('Already still',()=>{collect(0);pause();video()},'main'))
 play('viral',t.launch,t.duration,()=>{if(!clues[0])narrator('slow','Orbit')})
}
function audioTool(){
 const t=timing.viral
 $('mixer').innerHTML='<div class="recordHead">Viral audio <span>Timed transcript</span></div><div class="audioWave"></div><p class="transcript">Tap a segment to hear it.</p>'
 const split=Math.round(t.launch/t.duration*t.peaks.length)
 const track=$('mixer').querySelector('.audioWave')
 for(let part=0;part<2;part++){
  const b=button(path(part?t.peaks.slice(split):t.peaks.slice(0,split)),()=>part?ending():introAudio(),'','',part?'Second segment':'First segment')
  b.style.flex=part?'4':'5';track.append(b)
 }
 if(clues[1]){audioDone();return}
 if(restoring&&segment!==null){if(segment)ending();else introAudio();return}
 say('Orbit','Tap the waveform to find the launch decision.','wave')
 actions(button('Play both segments',()=>play(),'main','play'))
}
function transcript(s){document.querySelector('.transcript').textContent=s}
function introAudio(){
 segment=0;checkpoint()
 play('viral',0,timing.viral.launch-.01)
 transcript('“This is Nova, reporting from orbit.”')
 if(!clues[1]){
  say('Billy','That tells us who’s speaking. Try the other segment for the launch decision.')
  actions(button('Play second segment',ending,'main','play'))
 }
}
function ending(){
 segment=1;checkpoint()
 play('viral',timing.viral.launch)
 transcript('“Launch canceled.”')
 if(clues[1])return
 say('Billy','What does the viral clip claim happened to the launch?')
 actions(button('Confirmed',()=>{say('Orbit','Read the last word again. What does the viral post claim?');play('viral',timing.viral.launch)},'alt'),
 button('Canceled',()=>{collect(1);pause();audioDone()},'main'))
}
function audioDone(){
 transcript('“Launch canceled.”')
 say('Billy',clues.every(Boolean)?'All three clues are in. What changed?':clues[0]?'Good catch. Now let’s find the original.':'That’s the claim. Do the words match her lips?',clues.every(Boolean)?'verdict':clues[0]?'catch':'watch')
 actions(forward())
}
function archive(){
 $('archive').innerHTML='<div class="recordHead">Source files '+icon('source')+'</div>'
 files.forEach(([name,desc],j)=>{
  const b=button(icon(j===1?'video':'source')+'<span>'+name+'<small>'+desc+'</small></span>',()=>choose(j),'file'+(j===selected?' chosen':''))
  $('archive').append(b)
 })
 say('Orbit','Which file came straight from the mission team?','file')
 if(selected!==null)choose(selected)
 else actions(button('Review clues',notebook,'main','clip'))
}
function choose(j){
 selected=j
 document.querySelectorAll('.file').forEach((b,i)=>b.classList.toggle('chosen',j===i))
 if(j!==1){
  checkpoint()
  say('Billy',j===0?'Look for the team that recorded the launch.':'Look for the earliest file from Mission Control.')
  actions(button('Review clues',notebook,'main','clip'))
  return
 }
 deck.ping();locked=true;checkpoint()
 say('Orbit','This file came first. Compare it with the post.','compare')
 actions(button('Compare recordings',compare,'main','compare'))
}
function compare(){
 if(!locked){showTool(2);return}
 screen('compare')
 deck.load('original-slow');makePair('pair');compareHelp();checkpoint()
}
function makePair(target){
 const pair=$(target)
 pair.replaceChildren()
 for(const [j,key] of ['viral','original'].entries()){
  const official=j===1
  const title=official?'Original':'Viral clip'
  const b=button('<span class="pairName">'+title+(official?icon('verified'):'')+'</span><span class="thumb"><canvas width="416" height="232"></canvas><span class="soundIcon">'+icon('play')+'</span></span><span class="mini">'+path(timing[key].peaks)+'</span><strong></strong>',()=>playRecord(j),'record'+(official?' official':''))
  b.dataset.track=key
  pair.append(b)
 }
 captions()
}
function captions(){
 for(const b of document.querySelectorAll('.record')){
  const j=b.dataset.track==='viral'?0:1
  b.querySelector('strong').textContent=heard[j]?(j?'Launch confirmed.':'Launch canceled.'):'Tap to play'
 }
}
function playRecord(j){
 const key=j?'original':'viral'
 if(running&&id===key){pause();if(step==='compare')compareHelp();return}
 play(key,0,timing[key].duration,()=>markHeard(j))
 if(step==='compare'){
  actions(button('Stop playback',()=>{pause();compareHelp()},'main','pause'))
  say(j?'Mission archive':'Viral clip','This is Nova, reporting from orbit.')
 }
}
function markHeard(j){
 heard[j]=true;captions()
 if(step!=='compare')return
 if(heard.every(Boolean))collect(2)
 else checkpoint()
 compareHelp()
}
// Only after the complete comparison. Replays never award clues or change progress.
function compareEndings(){
 if(step!=='compare'||!heard.every(Boolean))return
 actions(button('Stop playback',()=>{pause();compareHelp(true)},'main','pause'))
 say('Viral clip','Check the last word.')
 play('viral',timing.viral.launch,timing.viral.end+.14,()=>{
  say('Mission archive','Check what changed.')
  play('original',timing.original.launch,timing.original.end+.14,()=>compareHelp(true))
 })
}
function compareHelp(quiet=false){
 if(!heard.every(Boolean)){
  say('Billy',heard.some(Boolean)?'Play the other recording. Does the last word change?':'Play both clips to the end. Watch the word after “launch.”')
  const next=heard[0]?1:0
  actions(button('Play '+(next?'original':'viral clip'),()=>playRecord(next),'main','play'))
 }else{
  const complete=clues.every(Boolean)
  say('Billy',complete?'Same pictures, different messages. What’s your verdict?':'The original says “confirmed.” Finish checking the other clues.',quiet?'':complete?'verdict':'watch')
  actions(button('',()=>{screen('lab');showTool(0)},'square','clip','Review evidence'),
    button('Replay endings',compareEndings,'alt compare-endings'),
    complete?button('Give verdict',verdict,'main','verified'):forward())
 }
}
function verdict(){
 const s=sheet('Your verdict')
 s.insertAdjacentHTML('beforeend','<p>What happened to Nova’s message in the viral clip?</p>')
 verdicts.forEach(([name,why],j)=>s.append(button(name,()=>{
    if(solve(clues,heard,j)){
      dismiss();solveCase()
    }else{
      $('feedback').textContent=why
      s.querySelectorAll('.answer')[j].style.borderColor='#ffbf53'
    }
 },'alt answer')))
 s.insertAdjacentHTML('beforeend','<p id="feedback" role="status"></p>')
}
function solveCase(){
 if(step==='solved')return
 const run=read(2)
 if(run.active&&run.starts===attempt)finish(2,attempt)
 screen('solved');makePair('result')
 say('Billy','Case solved! You caught the audio swap by checking the source.','solved',1250)
 actions(link('Back to lab','../'),button('Badge card',()=>import('../achievement.mjs?v=newslab3').then(m=>m.openCard(2)).catch(()=>notify('Card unavailable')),'alt','share'),button('',lesson,'square','clip','Case notes and share'))
 $('solved').querySelector('h2').focus({preventScroll:true})
 if(!reduced.matches){
   for(let i=0;i<30;i++){
    const f=document.createElement('i')
    f.style.cssText='position:absolute;pointer-events:none;border-radius:30%;width:5px;height:8px;z-index:3;background:'+(i%2?'#ffc62a':'#54fff0')+';top:64%;left:50%'
    $('solved').append(f)
    const x=(Math.random()-.5)*$('game').clientWidth*.95
    const anim=f.animate([{opacity:0},{opacity:1,offset:.2},{transform:'translate('+x+'px,-'+(80+Math.random()*300)+'px) rotate(450deg)',opacity:0}],{duration:1200+Math.random()*750,delay:i*14,easing:'ease-out',fill:'both'})
    anim.onfinish=()=>f.remove()
   }
 }
}
async function share(){
 const text='🔎 I cracked The Deepfake Detective in Billy’s AI News Lab. 3/3 clues! Could you spot the change in the launch clip?'
 try{
   if(navigator.share){await navigator.share({text});fire(2,'share');return}
   await navigator.clipboard.writeText(text);$('feedback').textContent='Result copied.'
 }catch(e){if(e.name!=='AbortError')$('feedback').textContent=text}
}
function lesson(){
 const s=sheet('Deepfake Detective')
 deck.speak('share','Billy')
 s.insertAdjacentHTML('beforeend','<p>3/3 clues · Case solved</p><p>A deepfake uses AI to imitate someone’s voice or appearance. Even a convincing clip can mislead.</p><p>In this fictional case, the two recordings show that the sound changed. They can’t tell us which tool made the edit.</p><p>Before sharing, find the earliest trusted recording and compare it in context.</p><p id="feedback" role="status"></p>')
 s.append(button('Share result',share,'main','share'),link('Episode 3 · AI Agent Gone Rogue','../agent/','alt'),link('Episode 1 · The $20 AI Challenge','../challenge/','alt'),button('Replay case',()=>{dismiss();open()},'alt','again'),button('Close notes',dismiss,'alt'))
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){pause();if(step==='compare')compareHelp();deck.ctx?.suspend().catch(()=>{})}
 else {deck.ctx?.resume().catch(()=>{});if(step==='lab'||step==='compare')deck.ambient('lab')}
})
// iOS can return a frozen page from the back/forward cache.
window.addEventListener('pageshow',event=>{
 if(!event.persisted)return
 if($('sheet').open)dismiss()
 home()
})
home()
