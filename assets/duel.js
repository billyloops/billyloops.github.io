import {match, depths, ROUNDS, TARGET} from './duel-model.js';
import {arena} from './duel-art.js';

const side = key => key === 'L' ? 'left' : 'right';
const button = (id,text) => '<button type="button" data-duel="'+id+'">'+text+'</button>';
const template = `
<section class="duel" aria-labelledby="duelHeading">
  <header>
    <h3 id="duelHeading">Dodge the <em>scanner.</em></h3>
    <p data-d="intro"></p>
  </header>
  <div class="duel-grid">
    <div class="duel-field">
      <div class="duel-score">
        <span>You <b data-d="you">0</b></span>
        <strong data-d="round"></strong>
        <span><b data-d="ai">0</b> AI</span>
      </div>
      <canvas width="1000" height="420" aria-hidden="true"></canvas>
      <div class="duel-key">Top · You &nbsp; / &nbsp; Bottom · Scanner</div>
      <ol data-d="trail" class="duel-trail" aria-label="Moves in order"></ol>
      <div data-d="controls" class="duel-controls">
        ${button('left','← Left <kbd>A</kbd>')}${button('right','<kbd>D</kbd> Right →')}
      </div>
      <div data-d="finish" class="duel-controls" hidden>
        ${button('again','Play again')}${button('save','Save result')}
      </div>
    </div>
    <div class="duel-side">
      <div data-d="play">
        <div class="duel-kicker" data-d="lock"></div>
        <div role="status" aria-atomic="true"><h4 data-d="outcome"></h4><p data-d="feedback"></p></div>
        <p class="duel-tip" data-d="tip"></p>
        ${button('discover','Read the AI’s mind →')}
      </div>
      <div data-d="discover" hidden>
        <label for="duelReview">Review round <output for="duelReview" data-d="number"></output></label>
        <input type="range" min="1" max="9" step="1" id="duelReview">
        <p data-d="reason"></p>
        <div class="duel-votes"><span data-d="left"></span><span data-d="right"></span></div>
        <div class="duel-meter"><i data-d="ratio"></i></div>
        <p data-d="reveal" role="status"></p>
        ${button('engineer','Tune the AI →')}
      </div>
      <div data-d="engineer" hidden>
        <div class="duel-kicker">Maximum pattern length</div>
        <div class="duel-depth" role="group" aria-label="Look back this many moves">
          ${depths.map(n=>'<button type="button" data-depth="'+n+'">'+n+'</button>').join('')}
        </div>
        <p data-d="depth"></p>
        <h4 data-d="changes" role="status"></h4>
        <p>Same moves, same coin flips. Longer patterns can mean fewer examples to learn from.</p>
        ${button('apply','Start new match →')}
      </div>
      <div class="duel-foot">
        ${button('resume','Back to play')}${button('next','Next mission →')}
      </div>
    </div>
  </div>
</section>`;

