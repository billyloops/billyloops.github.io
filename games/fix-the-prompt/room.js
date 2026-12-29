import { setFamilyPick } from '../../assets/family-picks.js?v=pickstats1';
import {initEngagement} from '../../assets/engagement.js?v=stats34';
import { rounds, prompts, checkRemix, order } from './rounds.js?v=intro1';

const $=id=>document.getElementById(id);
const stats=initEngagement();
stats.watchGame('prompt', $('challenge'));
$('gameStats').onclick=$('privacy').onclick=()=>stats.open('arcade');
const log=action=>stats.track('arcade','prompt',action);
let started=false, pendingRetry=false, replayPending=false;
// Offer the same optional site-wide sharing decision before the first answer.
let answered=false;
function refreshConsent(){
  const {collector,setting,temporary}=stats.snapshot();
  $('contribute').hidden=answered || !collector || temporary || !['local','share'].includes(setting);
  $('contributeCheck').checked=setting==='share';
}
stats.onChange(refreshConsent);
$('contributeCheck').onchange=e=>stats.setMode(e.target.checked?'share':'local');
refreshConsent();
function attempt(){
  if(!started){
    started=true;answered=true;$('contribute').hidden=true;
    log('start');
    if(replayPending)log('replay');
    replayPending=false;
  }
  if(pendingRetry)log('retry');
  pendingRetry=false;
}
const icon = id => '<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const query = sel => [...document.querySelectorAll(sel)];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const small = matchMedia('(max-width: 839px)');
const photo = $('photo'), range = $('slide'), board = $('challenge');
const initial = {
  original: [$('right').getAttribute('src'), 'Original', $('right').alt],
  wild: [$('left').getAttribute('src'), 'AI edit', $('left').alt],
  cozy: ['cozy.webp','Cozy edit','The same room and gray sofa, with the window still on the right. Now it has pillows, a lamp, plants, a knit blanket and a rug.'],
  movie: ['movie.webp','Movie night','The same sofa, plant, rug, window, lamp and blanket in place, now lit by amber lamplight and soft blue evening light.']
};
let step=0, turn=0, solved=false, misses=new Set(), picks=[], sound=false, audio, copyTimer;
let scene='wild', previous='original', finished=false;
let activePrompt='movie';
const views=query('[data-view]');
const say=text=>{ $('announce').textContent=text; };
function effect(hz, length=.085) {
  if (!sound) return;
  try {
    const AC=window.AudioContext || window.webkitAudioContext;
    audio ||= new AC();
    if(audio.state==='suspended') audio.resume().catch(()=>{});
    const osc=audio.createOscillator(), gain=audio.createGain(), t=audio.currentTime;
    osc.type='sine'; osc.frequency.setValueAtTime(hz,t);
    osc.frequency.exponentialRampToValueAtTime(hz*1.32,t+length*.7);
    gain.gain.setValueAtTime(.001,t);
    gain.gain.exponentialRampToValueAtTime(.08,t+.009);
    gain.gain.exponentialRampToValueAtTime(.001,t+length);
    osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+length+.01);
  } catch { /* The game does not require audio. */ }
}
$('audio').onclick=()=>{
  sound=!sound;
  $('audio').setAttribute('aria-pressed',String(sound));
  $('audio').innerHTML=icon(sound?'sound':'quiet');
  effect(640);
};

