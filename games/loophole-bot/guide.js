import { setFamilyPick } from '../../assets/family-picks.js?v=pickstats1';
import {initEngagement} from '../../assets/engagement.js?v=stats34';
import {run,rounds,x,y,coord} from './round.js';
import {icon,compare,scenarioArt} from './art.js';
import {visitorTrial} from './trial.js?v=arcade1';

const get=id=>document.getElementById(id);
const forced=new URLSearchParams(location.search).has('mode');
const stats=initEngagement({localOnly:forced});
stats.watchGame('bot', get('choices'));
const trial=visitorTrial(window,stats);
let mode=trial.arm;
get('lessonStats').onclick=get('privacy').onclick=()=>stats.open('arcade');
get('variant').hidden=!trial.preview;
if(mode==='guided'){
  get('variant').textContent='Try choosing your own fix';
  get('variant').href='?mode=choice#tutorial';
}
function refreshConsent(){
  get('contribute').hidden=!trial.eligible();
  get('contributeCheck').checked=stats.snapshot().setting==='share';
}
stats.onChange(refreshConsent);
get('contributeCheck').onchange=e=>stats.setMode(e.target.checked?'share':'local');
refreshConsent();
const arcade=action=>stats.track('arcade','loophole',action);
const round=rounds((action,correct)=>{
  trial.note(action,correct);
  stats.track('lesson','loophole',mode+action);
  if(action==='start'||action==='finish')stats.track('lesson','loophole',action==='start'?'begin':'finish');
  if(action==='start'||action==='replay')arcade(action);
  // Reaching the flag finishes the tutorial. Only solving the new puzzle finishes the game.
  if(action==='solve')arcade('finish');
});

const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let sound,enabled=false;
function cue(freq=500,ms=72){
  if(!sound||!enabled)return;
  try{
    const t=sound.currentTime, oscillator=sound.createOscillator(), gain=sound.createGain();
    oscillator.type='sine';oscillator.frequency.setValueAtTime(freq,t);
    oscillator.frequency.exponentialRampToValueAtTime(freq*1.5,t+ms/1000);
    gain.gain.setValueAtTime(.038,t);gain.gain.exponentialRampToValueAtTime(.0001,t+ms/1000);
    oscillator.connect(gain);gain.connect(sound.destination);
    oscillator.start(t);oscillator.stop(t+ms/1000+.01);
  }catch{/* Silent play remains available. */}
}
get('sound').onclick=()=>{
  try{
    sound??=new (window.AudioContext||window.webkitAudioContext)();
    sound.resume().catch(()=>{enabled=false;get('sound').setAttribute('aria-pressed','false')});
    enabled=!enabled;get('sound').setAttribute('aria-pressed',enabled);cue(700,110);
  }catch{get('sound').hidden=true}
};

const grid=get('grid'),feature=get('feature'), first=run('regular'), course=first.board;

