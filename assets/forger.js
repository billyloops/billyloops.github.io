import {btn,knob,stage} from './wave.js';
import {sky,glow} from './wave-art.js';
import {stamp} from './wave-two-art.js?v=1';
import {symbols,galleries,start,measure,round,boost,sample} from './forger-model.js';
const percent=v=>Math.round(v*100)+'%';
export function mount(root,api){
  const {el,q,range,pressed,say,reward,...shell}=stage(root,api,{
    id:'forger',number:'12',topic:'Generative AI',headline:'Can a copycat learn variety?',badge:'Master printmaker',next:'Fool the Hand',
    board:'<div class="fg-duo"><span>Forger</span><span>Collection</span></div><canvas width="960" height="324" aria-label="Example holographic stamps"></canvas>'+
      '<div class="fg-chart">'+symbols.map((s,i)=>'<div><span>'+s+'</span><div class="fg-bars"><i></i><i></i></div><small data-ratio="'+i+'"></small></div>').join('')+
      '</div><div class="wa-hud"><strong data-hud></strong><span data-round></span></div>',
    tools:btn('train','Train','primary')+btn('step','Step')+btn('xray','X-Ray')+btn('reset','Reset')+btn('rewind','Rewind'),
    goal:'Match <b>95%</b> of the collection. Train the orange Forger to copy the blue mix of stamps while the Detective tries to spot fakes.',
    controls:'<div class="wa-stats"><span>Match<strong data-match></strong></span><span>Top design<strong data-peak></strong></span></div>'+
      '<label class="wa-between">Collection<select data-fx="gallery">'+galleries.map(({name},i)=>'<option value="'+i+'">'+name+'</option>').join('')+'</select></label>'+
      '<div class="wa-row">'+btn('steady','Balanced')+btn('risk','Overdrive')+'</div>'+
      knob('speed','Forger speed',1,24,2)+knob('detective','Detective speed',1,12,2)+
      '<div class="wa-sub" data-hand hidden><span class="wa-small">Boost one design</span><div class="wa-row compact">'+symbols.map((s,i)=>btn('add'+i,s)).join('')+'</div><small data-detail></small></div>'
  });
  const c=q('canvas').getContext('2d'),rows=[...root.querySelectorAll('.fg-chart>div')];
  let gallery=0,state=start(),speed=2,detective=2,xray=false,timer;
  const challenge=document.createElement('div');
  challenge.className='fg-case wa-sub';
  challenge.innerHTML='<span class="wa-small">Play Detective</span><div class="wa-row">'+btn('left','Left')+btn('right','Right')+btn('deal','Deal pair')+'</div><div role="status" data-clue></div>';
  q('.wa-tools').after(challenge);
  let correct=0,tries=0;
  function clearPair(){
    el('left').hidden=el('right').hidden=true;
    q('[data-clue]').textContent='One stamp comes from each mix. Can you pick the copy?';
  }
  el('deal').onclick=()=>{
    stop();
    const {p}=measure(state);
    const fake=sample(p,Math.random()),real=sample(state.real,Math.random());
    const side=Math.random()<.5?0:1;
    q('[data-clue]').textContent='Choose the copy. Look for designs that appear more often in orange than in blue.';
    ['left','right'].forEach((key,j)=>{
      const button=el(key);
      button.textContent=(j?'B · ':'A · ')+symbols[j===side?fake:real];
      button.hidden=button.disabled=false;
      button.onclick=()=>{
        el('left').disabled=el('right').disabled=true;
        tries++;if(j===side)correct++;
        q('[data-clue]').textContent=(j===side?'Correct! ':'It was '+(side?'B':'A')+'. ')+
          (fake===real?'Identical designs give you a 50/50 guess.':'Both mixes can make the same designs. Frequency is a clue, never proof.')+
          ' Score '+correct+' / '+tries+'.';
      };
    });
  };
  function paint({p,d,leader}){
    c.fillStyle='#0e1127';c.fillRect(0,0,960,324);
    glow(c,220,135,336,'#ff684aa6');glow(c,735,135,341,'#217affba');sky(c,'#f9e4ff',.3,120);
    const u=(.09+state.n*.618034)%1;
    const left=sample(p,u),right=sample(state.real,(.38+state.n*.41421)%1);
    stamp(c,242,152,1.04,-.065,left,true);stamp(c,718,152,1.04,.065,right,false);
    q('canvas').setAttribute('aria-label','Forger sample '+symbols[left]+', collection sample '+symbols[right]);
    for(const [i,row] of rows.entries()){
      const [a,b]=row.querySelectorAll('i');
      a.style.width=100*p[i]+'%';b.style.width=100*state.real[i]+'%';
      q('[data-ratio="'+i+'"]').textContent=xray?percent(d[i])+' real':percent(p[i])+' / '+percent(state.real[i]);
      row.setAttribute('aria-label',symbols[i]+' copy '+percent(p[i])+', original '+percent(state.real[i])+', Detective estimates '+percent(d[i])+' real');
    }
    q('[data-detail]').textContent='The Detective rates '+symbols[leader]+' as '+percent(d[leader])+' likely to be real. Boosting a design changes the orange mix immediately.';
  }
  function stop(){clearTimeout(timer);timer=null;el('train').textContent='Train'}
  const history=[];
  function update(){
    const m=measure(state),{match,peak,leader,collapse}=m;
    const won=match>=.95;
    const done=won||collapse||state.n>=100;
    if(done)stop();
    if(won)reward();
    paint(m);
    q('[data-hud]').textContent=won?'Collection matched':collapse?'Mode collapse':xray?'Detective estimates':state.n?'Learning the mix':'Ready to train';
    q('[data-round]').textContent='Round '+state.n+' / 100';
    q('[data-match]').textContent=(match*100).toFixed(1)+'%';
    q('[data-peak]').textContent=percent(peak)+' '+symbols[leader];
    el('train').disabled=el('step').disabled=done;
    el('save').disabled=!state.n&&!collapse&&!won;
    pressed('steady',speed===2&&detective===2);pressed('risk',speed===20&&detective===5);
    pressed('xray',xray);
    el('rewind').disabled=!history.length;
    const first=history[1]||history[0];
    const before=first?'Round '+first.n+' matched '+(measure(first).match*100).toFixed(1)+'%. ':'';
    say(won?'You matched the mix! Try Overdrive to see how training can go wrong.':
      collapse?before+'Now '+percent(peak)+' of copies are '+symbols[leader]+'. Rewind and try a smaller step.':
      done?'Round limit reached. Try Balanced for a fresh run.':
      xray?'Each percentage is the Detective’s estimate that a stamp of that design is real. Watch it change as both rivals train.':
      speed===20&&detective===5?'The Forger is taking huge steps. Hit Train to see which design takes over.':
      'Compare the orange and blue bars. The samples above change each round. A perfect match has identical bars for all four designs.');
  }
  function advance(){history.push(state);state=round(state,speed,detective)}
  el('rewind').onclick=()=>{
    stop();clearPair();state=history.pop();api.clearPick?.();update();
  };
  function step(){clearPair();advance();update()}
  function run(){
    if(!api.motion()){
      clearPair();
      do{
        advance();
        const {match,collapse}=measure(state);
        if(match>=.95||collapse)break;
      }while(state.n<100);
      update();return;
    }
    step();if(el('train').disabled)return;
    el('train').textContent='Pause';timer=setTimeout(run,220);
  }
  function reset(){history.length=0;api.clearPick?.();stop();clearPair();state=start(gallery);update()}
  el('train').onclick=()=>timer?stop():run();el('step').onclick=()=>{stop();step()};
  el('gallery').onchange=()=>{gallery=+el('gallery').value;reset()};
  el('reset').onclick=reset;
  el('xray').onclick=()=>{xray=!xray;update()};
  const setG=range('speed',v=>{speed=v;update()},v=>v+'×');
  const setD=range('detective',v=>{detective=v;update()},v=>v+'×');
  function preset(g,d){setG(speed=g);setD(detective=d);reset()}
  el('risk').onclick=()=>preset(20,5);
  el('steady').onclick=()=>preset(2,2);
  symbols.forEach((_,i)=>el('add'+i).onclick=()=>{stop();clearPair();history.length=0;state=boost(state,i);update()});
  el('save').onclick=()=>api.save(galleries[gallery].name+' · '+(100*measure(state).match).toFixed(1)+'% match · '+state.n+' rounds'+(measure(state).collapse?' · Mode collapse':''));
  function view(v){
    challenge.hidden=v==='play';
    q('[data-hand]').hidden=v!=='engineer';
    shell.view(v,v==='discover'?'The Forger favors designs the Detective thinks are real. The Detective learns to doubt overused designs. When one design takes over, the copies lose variety. This is one way mode collapse can happen.':
      'This tiny adversarial model trains on four probabilities. The Forger updates softmax weights to raise the expected log score. The Detective learns a logistic score per design. Match sums the overlap of each pair of bars. The 86% collapse cutoff is a rule for this game.');
    update();
  }
  clearPair();view('play');return {view,pause:stop,destroy(){stop();delete root.dataset.waveView}};
}