function split(value, touched=true) {
  const n=Number(value);
  range.value=n;
  photo.style.setProperty('--split',n+'%');
  photo.classList.toggle('moved',touched);
  photo.classList.toggle('solo',n===100||n===0);
  $('new-tag').parentNode.hidden=n<33;
  $('ref-tag').hidden=n>69;
  range.setAttribute('aria-valuetext',n+'% '+initial[scene][1]+', '+(100-n)+'% '+initial[previous][1]);
  views.forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.view===(n===100||n===0?n:50))));
}
// Pointing is opt-in so dragging the existing comparison always stays predictable.
function targeting(on) {
  $('spotTargets').hidden=!on;
  range.disabled=on;
  if ($('markPhoto')) {
    $('markPhoto').setAttribute('aria-pressed',String(on));
    $('markPhoto').textContent=on?'Return to the slider':'Choose on the photo';
  }
}
for (const pin of query('[data-spot]')) pin.onclick=()=>{
  const answer=board.querySelector('[data-id="'+pin.dataset.spot+'"]');
  if (!answer || solved || step!==0) return;
  if(fullscreen.open) fullscreen.close();
  answer.click();
};
function showRoom(next,original,value) {
  targeting(false);
  scene=next; previous=original;
  for(const [side,id,tag,button] of [['left',scene,'new-tag',views[0]],['right',previous,'ref-tag',views[2]]]){
    const [file,name,alt]=initial[id];
    if($(side).getAttribute('src')!==file) $(side).src=file;
    $(side).alt=alt; $(tag).textContent=name; button.textContent=name;
  }
  photo.classList.toggle('found',step===0&&solved);
  split(value,false);
}
range.oninput=()=>split(range.value);
views.forEach(b=>b.onclick=()=>{targeting(false);split(b.dataset.view)});
const gallery=document.querySelector('.gallery'), panel=$('compare-panel'), fullscreen=$('fullscreen');
$('zoom').onclick=()=>{
  fullscreen.append(panel);
  $('zoom').hidden=true;
  fullscreen.showModal();
};
fullscreen.onclose=()=>{
  $('zoom').hidden=false;
  gallery.append(panel);
  $('zoom').focus({preventScroll:true});
};
for(const button of query('[data-close]'))button.onclick=()=>button.closest('dialog').close();
for(const dialog of query('dialog'))dialog.onclick=e=>{
  if(e.target===dialog) {
    const box=dialog.getBoundingClientRect();
    if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)dialog.close();
  }
};
$('info').onclick=()=>$('instructions').showModal();
$('restart').onclick=()=>{ $('instructions').close();reset(); };

