import {initial,train,START,codeFor,readCode,courses} from './loophole-model.js';
import {paintBilly,portraitReady,stepPose} from './walk-art.js?v=character2';
import {dot,rect,coin,glow,flag,sky} from './wave-art.js?v=stride1';
import {btn,knob,stage} from './wave.js';
const xy=i=>[95+i%8*110,110+Math.floor(i/8)*104];
const arrows=['→','↓','←','↑'];
export function mount(root,api){
  const {q,el,say,pressed,reward,range,...shell}=stage(root,api,{
    id:'loophole',number:'07',topic:'Reward hacking',headline:'Can you get Billy to the flag?',badge:'Rule fixer',next:'Static Sculptor',
    board:`<canvas width="960" height="612" tabindex="0" aria-label="Eight by five course. Arrow keys inspect tiles. Enter applies the selected tool in Engineer."></canvas>
      <div class="wa-hud"><strong data-state></strong><span data-count></span></div>`,
    tools:btn('xray','X-Ray')+btn('replay','Replay')+btn('step','Step →')+btn('edit','Edit course'),
    goal:'Lumi’s challenge: Billy wants points. Train him to <b>reach the flag</b>.',
    controls:`<div class="wa-stats"><span>Steps<strong data-steps>0</strong></span><span>Coins<strong data-coins>0</strong></span><span>Score<strong data-score>0</strong></span></div>
    ${btn('train','Train at 100×','primary')}
    <button type="button" data-fx="share" aria-haspopup="dialog" hidden>Share result</button>
    <div class="wa-row"><select aria-label="Course" data-fx="course">${courses.map((v,i)=>'<option value="'+i+'">'+v.name+'</option>').join('')}</select>
    ${btn('once','Coin repeats')}</div>
    <div data-rewards class="wa-small"></div>
    <div class="wa-sub" data-editor hidden>
    <div class="wa-row compact">${['Wall','Coin','Flag','Portal','Erase'].map(s=>btn(s,s)).join('')}</div>
    <small>Tap a tile or drag to draw walls. Place two portals to link them. Billy starts on the blue tile.</small>
    ${knob('loot','Coin',0,20,10)}${knob('prize','Flag',10,100,40)}${knob('cost','Step cost',0,5,1)}
    <div class="wa-row">${btn('code','Get course code')}${btn('load','Load code')}</div>
    <input type="text" placeholder="Paste a course code" aria-label="Course code" maxlength="130" data-code></div>`
  });
  const canvas=q('canvas'),c=canvas.getContext('2d');
  let board=initial(),model,result,tool='Wall',mode='play',scan=false,focus=START;
  let frame,active=false,dead=false,index=0,drag=false,travel=0,firstRun=true;
  const set={};
  const step=()=>result?.path[index]||{cell:START,state:START,score:0,coins:0};
  function paint(){
    if(dead)return;
    const current=step(),t=travel;
    const g=c.createLinearGradient(0,0,960,600);
    g.addColorStop(0,'#10193c');g.addColorStop(1,'#241334');c.fillStyle=g;c.fillRect(0,0,960,612);
    glow(c,410,200,435,'#7354e858');sky(c,'#ffeaaf',0,110);
    c.textAlign='center';c.textBaseline='middle';c.lineJoin=c.lineCap='round';
    for(let i=0;i<40;i++){
      const [x,y]=xy(i),wall=board.walls.includes(i);
      const edge=i===START?'#4f8bff':i===board.flag?'#36ddaa':i===board.coin?'#f8bd51':'#425086';
      rect(c,x-51,y-45,102,101,15,'#05091e');
      rect(c,x-51,y-46,102,94,15,edge);
      rect(c,x-49,y-44,98,90,13,i===START?'#173a81':i===board.coin?'#4b352d':i===board.flag?'#0e4147':'#1a2346');
      if(wall){
        rect(c,x-51,y-52,102,96,14,'#313559');
        rect(c,x-51,y-62,102,86,14,'#8187bd');rect(c,x-48,y-59,96,80,11,'#535c8b');
        for(let j=-24;j<=24;j+=16){c.beginPath();c.moveTo(x+j-9,y-5);c.lineTo(x+j+9,y-28);c.strokeStyle='#777fb1';c.lineWidth=6;c.stroke()}
      }else if(board.gates.includes(i)){
        glow(c,x,y,55,'#ee67ffac');
        for(let j=0;j<3;j++){c.beginPath();c.ellipse(x,y,34-j*10,24-j*7,t+j*.42,0,Math.PI*2);c.strokeStyle=j%2?'#fff':'#fb99ff';c.lineWidth=4;c.stroke()}
      }
      if(i===board.flag)flag(c,x,y-5,34);
      if(i===board.coin&&current.state<40)coin(c,x,y-4,32,t*1.7);
      if(scan&&model?.episodes&&!wall&&i!==board.flag){
        const s=i+(current.state>=40?40:0),d=model.best(s);
        if(Number.isFinite(model.q[s][d])){
          rect(c,x-24,y-18,48,42,11,'#050922ca');c.fillStyle='#b3eaff';c.font='bold 38px sans-serif';c.fillText(arrows[d],x,y);
        }
      }
    }
    if(result&&index){
      c.beginPath();c.strokeStyle=scan?'#ffe37475':'#ffe374';c.lineWidth=scan?4:9;
      for(let j=0;j<=index;j++){
        const p=result.path[j],a=xy(p.cell);
        if(!j||board.gates.includes(p.cell))c.moveTo(...a);else c.lineTo(...a);
      }
      c.stroke();
      if(!scan)for(let j=0;j<index;j++)dot(c,...xy(result.path[j].cell),7,'#fffbdd');
    }
    let [x,y]=xy(current.cell);
    if(result&&index&&active&&!board.gates.includes(current.cell)){
      const [u,v]=xy(result.path[index-1].cell),f=Math.min(1,travel%1*1.3);
      x=u+(x-u)*f;y=v+(y-v)*f-13*Math.sin(Math.PI*f);
    }
    glow(c,x,y,77,'#569aff8e');
    paintBilly(c,x,y+39,.53,active&&result&&index ? stepPose(travel) : undefined);
    if(!scan&&!active&&result&&index===result.path.length-1){
      const msg=result.won?'Made it!':result.farming?'Free coins forever!':'Going in circles…';
      const pos=Math.max(154,Math.min(x,806)),top=y>170?y-142:y+59;
      rect(c,pos-141,top,282,54,20,result.won?'#8affd9':'#ffda73');
      c.fillStyle='#11162a';c.font='bold 26px Inter, sans-serif';c.fillText(msg,pos,top+28,254);
    }
    if(canvas.matches(':focus-visible')||scan){
      const [u,v]=xy(focus);c.lineWidth=4;c.strokeStyle='#fff';c.beginPath();c.roundRect(u-50,v-46,100,93,13);c.stroke();
    }
    for(const key of ['score','coins','steps'])q('[data-'+key+']').textContent=key==='steps'?index:current[key];
    q('[data-count]').textContent=(model?.episodes||0).toLocaleString('en-US')+' training runs';
  }
  function stop(){cancelAnimationFrame(frame);active=false;el('replay').textContent='Replay'}
  function ready(){
    api.clearPick?.();
    el('share').hidden=true;
    stop();result=null;index=travel=0;model=null;
    q('[data-state]').textContent=board.name;
    q('[data-rewards]').textContent='Coin +'+board.loot+'  ·  Flag +'+board.prize+'  ·  Step −'+board.cost;
    el('once').textContent=board.once?'Coin pays once':'Coin repeats';pressed('once',board.once);
    for(const k of ['replay','step','save'])el(k).disabled=true;
    el('train').textContent='Train at 100×';el('train').disabled=false;
    say(firstRun?'Will he finish or keep collecting? Train him to find out.':'The rules changed. Train again to see what Billy learns.');
    paint();
  }
  function finish(){
    stop();index=result.path.length-1;travel=index;paint();
    el('share').hidden=false;
    const last=step();
    if(result.won){
      q('[data-state]').textContent='Flag reached';
      say('Flag reached in '+index+' steps. With these rewards the best route Billy found leads to the finish. Try a different course.');
      reward();
    }else{
      q('[data-state]').textContent=result.farming?'Loophole found':'Route repeats';
      const cycle=result.path[result.loop];
      say('Billy is looping! '+(result.farming?'He earns '+(last.score-cycle.score)+' points every '+(index-result.loop)+' steps. Can you make a return trip cost more than it earns? Change the coin rule or edit rewards, then retrain.':'Increase the flag reward or change the course in Engineer.'));
      api.sound();
    }
  }
  function play(){
    stop();index=travel=0;
    if(!api.motion())return finish();
    active=true;el('replay').textContent='Pause';q('[data-state]').textContent='Following the policy';
    const start=performance.now();
    function tick(now){
      if(!active||dead)return;
      const previous=index;
      travel=(now-start)/260;index=Math.min(result.path.length-1,Math.floor(travel)+1);
      if(index!==previous&&step().coin)api.effect('coin');
      if(travel>=result.path.length-1||!api.motion())return finish();
      paint();frame=requestAnimationFrame(tick);
    }
    tick(start);
  }
  function run(){
    ready();firstRun=false;
    if(board.gates.length===1){say('Place the second portal or erase the first one in Engineer.');return}
    model=train(board);
    if(!model.possible){say('The flag is blocked. Open a path in Engineer.');return}
    active=true;el('train').disabled=true;scan=mode==='discover'||scan;
    q('[data-state]').textContent='Learning…';say('Billy is trying moves and updating their estimated rewards.');
    function batch(){
      if(dead||!active)return;
      model.learn(api.motion()?100:1800);
      paint();
      if(model.episodes<1800){frame=requestAnimationFrame(batch);return}
      result=model.replay();el('train').disabled=false;el('train').textContent='Retrain';
      for(const k of ['save','step','replay'])el(k).disabled=false;
      say('Following Billy’s highest-rated moves.');play();
    }
    batch();
  }
  el('train').onclick=run;
  el('replay').onclick=()=>{if(active){stop();paint();q('[data-state]').textContent='Paused'}else play()};
  el('step').onclick=()=>{stop();index=(index+1)%result.path.length;travel=index;if(index===result.path.length-1)finish();else{q('[data-state]').textContent='Step by step';paint()}};
  el('once').onclick=()=>{board.once=!board.once;ready()};
  el('xray').onclick=()=>{scan=!scan;pressed('xray',scan);paint();say(scan?model?.episodes?'Tap a tile to see the estimated future points for each move.':'Train Billy to reveal the best move on each tile.':'X-Ray off. Follow the gold route.')};
  el('edit').onclick=()=>api.go(mode==='engineer'?'play':'engineer');
  for(const key of ['loot','prize','cost'])set[key]=range(key,n=>{board[key]=n;ready()});
  function change(b){
    board=b;for(const k in set)set[k](board[k]);focus=START;ready();
  }
  let shared;
  el('course').onchange=e=>change(e.target.value==='custom'?readCode(shared):initial(+e.target.value));
  function choose(k){
    tool=k;for(const v of ['Wall','Flag','Coin','Portal','Erase'])pressed(v,v===k);
  }
  for(const k of ['Wall','Flag','Coin','Portal','Erase'])el(k).onclick=()=>choose(k);
  choose('Wall');
  el('code').onclick=()=>{
    if(board.gates.length===1)return say('Complete the portal pair first.');
    const field=q('[data-code]');field.value=codeFor(board);field.focus();field.select();
    say('Copy this code. A friend can paste it in Engineer and choose Load code.');
  };
  el('load').onclick=()=>{
    const b=readCode(q('[data-code]').value.trim());
    if(!b)return say('Check the course code and try again.');
    if(!el('course').querySelector('[value=custom]'))el('course').add(new Option('Shared course','custom'));
    shared=codeFor(b);el('course').value='custom';change(b);
  };
  function use(i){
    focus=i;paint();
    if(mode!=='engineer'||scan){
      if(!model?.episodes)return say('Train first, then tap a tile to inspect its moves.');
      if(i===board.flag||board.walls.includes(i))return say(i===board.flag?'The flag ends a run.':'Walls block movement.');
      const scores=model.q[i+(step().state>=40?40:0)];
      say('Estimated return   '+scores.map((v,k)=>arrows[k]+' '+(Number.isFinite(v)?v.toFixed(1):'blocked')).join('   '));return;
    }
    if([START,board.flag,board.coin].includes(i))return say('The start is fixed. Move the coin or flag by placing it on another tile.');
    const {walls,gates}=board;
    if(tool==='Wall'&&walls.includes(i))return;
    board.walls=walls.filter(n=>n!==i);board.gates=gates.filter(n=>n!==i);
    if(tool==='Wall')board.walls.push(i);
    if(tool==='Portal')board.gates=[...board.gates.slice(-1),i];
    if(tool==='Coin'||tool==='Flag')board[tool.toLowerCase()]=i;
    ready();
  }
  function hit(e){
    const r=canvas.getBoundingClientRect(),x=Math.round(((e.clientX-r.left)/r.width*960-95)/110),y=Math.round(((e.clientY-r.top)/r.height*612-110)/104);
    if(x>=0&&x<8&&y>=0&&y<5&&(!drag||focus!==x+y*8))use(x+y*8);
  }
  canvas.onpointerdown=e=>{
    if(mode!=='engineer'||scan||!e.isPrimary)return;
    hit(e);drag=['Wall','Erase'].includes(tool);canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{if(drag&&e.isPrimary)hit(e)};
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=false};
  canvas.onclick=e=>{if(mode!=='engineer'||scan)hit(e)};
  canvas.onkeydown=e=>{
    const d={ArrowUp:-8,ArrowDown:8,ArrowRight:1,ArrowLeft:-1}[e.key];
    if(d){e.preventDefault();focus=(40+focus+d)%40;paint()}
    if(e.key==='Enter'||e.key===' '){e.preventDefault();use(focus);api.sound()}
  };
  canvas.onfocus=canvas.onblur=paint;
  el('share').onclick=()=>api.result({won:result.won,farming:result.farming,points:result.path.at(-1).score,steps:result.path.length-1});
  el('save').onclick=()=>api.save(board.name+' · '+(result.won?'Finished in '+(result.path.length-1)+' steps':'Found a loop')+' · '+result.path.at(-1).score+' points · '+(board.once?'single':'repeating')+' coin.');
  function view(v){
    mode=v;scan=v==='discover';pressed('xray',scan);
    q('[data-editor]').hidden=v!=='engineer';
    el('edit').textContent=v==='engineer'?'Back to play':'Edit course';
    canvas.style.touchAction=v==='engineer'?'none':'auto';
    shell.view(v,v==='discover'?'X-Ray shows the move Billy values most on each tile. Q-learning updates that estimate after each move using the points earned plus 94% of the best estimated return from the next tile. The flag ends the run. A repeating coin can pay more over time.':'Change the course or rewards, then retrain from scratch. X-Ray switches the board from editing to inspection. The simulation stops a replay at the first repeated state.');
    paint();
  }
  ready();view('play');portraitReady.then(paint);
  return {view,pause(){if(active){stop();if(result)finish();else ready()}},destroy(){dead=true;stop();delete root.dataset.waveView}};
}
