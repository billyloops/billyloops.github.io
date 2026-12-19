import {secondPreview} from './wave-two-art.js?v=1';
// Small canvas illustrations. Physics and model weights only load when a mission opens.
import {rng, dot, stroke, halo} from './loop-art.js?v=cobalt1';
import {SIZE, toPixels} from './sketch-pixels.js';
import {paint as walk, portraitReady} from './walk-art.js?v=stride1';
import {preview} from './wave-art.js?v=stride1';
import {arena} from './duel-art.js';
const {sin,cos,PI}=Math;
const tau=2*PI;
const line=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));

function glow(c,points,tint,width=2) {
  stroke(c,points,tint+'18',width+16);
  stroke(c,points,tint+'54',width+5);
  stroke(c,points,tint,width);
}
function stars(c,accent,t){
  const random=rng(65);
  for(let i=0;i<156;i++){
    const x=random()*960, y=60+random()*350;
    dot(c,x,y,.45+random()*1.5, i%4?accent+'52':'#ffffff9d');
    if(i%11===0) halo(c,x,y+4*cos(t+i),9,accent+'55');
  }
}
function handScene(c,t){
  halo(c,245,226,410,'#0658fa54');halo(c,675,250,328,'#ac3e9b42');
  stars(c,'#80eaff',t);
  for(let j=0;j<2;j++){
    const x=j?668:292,y=276, tint=j?'#ffa753':'#4594ff';
    const pos=(a,r=1)=>[x+158*r*cos(a),y+31*r*sin(a)];
    c.globalCompositeOperation='lighter';
    halo(c,x,226,177,tint+'36');
    for (let k=0;k<3;k++){
      const r=1-k*.1, offset=(j?-1:1)*.25*t+k;
      stroke(c,line(80,u=>pos(u*tau,r)),tint+'7a',1.6);
      for(let i=0;i<4;i++)stroke(c,line(16,u=>pos(i*PI/2+offset+u*.54,r)),tint,2);
    }
    for(let i=0;i<64;i++){
      stroke(c,[pos(tau*i/64,1.04),pos(tau*i/64,i%4===0?1.12:1.065)],tint+'ae',2);
    }
    const shaft=c.createLinearGradient(0,151,0,y);
    shaft.addColorStop(0,tint+'00');shaft.addColorStop(1,tint+'68');
    stroke(c,[[x-29,y],[x-102,137],[x+102,137],[x+29,y]],null,1,true,shaft);
    c.save();c.translate(x,y);c.scale(1,.14);halo(c,0,0,125,tint);halo(c,0,0,61,'#e2f4ff');c.restore();
    const g=c.createLinearGradient(x-141,0,x+141,0);
    ['#40ffef','#2587ff','#4755ff','#bf66ff','#ff81d9'].forEach((color,i)=>g.addColorStop(i/4,color));
    let gap=j?.39:0;
    const arc=(u,off=0)=>{
      const a=gap+u*(tau-2*gap);
      return [x+128*cos(a)+off*cos(4*a+t),160+6*sin(t*1.3+j)+54*sin(2*a)-16*cos(a)+off*sin(4*a+t)];
    };
    const pts=line(112,u=>arc(u));
    c.globalAlpha=.09;stroke(c,pts,g,48);c.globalAlpha=.26;stroke(c,pts,g,31);
    c.globalAlpha=1;c.globalCompositeOperation='source-over';
    stroke(c,pts,g,19);
    c.globalCompositeOperation='lighter';
    for(let i=-2;i<=2;i++)stroke(c,line(112,u=>arc(u,i*5)),i?'#cbd8ff98':'#edecff',i?1.45:4);
    for(let k=0;k<18;k++)halo(c,...arc((k/18+t*.06)%1,11*sin(k)),5,'#fcfcff');
    if(j) for(const u of [0,1])halo(c,...arc(u),21,'#ffd397');
    c.globalCompositeOperation='source-over';
  }
}
// Rasterize one star with the mission's own input transform. No classifier
// download on the gallery page. The moving connections are illustrative.
const starPath = line(10, u => {
  const a = u*tau-PI/2, r = Math.round(u*10)%2 ? 78 : 163;
  return [cos(a)*r, sin(a)*r];
});
const starPixels=toPixels([starPath.map(([x,y])=>[.5+x/400,.5+y/400])]);
function sketchScene(c,t){
  halo(c,730,220,335,'#ea724838');halo(c,490,204,295,'#285aff57');
  halo(c,205,210,280,'#10e6ba40');stars(c,'#98ffd8',t);
  c.globalCompositeOperation='lighter';
  // Pulses travel from the input pixels toward the predicted shape.
  const layers = [[[360,200]],[[420,130],[420,205],[420,280]],
    [[511,161],[511,249]],[[572,115],[572,205],[572,295]]];
  layers.forEach((layer,i)=>{
    for(const a of layer){
      for(const b of layers[i+1]||[]){
        stroke(c,[a,b],'#58b7ff7a',2.5);
        const u=(t*.55+a[1]*.04+i*.7)%1;
        dot(c,a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,3.2,'#8edfff');
      }
      if(i){
        halo(c,...a,26,'#3585ff');
        dot(c,...a,8,'#68beff');dot(c,...a,4,'#fff');
      }
    }
  });
  c.save();c.translate(738,213);c.rotate(.103+sin(t*.8)*.055);
  const pen=c.createLinearGradient(-75,-115,120,135);
  ['#fff887','#ffa02a','#ff586a','#eb4aa5'].forEach((v,i)=>pen.addColorStop(i/3,v));
  const at=u=>{
    const f=(u%1)*10, i=Math.floor(f), mix=f-i, a=starPath[i], b=starPath[i+1];
    return [a[0]+(b[0]-a[0])*mix+2*sin(31*u), a[1]+(b[1]-a[1])*mix+2*sin(45*u)];
  };
  const path=line(120,at);
  stroke(c,path,'#ff7b461c',55);stroke(c,path,'#ff874830',30);
  c.globalCompositeOperation='source-over';
  stroke(c,path,pen,15,true,'#f4ae4815');stroke(c,path,'#fff3bac9',4);
  c.globalCompositeOperation='lighter';
  const phase=t*.156;
  stroke(c,line(12,u=>at(phase+1-.056*(1-u))),'#fffcb6',8);
  halo(c,...at(phase),39,'#ffb626');dot(c,...at(phase),9,'#fff6c2');
  c.restore();
  c.save();c.translate(222,207);c.rotate(-.08+sin(t*.8)*.036);
  const cell=22, radius=cell*SIZE/2;
  for(let x=-radius;x<=radius;x+=cell){
    stroke(c,[[x,-radius],[x,radius]],'#50dbd51a',1.5);
    stroke(c,[[-radius,x],[radius,x]],'#50dbd51a',1.5);
  }
  const scan=144*sin(t*1.5);
  for(let k=0;k<starPixels.length;k++){
    const amount=starPixels[k];
    if(amount<.015)continue;
    const x=(k%SIZE+.5)*cell-radius, y=(Math.floor(k/SIZE)+.5)*cell-radius;
    const pulse=Math.max(0,1-Math.abs(scan-y)/77);
    c.globalAlpha=Math.sqrt(amount);
    c.fillStyle=pulse>.7?'#fff6be':y<20?'#56ffd1':'#44cfff';
    c.fillRect(x-9,y-9,18,18);
  }
  c.globalAlpha=1;
  glow(c,[[-169,scan],[169,scan]],'#55ffd8',1.6);
  dot(c,-169,scan,4,'#afffee');dot(c,169,scan,4,'#afffee');
  c.restore();
  c.globalCompositeOperation='source-over';
}
function racingScene(c,t){
  const rand=rng(222);
  halo(c,605,96,380,'#8a44ff63');halo(c,355,243,360,'#175cff4a');
  stars(c,'#ea97ff',t);
  for(let i=0;i<74;i++){
    const x=i*13.5,y=52+rand()*54+35*sin(i*.14),h=173-y;
    c.fillStyle=i%3?'#151530':'#101029';c.fillRect(x,y,13,h);
    for(let j=0;j<7;j++){
      c.fillStyle=j%3?'#ae7eff88':'#28caff99';
      c.fillRect(x+2+rand()*8,y+h*rand(),1+rand()*2,2);
    }
  }
  const p=(z,lane)=>[475+163*sin(z*6.7+sin(t*.7)*.32)+lane*(39+480*z),102+340*z];
  const route=(lane,start=0,end=1)=>line(90,u=>p(start+u*(end-start),lane));
  stroke(c,[...route(-1),...route(1).reverse()],null,0,true,'#141632');
  for(let i=-9;i<=9;i++)stroke(c,route(i/10),'#4d4e783d',1.5);
  for(let i=0;i<16;i++){
    const z=Math.pow(((i+t*2)%16)/16,1.6);
    stroke(c,[p(z,-1),p(z,1)],'#9ba3ed24',1.3);
  }
  for(const side of [-1,1]){
    glow(c,route(side),side===1?'#d470ff':'#387bff',5);
    stroke(c,route(side),'#f2deff',1.4);
    for(let i=0;i<15;i++){
      const z=Math.pow(((i+t*2)%15)/15,1.6);
      stroke(c,route(side/3,z,z+.035*z),'#fff7',2.5);
    }
  }
  for(const [d,l,tint] of [[.17,.3,'#60efff'],[.335,-.66,'#f876ff'],[.55,.45,'#a07cff']]){
    let z=d+.025*sin(2*t+l*7),s=.12+z*1.45;
    const [x,y]=p(z,l),[ax,ay]=p(z-.018,l);
    for(const o of [-.077,.077])glow(c,route(l+o,z,1),tint,3);
    c.save();c.translate(x,y);c.scale(s,s);c.rotate(Math.atan2(ay-y,ax-x)+PI/2);
    for(let i=-2;i<=2;i++){
      const tip=[93*sin(i*.54),-84*cos(i*.54)];
      stroke(c,[[0,-20],tip],'#65ffdfab',1.7);
      dot(c,...tip,2,'#93ffdb');
    }
    halo(c,0,0,68,tint+'b0');
    for(const k of [-1,1])for(const v of [-24,9]){
      c.fillStyle='#070810';c.fillRect(k*24-6,v,12,20);
      c.fillStyle='#97a5c5';c.fillRect(k*24-5,v,9,3);
    }
    stroke(c,[[-21,22],[-18,-11],[-10,-28],[10,-28],[18,-11],[21,22]],'#f3eaff',2,true,tint);
    stroke(c,[[-12,9],[-9,-14],[9,-14],[12,9]],'#f3eaff',1,true,'#17152e');
    c.fillStyle='#f8faff';c.fillRect(-16,16,32,5);c.restore();
  }
}
function mapScene(c,t) {
  const warm='#ffaf59', cold='#58eaff';
  halo(c,236,217,390,'#fa744949');halo(c,756,171,420,'#076be56b');
  stars(c,'#a7dbff',t);
  const frontier=y=>470+84*sin(y/83+t*.48);
  for(let j=0;j<18;j++){
    const y=20+22*j;
    for(let i=0;i<43;i++){
      const x=16+22*i;
      if(Math.abs(x-frontier(y))>14)dot(c,x,y,2,x<frontier(y)?warm+'60':cold+'60');
    }
  }
  glow(c,line(48,u=>[frontier(u*420),u*420]),'#9b8bff',3);
  for(const [x,y,r,moon] of [[225,195,62,0],[397,118,28,0],[320,292,24,0],[566,285,31,1],[709,180,75,1],[835,266,20,1]]){
    const color=moon?cold:warm;
    halo(c,x,y,r*2.6,color+'92');
    if(moon){
      c.beginPath();c.arc(x,y,r,-.24,1.46*PI);
      c.arc(x+.52*r,y-.52*r,.72*r,Math.PI*1.13,.39,true);
      c.fillStyle=color;c.fill();
    } else {
      dot(c,x,y,r*.76,'#ffe094');
      for(let k=0;k<12;k++){
        const a=k*PI/6+t*.16;
        const p=m=>[x+m*r*cos(a),y+m*r*sin(a)];
        glow(c,[p(.96),p(1.24)],warm,4);
      }
    }
  }
  for(const [x,y] of [[110,250],[298,96],[441,221],[583,135],[737,320],[870,120]]) {
    const a=17+3*cos(t*2+x);
    halo(c,x,y,41,'#d9bcff99');
    stroke(c,line(8,u=>[x+a*(u*8%2?.32:1)*cos(u*tau),y+a*(u*8%2?.32:1)*sin(u*tau)]),null,0,true,'#fff');
  }
}
export function drawMission(c,id,t) {
  c.setTransform(c.canvas.width/960,0,0,c.canvas.height/420,0,0);
  c.lineCap=c.lineJoin='round';
  c.clearRect(0,0,960,420);
  c.globalCompositeOperation='source-over';
  if(id==='hand')handScene(c,t);
  else if(id==='sketch')sketchScene(c,t);
  else if(id==='playground')mapScene(c,t);
  else if(id==='walk') {
    const a=t*4.3;
    c.save();c.translate(0,-20);
    walk(c,{x:2.1+t*.15%1.65,phase:(a/PI)%1,feet:[-1,1].map(d=>[-d*.26*cos(a),Math.max(0,d*.14*sin(a))])});
    halo(c,480,376,86,'#ffbb6245');
    c.restore();
  } else if(id==='duel') {
    c.save();c.scale(.96,1);
    arena(c,{guess:'R',pick:'L',escaped:true},.62+.29*sin(t*1.6));
    c.restore();
  }
  else if(['loophole','sculptor','pixel'].includes(id))preview(c,id,t);
  else if(['mountain','compass','forger'].includes(id))secondPreview(c,id,t);
  else racingScene(c,t);
}
export function previewCards(cards,motion){
  const active=new Set(), scenes=cards.map(node=>node.querySelector('canvas').getContext('2d'));
  let raf=0,previous=0,t=.3;
  const paint=i=>drawMission(scenes[i],cards[i].dataset.mission,t);
  const canPlay=()=>active.size && !document.hidden && motion() && !document.querySelector('dialog[open]');
  function tick(now){
    raf=0;
    if(!canPlay()) return;
    if(now-previous>=60){
      t+=Math.min(90,now-previous)/1000;previous=now;
      active.forEach(paint);
    }
    wake();
  }
  function wake(){ if(!raf && canPlay())raf=requestAnimationFrame(tick); }
  const observer=globalThis.IntersectionObserver && new IntersectionObserver(entries=>{
    for(const e of entries){
      const i=cards.indexOf(e.target);
      if(e.isIntersecting)active.add(i);else active.delete(i);
    }
    wake();
  });
  cards.forEach((card,i)=>{paint(i);observer?.observe(card)});
  const walker=cards.findIndex(card=>card.dataset.mission==='walk');
  const bot=cards.findIndex(card=>card.dataset.mission==='loophole');
  portraitReady.then(()=>{if(walker>=0)paint(walker);if(bot>=0)paint(bot)});
  document.addEventListener('visibilitychange',wake);
  document.addEventListener('close',wake,true);
  new MutationObserver(wake).observe(document.body,{attributeFilter:['class']});
}
