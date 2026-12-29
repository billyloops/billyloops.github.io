import { setFamilyPick } from '../../assets/family-picks.js?v=pickstats1';
import {noteChallenge} from '../challenge-stats.js?v=pickstats1'
import {connect} from './bridge.js';
import {titles,stages,intro,conditions,recovery} from './hazards.mjs';
import {setupMusic} from './music.js';
import {encode,decode,fromGuided} from './links.mjs';
import {configureTracking,share} from './sharing.js';
import {studio,modify,toolbox,tip,record,showStats,save} from './studio.js';
import {clean,layout,profile,jumpResult,rewards,exportGame,labels} from './maker.mjs';
import {drawSlice} from './courier.js';
import {setupCity} from './city.js';
import {course, canJump, score, makePrompt} from './rules.mjs';

const $ = selector=>document.querySelector(selector);
const draw=setupCity($('#city'));
const steps=[...document.querySelectorAll('#steps li')];
const controls=$('#controls'), surface=$('#surface'), how=$('#how'), promptDialog=$('#prompt-dialog');
const params=new URLSearchParams(location.search);
const stage=!params.has('run')&&/^[1-4]$/.test(params.get('stage'))?Number(params.get('stage')):0;
const shared=stage?clean(stages[stage]):params.has('run')?decode(params.get('run')):null;
const music=setupMusic($('#music'),say);
const chooser=$('#chooser');
const stars='billy.rooftop.stars.';
const didWin=i=>{try{return localStorage.getItem(stars+i)==='yes';}catch{return false;}};
$('#routes').onclick=()=>{
 $('#sky-list').innerHTML=stages.map((d,i)=>!d?'':'<a href="?stage='+i+'" '+(i===stage?'aria-current="page"':'')+'><span class="sky-art scene-'+d.world+'">'+icon(['','jump','robot','orbit','bolt'][i])+'</span><span><b>'+titles[i]+'</b><small>'+['','Moving rooftops','Dodge the drones','Shifting winds','All three · Turbo'][i]+'</small></span>'+(didWin(i)?'<span class="earned" aria-label="Delivered">★</span>':'<i>›</i>')+'</a>').join('');
 chooser.showModal();
};

const incoming=!params.has('run')&&params.get('mode')==='creator'?decode(params.get('build')):null;
const creator=!!shared||params.has('run')||params.get('mode')==='creator'||location.hash==='#creator';
import {missions,award,checklist,checks,storageNote} from '../missions.js';
const missionPizza=creator&&!shared&&!incoming&&params.get('challenge')==='pizza';
const track=configureTracking(stage?'sky':shared?'shared':creator?'creator':'guided');
const shareButton=buttonText=>'<button class="link share" data-do="share">'+icon('share')+buttonText+'</button>';
const myGame='<a class="link" href="../studio.html#creations">My Creations</a>';
let attempts=0,misses=0;

const statsDialog=$('#records');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const faces={wave:'friendly-wave', think:'curious', yay:'excited'};
const icon=name=>'<svg aria-hidden="true"><use href="#i-'+name+'"/></svg>';
const button=(action,label,symbol,style='primary')=>'<button class="'+style+'" data-do="'+action+'">'+icon(symbol)+label+'</button>';
const field=(key,label,values,unit)=>'<label class="field"><select id="'+key+'" aria-label="'+label+'">'+
 values.map(v=>'<option value="'+v+'" '+(s[key]===v?'selected':'')+'>'+v+' '+unit+'</option>').join('')+'</select><span>'+s[key]+' '+unit+icon('drop')+'</span></label>';
const card=(title,body,remix=false)=>'<div class="editor"><div class="cap">'+icon('code')+title+
 (remix?button('remix','Remix','remix','link'):'')+'</div><div class="sentence">'+body+'</div></div>';
const options=(title,actions)=>'<h2>'+title+'</h2><div class="choices">'+
 actions.map(([id,text])=>'<button data-do="'+id+'"><i></i>'+text+'</button>').join('')+'</div>';
