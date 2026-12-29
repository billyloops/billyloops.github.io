import {maps,labelAt,same,score} from './playground-model.js';
import {draw} from './playground-art.js';

const names=['Sun','Moon'];
const coords=([x,y])=>String.fromCharCode(65+x)+(y+1);
const modes={
  play:['Light the <em>sky.</em>','Place examples in empty squares. Get the AI to predict all six circled symbols.'],
  discover:['Follow the <em>vote.</em>','Select a circled symbol. The dotted lines show which examples voted on it.'],
  engineer:['Bend the <em>border.</em>','Change how the AI measures distance. Can you keep all six predictions right?']
};

export function mount(root,api) {
  root.innerHTML=`
    <section class="pg">
      <header><h3></h3><p></p></header>
      <div class="pg-layout">
        <div>
          <div class="pg-toolbar">
            <button data-pg="sun"><span aria-hidden="true">☀</span> Sun</button>
            <button data-pg="moon"><span aria-hidden="true">☾</span> Moon</button>
            <button data-pg="hint">Hint</button>
            <button data-pg="undo">Undo</button>
            <button data-pg="clear">Clear</button>
          </div>
          <div class="pg-map">
            <canvas width="1080" height="840" aria-hidden="true"></canvas>
            <div class="pg-grid" role="group" aria-label="Star map. Use arrow keys to move and Enter to place or inspect."></div>
          </div>
          <div class="pg-key"><span>◆ Your examples</span><span>◯ Test stars</span><span>✓ Correct</span></div>
        </div>
        <div class="pg-lab">
          <div class="pg-score">
            <div><span class="pg-mark"></span><strong></strong></div>
            <div class="pg-meter" aria-hidden="true">${'<i></i>'.repeat(6)}</div>
            <p role="status"></p>
          </div>
          <div class="pg-dials" hidden>
            <div class="pg-ks"><b>Neighbors</b>${[1,3,5].map(n=>'<button data-pg="k'+n+'">'+n+'</button>').join('')}</div>
            <label>Horizontal scale <output></output>
              <input type="range" min="0.25" max="3" step="0.25" value="1" aria-label="Horizontal scale"/>
            </label>
            <p>At 2×, moving one square sideways counts as far as two squares up.</p>
          </div>
          <div class="pg-read">
            <div class="pg-mark">Inside the prediction</div>
            <p></p>
            <button data-pg="inspect">Inspect next star</button>
          </div>
          <div class="pg-nav">
            <button data-pg="save">Save result</button>
            <button data-pg="more"></button>
          </div>
          <div class="pg-sets" aria-label="Star maps" role="group">
            ${maps.map((map,i)=>'<button data-pg="map'+i+'">'+map.name+'</button>').join('')}
          </div>
          <details>
            <summary>How to play and how it learns</summary>
            <p>Pick Sun or Moon, then tap an empty square. A diamond is a labeled example. Tap it with the same brush to remove it or the other brush to change it. Keyboard players can use the arrows and Enter.</p>
            <p>This is k-nearest neighbors. The model stores your examples. For any location it finds the closest k examples, or all of them if there are fewer. The majority wins. A tied vote follows the closest example. Equal distances favor the earlier example.</p>
            <p>Orange means a sun prediction, blue means a moon. The six circles are test points, never training examples. Their score tells you how well this map fits those six points. Because you can see the answers, a perfect score here cannot guarantee good predictions on unseen stars.</p>
            <p>Each map keeps its own settings until you reset or close the mission. Only saved summaries go in your notebook.</p>
          </details>
        </div>
      </div>
    </section>`;
  const $=s=>root.querySelector(s);
  const btn=id=>$('[data-pg="'+id+'"]');
  const press=(id,on)=>btn(id).setAttribute('aria-pressed',String(on));
  const grid=$('.pg-grid'), panel=$('.pg'), heading=$('.pg-score strong');
  const states=maps.map((_,i)=>({
    examples:i?[]:[[1,3,0]], undo:[], k:1, stretch:1, focus:i?0:3, brush:i?0:1
  }));
  let index=0,state=states[0],mode='play',cursor=34,results;
  const cells=Array.from({length:63},(_,i)=>{
    const el=document.createElement('button');
    el.type='button';
    el.dataset.cell=String(i);
    el.tabIndex=i===cursor?0:-1;
    grid.append(el);
    return el;
  });
  const point=i=>[i%9,Math.floor(i/9)];
  function aim(i) {
    cells[cursor].tabIndex=-1;
    cursor=i;
    cells[i].tabIndex=0;
  }
  grid.onkeydown=e=>{
    const [x,y]=point(cursor);
    const step={ArrowLeft:x?-1:0,ArrowRight:x<8?1:0,ArrowUp:y?-9:0,ArrowDown:y<6?9:0}[e.key];
    if(step===undefined)return;
    e.preventDefault();
    aim(cursor+step);
    cells[cursor].focus();
  };
  function render(){
    const map=maps[index];
    const {examples,k,stretch,focus,brush}=state;
    const previous=state.results;
    results=score(map,examples,k,stretch);
    state.results=results;
    const changed=previous?results.filter((r,i)=>r.hit!==previous[i].hit):[];
    const feedback=changed.map(r=>coords(r.star)+(r.hit?' ✓':' ✗')).join(' · ');
    if(changed.length)state.hint=false;
    const count=results.filter(s=>s.hit).length;
    const win=count===6;
    const n=examples.length;
    const active=results[focus];
    const show=mode!=='play';
    draw($('canvas'),examples,results,k,stretch,show?focus:null);
    for(const [i,button] of cells.entries()){
      const cell=point(i);
      const test=results.find(s=>same(s.star,cell));
      const dot=examples.find(p=>same(p,cell));
      const label=test?'Inspect '+names[test.star[2]]+', predicted '+(names[test.label]||'nothing'):
        dot?(dot[2]===brush?'Remove ':'Replace ')+names[dot[2]]:'Place '+names[brush];
      button.setAttribute('aria-label',coords(cell)+' · '+label);
    }
    press('sun',brush===0);press('moon',brush===1);
    maps.forEach((_,i)=>press('map'+i,i===index));
    for(const num of [1,3,5])press('k'+num,k===num);
    $('.pg-dials input').value=stretch;
    $('.pg-dials output').textContent=stretch+'×';
    btn('undo').disabled=!state.undo.length;
    btn('clear').disabled=btn('save').disabled=!n;
    panel.classList.toggle('pg-won',win);
    heading.textContent=count+' / 6';
    $('.pg-score .pg-mark').textContent=map.name+' · '+n+' example'+(n===1?'':'s');
    $('.pg-meter').querySelectorAll('i').forEach((el,i)=>el.classList.toggle('pg-lit',i<count));
    const guidance=win?'Sky complete! Try fewer examples or switch maps.':
      !n?'Place your first '+names[brush].toLowerCase()+' on a plus sign.':
      show?'Change one example and watch the vote.':
      'Place a matching symbol near a star marked ✗.';
    btn('hint').disabled=win;
    press('hint',!!state.hint);
    $('.pg-score p').textContent=(feedback?feedback+' · ':'')+count+' of 6 correct. '+(state.hint?map.hint:guidance);
    const {star,votes,suns,moons,label}=active;
    $('.pg-read p').textContent=!show?
      (k===1?'The nearest example colors each square. ':'The nearest examples vote on each square. ')+
      'Tap a circle to see why it got that color.':
      coords(star)+' needs a '+names[star[2]].toLowerCase()+'. '+(!n?'No examples yet.':
      'Votes for sun '+suns+', moon '+moons+'. '+(suns===moons?'Tie. ':'')+
      names[label]+' wins. Nearest example '+coords(votes[0].point)+' is '+Math.sqrt(votes[0].d2).toFixed(2)+' units away.');
    btn('inspect').textContent=show?'Inspect next star':'Inspect a vote';
    btn('more').textContent=mode==='engineer'?'Next mission →':mode==='discover'?'Tune the model →':
      win && index<2?'Next map →':'Discover →';
    if(win)api.complete?.();
    else api.clearPick?.();
  }
  function edit(next){
    if(next===state.examples)return;
    if(state.undo.length>=64)state.undo.shift();
    state.undo.push(state.examples);
    state.examples=next;
  }
  function changeMap(i){index=i;state=states[i];}
  function inspect(i){
    state.focus=i;
    if(mode==='play')api.go('discover');
    else render();
  }
  grid.onclick=e=>{
    if(!e.target.hasAttribute('data-cell'))return;
    const i=Number(e.target.dataset.cell);
    aim(i);
    const cell=point(i);
    const star=results.findIndex(s=>same(s.star,cell));
    if(star>=0)return inspect(star);
    edit(labelAt(maps[index],state.examples,cell,state.brush));
    render();
    api.sound();
  };
  panel.onclick=e=>{
    const action=e.target.closest('[data-pg]')?.dataset.pg;
    if(!action)return;
    const hits=results.filter(r=>r.hit).length;
    switch(action){
      case 'sun':case 'moon':state.brush=Number(action==='moon');break;
      case 'hint':state.hint=!state.hint;break;
      case 'undo':if(state.undo.length)state.examples=state.undo.pop();break;
      case 'clear':edit([]);break;
      case 'inspect':return inspect(mode==='play'?state.focus:(state.focus+1)%6);
      case 'save':{
        const n=state.examples.length;
        return api.save(maps[index].name+' · '+hits+'/6 stars predicted with '+n+' example'+(n===1?'':'s')+
          '. k = '+state.k+', horizontal scale '+state.stretch+'×.');
      }
      case 'more':
        if(mode==='engineer')return api.next();
        if(mode==='discover')return api.go('engineer');
        if(hits<6 || index===2)return api.go('discover');
        changeMap(index+1);break;
      default:
        if(action.startsWith('map'))changeMap(+action.slice(3));
        else if(action.startsWith('k'))state.k=+action.slice(1);
    }
    render();api.sound();
  };
  $('.pg-dials input').oninput=e=>{state.stretch=+e.target.value;render();};
  function view(name){
    mode=name;
    $('.pg header h3').innerHTML=modes[name][0];
    $('.pg header p').textContent=modes[name][1];
    $('.pg-dials').hidden=name!=='engineer';
    render();
  }
  view('play');
  return {view,pause(){},destroy(){panel.remove();}};
}
