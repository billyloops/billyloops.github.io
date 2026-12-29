import {puzzle,predict,hints,edited} from './pixel-model.js';
import {btn,knob,stage} from './wave.js';
const limit=12;
export function mount(root,api){
  const cells=Array.from({length:80},(_,i)=>'<button type="button" data-cell="'+i+'" tabindex="'+(i?-1:0)+'"></button>').join('');
  const {el,q,range,say,pressed,reward,...shell}=stage(root,api,{
    id:'pixel',number:'09',topic:'Computer vision',headline:'Can you fool the classifier?',badge:'Pixel trickster',next:'Blind Mountain',
    board:`<div class="px-arena"><div class="px-board"><div class="wa-small">Your edit</div><div class="px-grid" role="group" aria-label="Edit the digit using taps or arrow keys and space">${cells}</div></div>
    <div class="px-reader"><div class="wa-small">Original</div><canvas width="80" height="100" aria-label="Original digit"></canvas>
    <div class="wa-small">AI reads</div><strong data-read></strong><div data-guess></div></div></div>
    <div class="wa-hud"><strong data-date></strong><span data-budget></span></div>`,
    tools:btn('undo','Undo')+btn('clear','Clear')+btn('xray','X-Ray')+btn('hint','Hint'),
    goal:'Change the AI’s answer in <b>12 pixels or fewer</b>. Keep the digit recognizable to a friend.',
    controls:`<div class="px-bars">${[0,1,2].map(()=>'<div><b></b><div><i></i></div><span></span></div>').join('')}</div>
    <div class="wa-row">${btn('daily','Daily digit')}${btn('another','Practice →','primary')}</div>
    <small data-delta role="status"></small>
    <small data-best></small>
    <div data-expert class="wa-sub" hidden>${knob('power','Edit strength',20,100,85,5)}
    <div class="wa-small" data-margin></div>
    <small>Some digits resist weaker edits. Return to 85% for the standard challenge.</small></div>`
  });
  const today=Math.floor(Date.now()/86400000);
  const grid=q('.px-grid'),buttons=Array.from(grid.children),bars=Array.from(q('.px-bars').children);
  let day=today,changes=new Set(),power=.85,scan=false,hint=-1,done=false,focus=0;
  let best={},saveText='';
  const key='billyloops.pixel.best.v1';
  try{const v=JSON.parse(localStorage.getItem(key));if(v&&typeof v==='object'&&!Array.isArray(v))best=v}catch{}
  function move(i){
    buttons[focus].tabIndex=-1;focus=i;buttons[i].tabIndex=0;buttons[i].focus({preventScroll:true});
  }
  let gap;
  function render(cell){
    const {id,input}=puzzle(day),pixels=edited(input,changes,power);
    const scores=predict(pixels),win=scores[0].id!==id;
    const rival=scores.find(o=>o.id!==id),origin=scores.find(o=>o.id===id);
    const tips=hints(input,changes,power,id,rival.id);
    const index=String(id);
    if(win&&power===.85&&(!best[index]||changes.size<best[index])){
      best[index]=changes.size;
      try{localStorage.setItem(key,JSON.stringify(best))}catch{}
    }
    const ctx=q('canvas').getContext('2d');
    ctx.fillStyle='#0a0f21';ctx.fillRect(0,0,80,100);
    const top=new Set(tips.filter(t=>t.gain>0).slice(0,6).map(t=>t.i));
    buttons.forEach((b,i)=>{
      const v=pixels[i],hot=scan&&!win&&top.has(i);
      b.style.backgroundColor='rgb('+[26+Math.round(184*v),30+Math.round(210*v),57+Math.round(198*v)].join(',')+')';
      b.classList.toggle('hot',hot);b.classList.toggle('hint',i===hint);
      b.setAttribute('aria-pressed',String(changes.has(i)));
      b.setAttribute('aria-label','Row '+(1+Math.floor(i/8))+', column '+(1+i%8)+', '+Math.round(v*100)+' percent light'+(hot?', useful edit':''));
      ctx.fillStyle='rgba(177,245,255,'+input[i]+')';ctx.fillRect(i%8*10,Math.floor(i/8)*10,9,9);
    });
    const percent=v=>(v>.999?'>99.9':v<.001?'<0.1':(v*100).toFixed(1))+'%';
    bars.forEach((bar,i)=>{
      const {id:digit,p}=scores[i];
      bar.children[0].textContent=digit;
      bar.querySelector('i').style.width=p*100+'%';
      bar.children[2].textContent=percent(p);
    });
    q('[data-read]').textContent=scores[0].id;q('[data-guess]').textContent=win?'Flipped!':'Matches';
    q('.px-reader').classList.toggle('won',win);
    q('[data-budget]').textContent=changes.size+' / 12 edits';
    q('[data-date]').textContent=day===today?'Daily · '+new Date(today*86400000).toISOString().slice(5,10)+' UTC':'Practice '+(day-today);
    q('[data-best]').textContent='Best for '+id+' at 85% strength · '+(best[index]?best[index]+' edits':'No win yet');
    const next=origin.score-rival.score;
    if(cell!==undefined){
      const direction=Math.abs(next-gap)<1e-6?'Same score gap':next<gap?'Closer to a flip':'Farther from a flip';
      q('[data-delta]').textContent='Row '+(1+Math.floor(cell/8))+', column '+(1+cell%8)+' · '+
        (win?'Now reads '+scores[0].id:done?'Original label restored':direction);
    }else if(gap!==next)q('[data-delta]').textContent='';
    gap=next;
    q('[data-margin]').textContent='Score gap · '+id+' vs '+rival.id+'  '+(origin.score-rival.score).toFixed(2);
    pressed('daily',day===today);pressed('xray',scan);
    el('undo').disabled=el('clear').disabled=!changes.size;
    el('hint').disabled=win||changes.size===limit;
    el('save').disabled=!win;
    if(win){
      saveText=(day===today?'Daily digit':'Practice')+' · '+id+' became '+scores[0].id+' in '+changes.size+' edits at '+Math.round(power*100)+'% strength.';
      if(!done)reward();
      say(saveText+' Can you still see a '+id+'? Ask a friend before showing the original.');
    }else if(changes.size===limit)say('Out of edits. Undo a change or tap a pink outline to take it back.');
    else if(hint>=0)say('Try the gold square. It gives '+rival.id+' the biggest boost relative to '+id+' right now.');
    else if(scan)say('Pink dots mark the strongest remaining edits toward '+rival.id+'. They update after each tap.');
    else say('Tap a square to lighten or darken it. Tap again to restore it. Try X-Ray for clues.');
    if(done&&!win)api.clearPick?.();
    done=win;
  }
  function reset(){changes.clear();q('[data-delta]').textContent='';hint=-1;render()}
  grid.onclick=e=>{
    const b=e.target.closest('[data-cell]');if(!b)return;
    const i=+b.dataset.cell;
    if(changes.has(i))changes.delete(i);else if(changes.size<limit)changes.add(i);else return;
    buttons[focus].tabIndex=-1;b.tabIndex=0;focus=i;
    hint=-1;render(i);
  };
  grid.onkeydown=e=>{
    const d={ArrowUp:-8,ArrowDown:8,ArrowRight:1,ArrowLeft:-1}[e.key];
    if(d){e.preventDefault();move((80+focus+d)%80)}
  };
  el('hint').onclick=()=>{
    const {input,id}=puzzle(day),rival=predict(edited(input,changes,power)).find(o=>o.id!==id);
    hint=hints(input,changes,power,id,rival.id).find(t=>t.gain>0)?.i??-1;
    render();
    if(hint>=0)move(hint);
  };
  el('undo').onclick=()=>{const i=[...changes].at(-1);changes.delete(i);hint=-1;render(i)};
  el('clear').onclick=reset;
  el('another').onclick=()=>{day++;reset()};
  el('daily').onclick=()=>{day=today;reset()};
  el('save').onclick=()=>api.save(saveText);
  el('xray').onclick=()=>{scan=!scan;hint=-1;render()};
  range('power',v=>{power=v/100;hint=-1;render()},v=>v+'%');
  function view(v){
    scan=v==='discover';q('[data-expert]').hidden=v!=='engineer';
    shell.view(v,v==='discover'?'This small classifier learned an average image for each digit from 1,280 synthetic examples. It compares all 80 pixel values with each average. X-Ray shows which edits would most improve the nearest rival’s score relative to the original.':'Scores are negative squared distances. A softmax converts them to relative percentages, not calibrated probabilities. Push the score gap below zero to flip the prediction. A smaller edit changes less of the image.');
    render();
  }
  view('play');return {view,pause(){},destroy(){delete root.dataset.waveView}};
}
