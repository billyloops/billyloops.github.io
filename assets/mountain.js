import {btn,knob,stage} from './wave.js';
import {maps,surface,limit,target,clamp,drop,descend} from './mountain-model.js';
import {sky,glow,dot} from './wave-art.js';
import {ring,line} from './wave-two-art.js?v=1';

const xy=p=>[480+p.x*120,300+p.y*120];
function layer(w,h){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  return canvas.getContext('2d');
}
// Cache elevation, slope lighting and contour lines once per landscape.
function terrain(map){
  const c=layer(640,400),im=c.createImageData(640,400);
  const stops=[[13,30,91],[19,91,149],[10,165,155],[107,210,146],[255,211,141],[225,133,119]];
  for(let j=0;j<400;j++)for(let i=0;i<640;i++){
    const {loss,gx,gy}=surface(map,i/80-4,j/80-2.5);
    const h=Math.sqrt(loss),v=Math.min(4.99,h*1.33),a=Math.floor(v);
    const light=.77+.27*(gx+gy)/Math.hypot(1,gx,gy);
    const l=h*5,contour=Math.max(0,1-Math.abs(l-Math.round(l))*15)*(Math.round(l)%5?70:158);
    const k=(j*640+i)*4;
    for(let b=0;b<3;b++)im.data[k+b]=light*(stops[a][b]*(1-v+a)+stops[a+1][b]*(v-a))+contour;
    im.data[k+3]=255;
  }
  c.putImageData(im,0,0);return c.canvas;
}
export function mount(root,api){
  const {q,el,range,pressed,say,reward,...shell}=stage(root,api,{
    id:'mountain',number:'10',topic:'Optimization',headline:'Find the hidden valley.',badge:'Trail finder',next:'Vector Compass',
    board:'<canvas tabindex="0" width="960" height="600" aria-label="Probe map. Tap to drop, or use arrow keys to move the start and Enter to step."></canvas><div class="wa-hud"><strong data-hud></strong><span data-count></span></div>',
    tools:btn('run','Run probe','primary')+btn('step','Step')+btn('xray','X-Ray')+btn('reset','Restart')+btn('ghost','Last path'),
    goal:'Follow the slope to reach <b>loss ≤ 0.035</b> in 24 steps. Tap the map to choose a new start.',
    controls:'<div class="wa-stats"><span>Loss<strong data-loss></strong></span><span>Steps<strong data-steps></strong></span><span>Best<strong data-best></strong></span></div>'+
      '<label class="wa-between">Terrain<select data-fx="map">'+maps.map((m,i)=>'<option value="'+i+'">'+m.name+'</option>').join('')+'</select></label>'+
      knob('rate','Step size',.05,1.8,.42,.01)+knob('momentum','Momentum',0,.95,.35,.01)+
      '<div data-compare hidden class="wa-sub"><div class="wa-row">'+btn('gd','Gradient descent')+btn('adam','Adam')+'</div><small data-peer></small></div>'
  });
  const canvas=q('canvas'),c=canvas.getContext('2d'),fog=layer(960,600);
  let map=maps[0],image=terrain(map),path=[],other=[],mode,rate=.42,momentum=.35,timer,adam=false,xray=false;
  let ghost=false,previous=[];
  const best=new Map(),last=()=>path.at(-1);
  function draw(){
    c.drawImage(image,0,0,960,600);
    const p=last(),[x,y]=xy(p);
    if(!xray){
      fog.fillStyle='#060e21';fog.fillRect(0,0,960,600);
      sky(fog,'#81badd',0,205);
      for(let i=0;i<12;i++)glow(fog,i*133%960,120+180*Math.cos(i*4),305,'#1f5a843b');
      fog.globalCompositeOperation='destination-out';
      for(const v of path.slice(0,-1))glow(fog,...xy(v),108,'#ffffff65');
      glow(fog,x,y,249,'#ffffffff');glow(fog,x,y,163,'#ffffffff');
      fog.globalCompositeOperation='source-over';c.drawImage(fog.canvas,0,0);
    }else{
      const [u,v]=xy({x:map.bowls[0][0],y:map.bowls[0][1]});
      for(const r of [17,36,52])ring(c,u,v,r,'#fff4a6',3);
      dot(c,u,v,6,'#fff');
    }
    if(mode==='engineer'){
      c.setLineDash([10,9]);line(c,other.map(xy),'#ffbdeb',5);c.setLineDash([]);
      ring(c,...xy(other.at(-1)),13,'#ffbdeb',5);
    }
    if(ghost){
      c.setLineDash([4,10]);line(c,previous.map(xy),'#ffdc92',5);c.setLineDash([]);
      ring(c,...xy(previous.at(-1)),12,'#ffdc92',3);
    }
    line(c,path.map(xy),'#06172c',9);line(c,path.map(xy),'#76ffe4',4);
    for(const v of path)dot(c,...xy(v),6,'#ebffff');
    const a=Math.atan2(-p.gy,-p.gx);
    if(p.loss>target&&Math.hypot(p.gx,p.gy)>.03){
      c.save();c.translate(x,y);c.rotate(a);
      line(c,[[28,0],[100,0],[79,-16],[100,0],[79,16]],'#ffe394',7);c.restore();
    }
    glow(c,x,y,93,'#92ffe8df');ring(c,x,y,39,'#a9ffea88',3);ring(c,x,y,27,'#affff0',3);
    dot(c,x,y,21,'#0f2444');dot(c,x,y,12,'#fff9b7');
  }
  function stop(){clearTimeout(timer);timer=null;el('run').textContent='Run probe'}
  function update(){
    const p=last(),hit=p.loss<=target,done=p.n>=limit||hit;
    if(done)stop();
    if(!p.n)api.clearPick?.();
    if(hit&&p.n){best.set(map,Math.min(p.n,best.get(map)??Infinity));reward()}
    q('[data-loss]').textContent=p.loss.toFixed(4);
    q('[data-steps]').textContent=p.n;
    q('[data-best]').textContent=best.get(map)??'—';
    q('[data-count]').textContent=p.n+' / 24 steps';
    q('[data-hud]').textContent=hit?'Valley reached':done?'Out of steps':xray?'Terrain exposed':p.n?'Tracking slope':'Probe ready';
    q('[data-peer]').textContent='Pink trail · '+(adam?'Gradient descent':'Adam')+' loss '+other.at(-1).loss.toFixed(4);
    el('run').disabled=el('step').disabled=done;el('save').disabled=!p.n;
    el('ghost').hidden=!previous.length;
    pressed('ghost',ghost);
    const prior=previous.at(-1);
    el('ghost').textContent=ghost?'Last path · '+prior.n+' steps · '+prior.loss.toFixed(4):'Last path';
    say(hit?(p.n?'Valley reached at loss ≤ 0.035. Restart to compare paths from the same spot.':'You landed on the goal. Drop farther away to train the probe.'):
      Math.hypot(p.gx,p.gy)<.08?'A shallow valley trapped you. Turn on X-Ray and try a new starting point.':
      done?'Try a smaller step size or less momentum, then restart.':
      p.n&&p.loss>path.at(-2).loss?'Loss rose. Momentum can carry you past the bottom. Try a shorter step.':
      p.n?'Lower loss means a deeper valley. Switch on X-Ray to see where you are.':'The gold arrow points downhill. Run the probe or take one step at a time.');
    draw();
  }
  function reset(pos=path.length?[path[0].x,path[0].y]:map.start){
    if(path[0]?.x!==pos[0]||path[0]?.y!==pos[1])previous=[];
    else if(path.length>1)previous=path;
    ghost=false;
    stop();path=[drop(map,pos)];other=[path[0]];update();
  }
  function advance(){
    path.push(descend(map,last(),rate,momentum,adam));
    other.push(descend(map,other.at(-1),rate,momentum,!adam));
  }
  function run(){
    if(!api.motion()){
      while(last().n<limit&&last().loss>target)advance();
      update();return;
    }
    advance();update();
    if(el('run').disabled)return;
    el('run').textContent='Pause';timer=setTimeout(run,340);
  }
  el('run').onclick=()=>timer?stop():run();
  el('step').onclick=()=>{stop();advance();update()};
  el('ghost').onclick=()=>{ghost=!ghost;update()};
  el('reset').onclick=()=>reset();
  el('xray').onclick=()=>{pressed('xray',xray=!xray);update()};
  el('map').onchange=()=>{path=[];map=maps[+el('map').value];image=terrain(map);reset(map.start)};
  range('rate',v=>{rate=v},v=>v.toFixed(2));range('momentum',v=>{momentum=v},v=>v.toFixed(2));
  function place(x,y){reset([clamp(x,3.85),clamp(y,2.35)])}
  canvas.onclick=e=>{
    const r=canvas.getBoundingClientRect();place((e.clientX-r.left)*8/r.width-4,(e.clientY-r.top)*5/r.height-2.5);
  };
  canvas.onkeydown=e=>{
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(d){e.preventDefault();place(path[0].x+d[0]*.25,path[0].y+d[1]*.25)}
    if(e.key==='Enter'){e.preventDefault();el('step').click()}
  };
  for(const id of ['adam','gd'])el(id).onclick=()=>{
    adam=id==='adam';pressed('adam',adam);pressed('gd',!adam);reset();
  };
  el('save').onclick=()=>api.save(map.name+' · '+(adam?'Adam':'Gradient descent')+' · '+last().n+' steps · loss '+last().loss.toFixed(4)+(last().loss<=target?' · Valley reached':''));
  function view(v){
    mode=v;q('[data-compare]').hidden=v!=='engineer';
    shell.view(v,v==='discover'?'The probe measures only the slope under it. A flat spot can fool it into stopping in the wrong valley. Try Twin peaks with X-Ray. A bigger step or extra momentum can carry it over a ridge.':
      'Gradient descent adds downhill force to the previous direction. Adam scales each axis using moving averages of the gradient and its square. Both trails use your settings and the same start. Switching methods restarts the run.');
    if(v!=='engineer'&&adam)el('gd').click();else update();
  }
  pressed('gd',true);pressed('adam',false);pressed('xray',false);reset();view('play');
  return {view,pause:stop,destroy(){stop();delete root.dataset.waveView}};
}
