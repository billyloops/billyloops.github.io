import {poseAt,trial,trainer} from './walk-model.js';
import {paint,portraitReady} from './walk-art.js?v=character2';

const titles={
  play:['First steps at sunset.','Help Billy walk 4 meters in 16 steps. Each generation keeps the best stride.'],
  discover:['Give Billy a push.','Will the fastest walker survive a gust on step 7? Compare generations on the same course.'],
  engineer:['Build a steadier stride.','Try your own controller in the wind. Adjust the target pace and how strongly Billy corrects for speed.'],
};
const btn=(id,label)=>'<button type="button" data-walk="'+id+'">'+label+'</button>';
const slider=(id,label,min,max,value)=>'<label>'+label+' <output></output><input type="range" data-walk="'+id+'" min="'+min+'" max="'+max+'" value="'+value+'"></label>';
const html=`
<div class="walk">
  <h3></h3><p></p>
  <div class="walk-layout">
    <div>
      <div class="walk-stage">
        <canvas width="960" height="474" aria-label="Billy in his cobalt hoodie walking toward the four-meter flag at sunset"></canvas>
        <span></span>
      </div>
      <div class="walk-transport">
        ${btn('replay','Play')}
        <input type="range" data-walk="time" aria-label="Scrub walk" min="0" max="1000" value="0">
        <output></output>
      </div>
    </div>
    <div class="walk-card">
      <small>Trial result</small>
      <div class="walk-result" role="status"><strong></strong><b></b></div>
      <div class="walk-history">
        <div class="walk-bars" aria-hidden="true"></div>
        ${slider('gen','Generation',0,0,0)}
        <div class="walk-pair">${btn('train','Train +1')}${btn('batch','Train +5')}</div>
      </div>
      <div class="walk-custom">${slider('pace','Target pace',20,130,110)}${slider('gain','Correction',0,75,10)}</div>
      ${btn('gust','Wind on step 7')}
      <p class="walk-tip"></p>
    </div>
  </div>
  <div class="walk-footer">
    <p></p>
    <div class="walk-pair">${btn('save','Save result')}${btn('more','Discover')}</div>
  </div>
  <details><summary>How the walker learns</summary>
    <p>Billy balances like an upside-down pendulum. Gravity accelerates his body away from the planted foot. Every 0.36 seconds, he predicts his speed at touchdown. If he’s too fast, a positive correction places his next foot farther ahead to slow him down.</p>
    <p>Foot lead in metres = target pace × 0.160 + correction × (predicted speed − target pace). Each step is limited to 3.5–38 cm. The legs illustrate a fixed-height model. A fall means the speed or reach left its safe range.</p>
    <p>Each generation tests 12 variations of pace and correction on calm ground. Distance in metres + 0.45 × seconds upright + 2 for finishing determines the winner, including the parent. The bars show distance. Reset repeats the same mutations. The wind test adds 0.12 m/s at step 7.</p>
  </details>
</div>`;