const outcome=(title,value)=>'<div class="outcome"><span>'+title+'</span><b>'+value+'</b></div>';
const state=()=>({count:3,points:100,bonus:50,phase:'create',assisted:reduced});
let s=state(), clock=0, last=0, audio=null, enabled=false, frame=0;
document.querySelectorAll('.slice').forEach(el=>drawSlice(el.getContext('2d'),0,0));
for(const face of Object.values(faces))new Image().src='./assets/character/'+face+'.webp';

function sound(effect){
 if(!audio||!enabled)return;
 const now=audio.currentTime, osc=audio.createOscillator(), gain=audio.createGain();
 const [start,end,duration]={
   tap:[430,660,.055], jump:[240,875,.17], miss:[190,80,.17],
   drop:[440,100,.34], turbo:[130,730,.24]
 }[effect];
 osc.type='triangle';osc.frequency.setValueAtTime(start,now);
 osc.frequency.exponentialRampToValueAtTime(end,now+duration);
 gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.11,now+.008);
 gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
 osc.connect(gain).connect(audio.destination);osc.start(now);osc.stop(now+duration+.02);
}
$('#sound').onclick=()=>{
 try {
   if(!audio)audio=new (window.AudioContext||window.webkitAudioContext)();
   if(audio.state==='suspended')audio.resume();
   enabled=!enabled;try{localStorage.setItem('star.effects',enabled?'on':'off')}catch{}music.effects(enabled);$('#sound').setAttribute('aria-pressed',enabled);
   $('#sound').innerHTML=icon(enabled?'on':'off');sound('tap');
 }catch{ say('Sound effects are unavailable in this browser.'); }
};
try{enabled=localStorage.getItem('star.effects')!=='off'}catch{enabled=true}
$('#sound').setAttribute('aria-pressed',enabled);$('#sound').innerHTML=icon(enabled?'on':'off');
function say(text){$('#announce').textContent=text;}
function guide(face,words) {
 const img=$('#billy');
 if(img.dataset.face!==face){img.dataset.face=face;img.src='./assets/character/'+faces[face]+'.webp';}
 $('#words').textContent=words;
 say(words);
}
function step(n){
 steps.forEach((el,i)=>{
   if(i===n-1)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');
   el.classList.toggle('done',i<n-1||s.phase==='won');
   el.innerHTML='<span>'+(el.classList.contains('done')?icon('check'):i+1)+'</span>'+['Create','Play','Upgrade','Debug','Fix'][i];
 });
}
function hud(){
 $('#score').textContent=s.score;
 $('#delivered').textContent=Number(s.delivered);
 $('.speed').hidden=!s.turbo;
 const caption=s.complete?(s.delivered?'Pizza delivered. ':'Pizza dropped. ')+s.score+' points.':
   'Pizza robot on roof '+(s.roof+1)+' of '+s.count+'. '+(s.cargo?'Carrying pizza.':'Pizza dropped.');
 $('#city').setAttribute('aria-label',creator?labels.world[s.design.world]+'. '+(s.design.hazard?titles[s.design.hazard]+'. ':'')+caption+(s.physics.blocked?' Gate blocks the path.':''):caption);
 draw(s,reduced?0:clock);
}
function banner(label,good=true){
 const result=$('#result');
 result.textContent=label;
 result.hidden=!label;
 result.classList.toggle('warn',!good);
}
function sky(){
 const d=s.design;
 s.air=d?.hazard&&!s.complete?conditions(d,s.physics.window,s.weather,s.pos,s.phase==='run'&&assistOn()):null;
}
function clearRoute(){
 Object.assign(s,{roofs:creator?layout(s.design):course(s.count),roof:0,flight:null,complete:false,delivered:false,score:0,cargo:true,
   retryPending:false,weather:0,burst:0,misses:0,pos:.5,meter:0,turbo:false});
 sky();banner('');hud();
}
const syncStudio=connect(()=>s.design,d=>{
 studio.game=d;save();build('typed');
 if(!missionPizza&&!s.physics.blocked)guide('think',intro[d.hazard]||'That gives you '+(d.roofs+2)+' jumps. Follow the dotted path to the flag.');
});
function panel(html,focus=true){
 syncStudio(s);
 const active=controls.contains(document.activeElement)||document.activeElement===surface;
 controls.innerHTML=html;
 $('#routes').hidden=['run','check','upgrade','debug','fix'].includes(s.phase);
 $('#stage-name').textContent=stage?'Route '+stage+'/4':s.design?.hazard?titles[s.design.hazard]:'4 routes';
 surface.hidden=s.phase!=='run';
 $('.panel').classList.toggle('playing',s.phase==='run');
 if(focus&&active)controls.querySelector('button.primary,button')?.focus({preventScroll:true});
}
const studioLink='<a class="link studio-link" href="?mode=creator">'+icon('wand')+'Open Creator Mode</a>';
function editor(){
 panel(card('Your prompt','Send a pizza bot across '+field('count','Number of rooftops',[3,4,5],'rooftops')+
  '. Award '+field('points','Points for delivery',[50,100,200],'points')+' per delivery.',true)+button('start','Build &amp; play','game')+studioLink,false);
 prepareTransfer();
}
function prepareTransfer(){
 const link=controls.querySelector('.studio-link');
 link.href='?mode=creator&build='+encode(fromGuided(s));
 link.onclick=()=>{track('to_creator');};
}
function create(){
 s.phase='create';clearRoute();step(1);
 guide('wave','Let’s build a game! Tap the purple words to tweak your AI prompt.');
 editor();
}
function upgrade(){
 s.phase='upgrade';step(3);
 guide('yay','Pizza delivered! You earned '+s.points+' points. Let’s add turbo and see what the bot does.');
 panel(card('Add to your prompt','Add turbo. Give '+field('bonus','Speed bonus',[25,50,100],'bonus points')+
  ' for reaching the flag fast.')+button('boost','Test turbo','bolt'));
}
function debug(){
 s.phase='debug';step(4);
 guide('think','The pizza fell, but the bot got '+s.bonus+' points! What did we forget to tell it?');
 panel(options('What’s missing from the bonus rule?',[
  ['wrong','The bot needs to jump even faster.'],['spot','It has to deliver the pizza, too.']
 ]));
}
function fix(){
 s.phase='fix';step(5);
 guide('wave','Exactly. We asked for speed and forgot the pizza. Finish the prompt to fix the rule.');
 panel(options('Give the speed bonus only if…',[
  ['slow','The bot delivers at any speed.'],['almost','The bot gets to the flag fast.'],
  ['correct','The bot arrives fast with the pizza.']
 ]));
}
function challenge(){
 const d=shared;
 Object.assign(s,{phase:'invited',design:d,physics:profile(d),count:d.roofs+3});
 $('.view').className='view scene-'+d.world;clearRoute();
 guide('wave',intro[d.hazard]||'Can you get this pizza to the flag without missing a jump? You can remix the course, too.');
 const card='<div class="race-card"><div class="eyebrow">'+(stage?'ROUTE 0'+stage+' / 04 · ':'')+(d.hazard?labels.world[d.world].toUpperCase():'DELIVERY CHALLENGE')+'</div><h2>'+(d.hazard?titles[d.hazard]:labels.world[d.world])+'<span>'+rewards(d).total+' pts</span></h2>'+
 '<div class="stats">'+outcome('Roofs',s.count)+outcome('Speed',labels.speed[d.speed])+outcome('Ability',labels.power[d.power])+'</div></div>';
 panel(card+button('try','Play challenge','game')+'<div class="race-links">'+button('fork','Remix course','wand','link')+myGame+'</div>');
 $('#mix').hidden=true;$('#studio-links').hidden=true;
}
function build(key='welcome',focus=''){
 const d=studio.game;
 Object.assign(s,{phase:'design',design:d,physics:profile(d),count:3+d.roofs});
 $('.view').className='view scene-'+d.world;
 $('#mix').hidden=false;$('#studio-links').hidden=false;
 clearRoute();
 $('#editor-share').hidden=s.physics.blocked;
 guide(s.physics.blocked?'think':key==='tune'?'yay':'wave',tip(key));
 panel(toolbox()+'<div class="actions">'+button('try','Play my game','play')+button('prompt','Prompt','code','export')+'</div>'+
   (s.physics.blocked?button('repair','Tune jump','wand','link tune'):''),false);
 if(key==='welcome')guide('wave','Try “Cross 5 rooftops at sunset with drones.” Watch the skyline change!');
 if(key==='transfer')guide('yay',intro[d.hazard]||'Your '+s.count+' roofs and scoring rules are here. Change one thing and try it again!');
 if(missionPizza){
  const el=$('#pizzaRules');el.hidden=false;
  const ready=checklist(el,'pizza',d);
  controls.querySelector('[data-do="try"]').disabled=!ready||s.physics.blocked;
  guide('think',s.physics.blocked?'Tap Tune jump to clear the gate.':ready?'All three rules match. Deliver the pizza to earn Turbo Courier!':missions.pizza.hint);
  controls.insertAdjacentHTML('beforeend','<a class="questLink" href="../#challenges">View challenges ›</a>');
 }
 if(focus)controls.querySelector(focus)?.focus({preventScroll:true});
}
function playCustom(){
 s.studioStarted=false;
 if(missionPizza&&(!checks('pizza',s.design).every(x=>x[1])||s.physics.blocked))return;
 misses=0;
 track('start');
 if(shared){
   if(attempts++)track('replay');
 }else{
   const event=record('play');
   if(event==='replays')track('replay');
   else track('create');
 }
 $('#mix').hidden=true;$('#studio-links').hidden=true;
 startRun('custom');
 if(s.physics.blocked)guide('think','This path hits the gate. Test it or tap Tune jump to adjust your arc.');
}
function completeCustom(){
 const result=rewards(s.design,s.delivered);
 s.score=result.total;s.phase='result';s.complete=true;s.air=null;
 if(stage)try{localStorage.setItem(stars+stage,'yes');}catch{}
 hud();if(!shared)record('finished');track('complete');
 banner('Delivered!  +'+s.score+' pts');
 if(shared&&!misses)track('perfect');
 const summary=misses===0?'Perfect run!':misses===1?'Just one missed jump.':misses+' missed jumps.';
 guide('yay',stage?summary+(stage===4?' All three hazards cleared! Try remixing the route.':' Pizza delivered! Ready for '+titles[stage+1]+'?'):shared?summary+' Try a new version with your own rules.':summary+' Share this exact course or copy the prompt to build it with AI.');
 $('#studio-links').hidden=true;
 panel('<div class="stats">'+outcome('Delivery','+'+result.delivery)+outcome('Gates','+'+result.gates)+outcome('Speed','+'+result.speed)+'</div>'+
   (stage&&stage<4?'<a class="primary studio-link" href="?stage='+(stage+1)+'">'+icon('flag')+'Next · '+titles[stage+1]+'</a>':'')+
   '<div class="actions">'+button('share','Share course','share')+button('prompt','Prompt','code','export')+'</div><div class="play-take">'+
   (shared?button('fork','Remix course','wand','link'):button('edit','Edit game','wand','link'))+button('try','Play again','play','link')+'</div>');
 if(missionPizza){
  const ok=award('pizza',s.design,{won:s.complete,delivered:s.delivered,roof:s.roof});
  if(ok)noteChallenge('pizza','finish');
  guide(ok?'yay':'think',ok?missions.pizza.learn:'Reach the flag with your pizza to earn the badge.');
  controls.insertAdjacentHTML('afterbegin','<a class="questLink" href="../#challenges">'+(ok?'★ Turbo Courier earned! View badges ›':'View challenges ›')+'</a>');
 }
 setFamilyPick(controls, 'pizza');
}
function startRun(kind){
 if(enabled&&!audio){try{audio=new (window.AudioContext||window.webkitAudioContext)()}catch{}}
 if(enabled&&audio?.state==='suspended')audio.resume().catch(()=>{});
 music.effects(enabled);music.begin();
 clearRoute();s.kind=kind;s.phase='run';s.turbo=creator?s.design.speed===2:kind!=='base';if(!creator)step(kind==='base'?2:kind==='turbo'?3:5);
 const heading=creator?'Reach the flag! ':kind==='base'?'Get to the flag. ':kind==='turbo'?'Watch the box! ':'Box secured! ';
 guide('wave',!s.assisted&&s.air?intro[s.design.hazard]:heading+(s.assisted?'Tap Jump once for each gap.':'Tap Jump when the marker hits green.'));
 panel('<div class="meter-title"><b id="hint"></b><span id="distance"></span></div>'+
  '<div class="track" aria-hidden="true"><div id="zone"></div><i id="marker"></i></div>'+
  '<div id="lastJump" hidden role="status"><span></span><div aria-hidden="true"><i></i><b></b></div></div>'+
  button('jump','Jump','jump')+'<div class="under">'+button('assist','Jump assist','check','link')+
  (creator?(shared?button('fork','Remix course','wand','link'):button('edit','Edit game','wand','link')):'<span class="key"><kbd>Space</kbd> to jump</span>')+'</div>'+
  (s.physics?.blocked?button('repair','Tune jump','wand','link tune'):''));
 if(creator)$('.track').style.setProperty('--edge',(50-s.physics.window)+'%');
 surface.hidden=false;
 controls.querySelector('[data-do="assist"]').setAttribute('aria-pressed',s.assisted);
 ready();hud();sound(s.turbo?'turbo':'tap');
 if(missionPizza)noteChallenge('pizza','view');
 if(innerWidth<850)requestAnimationFrame(()=>document.querySelector("#scene").scrollIntoView({block:"start"}));
 if(!reduced)$('#scene').animate([{filter:'brightness(1)'},{filter:'brightness(1.35)'},{filter:'brightness(1)'}],{duration:300});
}
function assistOn(){return s.assisted||s.misses>=2;}
function timing(){
 const on=assistOn();
 s.pos=on?.5:1-Math.abs(1-((s.meter+.5)%2));
 sky();
 if(s.air){
   const a=s.air;
   $('#zone').style.left=on?'0':(a.center-a.radius)*100+'%';
   $('#zone').style.right=on?'0':(1-a.center-a.radius)*100+'%';
   if(on)s.pos=a.center;
   const hint=on?'Assist on · Tap anytime':a.safe?'Clear · Jump now!':a.failure==='drone'?'Wait for the drone':a.failure==='wind'?'Watch the wind':'Wait for the lift';
   if($('#hint').textContent!==hint)$('#hint').textContent=hint;
 }
 $('#marker').style.left=(s.pos*100)+'%';
}
function ready(){
 s.meter=s.air?-.5:0;
 $('.track').classList.toggle('easy',assistOn());
 $('#distance').textContent='Jump '+(s.roof+1)+' of '+(s.count-1);
 $('#hint').textContent=assistOn()?'Assist on · Tap anytime':s.misses?'Try again · Aim for green':'Aim for green';
 $('[data-do="jump"]').setAttribute('aria-disabled','false');
 timing();
}
// A press is graded at contact, even when the player releases a little later.
let press=null;
document.addEventListener('pointerdown',e=>{
 if(!e.isPrimary)return;
 const target=e.target.closest('#surface,[data-do="jump"]');
 press=target?{target,pos:s.pos,air:s.air,airborne:!!s.flight}:null;
});
document.addEventListener('pointercancel',()=>{press=null;});
function jump(e){
 if(s.phase!=='run'||s.flight||document.querySelector('dialog[open]')||document.hidden)return;
 const touch=e?.detail>0&&press&&press.target.contains(e.target)?press:null;
 press=null;
 if(touch?.airborne)return;
 if(missionPizza&&!s.studioStarted){s.studioStarted=true;noteChallenge('pizza','start');}
 if(s.retryPending){track('retry');s.retryPending=false;}
 const pos=touch?.pos??s.pos;
 if(touch?.air){
   s.air=touch.air;
   if(!assistOn()){
     $('#zone').style.left=(s.air.center-s.air.radius)*100+'%';
     $('#zone').style.right=(1-s.air.center-s.air.radius)*100+'%';
   }
 }
 const fail=s.air?.failure;
 const outcome=creator?(fail||jumpResult(s.design,pos,assistOn()||!!s.air)):null;
 const ok=creator?outcome==='land':canJump(pos,s.misses,s.assisted);
 if(touch&&!assistOn())$('#marker').style.left=touch.pos*100+'%';
 if(creator)$('.view').classList.add('in-flight');
 // Freeze the actual takeoff window. The live meter may move with the wind.
 const receipt=$('#lastJump')
 receipt.hidden=true
 s.takeoff={pos,center:s.air?.center??.5,radius:s.air?.radius??(creator?s.physics.window/100:.26)}
 s.flight={f:0,ok,fail,hit:outcome==='gate'};sound(ok?'jump':'miss');
 $('#hint').textContent=ok?'In the air…':s.flight.hit?'Gate ahead…':fail==='wind'?'Blown back…':fail==='drone'?'Drone ahead…':fail==='lift'?'Lift missed…':'Short jump…';
 $('[data-do="jump"]').setAttribute('aria-disabled','true');
}
function land(){
 if(creator)$('.view').classList.remove('in-flight');
 const {ok,hit,fail}=s.flight;s.flight=null;
 if(!ok)s.retryPending=true;
 if(hit){
   guide('think','The bot hit the gate! Tap Tune jump or edit the physics to lift the path.');
   ready();$('#hint').textContent='Gate blocked';return;
 }
 if(s.kind==='recheck'){finish();return;}
 if(!ok){
   misses++;s.misses++;
   const {pos,center,radius}=s.takeoff
   const receipt=$('#lastJump')
   receipt.hidden=false
   receipt.querySelector('span').textContent='Last jump · '+(pos<center?'left':'right')+' of the target'
   const target=receipt.querySelector('i')
   target.style.left=(center-radius)*100+'%'
   target.style.width=radius*200+'%'
   receipt.querySelector('b').style.left=pos*100+'%'
   guide('think',s.misses>=2?'I’ll steady the next jump. Tap when you’re ready!':recovery[fail]||'A bit short! Tap when the white marker crosses the green stripes.');
   ready();return;
 }
 s.roof++;s.misses=0;
 if(s.roof===s.count-1){finish();return;}
 guide('wave',s.air&&!s.assisted?['','Nice landing! Watch the next lift for a green light.','Clear! Wait for the next drone to rise.','Good catch! Watch which way the wind blows next.','Keep going! Watch for green as the wind shifts.'][s.design.hazard]:s.roof===s.count-2?(s.turbo?'Last gap. Keep your eye on that pizza!':'One more jump to the flag!'):'Nice landing! Keep going to reach the flag.');
 ready();hud();
}
function finish(){
 s.complete=true;s.roof=s.count-1;s.delivered=s.cargo;
 music.finish(s.delivered);
 if(creator){if(!reduced)s.burst=1;completeCustom();return;}
 s.score=score({...s,fast:s.turbo,fixed:s.kind==='recheck'||s.kind==='final'});
 if(s.delivered&&!reduced)s.burst=1;
 hud();
 if(s.kind==='base'){
   banner('Delivered!  +'+s.score+' pts');upgrade();
 }else if(s.kind==='turbo'){
   banner('Pizza dropped!  +'+s.score+' pts',false);debug();
 }else if(s.kind==='recheck'){
   const fixed=s.score;
   s.phase='verified';banner('Pizza dropped  ·  '+fixed+' pts');sound('tap');
   guide('yay','You fixed it! Same drop, zero points. I strapped the box down for one last delivery.');
   panel('<div class="stats">'+outcome('Dropped before','+'+s.oldScore+' pts')+outcome('Dropped now',fixed+' pts')+
    '</div>'+button('final','Play final run','play'));
 }else{
   s.phase='won';track('complete');step(5);banner('Delivered!  +'+s.score+' pts');
   guide('yay','You fixed the bonus! Take these roofs and rules into Creator Mode to make your own game.');
   panel('<div class="stats">'+outcome('Delivery','+'+s.points)+outcome('Speed','+'+s.bonus)+outcome('Total',s.score+' pts')+
    '</div><a class="primary studio-link" href="?mode=creator">'+icon('wand')+'Remix in Creator Mode</a>'+
    '<div class="race-links">'+button('prompt','Get my game prompt','code','link')+shareButton('Share course')+'</div><div class="replay">'+button('final','Play again','play','link')+button('restart','New game','reset','link')+'</div>');
   prepareTransfer();
   setFamilyPick(controls, 'pizza');
 }
}
function recheck(){
 // Replay the known failing jump with the new condition and the same cargo loss.
 s.oldScore=s.score;clearRoute();
 Object.assign(s,{phase:'check',kind:'recheck',turbo:true,roof:s.count-2,flight:{f:0,ok:true}});
 guide('think','Let’s replay the exact same drop with your new rule. Watch the score.');
 panel('<div class="testing">'+icon('test')+'Retesting the dropped pizza…</div>');
 hud();
}
function setAssist(value){
 s.assisted=value;$('#timing').checked=s.assisted;
 if(s.phase!=='run')return;
 $('[data-do="assist"]').setAttribute('aria-pressed',s.assisted);
 if(!s.flight){ready();hud();}
 guide('wave',assistOn()?'Jump assist is on. Tap Jump whenever you’re ready!':'Tap Jump when the marker hits green.');
}
function reset(){
 music.stop();
 press=null;
 if(shared){challenge();return;}
 if(creator){studio.tab='world';modify('reset');build('reset');return;}
 const assisted=s.assisted;
 s=state();s.assisted=assisted;create();window.scrollTo(0,0);
}
controls.addEventListener('change',e=>{
 const input=e.target;
 if(input.tagName!=='SELECT')return;
 const key=input.id;
 s[key]=Number(input.value);
 input.nextElementSibling.innerHTML=input.selectedOptions[0].text+icon('drop');
 if(!creator&&s.phase==='create')prepareTransfer();
 if(key==='count'){clearRoute();say(s.count+' rooftops, '+(s.count-1)+' jumps.');}
 sound('tap');
});
controls.addEventListener('click',e=>{
 const btn=e.target.closest('button');
 if(!btn)return;
 if(creator&&(btn.dataset.tool||btn.dataset.set)){
   const {tool,set,value}=btn.dataset;
   if(tool)modify('tab',tool);else modify(set,Number(value));
   build(tool||set,tool?'[data-tool="'+tool+'"]':'[data-set="'+set+'"][data-value="'+value+'"]');
   sound('tap');return;
 }
 const action=btn.dataset.do;
 if(!action)return;
 if(['slow','almost','wrong','spot','correct'].includes(action)){
   if(s.retryPending)track('retry');
   s.retryPending=['wrong','slow','almost'].includes(action);
 }
 switch(action){
   case 'try':playCustom();break;
   case 'share':share(creator?s.design:fromGuided(s),track);break;
   case 'fork':track('remix');location.assign('?mode=creator&build='+encode(shared));break;
   case 'edit':music.stop();build(studio.tab,'[data-tool="'+studio.tab+'"]');break;
   case 'repair':
     music.stop();track('tune');modify('tune');studio.tab='motion';build('tune','[data-do="try"]');sound('tap');break;
   case 'remix':
    s.count=s.count===5?3:s.count+1;
    s.points=s.points===200?50:s.points*2;clearRoute();editor();sound('tap');
    $('[data-do="remix"]').focus({preventScroll:true});say(s.count+' rooftops, '+s.points+' points per delivery.');break;
   case 'start':track('start');startRun('base');break;
   case 'boost':startRun('turbo');break;
   case 'jump':jump(e);break;
   case 'assist':setAssist(!s.assisted);break;
   case 'slow':
     e.target.closest('button').classList.add('incorrect');sound('miss');
     guide('think','That would pay a speed bonus for a slow delivery. Can you keep both rules?');break;
   case 'wrong':case 'almost':
     e.target.closest('button').classList.add('incorrect');sound('miss');
     guide('think',action==='wrong'?'It was already fast enough. What should it be carrying at the finish?':'It already reached the flag in turbo mode. Would an empty-handed bot still get points?');break;
   case 'spot':sound('tap');fix();break;
   case 'correct':recheck();break;
   case 'final':if(s.phase==='won'){track('start');track('replay');}startRun('final');break;
   case 'prompt':
     $('#prompt-dialog textarea').value=creator?exportGame(s.design):makePrompt(s);$('#copy-msg').textContent='';promptDialog.showModal();break;
   case 'restart':reset();break;
 }
});
surface.onclick=jump;
window.addEventListener('keydown',e=>{
 if(e.code!=='Space'||s.phase!=='run'||document.querySelector('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.target.closest('button')&&!e.target.closest('[data-do="jump"],#surface'))return;
 e.preventDefault();if(!e.repeat)jump();
});
$('#timing').checked=s.assisted;
$('#timing').onchange=e=>setAssist(e.target.checked);
$('#help').onclick=()=>how.showModal();
$('#reset').onclick=()=>{how.close();reset();};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('#copy').onclick=async()=>{
 const text=$('#prompt-dialog textarea');
 try{await navigator.clipboard.writeText(text.value);if(creator&&!shared)record('copies');track('prompt_copy');$('#copy-msg').textContent='Copied! Your prompt is ready to paste.';}
 catch{
   text.focus();text.select();text.setSelectionRange(0,text.value.length);
   $('#copy-msg').textContent='Select the text above and choose Copy.';
 }
};
document.addEventListener('visibilitychange',()=>{last=0;});
function tick(ms){
 // Keep the timing meter fair even when animation frames are sparse.
 const elapsed=last?Math.max(0,(ms-last)/1000):0;
 const dt=Math.min(elapsed,.06);
 last=ms;
 if(!document.hidden&&!document.querySelector('dialog[open]')){
   clock+=dt;
   const flying=s.flight;
   if(flying){
     const duration=reduced?.23:creator?s.physics.duration:s.kind==='recheck'?1.14:s.turbo?.66:.88;
     flying.f=Math.min(1,flying.f+Math.min(elapsed,.4)/duration);
     if(s.cargo&&s.roof===s.count-2&&flying.ok&&flying.f>.26&&['turbo','recheck'].includes(s.kind)){
       s.cargo=false;sound('drop');
     }
     if(flying.f>=1)land();
   }else if(s.phase==='run'&&!assistOn()){
     s.weather+=dt;
     s.meter+=dt*(s.air?s.physics.meter*.72:creator?s.physics.meter:s.turbo?.95:.73);timing();
   }
   if(!reduced&&s.air&&!flying&&s.phase!=='run'){
     s.weather+=dt;s.pos=.5+.5*Math.sin(s.weather*2.8);sky();
   }
   s.burst=Math.max(0,s.burst-dt*.8);
   if(flying||((!reduced||(s.air&&s.phase==='run'&&!assistOn()))&&ms-frame>=1000/25)){draw(s,reduced?0:clock);frame=ms;}
 }
 requestAnimationFrame(tick);
}
if(creator){
 document.body.classList.add('maker');
 document.title='Creator Mode · Rooftop Pizza Run · Billy Loops';
 $('.series').innerHTML=icon('wand')+'AI Creator Studio';
 $('#steps').hidden=true;$('#lesson-help').hidden=true;$('#maker-help').hidden=false;
 $('#reset').lastChild.textContent='Reset design';
 $('#editor-share').onclick=()=>share(s.design,track);
 $('#mix').onclick=()=>{track('remix');modify('mix');build('mix');sound('tap');};
 $('#stats-btn').onclick=()=>{
   $('#numbers').innerHTML=showStats();
   $('#storage-info').textContent=studio.persistent?'These counts and your latest design stay in this browser. Clearing site data resets them.':'Storage is off. These counts last for this visit only.';
   statsDialog.showModal();
 };
 if(missionPizza){studio.challenge=true;studio.game=clean({});studio.tab='level';}
 if(!shared)save();
 $('#save-note').textContent=studio.persistent?'Your design saves in this browser. Counts stay on this device.':'Browser storage is unavailable. Your design lasts for this visit.';
 if(missionPizza){build();$('#save-note').textContent=storageNote()}else if(shared){
   $('.series').innerHTML=icon('flag')+'Challenge';
   $('#reset').lastChild.textContent='Restart challenge';
   $('#save-note').textContent='Opening a challenge leaves your own design untouched.';
   challenge();
 }else if(incoming){
   studio.game=incoming;studio.tab=incoming.hazard?'level':'score';studio.draft=true;
   $('#save-note').textContent='Your previous design stays saved until you change a setting.';
   build('transfer');
 }else{
   build();
   if(params.has('run')||params.has('build')){
     guide('think','That course link is incomplete or blocked. I loaded your own design instead.');
   }
 }
}else create();
requestAnimationFrame(tick);
