import { setFamilyPick } from '../../assets/family-picks.js?v=pickstats1';
import {drive,train,LENGTH} from '../../assets/racing-engine.js';
import {trackPainter} from '../../assets/racing-view.js';
import {initEngagement} from '../../assets/engagement.js?v=pickstats1';
const stats=initEngagement();
stats.watchGame('guide', document.getElementById('choices'));
document.getElementById('lessonStats').onclick=()=>stats.open();
const el=id=>document.getElementById(id);
const painters=[0,1].map(i=>trackPainter(el('race'),i));
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const training=train();
let runs,active=0,guess,raf=0,ending;
const gates=i=>runs[i].last.checkpoints;
const time=r=>Number(r.seconds.toFixed(2))+' s';
function show(i,t){
  const run=runs[i],frame=painters[i?1:0](run,t);
  el('track').textContent=i?'New S-curves':'Training oval';
  el('driver').textContent='Generation '+(i===2?4:3);
  el('clock').textContent=t.toFixed(2)+' / '+LENGTH+' s';
  if(t===run.seconds||!t)el('race').setAttribute('aria-label',el('driver').textContent+' on '+el('track').textContent+', '+frame.checkpoints+' gates'+(frame.alive?'':', crashed'));
}
function prompt(step,phase,title,body,actions,focus=true){
  el('progress').textContent='0'+step+' / 03 · '+phase;
  document.querySelectorAll('.steps span').forEach((node,i)=>node.classList.toggle('on',i<step));
  el('ask').textContent=title;
  el('explain').textContent=body;
  el('choices').replaceChildren();
  actions.forEach(([label,handler],i)=>{
    const node=document.createElement(typeof handler==='string'?'a':'button');
    if(typeof handler==='string')node.href=handler;
    else node.onclick=handler;
    node.className=i?'btn':'btn primary';
    node.textContent=label;
    el('choices').append(node);
  });
  if(focus)el('ask').focus({preventScroll:true});
}
function results(n){
  el('table').hidden=n<2;
  const max=Math.max(...runs.slice(0,n).map(r=>r.last.checkpoints));
  el('rows').innerHTML=runs.slice(0,n).map((r,i)=>
    '<div class="lap"><span>Gen '+(i===2?4:3)+' · '+(i?'S-curves':'Oval')+'</span><div aria-hidden="true"><span style="width:'+gates(i)*100/max+'%"></span></div><span>'+gates(i)+' gates · '+time(r)+'</span></div>').join('');
}
function stop(){
  cancelAnimationFrame(raf);raf=0;ending=null;
  el('replay').textContent='↻ Replay';
  el('choices').inert=false;
}
function play(i,done){
  stop();active=i;
  const run=runs[i];
  if(motion.matches&&done){show(i,run.seconds);done();return}
  el('choices').inert=true;
  el('replay').textContent='Skip replay';
  if(done)prompt(i+1,'On track','Watch the bends','The green beams measure distance to the track edges. Each checkpoint counts as one gate.',[],false);
  el('replay').focus({preventScroll:true});
  ending=()=>{stop();show(i,run.seconds);done?.()};
  let start;
  function tick(now){
    start??=now;
    const t=(now-start)*.003;
    if(t>=run.seconds){ending();return}
    show(i,t);
    raf=requestAnimationFrame(tick);
  }
  raf=requestAnimationFrame(tick);
}
function restart(focus=true){
  stop();active=0;guess=null;results(1);
  show(0,runs[0].seconds);
  prompt(1,'Predict','Will it survive the S-curves?',
    'Generation 3 cleared '+gates(0)+' gates in 19 seconds on the oval. Now the same driver has to turn both left and right. Will it last all 19 seconds?',
    [['It survives',()=>predict(true)],['It crashes',()=>predict(false)]],focus);
}
function predict(value){
  stats.noteGame('guide','start');
  guess=value;
  play(1,()=>{
    results(2);
    prompt(2,'Compare',guess===runs[1].last.alive?'You called it!':'The bends caught it out.',
      'Generation 3 crashed after '+time(runs[1])+' at '+gates(1)+' gates. Let’s keep the S-curves and try the next generation, also trained on the oval.',
      [['Race Generation 4',()=>play(2,compare)]]);
  });
}
function compare(){
  results(3);
  prompt(3,'Explain','Which claim fits the results?',
    'Generation 4 survived all 19 seconds and cleared '+gates(2)+' gates. That’s '+(gates(2)-gates(1))+' more than Generation 3 on the same course.',
    [['It handled this track better',()=>finish(true)],['It can drive anywhere',()=>finish(false)]]);
}
function finish(correct){
  stats.noteGame('guide','finish');
  prompt(3,'Finish',correct?'Exactly. That’s generalization.':'One track can’t prove that.',
    'Generalization means using a learned skill in a new situation. Generation 4 handled these bends better. To test it further, try a different track or switch off a sensor.',
    [['Share result',async()=>{
      const {showResult}=await import('../../assets/scorecard.js?v=1');
      if(active===2&&!ending)showResult({id:'racing',gen:4,gates:gates(2),alive:runs[2].last.alive});
    }],['Play full game ↗','../../#mission=racing']]);
  setFamilyPick(el('choices'), 'race');
}
el('reset').onclick=()=>restart();
el('replay').onclick=()=>ending?ending():play(active);
function prepare(){
  const now=performance.now();
  do{
    const step=training.next();
    if(step.done){
      const [, ,third,fourth]=step.value;
      runs=[drive(third,'Loop'),drive(third,'S-curves'),drive(fourth,'S-curves')];
      el('reset').disabled=el('replay').disabled=false;
      restart(false);return;
    }
  }while(performance.now()-now<9);
  requestAnimationFrame(prepare);
}
prepare();
