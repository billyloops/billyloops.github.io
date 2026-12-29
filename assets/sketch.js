import {labels, UNITS, example} from './sketch-pixels.js';
import {evaluate, readInk, supporters, inspectUnit} from './sketch-model.js';
import {paintInk, paintScan} from './sketch-art.js';
import {timeline, prefix} from './sketch-replay.js';

const icons = {
  Circle:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  Sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  Star:'M12 2 6 21 22 9H2l16 12Z',
  Heart:'M12 21C8 17 2 13 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3C22 13 16 17 12 21Z',
  Bolt:'M15 1 4 14h8l-3 9L21 10h-8Z',
  Loop:'M12 12C19-1 27 16 18 17 12 17 10 6 6 7-3 7 5 25 12 12Z',
  Undo:'M8 5 3 10l5 5M4 10h11a5 5 0 0 1 0 10h-4',
  Clear:'M2 6h20M5 6l1 15h12l1-15M9 5V2h6v3m-5 5v7m4-7v7',
};
const icon = key => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[key]+'"/></svg>';
const fixed = n => Math.abs(n)<.005 ? '0.00' : n.toFixed(2);
const percent = n => n>.99?'>99%':n<.01?'<1%':Math.round(n*100)+'%';
const limit = n => Math.max(0,Math.min(1,n));
const names = {play:'Can you <em>fool it?</em>', discover:'Follow the <em>signal.</em>', engineer:'Change its <em>mind.</em>'};
const tips = {
  play:'Draw a symbol or tap a sample. See the guess change as you go.',
  discover:'Move the sliders to replay the ink or follow a single neuron to the top guess.',
  engineer:'Switch off the strongest supporters of the first guess. Can you flip the result?',
};
const markup = `
<section class="sketch" data-screen="play">
  <header class="sk-head"><h3></h3><p></p></header>
  <div class="sk-work">
    <div class="sk-left">
      <div class="sk-pad">
        <canvas width="720" height="720" data-ink aria-label="Draw with a finger, pen or mouse. For keyboard play use the six samples below."></canvas>
        <span class="sk-caption" data-note></span>
        <span class="sk-hint" data-hint></span>
        <span class="sk-phone" data-phone></span>
      </div>
      <div class="sk-tools">
        <button type="button" data-sk="undo">${icon('Undo')} Undo</button>
        <button type="button" data-sk="clear">${icon('Clear')} Clear</button>
        <button type="button" data-sk="replay">Replay ink</button>
      </div>
      <div class="sk-samples" role="group" aria-label="Load a sample drawing">
        ${labels.map(s=>'<button type="button" data-shape="'+s+'">'+icon(s)+s+'</button>').join('')}
      </div>
    </div>
    <div class="sk-right">
      <div class="sk-result">
        <div><span class="sk-tag">Top guess</span><strong data-guess></strong></div>
        <div><span class="sk-tag">Model score</span><strong data-pct></strong></div>
      </div>
      <small data-finalists role="status"></small>
      <div class="sk-glass">
        <canvas width="960" height="480" role="img" aria-label="Sketch pixels, hidden units and six output scores" data-net></canvas>
        <div class="sk-empty">Draw to light up the network</div>
        <div class="sk-track"><span>16 × 16 pixels</span><span>32 neurons</span><span>6 labels</span></div>
      </div>
      <div data-panel="play">
        <div class="sk-guide">
          <span><img width="420" height="887" src="/assets/billy-guide-new.webp" alt="Billy"/></span>
          <div><strong data-billy></strong><p data-explain></p></div>
          <button type="button" class="sk-call" data-sk="trick">Try 6 points</button>
        </div>
        <p class="sk-truth">The model only knows six symbols. Its score compares those six choices, even if you draw something else.</p>
      </div>
      <div data-panel="discover" hidden>
        <div class="sk-slide">
          <label for="skProgress">Drawing progress</label><output for="skProgress" data-progress></output>
          <input id="skProgress" type="range" min="0" max="100" step="1" value="100"/>
        </div>
        <div class="sk-unit">
          <canvas width="192" height="192" data-map aria-label="Selected neuron’s 16 by 16 input weights"></canvas>
          <div><label for="skUnit"></label>
            <input type="range" id="skUnit" min="1" max="32" step="1" value="1"/>
            <p data-math></p>
          </div>
        </div>
        <p class="sk-truth"><b>Mint</b> adds to a score, <i>violet</i> subtracts. Thicker outgoing lines mean a larger effect on the raw score. Tap a neuron to inspect it.</p>
      </div>
      <div data-panel="engineer" hidden>
        <div class="sk-slide">
          <label for="skOff">Supporters switched off</label><output for="skOff" data-count></output>
          <input id="skOff" type="range" min="0" max="32" step="1" value="0"/>
        </div>
        <div class="sk-compare">
          <div><span class="sk-tag">Original</span><strong data-before></strong></div>
          <span aria-hidden="true">→</span>
          <div><span class="sk-tag">Modified</span><strong data-after></strong></div>
        </div>
        <p data-status></p>
        <div class="sk-adjust">
          <button type="button" data-sk="cut">Switch off one</button>
          <button type="button" data-sk="restore">Restore all</button>
        </div>
      </div>
      <div class="sk-actions">
        <button type="button" class="sk-save" data-sk="save">Save result</button>
        <button type="button" class="sk-primary" data-sk="more"></button>
      </div>
    </div>
  </div>
  <details class="sk-notes">
    <summary>Inside the model <span>Training, math &amp; privacy</span></summary>
    <div>
      <p><strong>From ink to pixels.</strong> We center and scale each drawing into 16 × 16 cells. A cell gets brighter as the pen passes closer to its center. The model sees these 256 values, so pen speed, ink colors and the glow have no effect.</p>
      <p><strong>Inside the network.</strong> Each hidden neuron multiplies the 256 values by its own learned weights and adds a bias. ReLU sets negative totals to zero. The two columns in the middle show the same layer of neurons. Each label has its own weighted sum of the 32 activations plus a bias. Softmax turns the six totals into shares that sum to 100% before rounding.</p>
      <p><strong>What it learned.</strong> We trained on 12,000 computer-generated drawings, 2,000 per label, using variations in shape, angle and wobble. All training stars had five points. The model got 1,779 of 1,800 fresh drawings from that generator right. People can draw differently. A high score can still be wrong.</p>
      <p><strong>What stays private.</strong> Inference runs on this device. We never upload your drawing or use it for training. Save result keeps a text summary in this browser. Drawing again resets the neuron switches. Switching them off changes just this calculation.</p>
    </div>
  </details>
  <p class="sk-sr" role="status" aria-live="polite" data-live></p>
</section>`;