function guide(words,pose='curious',kind=''){
  const opening=step===0&&!kind;
  $('vega').hidden=!opening;
  $('billy').hidden=opening;
  $('billy').src='../../assets/character/'+pose+'.webp';
  $('speech').textContent=words;
  $('speaker').textContent=opening?'Vega':kind==='hint'?'Billy’s hint':kind==='retry'?'Try again':'Billy';
  $('play').dataset.kind=kind;
}
function progress(){
  $('progress').innerHTML=rounds.map((r,i)=>{
    const done=finished||i<step||(i===step&&solved);
    const current=i===step&&!done;
    return '<li aria-label="Step '+(i+1)+' '+r.title+(done?', completed':'')+'" class="'+(done?'done':current?'now':'')+'"'+(current?' aria-current="step"':'')+'><b>'+(done?icon('check')+'<span class="sr">Complete</span>':(i+1))+'</b><span>'+r.title+'</span></li>';
  }).join('');
}
function moveFocus(id){
  $(id).focus({preventScroll:true});
  if(small.matches || window.scrollY>12) window.scrollTo({top:0,behavior:'instant'});
}
function announceGuide(words) {
  say(words);
  if(small.matches && document.querySelector('.guide').getBoundingClientRect().top < 0)
    document.querySelector('.guide').scrollIntoView({block:'start',behavior:motion.matches?'instant':'smooth'});
}
function buttons(){
  const hint=$('hint');
  if(hint)hint.onclick=()=>{
    guide(rounds[step].hint,'friendly-wave','hint');
    announceGuide(rounds[step].hint);
  };
}
const hintButton='<button class="subtle" id="hint">'+icon('bulb')+'Get a hint</button>';
function showQuestion(focus=true){
  const r=rounds[step];
  guide(r.speech,step===1?'friendly-wave':'curious');progress();
  const question='<h2 tabindex="-1" id="question">'+r.question+'</h2>'+
    (step===0?'<button type="button" id="markPhoto" aria-controls="spotTargets" aria-pressed="false">Choose on the photo</button>':'');
  if(step<2){
    const choices=order(r.options,turn);
    board.innerHTML=question+'<div class="answers">'+choices.map((o,i)=>
      '<button class="answer" data-id="'+o.id+'"><span class="choice-icon '+o.id+'">'+
      (step===0?icon(o.id):'ABC'[i])+'</span><span>'+o.label+'</span><i aria-hidden="true"></i></button>').join('')+'</div>'+hintButton;
    if(step===0) {
      query('[data-spot]').forEach((pin,i)=>{
        pin.removeAttribute('aria-disabled');
        pin.textContent=i+1;
      });
      $('markPhoto').onclick=()=>{
        const on=$('spotTargets').hidden;
        targeting(on);
        split(on?100:53);
        if(on) {
          $('spotTargets').querySelector('button:not([aria-disabled])')?.focus({preventScroll:true});
          photo.scrollIntoView({block:'nearest'});
          say('Select the change that goes beyond decor. Use Compare to return to the slider.');
        } else range.focus();
      };
    }
    for(const btn of query('.answer')){
      btn.onclick=()=>{
        const item=choices.find(o=>o.id===btn.dataset.id);
        if(solved || btn.getAttribute('aria-disabled')==='true')return;
        attempt();
        if(item.yes){ win();return; }
        pendingRetry=true;misses.add(step);
        btn.classList.add('miss');btn.setAttribute('aria-disabled','true');
        if (step===0) {
          const pin=photo.querySelector('[data-spot="'+item.id+'"]');
          pin.setAttribute('aria-disabled','true');
          pin.textContent='×';
        }
        btn.querySelector('i').innerHTML=icon('close');
        guide(item.note,'curious','retry');effect(186);announceGuide(item.note);
      };
    }
  }else{
    board.innerHTML=question+'<div class="builder">'+r.groups.map((g,i)=>
      '<fieldset><legend>'+g.name+'</legend><div class="pair">'+order(g.options,turn).map(o=>
        '<button data-group="'+i+'" data-pick="'+o.id+'" aria-pressed="false">'+o.label+'</button>').join('')+'</div></fieldset>'
    ).join('')+'</div><button class="primary" id="try" disabled>'+icon('spark')+'Try my prompt</button>'+hintButton;
    for(const btn of query('[data-pick]'))btn.onclick=()=>{
      const i=+btn.dataset.group;picks[i]=btn.dataset.pick;
      for(const b of query('[data-group="'+i+'"]')){
        b.setAttribute('aria-pressed',String(btn===b));b.classList.remove('miss');
      }
      $('try').disabled=!checkRemix(picks).ready;
      effect(355,.055);
    };
    $('try').onclick=()=>{
      const check=checkRemix(picks);
      if(solved || !check.ready)return;
      attempt();
      if(check.wrong===-1){win();return;}
      pendingRetry=true;misses.add(2);
      const miss=board.querySelector('[data-pick="'+picks[check.wrong]+'"]');
      miss.classList.add('miss');miss.setAttribute('aria-pressed','false');
      picks[check.wrong]=null;$('try').disabled=true;
      guide(check.note,'curious','retry');effect(186);
      miss.focus({preventScroll:true});announceGuide(check.note);
    };
  }
  buttons();
  if(focus){moveFocus('question');say(r.speech);}
}