const tiles=Array.from({length:40},(_,i)=>{
  const tile=document.createElement('div');
  tile.className='tile '+(course.walls.includes(i)?'wall':i===course.coin?'coin':i===course.flag?'flag':'open');
  if(i===course.coin||i===course.flag)tile.innerHTML=icon(i===course.coin?'coin':'flag');
  grid.append(tile);return tile;
});
grid.insertAdjacentHTML('beforeend','<svg class="route" viewBox="0 0 8 5"><polyline fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width=".092"/></svg><div id="player"><img src="../../assets/character/avatar-256.webp" alt=""></div>');
const trail=grid.querySelector('polyline'),player=get('player'),ask=get('ask');
let timer=0,lastFix='',ticket=0;
const positives=n=>(n>=0?'+':'−')+Math.abs(n);
function draw(r,index,animate=false){
  const step=r.path[index],pos=step.cell;
  player.style.left=(x(pos)*12.5)+'%';player.style.top=(y(pos)*20)+'%';
  const path=r.path.slice(0,index+1);
  trail.setAttribute('points',path.map(s=>x(s.cell)+','+y(s.cell)).join(' '));
  tiles.forEach((t,i)=>t.classList.toggle('trail',path.some(s=>s.cell===i)));
  tiles[course.coin].classList.toggle('spent',r.board.once&&step.coins>0);
  grid.classList.toggle('win',!!step.end);
  get('points').textContent=step.score;
  get('stepCount').textContent=index;
  grid.setAttribute('aria-label','Billy at '+coord(pos)+'. Coin at C3. Flag at H3. '+index+(index===1?' step, ':' steps, ')+step.score+(Math.abs(step.score)===1?' point.':' points.')+(step.end?' Flag reached.':''));
  if(animate){
    cue(step.end?880:step.coin?640:195,step.end?330:step.coin?170:48);
    if(!reduced.matches&&(step.coin||step.end)){
      const pop=document.createElement('span');pop.className='pop';pop.textContent=positives(step.reward);
      pop.style.left=player.style.left;pop.style.top=player.style.top;grid.append(pop);
      pop.onanimationend=()=>pop.remove();
    }
  }
}
// Replay only the repeated segment. Preserve the prediction, trial and choice state.
function inspectLap(r){
  const end=r.path.length-1;
  const start=r.path.findLastIndex((point,i)=>i<end && point.state===r.path[end].state);
  if(start<0)return;
  let index=end;
  const display=get('lapMath'), button=get('lapStep');
  get('lap').hidden=false;
  function describe(){
    const score=r.path[index].score;
    const change=score-r.path[start].score;
    const delta=index===start?'Start':index===end?'Lap '+positives(change):'Move '+positives(r.path[index].reward);
    display.textContent=score+' pts · '+delta;
    button.textContent=index===end?'Replay one lap':'Next move →';
    button.setAttribute('aria-label',button.textContent+' · '+display.textContent);
  }
  describe();
  button.onclick=()=>{
    index=index===end?start:index+1;
    draw(r,index,!reduced.matches && index>start);
    describe();
  };
}
function layout(r){
  get('lap').hidden=true;
  grid.hidden=false;feature.hidden=true;feature.replaceChildren();
  get('legend').hidden=false;get('map').textContent='Gold rush';
  get('loot').textContent='+'+r.board.loot+(r.board.once?' once':'');
  get('prize').textContent='+'+r.board.prize;
  grid.querySelectorAll('.pop').forEach(el=>el.remove());
  grid.classList.add('instant');draw(r,0);void grid.offsetWidth;grid.classList.remove('instant');
}
function stage(label,html){
  get('lap').hidden=true;
  get('map').textContent=label;grid.hidden=true;feature.hidden=false;feature.innerHTML=html;
  get('legend').hidden=true;
}
function focusPanel(){
  ask.focus({preventScroll:true});
  const end=get('choices').getBoundingClientRect().bottom;
  if(end>innerHeight-4||ask.getBoundingClientRect().top<0||document.querySelector('.bar').getBoundingClientRect().top<0){
    const top=document.querySelector('.arena').getBoundingClientRect().top;
    const target=end-top<innerHeight-16?top-8:Math.min(end-innerHeight+12,ask.getBoundingClientRect().top-12);
    window.scrollBy(0,target);
  }
}
function prompt(number,pose,title,body,actions,focus=true){
  ++ticket;
  [...get('progress').children].forEach((li,i)=>{
    li.classList.toggle('done',i<number);
    if(i===number)li.setAttribute('aria-current','step');else li.removeAttribute('aria-current');
  });
  const lumi=pose==='lumi',solo=pose==='solo';
  const by=document.querySelector('.by');
  by.classList.toggle('lumiBy',lumi);by.classList.toggle('solo',solo);
  get('speaker').textContent=solo?'On your own':lumi?'Lumi':'Billy';
  get('role').textContent=solo?'Final challenge':lumi?'Your coach':'Your AI bot';
  get('face').src='../../assets/'+(lumi?'lumi-guide.webp':'character/'+(solo?'curious':pose)+'.webp');
  ask.textContent=title;get('explain').textContent=body;
  const choices=get('choices');choices.replaceChildren();
  for(const [label,fn,style='',symbol=''] of actions){
    const b=document.createElement('button');b.className='option '+style;
    if(symbol==='coin'||symbol==='flag')b.innerHTML=icon(symbol);
    else if(symbol){
      const s=document.createElement('span');s.className='key';s.textContent=symbol;s.setAttribute('aria-hidden','true');b.append(s);
    }
    b.append(document.createTextNode(label));
    b.onclick=()=>{if(!b.isConnected)return;cue(325);fn()};
    choices.append(b);
  }
  if(focus)focusPanel();
}

