import {initial, train, START, W} from '../../assets/loophole-model.js';
const get=id=>document.getElementById(id);
import {initEngagement} from '../../assets/engagement.js?v=bundle1';
const stats=initEngagement();
get('lessonStats').onclick=()=>stats.open();
const grid=get('grid');
const course=initial();
const squares=Array.from({length:40},(_,i)=>{
  const tile=document.createElement('div');
  tile.className=course.walls.includes(i)?'wall':i===course.coin?'coin':i===course.flag?'flag':'';
  grid.append(tile);
  return tile;
});
const player=document.createElement('img');
player.src='../../assets/character/avatar-256.webp';
player.alt='';
grid.append(player);
let timer;
function place(cell,score,steps,spent){
  player.style.left=((cell%W+.5)*100/W)+'%';
  player.style.top=((Math.floor(cell/W)+.5)*20)+'%';
  squares[cell].classList.add('trail');
  squares[course.coin].classList.toggle('spent',spent);
  get('score').textContent=steps+' steps · '+score+' points';
}
function prompt(label,title,body,actions,focus=true){
  get('progress').textContent=label;
  get('ask').textContent=title;
  get('explain').textContent=body;
  const choices=get('choices');
  choices.replaceChildren();
  for(const [text,handler] of actions){
    const el=document.createElement(typeof handler==='string'?'a':'button');
    el.textContent=text;
    el.className='btn';
    if(typeof handler==='string')el.href=handler;
    else el.onclick=handler;
    choices.append(el);
  }
  if(focus)choices.firstElementChild?.focus({preventScroll:true});
}
function resetBoard(){
  clearTimeout(timer);
  squares.forEach(tile=>tile.classList.remove('trail'));
  place(START,0,0,false);
}
function play(once,guess){
  resetBoard();
  if(!once)stats.track("lesson","loophole","begin");
  const model=train({...course,once});
  model.learn(1400);
  const {path,won,loop}=model.replay();
  const last=path.at(-1);
  // Show the learned repeat twice so the player can see the score rise.
  if(!won){
    const lap=path.slice(loop+1);
    const gain=last.score-path[loop].score;
    path.push(...lap.map(s=>({...s,score:s.score+gain})));
  }
  let index=0;
  let finished=false;
  function finish(){
    if(finished)return;
    finished=true;
    clearTimeout(timer);
    for(;index<path.length;index++)draw();
    if(won){
      if(once)stats.track("lesson","loophole","finish");
      prompt('03 / 03 · Compare','Flag reached!', 'I collected one coin and reached the flag in '+(path.length-1)+' steps for '+last.score+' points. A return trip now costs 2 points. You fixed the incentive without moving the flag.',[['Share result', async()=>{
        const {showResult}=await import('../../assets/scorecard.js?v=1');
        if(get('ask').textContent==='Flag reached!')showResult({id:'loophole',won:true,guided:true,points:last.score,steps:path.length-1},action=>stats.track('share','loophole',action));
      }],['Play the full game ↗','../../#mission=loophole']]);
    }else{
      prompt('02 / 03 · Fix the rule',guess==='coin'?'You called it!':'I skipped the flag!', 'Each round trip earns 10 points and costs 2. I can gain 8 points over and over. Make the coin pay just once and train me again.',[['Pay once & retrain',()=>play(true)]]);
    }
  }
  function draw(){
    const step=path[index];
    place(step.cell,step.score,index,once&&step.coins>0);
  }
  function advance(){
    if(++index>=path.length)return finish();
    draw();
    timer=setTimeout(advance,330);
  }
  prompt(once?'02 / 03 · Retrain':'01 / 03 · Observe',once?'Coin pays once':'Coin pays every time','Watch the route and the score as Billy follows the policy he learned.',[['Skip animation',finish]]);
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)finish();
  else timer=setTimeout(advance,300);
}
const start=['progress','ask','explain'].map(id=>get(id).textContent);
function restart(focus){
  resetBoard();
  prompt(...start,[['Collect coins',()=>play(false,'coin')],['Reach the flag',()=>play(false,'flag')]],focus);
}
get('reset').onclick=()=>restart(true);
restart(false);
