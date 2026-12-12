// Small canvas illustrations. Physics and model weights only load when a mission opens.
import {rng, dot, stroke, halo} from './loop-art.js?v=cobalt1';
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
export function drawMission(c,id,t) {
  c.setTransform(c.canvas.width/960,0,0,c.canvas.height/420,0,0);
  c.lineCap=c.lineJoin='round';
  c.clearRect(0,0,960,420);
  if(id==='hand')handScene(c,t);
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
  document.addEventListener('visibilitychange',wake);
  document.addEventListener('close',wake,true);
  new MutationObserver(wake).observe(document.body,{attributeFilter:['class']});
}