function paintWeights(c, values) {
  const max = Math.max(...values.map(Math.abs),.00001);
  c.fillStyle='#090f20';
  c.fillRect(0,0,192,192);
  for (let i=0; i<values.length; i++) {
    c.globalAlpha = .09 + .91*Math.abs(values[i])/max;
    c.fillStyle = values[i]>0?'#5effc9':'#cc8eff';
    c.fillRect((i%16)*12,Math.floor(i/16)*12,11,11);
  }
  c.globalAlpha=1;
}

export function mount(root, api) {
  root.innerHTML=markup;
  const $ = selector=>root.querySelector(selector);
  const part = key=>$('[data-'+key+']');
  const button = key=>$('[data-sk="'+key+'"]');
  const pad = part('ink'), scan = part('net'), map = part('map');
  const inkCtx=pad.getContext('2d'), netCtx=scan.getContext('2d'), mapCtx=map.getContext('2d');
  const replay=$('#skProgress'), unit=$('#skUnit'), disable=$('#skOff');
  const shapes=[...root.querySelectorAll('[data-shape]')];
  const panels=[...root.querySelectorAll('[data-panel]')];
  const pane=$('.sketch');
  const ui=Object.fromEntries(['note','hint','phone','guess','pct','billy','explain','progress',
    'math','count','before','after','status','live'].map(k=>[k,part(k)]));
  let mode='play', sample='Star', paths=example(sample), replace=true;
  let clock=timeline(paths), fraction=1, playing=false, previous=0, frame=0;
  let active=null, base=null, trace=null, rank=[], current=paths;
  let removed=0, focus=-1, locked=false, disposed=false, dirty=true, lastPaint=0;
  const output = t => labels[t.winner]+' '+percent(t.scores[t.winner]);
  const canMove = ()=>api.motion() && !document.hidden;

  function render(time) {
    paintInk(inkCtx,current,time);
    if (trace) paintScan(netCtx,trace,time,mode==='discover'?focus:-1);
  }

  function tick(now) {
    frame=0;
    if (disposed || document.hidden) return;
    const motion=canMove();
    if (playing && (!motion || !previous)) previous=now;
    if (playing && !motion) {playing=false; fraction=1; dirty=true;}
    if (dirty || now-lastPaint >= (playing?34:66)) {
      if (playing) {
        fraction=limit(fraction+(now-previous)/Math.max(2100,Math.min(4800,clock.length*920)));
        previous=now;
        if(fraction>=1)playing=false;
        dirty=true;
      }
      if (dirty) compute(!playing && active===null);
      render(motion?now*.001:0);
      lastPaint=now;
    }
    if (motion && (playing || current.length)) wake();
  }
  function wake() {
    if (!frame && !disposed && !document.hidden) frame=requestAnimationFrame(tick);
  }

  function announce() {
    ui.live.textContent=trace?'Top guess '+output(trace)+'. '+(mode==='engineer'?ui.status.textContent:''):'Draw a longer line or choose a sample.';
  }
  function playCopy() {
    const trick=sample==='Spark';
    button('trick').textContent=trick?'Try 5 points':'Try 6 points';
    if (trick && fraction===1 && trace) {
      ui.billy.textContent=trace.winner===1?'A star fooled the model.':'Look at the extra point.';
      ui.explain.textContent='Every training star had five points. This one has six. A high score can still be wrong.';
    } else if (sample==='Star' && fraction===1) {
      ui.billy.textContent='One extra point. Same guess?';
      ui.explain.textContent='This star has five points. Predict what happens with six, then try it.';
    } else if (sample==='Circle' && fraction===1) {
      ui.billy.textContent='Turn your circle into a sun.';
      ui.explain.textContent='Draw a few rays around it. How many does it take to change the guess?';
    } else {
      ui.billy.textContent='Can you change the guess?';
      ui.explain.textContent='Try one extra stroke or compare a five-point star with a six-point star.';
    }
  }
  function discoverCopy() {
    ui.progress.textContent=Math.round(fraction*100)+'%';
    replay.value=Math.round(fraction*100);
    replay.disabled=!clock.length;
    unit.disabled=!base;
    map.hidden=!base;
    const name=$('label[for="skUnit"]');
    if(!base) {
      name.textContent='Select a neuron';
      ui.math.textContent='Advance the drawing to see it light up.';
      return;
    }
    if (!locked) focus=rank[0]??0;
    unit.value=focus+1;
    const u=inspectUnit(base,focus);
    name.textContent='Neuron '+(focus+1)+' of 32 · input weights';
    ui.math.textContent='ReLU('+fixed(u.sum)+') = '+fixed(u.activation)+
      '. For '+labels[base.winner]+', multiply by '+fixed(u.weight)+' to add '+fixed(u.contribution)+' to the raw score.';
    paintWeights(mapCtx,u.inputWeights);
  }
  function engineerCopy() {
    disable.max=rank.length || 1;
    disable.value=removed;
    disable.disabled=!rank.length;
    ui.count.textContent=removed+' of '+rank.length;
    ui.before.textContent=base?output(base):'—';
    ui.after.textContent=trace?output(trace):'—';
    ui.after.dataset.flip=String(Boolean(base && base.winner!==trace.winner));
    button('cut').disabled=removed>=rank.length;
    button('restore').disabled=!removed;
    ui.status.textContent=!base?'Draw or choose a sample first.':!rank.length?
      'No active units add to this label. Try another sketch.':
      !removed?'Start with the neuron that adds the most to '+labels[base.winner]+'.':
      base.winner!==trace.winner?'The same pixels now get a different label. Restore the neurons to check.':
      removed===rank.length?'It kept its guess. Other outputs changed too, and the biases still count.':
      'Still '+labels[trace.winner]+'. Try another. Each neuron can affect all six labels.';
  }
  function finalists(t){
    return t.order.slice(0,2).map(i=>labels[i]+' '+percent(t.scores[i])).join(' / ');
  }
  let beforeStroke='';
  function compute(speak) {
    dirty=false;
    current=prefix(clock,fraction);
    base=readInk(current);
    rank=base?supporters(base):[];
    removed=Math.min(removed,rank.length);
    trace=mode==='engineer' && removed ? evaluate(base.pixels,rank.slice(0,removed)) : base;
    ui.note.textContent=playing?'Replaying':sample?'Sample':'Your ink';
    ui.hint.textContent=!paths.length?'Draw here':replace?'Draw to replace':sample?'Draw to add ink':'';
    ui.phone.textContent=trace?output(trace):'';
    ui.guess.textContent=trace?labels[trace.winner]:'Waiting';
    ui.pct.textContent=trace?percent(trace.scores[trace.winner]):'—';
    if(active===null&&!playing){
      const comparison=beforeStroke&&!sample&&mode==='play'?'Before · '+beforeStroke+' → ':'';
      $('[data-finalists]').textContent=trace&&fraction===1?comparison+finalists(trace):'';
    }
    scan.style.visibility=trace?'visible':'hidden';
    $('.sk-empty').hidden=!!trace;
    scan.setAttribute('aria-label',trace?'Six model scores. '+trace.order.map(i=>labels[i]+' '+percent(trace.scores[i])).join(', '):'No drawing yet');
    for(const node of shapes) node.setAttribute('aria-pressed',String(node.dataset.shape===sample));
    button('clear').disabled=button('undo').disabled=!paths.length;
    button('replay').hidden=!api.motion() || mode==='engineer';
    button('replay').disabled=!clock.length;
    button('replay').textContent=playing?'Pause':fraction>0 && fraction<1?'Resume':'Replay ink';
    button('save').disabled=!trace || playing || active!==null;
    if(mode==='play') playCopy();
    if(mode==='discover') discoverCopy();
    if(mode==='engineer') engineerCopy();
    if(speak)announce();
  }
  function update(speak=true) {
    compute(speak);
    render(canMove()?performance.now()*.001:0);
    wake();
  }
  function stop() {
    playing=false;
    previous=0;
  }
  function release() {
    const id=active;
    active=null;
    if(id!==null && pad.hasPointerCapture?.(id)) pad.releasePointerCapture(id);
  }
  function edit() {
    stop();
    fraction=1; removed=0; locked=false; replace=false;
    sample=null;
    clock=timeline(paths);
    dirty=true;
  }
  function choose(name) {
    release();
    paths=example(name);
    edit();
    sample=name;
    update();
    api.sound();
  }
  function eventPoint(e) {
    const bounds=pad.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const point=[limit((e.clientX-bounds.left)/bounds.width),limit((e.clientY-bounds.top)/bounds.height)];
    const path=paths.at(-1), prev=path.at(-1);
    if (!prev || Math.hypot(point[0]-prev[0],point[1]-prev[1])>.0035) {
      if (path.length<1400) path.push(point);
      else return;
      dirty=true;
    }
  }
  pad.onpointerdown=e=>{
    if(active!==null || e.button!==0 || e.isPrimary===false) return;
    e.preventDefault();
    beforeStroke=!replace&&base&&fraction===1?finalists(base):'';
    if(replace)paths=[];
    if(paths.length>=48){
      ui.live.textContent=ui.hint.textContent='48 strokes · Undo or clear to continue';
      return;
    }
    pad.setPointerCapture(e.pointerId);
    active=e.pointerId;
    paths.push([]);
    edit();
    eventPoint(e);
    wake();
  };
  pad.onpointermove=e=>{
    if(active===null || e.pointerId!==active)return;
    const points=e.getCoalescedEvents?.();
    if(points?.length) for(const p of points)eventPoint(p);
    else eventPoint(e);
    wake();
  };
  function finish(e) {
    if(active===null || e.pointerId!==active) return;
    if(e.type==='pointerup')eventPoint(e);
    if(e.type==='pointercancel' || !paths.at(-1).length)paths.pop();
    release();
    clock=timeline(paths);
    update();
    if(base){api.complete();api.sound();}
  }
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=finish;
  for (const node of shapes) node.onclick=()=>choose(node.dataset.shape);
  button('trick').onclick=()=>choose(sample==='Spark'?'Star':'Spark');
  for(const action of ['undo','clear']) button(action).onclick=()=>{
    release();beforeStroke='';
    if(action==='clear')paths=[];
    else paths.pop();
    if(!paths.length)api.clearPick?.();
    edit(); update();
  };
  button('replay').onclick=()=>{
    if(active!==null)return;
    if(playing){stop();update();return;}
    if(fraction>=1) fraction=0;
    playing=true;
    previous=performance.now();
    update(false);
  };
  replay.oninput=()=>{
    if(active!==null)return;
    stop();
    fraction=Number(replay.value)/100;
    update(false);
  };
  replay.onchange=announce;
  unit.oninput=()=>{
    focus=Number(unit.value)-1;
    locked=true;
    update(false);
  };
  // A click near either column of neurons selects the nearest unit.
  // The range control provides the same action for touch and keyboard.
  scan.onclick=e=>{
    if(mode!=='discover' || !base)return;
    const rect=scan.getBoundingClientRect();
    const x=(e.clientX-rect.left)*960/rect.width;
    const y=(e.clientY-rect.top)*480/rect.height;
    if(x<341 || x>549 || !Number.isFinite(x+y))return;
    const column=Number(x>445);
    const row=Math.min(15,Math.max(0,Math.round((y-31-13*column)/27)));
    unit.value=1+row*2+column;
    unit.oninput();
  };
  function mute(n){
    if(active!==null)return;
    removed=Math.max(0,Math.min(n,rank.length));
    update();
  }
  disable.oninput=()=>mute(Number(disable.value));
  button('cut').onclick=()=>{mute(removed+1);api.sound();};
  button('restore').onclick=()=>mute(0);
  button('more').onclick=()=>mode==='engineer'?api.next():api.go(mode==='play'?'discover':'engineer');
  function saveResult(){
    if(!trace || playing || active!==null)return;
    const what=sample==='Spark'?'Six-point star':sample?sample+' sample':'My drawing';
    const pct=fraction<1?' at '+Math.round(fraction*100)+'% of the stroke path':'';
    const detail=mode==='engineer' && removed?
      ' With '+removed+' of '+rank.length+' supporting neurons off, it guessed '+output(trace)+'.':
      mode==='discover'?' Neuron '+(focus+1)+' contributed '+fixed(inspectUnit(base,focus).contribution)+' to its raw score.':'';
    api.save(what+pct+' · Model guess '+output(base)+'.'+detail);
  }
  // A touch immediately after drawing can end without a compatibility click.
  // Accept a short tap inside the button, never a scroll or cancelled gesture.
  const saveButton=button('save');
  let tap=null, lastTap=-Infinity;
  saveButton.onpointerdown=e=>{
    tap=e.pointerType==='touch' && e.isPrimary && !saveButton.disabled ? e : null;
  };
  saveButton.onpointercancel=()=>{tap=null;};
  saveButton.onpointerup=e=>{
    const start=tap;
    tap=null;
    if(!start || start.pointerId!==e.pointerId || saveButton.disabled ||
      Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)>10 ||
      !saveButton.contains(document.elementFromPoint(e.clientX,e.clientY)))return;
    lastTap=e.timeStamp;
    saveResult();
  };
  saveButton.onclick=e=>{
    if(e.detail && e.timeStamp-lastTap<650)return;
    saveResult();
  };
  function view(name){
    release(); stop();
    clock=timeline(paths);
    mode=name; fraction=1;
    pane.dataset.screen=name;
    $('.sk-head h3').innerHTML=names[mode];
    $('.sk-head p').textContent=tips[mode];
    for (const node of panels)node.hidden=node.dataset.panel!==mode;
    button('more').textContent={play:'Look inside →',discover:'Test neurons →',engineer:'Teach Billy to Walk →'}[mode];
    update();
  }
  function pause(){
    release(); stop();
    clock=timeline(paths);
    cancelAnimationFrame(frame);
    frame=0;
    dirty=true;
  }
  function visibility(){
    if(document.hidden)pause();
    else update(false);
  }
  document.addEventListener('visibilitychange',visibility);
  view('play');
  return {view,pause,destroy(){
    disposed=true;
    pause();
    document.removeEventListener('visibilitychange',visibility);
  }};
}