export function mount(root,api) {
  root.innerHTML=template;
  const $=s=>root.querySelector(s);
  const el=k=>$('[data-d="'+k+'"]');
  const action=k=>$('[data-duel="'+k+'"]');
  const set=(key,text)=>{el(key).textContent=text;};
  const ctx=$('canvas').getContext('2d'), range=$('#duelReview');
  const demo=match(2,()=>.4);
  for(const key of 'LRLRLRRLL')demo.play(key);
  let game=match(), mode='play', depth=2, review=0, frame=0, shown=null;
  function pause(){
    if(frame)cancelAnimationFrame(frame);
    frame=0;
    arena(ctx,shown,1);
  }
  function paint(move,animate){
    shown=move;
    cancelAnimationFrame(frame);
    if(!animate || !api.motion() || document.hidden) return pause();
    const start=performance.now();
    function step(now){
      const t=Math.min(1,Math.max(0,(now-start)/420));
      arena(ctx,move,t);
      frame=t<1?requestAnimationFrame(step):0;
    }
    frame=requestAnimationFrame(step);
  }
  function draw(animate=false) {
    const play=mode==='play', inspect=mode==='discover';
    const sample=!play && !game.history;
    const source=sample?demo:game;
    const moves=play||inspect?source.moves:source.replay(depth);
    const n=inspect?review:moves.length;
    const move=moves[n-1];
    const human=moves.slice(0,n).filter(m=>m.escaped).length;
    const {done,won,best}=game.score;
    for(const key of ['play','discover','engineer'])el(key).hidden=key!==mode;
    el('controls').hidden=!play||done;
    el('finish').hidden=!play||!done;
    action('next').hidden=!done||mode!=='engineer';
    action('resume').hidden=play;
    const prefix=sample?'Demo':'Replay';
    set('you',human);set('ai',n-human);
    set('round',play?(done?'Final score':'Round '+(n+1)+' / '+ROUNDS):prefix+' '+n+' / '+moves.length);
    el('trail').innerHTML=Array.from({length:ROUNDS},(_,i)=>{
      const m=i<n?moves[i]:null;
      const label=m?'you '+side(m.pick)+', scanner '+side(m.guess)+(m.escaped?', you scored':', AI scored'):'unplayed';
      return '<li aria-label="Round '+(i+1)+', '+label+'" class="'+(m?(m.escaped?'escape':'caught'):'')+
        '"'+(i===n-1?' aria-current="step"':'')+'>'+(m?'<span>'+m.pick+'</span><small>'+m.guess+'</small>':'·')+'</li>';
    }).join('');
    paint(move,animate);
    if(play){
      $('#duelHeading').innerHTML='Dodge the <em>scanner.</em>';
      set('intro','Choose a gate. The AI guesses first and scores if it catches you. Escape '+TARGET+' times in '+ROUNDS+' rounds to win.');
      set('lock',done?'MATCH OVER  /  BEST STREAK '+best:'AI GUESS LOCKED  /  MEMORY '+game.depth);
      set('outcome',done?(won?'You won!':'The AI won.'):(move?(move.escaped?'You slipped past!':'Caught!'):'Which way will you go?'));
      set('feedback',move?'You went '+side(move.pick)+'. The scanner covered '+side(move.guess)+'. '+
        (done?'Final score, you '+human+' to AI '+(n-human)+'.':'Point to '+(move.escaped?'you':'the AI')+'. You '+human+', AI '+(n-human)+'.'):
        'The first guess is a coin flip. After that, the AI learns from your moves.');
      set('tip',done?'Replay a round to see how the AI made its guess.':
        !n?'Try a few moves in a row, then break the pattern.':
        move.tied?'The last vote was tied. A coin flip picked the gate.':
        move.pattern?'The AI looked at what you did after '+move.pattern.split('').map(side).join(' then ')+'.':
        'The AI picked the gate you used most often.');
    } else {
      $('#duelHeading').textContent=inspect?'How did it guess?':'Change its memory.';
      set('intro',(sample?'This is a demo match. ':'')+(inspect?
        'The scanner looks for repeated patterns. Move the slider to see what it knew before each guess.':
        'Try a different memory length on the same moves. Your original score stays put until you start a new match.'));
      if(inspect){
        range.max=String(moves.length);range.value=String(n);
        set('number',n+' of '+moves.length);
        set('reason',move.pattern?'What did you usually pick after '+move.pattern.split('').map(side).join(' then ')+'?':
          n===1?'First move. No evidence yet.':'Counting all earlier moves. '+(source.depth?'No repeated ending yet.':'Memory is set to zero.'));
        set('left','Left × '+move.L);set('right','Right × '+move.R);
        el('ratio').style.width=(move.L+move.R?100*move.L/(move.L+move.R):50)+'%';
        el('ratio').parentElement.hidden=!move.L&&!move.R;
        set('reveal',(move.tied?'A coin flip':'The majority vote')+' sent the scanner '+side(move.guess)+'. You went '+side(move.pick)+'. '+(move.escaped?'You escaped.':'Caught.'));
      }else{
        for(const node of root.querySelectorAll('[data-depth]'))node.setAttribute('aria-pressed',String(+node.dataset.depth===depth));
        set('depth',depth?'Match the longest familiar ending up to '+depth+' move'+(depth===1?'':'s')+'. With no match, use all earlier moves.':'Ignore order. Count all earlier left and right moves.');
        const delta=n-human-source.score.ai;
        set('changes',delta?'AI scores '+Math.abs(delta)+(delta>0?' more':' fewer')+(Math.abs(delta)===1?' point.':' points.'):'Same AI score.');
      }
    }
  }
  function view(next){
    mode=next;
    if(next==='discover')review=game.history.length||ROUNDS;
    draw();
  }
  function play(pick){
    if(mode!=='play'||!game.play(pick))return;
    api.sound();
    draw(true);
    if(game.score.done){
      api.complete?.();
      action('save').focus({preventScroll:true});
    }
  }
  function click(event){
    const node=event.target.closest('button');
    if(!node)return;
    if(node.hasAttribute('data-depth')){
      depth=+node.dataset.depth;
      draw();
      return;
    }
    const id=node.dataset.duel;
    if(id==='left'||id==='right')return play(id==='left'?'L':'R');
    if(id==='again'||id==='apply'){
      api.clearPick?.();
      game=match(id==='apply'?depth:game.depth);
      depth=game.depth;
      if(mode==='play')draw();
      else api.go('play');
      action('left').focus({preventScroll:true});
    }else if(id==='save'&&game.score.done){
      const {human,ai,best}=game.score;
      api.save('I escaped '+human+' out of '+ROUNDS+' times. Me '+human+' · AI '+ai+' · Best streak '+best+' · Memory '+game.depth+'.');
    }else if(id==='next')api.next();
    else if(id==='resume')api.go('play');
    else if(id==='discover'||id==='engineer')api.go(id);
  }
  function key(e){
    if(e.repeat||e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||
       e.target.closest('input,textarea,select,[contenteditable]'))return;
    const k=e.key.toLowerCase();
    if(k==='a'||k==='d')play(k==='a'?'L':'R');
  }
  const dialog=root.closest('dialog')||root;
  dialog.addEventListener('keydown',key);
  root.addEventListener('click',click);
  range.oninput=()=>{review=+range.value;draw();};
  draw();
  return {view,pause,destroy(){
    cancelAnimationFrame(frame);
    root.removeEventListener('click',click);
    dialog.removeEventListener('keydown',key);
    range.oninput=null;
  }};
}
