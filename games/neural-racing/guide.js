import {kip} from '../../assets/scam-detective.js?v=family3';
import { setFamilyPick } from '../../assets/family-picks.js?v=pickstats1';
import {drive,train,LENGTH,BEAMS} from '../../assets/racing-engine.js';
import {trackPainter} from '../../assets/racing-view.js';
import {initEngagement} from '../../assets/engagement.js?v=stats34';
const requested=Number(new URLSearchParams(location.search).get('race'));
const award=kip.joinCase(requested-1);
const stage=award?requested:0;
let baseline;
if(award) document.querySelector('#tutorial h2').textContent=['','The S-curve test','Sensor showdown','Two-track final'][stage];
const stats=initEngagement();
if(stage<=1)stats.watchGame('guide', document.getElementById('choices'));
document.getElementById('lessonStats').onclick=()=>stats.open();
const el=id=>document.getElementById(id);
const painters=[0,1].map(i=>trackPainter(el('race'),i));
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const training=train();
let runs,active=0,guess,raf=0,ending;
const gates=i=>runs[i].last.checkpoints;
const gateCount=n=>n+(n===1?' gate':' gates');
const time=r=>Number(r.seconds.toFixed(2))+' s';
// Both views use the recorded race frames. Inspecting them never starts a new run.
let inspectPainters;
function scrub(){
  inspectPainters ||= [trackPainter(el('older'),1),trackPainter(el('newer'),1)];
  const t=Number(el('seek').value);
  const label=t.toFixed(2)+' s';
  const readings=inspectPainters.map((paint,i)=>{
    const frame=paint(runs[i+1],t);
    return 'Gen '+(i+3)+' · '+gateCount(frame.checkpoints)+(frame.alive?'':' (crashed)');
  });
  el('timestamp').textContent=label;
  el('snapshot').textContent=readings.join('   /   ');
  el('seek').setAttribute('aria-valuetext',label+'. '+readings.join('. '));
}
el('seek').oninput=scrub;
function show(i,t){
  const run=runs[i],frame=painters[run.course==='Loop'?0:1](run,t);
  // Mark the old driver's stopping point until the second car passes it.
  if(stage<=1 && i===2 && frame.checkpoints<=gates(1)) {
    const marker=runs[1].last, ctx=el('race').getContext('2d');
    ctx.save();
    ctx.strokeStyle='#ff9b79';ctx.lineWidth=3;
    ctx.setLineDash([5,4]);
    ctx.beginPath();ctx.arc(marker.x,marker.y,15,0,Math.PI*2);ctx.stroke();
    ctx.restore();
  }
  const curve=run.course==='S-curves';
  el('track').textContent=curve?'New S-curves':'Training oval';
  const generation=stage===2?4:stage===3?(i<2?3:4):(i===2?4:3);
  el('driver').textContent='Generation '+generation+(run.beam>=0?' · '+BEAMS[run.beam]+' stuck at zero':'');
  el('clock').textContent=t.toFixed(2)+' / '+LENGTH+' s';
  if(t===run.seconds||!t)el('race').setAttribute('aria-label',el('driver').textContent+' on '+el('track').textContent+', '+gateCount(frame.checkpoints)+(frame.alive?'':', crashed'));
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
function play(i,done,step=i+1){
  stop();active=i;
  const run=runs[i];
  if(motion.matches&&done){show(i,run.seconds);done();return}
  el('choices').inert=true;
  el('replay').textContent='Skip replay';
  if(done)prompt(step,'On track','Watch the bends',stage<=1 && i===2
    ? 'The dashed ring marks where Generation 3 crashed after '+gateCount(gates(1))+'. Can this driver pass it?'
    : 'The green beams measure distance to the track edges. Each checkpoint counts as one gate.',[],false);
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
// Compare one variable at a time, then judge two setups on the same two courses.
function raceLab(focus){
  const sensors=stage===2;
  const names=sensors?['Front','Left 30°']:['Gen 3','Gen 4'];
  let firstTest=true;
  const score=i=>runs[i].last.checkpoints;
  const result=i=>sensors
    ? names[i]+' stuck at zero · '+gateCount(score(i))
    : names[i]+': '+score(2*i)+' oval, '+score(2*i+1)+' S-curves';
  function test(i){
    const end=()=>{
      if(!firstTest) return decide(false);
      firstTest=false;
      prompt(2,'Compare',result(i),
        sensors?'Restore this beam and set the other sensor to zero. Keep the same driver and track.':
        'Now test the other setup on the same pair of tracks. Each needs 30 gates on both.',
        [['Test '+names[1-i],()=>test(1-i)]]);
    };
    const step=firstTest?1:2;
    if(sensors) play(i,end,step);
    else play(2*i,()=>play(2*i+1,end,step),step);
  }
  function decide(retry){
    const question=sensors?'Which faulty beam hurt more?':'Which setup qualifies?';
    const hint=sensors?'Look for the lower gate count.':'Both counts must reach 30. A single fast lap won’t do.';
    prompt(3,'Decide',retry?'Try again. '+question:question,
      result(0)+'. '+result(1)+'. '+(retry?hint:sensors?'Compare the gates each run cleared.':'The target is 30 gates on each track.'),
      names.map((name,i)=>[name,()=>{
        const correct=sensors?score(i)<score(1-i):Math.min(score(2*i),score(2*i+1))>=30;
        if(!correct)return decide(true);
        prompt(3,'Finish',sensors?'You found the critical beam!':'Both tracks cleared!',
          result(i)+'. '+(sensors?'This driver relied more on that beam in this test.':'The other setup won on the oval but missed the target on the bends.'),[]);
        award(el('raceAward'));
      }]));
  }
  show(0,0);
  prompt(1,'Test',sensors?'Which beam should report zero first?':'Choose your first setup',
    sensors?'Generation 4 cleared '+baseline+' gates on the S-curves with all five beams. Try two sensor failures.':
    'Gen 3 has a broken right 60° sensor. Gen 4 has all five. Try each on the oval and the S-curves.',
    names.map((name,i)=>['Test '+name,()=>test(i)]),focus);
}

function restart(focus=true){
  el('raceAward').replaceChildren();
  el('revisit').hidden=true;el('revisit').open=false;
  if(stage>1){
    stop();active=0;
    raceLab(focus);return;
  }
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
  const end=runs[1].seconds;
  const slider=el('seek');
  slider.min=Math.max(0,end-2).toFixed(2);
  slider.max=end.toFixed(2);
  slider.value=slider.max;
  el('revisit').hidden=false;
  scrub();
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
  if(award)award(el('raceAward'));
  else setFamilyPick(el('choices'), 'race');
}
el('reset').onclick=()=>restart();
el('replay').onclick=()=>ending?ending():play(active);
function prepare(){
  const now=performance.now();
  do{
    const step=training.next();
    if(step.done){
      const [, ,third,fourth]=step.value;
      if(stage===2){
        baseline=drive(fourth,'S-curves').last.checkpoints;
        runs=[2,1].map(beam=>drive(fourth,'S-curves',beam));
      }else if(stage===3){
        runs=['Loop','S-curves'].map(track=>drive(third,track,4))
          .concat(['Loop','S-curves'].map(track=>drive(fourth,track)));
      }else runs=[drive(third,'Loop'),drive(third,'S-curves'),drive(fourth,'S-curves')];
      el('reset').disabled=el('replay').disabled=false;
      restart(false);return;
    }
  }while(performance.now()-now<9);
  requestAnimationFrame(prepare);
}
prepare();