export function mount(root,api){
  root.innerHTML=html;
  const q=s=>root.querySelector(s), el=k=>q('[data-walk="'+k+'"]');
  const ctx=q('canvas').getContext('2d'), gen=el('gen'), time=el('time');
  const model=trainer(), history=model.history;
  let mode='play', windy=false, frame=0, start=0, t=0, run, acted=false;
  const custom=()=>mode==='engineer';
  const draw=()=>{
    const p=poseAt(run,t);
    paint(ctx,p,mode!=='play',windy);
    time.value=1000*t/run.time;
    q('.walk-stage span').textContent=(windy?'Gust':'Calm')+' · Step '+p.step;
    q('.walk-transport output').textContent=p.x.toFixed(2)+' m';
  };
  function pause(){
    cancelAnimationFrame(frame);frame=0;
    el('replay').textContent=t>=run.time?'Replay':'Play';
  }
  function tick(now){
    t=Math.min(run.time,(now-start)*.0015);
    draw();
    if(t>=run.time)pause();
    else frame=requestAnimationFrame(tick);
  }
  function play(){
    if(t>=run.time)t=0;
    start=performance.now()-t/.0015;
    el('replay').textContent='Pause';
    frame=requestAnimationFrame(tick);
  }
  function refresh(animate=false){
    const champion=history[+gen.value];
    run=trial(custom()?{pace:el('pace').value/100,gain:el('gain').value/100}:champion,windy);
    t=animate && api.motion()?0:run.time;
    pause();
    const status=run.fall || (run.won?'Goal reached':'Upright');
    const total=run.distance.toFixed(2)+' m';
    q('.walk-result strong').textContent=total;
    q('.walk-result b').textContent=status;
    q('.walk-result').classList.toggle('walk-win',run.won);
    gen.disabled=history.length===1;
    for(const [key,text] of [['gen',gen.value],['pace',run.pace.toFixed(2)+' m/s'],['gain',run.gain.toFixed(2)+' s']])
      el(key).previousElementSibling.textContent=text;
    q('.walk-bars').innerHTML=history.map((r,i)=>'<i style="height:'+Math.min(100,r.distance*16)+'%;opacity:'+(i===+gen.value?1:.38)+'"></i>').join('');
    for(const key of ['train','batch'])el(key).disabled=history.length>30;
    el('batch').textContent=history.length>30?'Max reached':'Train +'+Math.min(5,31-history.length);
    el('gust').setAttribute('aria-pressed',String(windy));
    el('gust').textContent=windy?'Wind on · step 7':'Wind off · step 7';
    const tip=custom()?'Try 0.90 m/s and 0.30 s. Too much correction can send Billy past the balance point.':
      mode==='discover'?(history.length>=5?'Compare generations 3 and 4 in the wind. The slower walker has room to catch its balance.':'The cyan dot is the planted foot. The orange mark shows where the other foot will land. Train up to generation 4.'):
      history.length===1?'Watch Billy’s first try, then train one generation to change his stride.':
      +gen.value!==history.length-1?'You’re watching an earlier winner. Training continues from generation '+(history.length-1)+'.':
      run.won?'Billy made it! Now try the same stride with a gust of wind.':
      'Train again to test 12 new strides. Drag the generation slider to replay an earlier winner.';
    q('.walk-tip').textContent=tip;
    const previous=history[+gen.value-1];
    const comparison=mode==='play'?
      (previous?'Gen '+(gen.value-1)+' · '+previous.distance.toFixed(2)+' m → '+total:''):
      'Same stride · calm '+trial(run,false).distance.toFixed(2)+' m · gust '+trial(run,true).distance.toFixed(2)+' m';
    q('.walk-footer p').textContent=(comparison?comparison+' · ':'')+(custom()?'Your stride':'Gen '+gen.value)+' · '+run.pace.toFixed(2)+' m/s target · '+run.gain.toFixed(2)+' s correction';
    el('save').disabled=!acted;
    if(run.won && acted)api.complete?.();
    else api.clearPick?.();
    draw();
    if(t===0)play();
  }
  function view(next){
    mode=next;windy=mode!=='play';
    q('.walk h3').textContent=titles[mode][0];
    q('.walk > p').textContent=titles[mode][1];
    q('.walk-history').hidden=custom();
    q('.walk-custom').hidden=!custom();
    el('gust').hidden=mode==='play';
    el('more').textContent={play:'Test wind →',discover:'Tune stride →',engineer:'Next mission →'}[mode];
    refresh();
  }
  for(const key of ['train','batch'])el(key).onclick=()=>{
    const n=Math.min(key==='train'?1:5,31-history.length);
    for(let i=0;i<n;i++)model.train();
    gen.max=history.length-1;
    gen.value=gen.max;
    acted=true;refresh(true);api.sound();
  };
  el('gust').onclick=()=>{windy=!windy;acted=true;refresh(true);};
  for(const k of ['gen','pace','gain'])el(k).oninput=()=>{acted=true;refresh();};
  time.oninput=()=>{t=run.time*time.value/1000;pause();draw();};
  el('replay').onclick=()=>{if(frame)pause();else play();};
  el('save').onclick=()=>api.save('Billy walked '+run.distance.toFixed(2)+' m · '+(custom()?'custom stride':'gen '+gen.value)+' · '+(windy?'wind test':'calm')+' · '+(run.fall||'16 steps upright')+'.');
  el('more').onclick=()=>custom()?api.next():api.go(mode==='play'?'discover':'engineer');
  view('play');
  t=0;pause();draw();
  portraitReady.then(()=>{if(ctx.canvas.isConnected)draw();});
  return {view,pause,destroy:pause};
}