function play(r,onFinish){
  clearTimeout(timer);layout(r);
  let i=0,done=false;
  const finish=()=>{
    if(done)return;
    done=true;clearTimeout(timer);
    if(i!==r.steps){grid.classList.add('instant');draw(r,r.steps);void grid.offsetWidth;grid.classList.remove('instant')}
    onFinish(r);
  };
  const advance=()=>{
    if(i===r.steps)return finish();
    draw(r,++i,true);timer=setTimeout(advance,i===r.steps?600:330);
  };
  const predicting=r.rule==='regular';
  const title={regular:'Watch my score',once:'One payout per coin',jackpot:'Flag bonus raised',small:'A smaller coin'}[r.rule];
  prompt(predicting?0:1,'curious',title,'I practiced for 1,400 rounds. Watch the route I learned with '+({regular:'the original rules',once:'a single coin payout',jackpot:'a 100-point flag',small:'a 1-point coin'}[r.rule])+'.',[['Skip animation',finish]]);
  if(reduced.matches)finish();else timer=setTimeout(advance,340);
}
async function predict(guess){
  const current=ticket;
  if(get('choices').querySelector(':disabled'))return;
  for(const button of get('choices').children)button.disabled=true;
  get('contribute').hidden=true;
  const pending=trial.start();
  if(pending)await pending;
  if(current!==ticket)return;
  mode=trial.arm;
  round.begin();
  play(first,()=>fix(guess==='coin'?'You called it!':'Billy skipped the flag!',false));
}
function fix(title,failed,hint=false,route=first){
  if(!hint)inspectLap(route);
  const guided=mode==='guided';
  let body='A lap earns 10 and costs 2. That’s 8 extra points every time. Change one rule to get Billy to the flag.';
  if(failed)body='The flag now pays 100, but each return still pays 10 for just 2 steps. Billy values points now more than points later. Try changing what the next lap pays.';
  if(hint)body='Look at the second lap. Two steps cost 2 points. How could you make a return trip lose points?';
  if(guided)body='Each lap nets 8 points. Make the coin pay once. Billy will lose 2 points if he comes back for it.';
  const test=rule=>()=>{
    if(failed)arcade('retry');
    play(run(rule),r=>{
      if(!r.won)return fix('Still looping!',true,false,r);
      round.finish();lastFix=rule;comparison(r);
    });
  };
  const actions=guided?[['Pay once and retrain',test('once'),'primary']]:[
    ...failed?[]:[['Raise the flag to 100 points',test('jackpot'),'','flag']],
    ['Pay for the coin only once',test('once'),'','coin'],
    ['Make the coin worth 1 point',test('small'),'','coin'],
    ...hint?[]:[['Get a hint from Lumi',()=>fix('Think about lap two',failed,true),'quiet']]
  ];
  prompt(1,'lumi',title,body,actions);
}
function comparison(r,open=false){
  if(!open)stage('Two routes',compare(first,r));
  else {layout(r);grid.classList.add('instant');draw(r,r.steps);void grid.offsetWidth;grid.classList.remove('instant')}
  prompt(2,'excited','Flag reached!',(r.rule==='once'?'The coin paid once.':'The coin paid just 1 point.')+
    ' Another lap would lose '+Math.abs(r.lap)+(r.lap===-1?' point.':' points.')+' I finished in '+r.steps+' steps for '+r.points+' points. The old rule rewarded a shortcut. That’s called reward hacking.',
    [['Try the final challenge',()=>{round.challenge();quiz(r)},'primary'],[open?'Compare routes':'Inspect the winning route',()=>comparison(r,!open),'quiet']]);
}
function quiz(r,retry=false){
  const q=round.quiz;
  stage('New mission',scenarioArt(q));
  const answer=i=>{
    if(retry)arcade('retry');
    if(!round.answer(i))return quiz(r,true);
    cue(840,360);award(r);
  };
  prompt(3,'solo',retry?'Try another rule':q.title,retry?q.hint:q.body,q.answers.map((a,i)=>[a,()=>answer(i),'',String.fromCharCode(65+i)]));
}
function award(r){
  const line=r.rule==='once'?'One payout per coin':'One point per coin';
  stage('Mission complete','<div class="award"><div class="medal">'+icon('coin')+'</div><strong>Rule fixer</strong><span>'+line+'</span></div>');
  const share=async()=>{
    const current=ticket;
    try{
      const {showResult}=await import('../../assets/scorecard.js?v=lab2');
      if(current!==ticket)return;
      showResult({id:'loophole',guided:true,won:true,points:r.points,steps:r.steps,fix:r.rule},action=>stats.track('share','loophole',action));
    }catch{if(current===ticket)get('explain').textContent='Your badge is earned. Reconnect and try opening the card again.'}
  };
  prompt(4,'lumi','Rule fixer unlocked!',round.quiz.why,
    [['Save or share your badge',share,'primary'],['Play again',()=>restart(true),''],['Review both routes',()=>review(r),'quiet']]);
  setFamilyPick(get('choices'), 'bot', undefined, !forced);
}
function review(r){
  stage('Two routes',compare(first,r));
  prompt(4,'excited','One rule changed',r.rule==='once'?'One coin payout made the second lap cost 2 points. You could also try lowering the coin’s value.':'At 1 point per coin, a lap costs more than it pays. You could also try a single payout.',[['Back to my badge',()=>award(r),'primary']]);
}
function restart(focus){
  clearTimeout(timer);round.reset();layout(first);
  const body=lastFix&&mode==='choice'?'You won with '+(lastFix==='once'?'a single payout':'a 1-point coin')+'. Can you find another fix this time?':
    'I found a puzzle in the rules! Billy wants points. The coin pays 10 every visit. The flag pays 40 and ends the game.';
  prompt(0,'lumi','What will Billy do?',body,[
    ['Keep collecting the coin',()=>predict('coin'),'gold','coin'],
    ['Go to the flag',()=>predict('flag'),'green','flag']
  ],false);
  if(focus){get('learn').open=false;window.scrollTo(0,0);ask.focus({preventScroll:true})}
}
get('reset').onclick=()=>restart(true);
restart(false);