function celebrate(){
  if(motion.matches || !photo.animate)return;
  const rect=photo.getBoundingClientRect();
  const colors=['#ffcb63','#b9a2ff','#58f3cc','#fb92ce'];
  for(let i=0;i<22;i++){
    const star=document.createElement('span');
    star.className='confetti';star.innerHTML=icon('spark');
    star.style.color=colors[i%4];photo.append(star);
    const x=rect.width*(Math.random()-.5)*.98,y=rect.height*(Math.random()-.54)*.97;
    const anim=star.animate([{opacity:0,transform:'scale(.1)'},{opacity:1,offset:.18},{opacity:0,transform:'translate('+x+'px,'+y+'px) scale(1.1) rotate(95deg)'}],{duration:760+Math.random()*410,easing:'ease-out'});
    anim.onfinish=()=>star.remove();
  }
}
function win(){
  solved=true;progress();effect(770,.24);
  if(step===2){finish();celebrate();return;}
  const r=rounds[step];
  guide(r.why,'excited','success');
  if(step===0)showRoom('wild','original',50);
  else showRoom('cozy','original',100);
  board.innerHTML='<div class="reward"><span class="win-label">'+icon('check')+'Step '+(step+1)+' complete</span><h2 id="reward" tabindex="-1">'+r.win+'</h2><p>'+r.lesson+'</p></div>'+
    '<button id="next" class="primary">'+icon('spark')+r.next+'</button>';
  $('next').onclick=()=>{
    step++;solved=false;effect(460);
    if(step===1)showRoom('wild','original',53);
    if(step===2)showRoom('cozy','original',100);
    showQuestion();
  };
  moveFocus('reward');say(r.why);
}
function finish(){
  finished=true;log('finish');progress();
  guide('You changed the lighting and kept the room. Try these prompts with your own photo.','excited','success');
  board.innerHTML='<div class="finish-title"><h2 id="finish" tabindex="-1">Movie night ready!</h2><span>'+(misses.size?'3/3 solved':'3/3 on the first try')+'</span></div>'+
    '<div class="styles" role="group" aria-label="Choose a prompt and photo">'+
    '<button data-style="cozy">'+icon('sun')+'Cozy room</button><button data-style="movie">'+icon('moon')+'Movie night</button></div>'+
    '<label class="sr" for="prompt">Reusable prompt</label><textarea id="prompt" readonly rows="5"></textarea>'+
    '<button class="primary" id="copy-prompt">'+icon('copy')+'Copy prompt</button>'+
    '<button class="subtle" id="replay">'+icon('again')+'Play again</button>';
  setFamilyPick(board, 'room');
  function select(name){
    clearTimeout(copyTimer);activePrompt=name;
    if(name==='cozy')showRoom('cozy','original',100);
    else showRoom('movie','cozy',100);
    for(const b of query('[data-style]'))b.setAttribute('aria-pressed',String(b.dataset.style===name));
    const text=$('prompt');
    text.value=prompts[name];
    text.style.height='auto';
    text.style.height=(text.scrollHeight+2)+'px';
    text.scrollTop=0;
    $('copy-prompt').innerHTML=icon('copy')+'Copy prompt';
  }
  select('movie');
  for(const b of query('[data-style]')) b.onclick=()=>{
    select(b.dataset.style);effect(500);
    say(b.textContent+' prompt selected.');
  };
  $('copy-prompt').onclick=async e=>{
    const btn=e.currentTarget, name=activePrompt;
    try{
      await navigator.clipboard.writeText(prompts[name]);
      log('copy'+name);
      if(!btn.isConnected||name!==activePrompt)return;
      btn.innerHTML=icon('check')+'Prompt copied';say('Prompt copied.');effect(730);
    }catch{
      if(!btn.isConnected||name!==activePrompt)return;
      const text=$('prompt');text.focus();text.select();text.setSelectionRange(0,text.value.length);
      btn.textContent='Select the text and tap Copy';say(btn.textContent);
    }
    clearTimeout(copyTimer);copyTimer=setTimeout(()=>{btn.innerHTML=icon('copy')+'Copy prompt'},3000);
  };
  $('replay').onclick=reset;moveFocus('finish');say('Challenge complete. Both prompts are ready.');
}
function reset(){
  replayPending ||= finished;started=false;pendingRetry=false;
  step=0;turn++;solved=false;finished=false;picks=[];misses.clear();clearTimeout(copyTimer);
  showRoom('wild','original',53);showQuestion();
}
showRoom('wild','original',53);showQuestion(false);
