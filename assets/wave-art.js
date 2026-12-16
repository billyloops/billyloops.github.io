import {paintBilly} from './walk-art.js?v=pocket1';
const {PI,sin,cos}=Math;
export function dot(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,PI*2);c.fill();
}
export function rect(c,x,y,w,h,r,color){
  c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}
export function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function gradient(c,x,y,u,v,...colors){
  const g=c.createLinearGradient(x,y,u,v);colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));return g;
}
function path(c,points,color,size,fill){
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  if(fill){c.fillStyle=fill;c.fill();}
  if(size){c.strokeStyle=color;c.lineWidth=size;c.stroke();}
}
function orbit(c,x,y,r,a,color,size,from=0,to=2*PI){
  c.beginPath();c.ellipse(x,y,r,a,0,from,to);
  c.strokeStyle=color;c.lineWidth=size;c.stroke();
}
export function coin(c,x,y,r,t=0){
  glow(c,x,y,r*2.2,'#ffaa285f');
  c.save();c.translate(x,y);c.scale(.52+.48*Math.abs(cos(t)),1);
  dot(c,0,3,r,'#b65d03');dot(c,0,0,r,gradient(c,0,-r,0,r,'#ffffbe','#ffd54e','#f78918'));
  dot(c,0,0,r*.79,'#cb6407');dot(c,0,1,r*.71,gradient(c,0,-r,0,r,'#dd780d','#ffbd12','#fff28b'));
  path(c,[[0,-r*.54],[r*.29,0],[0,r*.54],[-r*.29,0]],null,0,'#fff7bc');
  c.restore();
}
export function flag(c,x,y,r){
  glow(c,x,y,r*2,'#39fcd945');
  rect(c,x-r*.53,y-r,4,r*2,2,'#c7ffff');
  path(c,[[x-r*.45,y-r],[x+r*.94,y-r*.5],[x-r*.45,y]],null,0,'#51ffbd');
  dot(c,x-r*.53,y-r,4,'#fff');
}
export function sky(c,color,t=0,stars=145){
  for(let i=1;i<=stars;i++){
    const x=(i*137.73+i*i*1.31)%960,y=(i*879.31+i*i*3.1)%620;
    dot(c,x,y,.6+1.3*Math.abs(sin(i*732+t)),i%4?color+'8f':'#fffeffbf');
    if(!(i%19)){
      glow(c,x,y,17,color+'63');
      rect(c,x-6,y-1,12,2,1,'#ffffffb0');rect(c,x-1,y-6,2,12,1,'#ffffffb0');
    }
  }
}
export const palettes=[
 ['#57fff4','#6973ff','#ee82ff','#13115a'],
 ['#ffe58d','#ff624d','#ff90c5','#581551'],
 ['#afffff','#00aeff','#4dffbc','#052d57']
];
export function spaceArt(c,kind,style,x=480,y=295,t=0){
  const [light,mid,high,dark]=palettes[style];
  c.fillStyle=gradient(c,0,0,470,670,'#03091c',dark,'#050b28');c.fillRect(0,0,960,620);
  glow(c,x-130,y-36,400,mid+'97');glow(c,x+150,y,330,high+'72');
  sky(c,light,t,280);
  c.save();c.translate(x,y);
  c.rotate(-.37);
  for(let i=0;i<4;i++)orbit(c,0,0,303+i*30,168+i*18,light+'3b',1.6);
  for(let i=0;i<12;i++){
    const a=i*5.75+.4+t*.16;
    dot(c,cos(a)*(303+i%4*30),sin(a)*(168+i%4*18),3+i%5,i%2?light:high);
  }
  if(kind===1){
    glow(c,0,0,255,light+'aa');
    const planet=c.createRadialGradient(-65,-90,18,0,0,168);
    [light,mid,high,dark].forEach((s,i)=>planet.addColorStop(i/3,s));
    dot(c,0,0,164,planet);
    c.save();c.beginPath();c.arc(0,0,164,0,2*PI);c.clip();
    for(let i=-16;i<16;i++){
      c.beginPath();c.moveTo(-180,i*11);
      c.bezierCurveTo(-90,i*16+30,45,i*6-11,185,i*11);
      c.lineWidth=2+3*(1+sin(i));c.strokeStyle=(i%3?light:dark)+'59';c.stroke();
    }
    c.restore();
    for(let j=0;j<24;j++)orbit(c,0,0,207+j*4,42+j*.9,j%4?light+'ba':high,2.8,-.24,PI+.24);
    dot(c,238,-93,28,gradient(c,220,-120,260,-70,'#fff',high,dark));
  }else if(kind===0){
    c.rotate(1.06);
    for(let i=0;i<48;i++){
      const a=sin(i*73),h=128+i*4.4;
      rect(c,a*(24+i*.68),h,2+i%5,18+i%19,2,(i%3?light:high)+'9c');
    }
    glow(c,0,140,158,light+'b5');
    path(c,[[-39,90],[0,287],[39,90]],null,0,gradient(c,0,110,0,288,light,mid+'00'));
    path(c,[[-23,95],[0,201],[23,95]],null,0,'#fffde9');
    for(const s of [-1,1])path(c,[[s*43,-12],[s*104,66],[s*103,144],[s*42,85]],null,0,gradient(c,0,5,0,125,high,mid,dark));
    rect(c,-45,78,90,38,10,gradient(c,-45,0,45,0,dark,light,mid,dark));
    c.beginPath();c.moveTo(0,-198);c.bezierCurveTo(91,-114,81,23,43,88);
    c.lineTo(-43,88);c.bezierCurveTo(-81,23,-91,-114,0,-198);
    c.fillStyle=gradient(c,-77,0,77,0,mid,'#e5fffc','#fff','#abaaff',dark);c.fill();
    c.save();c.clip();rect(c,-90,-202,180,94,6,gradient(c,-66,0,66,0,mid,high,mid,dark));
    rect(c,-78,49,156,15,2,mid);c.restore();
    dot(c,0,-39,45,'#f2ffff');dot(c,0,-39,40,dark);
    dot(c,0,-39,32,gradient(c,-22,-67,24,-8,light,mid,dark));
    dot(c,-12,-52,8,'#ffffffc0');
    path(c,[[0,15],[13,102],[0,133],[-13,102]],null,0,mid);
  }else{
    c.rotate(.18);
    for(let i=0;i<22;i++){
      const start=129*cos(i*3.79),h=95+143*Math.abs(sin(i*6.71));
      const curve=Array.from({length:48},(_,j)=>[start*(1-j/95)+sin(j*.23+i+t)*j*.65,-2+h*j/48]);
      path(c,curve,gradient(c,0,-5,0,h,i%2?light:high,mid,high+'40'),2+i%6);
      if(!(i%3))dot(c,...curve[47],5,light);
    }
    glow(c,0,-55,203,mid+'aa');
    c.beginPath();c.ellipse(0,-5,159,174,0,PI,2*PI);c.bezierCurveTo(98,47,-115,47,-159,-5);
    c.fillStyle=gradient(c,0,-185,0,45,'#fff',light,mid+'ef',high+'95');c.fill();
    for(let i=-4;i<5;i++){
      c.beginPath();c.moveTo(0,-177);c.quadraticCurveTo(i*38,-149,i*38,0);
      c.strokeStyle='#ffffff66';c.lineWidth=3;c.stroke();
    }
    orbit(c,0,-3,155,27,light,8);
    for(let i=0;i<21;i++)dot(c,143*cos(i*.155),-6+24*sin(i*.155),4,'#ffffff');
    for(const s of [-1,1]){dot(c,50*s,-66,16,dark);dot(c,50*s-4,-71,6,'#fff');}
    orbit(c,0,-59,15,13,dark,5,0,PI);
  }
  c.restore();
}
export function preview(c,id,t){
  c.save();
  if(id==='loophole'){
    glow(c,457,194,382,'#ff982e5f');
    sky(c,'#ffda72',t,100);
    for(let j=0;j<3;j++)for(let i=0;i<9;i++){
      const x=i*111-33+j*22,y=188+j*59;
      rect(c,x,y,104,62,13,'#080c24');rect(c,x,y,104,52,13,'#514267');
      rect(c,x+2,y+2,100,46,12,'#242142');
    }
    const route=[[57,270],[164,270],[273,270],[377,270],[483,270],[593,270],[701,270],[812,270]];
    path(c,route,'#ffaa3980',15);path(c,route,'#ffe580',4);
    for(let i=0;i<4;i++)coin(c,146+180*i,192-33*sin(t*2+i),40,t+i);
    flag(c,850,207,65);paintBilly(c,410+80*sin(t*2),303,.95,{phase:t%1,feet:[[-.3,.13*(1+sin(6*t))],[.3,.13*(1-sin(6*t))]]});
  }else if(id==='sculptor'){
    c.translate(86,-36);c.scale(.83,.83);spaceArt(c,0,0,480,284+12*sin(t),t);
    for(let i=1;i<900;i++){
      const x=(i*119.2+t*28)%361;
      rect(c,x,i*i*1.47%620,7,7,1,i%2?'#6edbfb99':'#f4ceff70');
    }
  }else{
    glow(c,510,215,365,'#ff3e9966');
    for(let i=0;i<14;i++)path(c,[[i*74,0],[i*74,420]],'#fa71be22',2);
    for(let i=0;i<9;i++)path(c,[[0,i*52],[960,i*52]],'#fa71be22',2);
    const glyph=['01110','11011','11011','01110','11011','11011','01110'];
    for(const k of [0,1])glyph.forEach((row,j)=>[...row].forEach((v,i)=>{
      const flip=k&&j<3&&i>=3;
      const x=186+405*k+i*38+(flip?18*sin(t*3+j):0),y=72+j*39;
      rect(c,x,y,34,35,6,v==='0'||flip&&j>0?'#302042':k?'#ff9ebd':'#8bfff5');
    }));
    for(let i=0;i<3;i++)path(c,[[426+i*32,178],[464+i*32,207],[426+i*32,236]],i===Math.floor(t*3)%3?'#fff':'#ff80b1',10);
    for(let i=0;i<62;i++)rect(c,(i*113+t*32)%960,60+i*i*3%300,i%8*7,3,1,i%2?'#78ecff81':'#f369ac79');
  }
  c.restore();
}
