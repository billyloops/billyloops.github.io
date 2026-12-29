import {btn,knob,stage} from './wave.js';
import {glow,sky,dot} from './wave-art.js';
import {needle,line,ring} from './wave-two-art.js?v=1';
import {words,project,puzzles,answer,cosine} from './compass-model.js';

const coords=words.map(w=>project(w.vec)),point=i=>[coords[i][0]*9.6,coords[i][1]*7];
const name=i=>words[i].label;
const pc=n=>Math.round(n*100)+'%';
function arrow(c,a,b,color){
  const [x,y]=point(a),[u,v]=point(b),angle=Math.atan2(v-y,u-x);
  c.save();c.translate(x,y);c.rotate(angle);
  const len=Math.hypot(v-y,u-x)*.65;
  line(c,[[0,0],[Math.hypot(v-y,u-x),0]],color,6);
  line(c,[[len-17,-13],[len,0],[len-17,13]],color,7);c.restore();
}
export function mount(root,api){
  const {q,el,range,reward,pressed,say,...shell}=stage(root,api,{
    id:'compass',number:'11',topic:'Embeddings',headline:'Plot a course through words.',badge:'Star mapper',next:'Forger vs. Detective',
    board:'<div class="vc-space"><canvas width="960" height="700" aria-hidden="true"></canvas>'+
      words.map(({label},i)=>'<button type="button" class="vc-star" style="left:'+coords[i][0]+'%;top:'+coords[i][1]+'%" data-word="'+i+'">'+label+'</button>').join('')+
      '</div><div class="wa-hud"><strong data-hud></strong><span data-moves></span></div>',
    tools:btn('radar','Hot / Cold')+btn('snap','Vector Snap')+btn('xray','X-Ray'),
    goal:'Tap a word to scan for the <b>secret word</b>. The needle swings right as you get warmer.',
    controls:'<div class="vc-read"><span class="wa-small" data-title></span><strong data-read></strong><div data-trail></div></div>'+
      '<div class="wa-row">'+btn('hint','Clue')+btn('new','New hunt','primary')+'</div>'+
      '<div data-math class="wa-sub" hidden>'+knob('weight','Place weight',.25,4,1,.25)+'<small data-vectors></small></div>'
  });
  const c=q('canvas').getContext('2d'),nodes=[...root.querySelectorAll('[data-word]')];
  let snap=false,xray=false,mode,won=false,history=[],target=Math.floor(Math.random()*12),pi=0,chain=0,weight=1,hint=0;
  const puzzle=()=>puzzles[pi],last=()=>history.at(-1);
  const score=i=>cosine(words[i].vec,words[target].vec,weight);
  function draw(){
    c.fillStyle='#080e29';c.fillRect(0,0,960,700);glow(c,220,260,450,'#664bc370');glow(c,740,480,470,'#513ebb6b');
    sky(c,'#c5a4ff',pi,335);
    for(let g=0;g<12;g+=3){
      const pts=[g,g+1,g+2,g].map(point);
      const color=['#b6a2ff','#65f3ff','#fe98c9','#ffcf78'][g/3];
      if(xray)glow(c,pts[0][0],(pts[0][1]+pts[1][1])/2,225,color+'75');
      line(c,pts,xray?color:'#a0b3ff47',xray?3:2);
      pts.forEach(([x,y])=>{glow(c,x,y,90,color+'90');dot(c,x,y,13,color)});
    }
    const n=history.length?score(last()):0;
    if(snap){
      const [a,b,d]=puzzle();
      if(chain>=2||xray)arrow(c,b,a,'#ffe299');
      if(won||xray||(hint&&chain>=3)){
        c.setLineDash(won?[]:[9,9]);arrow(c,d,target,'#80ffe4');c.setLineDash([]);
        ring(c,...point(target),78,'#80ffe4',4);
      }
    }else if(history.length){
      c.setLineDash([8,9]);line(c,history.map(point),'#ffefac',4);c.setLineDash([]);
      for(const i of history)ring(c,...point(i),65,score(i)>.01?'#ffdb91':'#76c6ff',3);
    }
    const a=snap?chain/4:n;
    glow(c,480,350,199,'#999bff84');dot(c,480,350,108,'#101636');
    ring(c,480,350,104,'#8f91e2',2);ring(c,480,350,93,'#ffefa659',3);
    for(let i=0;i<40;i++){
      const f=i*Math.PI/20,r=i%5?87:78;
      line(c,[[480+r*Math.cos(f),350+r*Math.sin(f)],[480+93*Math.cos(f),350+93*Math.sin(f)]],'#fff9dd',2);
    }
    ring(c,480,350,104,'#ffcf76',6,Math.PI,Math.PI*(1+a));
    needle(c,480,350,76,(a-.5)*Math.PI);
    if(xray&&!snap&&history.length){
      const angle=Math.acos(Math.min(1,n));
      ring(c,480,350,119,'#74fcf2',4,-angle,0);
    }
  }
  function update(){
    const n=history.length?score(last()):0,[a,b,d]=puzzle();
    pressed('radar',!snap);pressed('snap',snap);pressed('xray',xray);
    q('.wa-goal').innerHTML=snap?'Tap the three words <b>in equation order</b>. Then choose the word where the matching arrow lands.':'Tap a word to scan for the <b>secret word</b>. The needle swings right as you get warmer.';
    q('[data-title]').textContent=snap?'Vector Snap · '+(pi+1)+' / 8':'Cosine similarity';
    q('[data-read]').textContent=snap?name(a)+' − '+name(b)+' + '+name(d)+' = '+(won?name(target):'?'):history.length?name(last())+' · '+pc(n):'Awaiting scan';
    q('[data-trail]').textContent=snap?[a,b,d,target].map((i,k)=>k<chain?name(i):'○').join(' → '):history.slice(-3).map(i=>name(i)+' '+pc(score(i))).join(' · ')||'Cold 0%  →  Match 100%';
    q('[data-hud]').textContent=won?'Found '+name(target):snap?'Tap '+(chain<3?name(puzzle()[chain]):'the answer'):history.length?(n?'Warm · ':'Cold · ')+pc(n):'Find the secret word';
    q('[data-moves]').textContent=history.length+' taps';
    el('new').textContent=snap?'Next puzzle':'New hunt';el('save').disabled=!won;el('hint').disabled=won||hint===(snap?1:2);
    el('hint').textContent=hint&&!snap?'First letter':'Clue';
    el('weight').parentElement.hidden=snap;
    const format=i=>name(i)+' ['+words[i].vec.join(' ')+']';
    q('[data-vectors]').textContent=snap?[a,b,d,...(won?[target]:[])].map(format).join(' · '):
      history.length?format(last())+' · angle to secret '+(Math.acos(Math.min(1,n))*180/Math.PI).toFixed(1)+'°':'Compare the first four place coordinates with the last three category coordinates.';
    nodes.forEach((node,i)=>{
      node.classList.toggle('current',last()===i);
      node.classList.toggle('guide',snap&&chain<3&&puzzle()[chain]===i);
      node.classList.toggle('drag-start',snap&&chain===3&&i===d);
      node.classList.toggle('found',won&&i===target);node.setAttribute('aria-disabled',String(won));
    });
    say(won?(snap?'That arrow fits! The place changed and the category stayed the same.':'Found '+name(target)+' in '+history.length+' taps. Try the arrow puzzles in Vector Snap.'):
      hint?(snap?'Start at '+name(d)+' and move the same way as '+name(b)+' → '+name(a)+'.':hint===1?['Find a country. Each has a capital and a food on this map.','Find a capital. Follow the same relationship as Japan → Tokyo.','Find a food. Look for the food neighbor of a country.'][target%3]:
        'Look for a '+['country','capital','food'][target%3]+' starting with '+name(target)[0]+'.'):
      snap?(chain<3?'Tap '+name(puzzle()[chain])+' next. '+(chain===2?'Carry the gold arrow to a new country.':'Build the gold arrow from country to '+(a%3===1?'capital.':'food.')):'Drag from '+name(d)+' to your answer, or tap the matching word.'):
      !history.length?'Every word has a place and a category. Try one to get a reading.':
      n>0?'You share a place or a category. Try a related word.':'No shared features. Change both the place and the category.');
    draw();
  }
  function choose(i){
    if(won)return;
    hint=0;history.push(i);
    const wrong=snap&&i!==(chain<3?puzzle()[chain]:target);
    if(snap&&!wrong)chain++;
    won=snap?chain===4:i===target;
    if(won)reward();
    update();
    if(wrong)say(chain<3?'Keep the order. Tap '+name(puzzle()[chain])+' next.':'Follow the gold arrow from the new country. Try again.');
    if(api.motion())nodes[i].animate([{scale:'.92'},{scale:'1.09'},{scale:'1'}],{duration:260});
  }
  nodes.forEach((node,i)=>{
    node.onclick=()=>choose(i);
    node.onpointerdown=e=>{
      if(!e.isPrimary||!node.classList.contains('drag-start'))return;
      node.setPointerCapture(e.pointerId);
      const box=c.canvas.getBoundingClientRect();
      node.onpointermove=ev=>{
        draw();
        const to=[960*(ev.clientX-box.left)/box.width,700*(ev.clientY-box.top)/box.height];
        line(c,[point(i),to],'#80ffe4',5);ring(c,...to,32,'#80ffe4',4);
      };
      node.onlostpointercapture=()=>{
        node.onpointermove=node.onpointerup=null;draw();
      };
      node.onpointerup=ev=>{
        const destination=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('[data-word]');
        if(destination&&destination!==node)destination.click();
      };
    };
    node.addEventListener('click',e=>{
      if(e.detail&&snap&&chain===3&&i===puzzle()[2])e.stopImmediatePropagation();
    },true);
  });
  function reset(){
    api.clearPick?.();
    history=[];hint=0;won=false;chain=0;
    target=snap?answer(puzzle()):(target+1+Math.floor(Math.random()*11))%12;update();
  }
  el('radar').onclick=()=>{if(snap){snap=false;reset()}};
  el('snap').onclick=()=>{if(!snap){snap=true;reset()}};
  el('new').onclick=()=>{if(snap)pi=(pi+1)%puzzles.length;reset()};
  el('xray').onclick=()=>{xray=!xray;update()};
  el('hint').onclick=()=>{hint++;update()};
  range('weight',v=>{weight=v;update()},v=>v.toFixed(2)+'×');
  el('save').onclick=()=>{
    const [a,b,d]=puzzle().map(name);
    api.save((snap?'Vector Snap · '+a+' − '+b+' + '+d+' = ':'Hot / Cold · Found ')+name(target)+' · '+history.length+' taps');
  };
  function view(v){
    mode=v;q('[data-math]').hidden=mode!=='engineer';
    shell.view(v,v==='discover'?'These stars use hand-built vectors. Each has one place and one category. X-Ray lights up place groups. Two words in the same direction have a cosine of 1. A right angle scores 0. Real embeddings learn many more relationships.':
      'The chart projects seven coordinates into two dimensions. Radar scores the full vectors by weighted dot product divided by both weighted lengths. Increase place weight to favor geography. Snap subtracts and adds coordinates directly.');
    update();
  }
  view('play');return {view,destroy(){delete root.dataset.waveView}};
}
