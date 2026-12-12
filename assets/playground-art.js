import {predict} from './playground-model.js';

const colors=['#ffad6c','#6deaff'];
const tau=Math.PI*2;
const xy=([x,y])=>[x*120+60,y*120+60];

function disk(c,x,y,r,fill,edge,width=3) {
  c.beginPath();
  c.arc(x,y,r,0,tau);
  if(fill){c.fillStyle=fill;c.fill();}
  if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke();}
}

function path(c,points,color,width) {
  c.beginPath();
  for(const [x,y] of points)c.lineTo(x,y);
  c.lineWidth=width;
  c.strokeStyle=color;
  c.stroke();
}

function glow(c,x,y,r,color) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color+'66');
  g.addColorStop(1,color+'00');
  disk(c,x,y,r,g);
}

function glyph(c,x,y,label,color) {
  if(label===0){
    disk(c,x,y,13,color);
    for(let a=0;a<8;a++){
      const t=a*tau/8;
      path(c,[20,25].map(r=>[x+r*Math.cos(t),y+r*Math.sin(t)]),color,5);
    }
  } else {
    c.beginPath();
    c.moveTo(x+3,y-23);
    c.bezierCurveTo(x-37,y-18,x-20,y+40,x+23,y+11);
    c.bezierCurveTo(x+4,y+16,x-10,y-9,x+3,y-23);
    c.fillStyle=color;
    c.fill();
  }
}

export function draw(canvas,examples,results,k,stretch,inspect) {
  const c=canvas.getContext('2d');
  const {width:w,height:h}=canvas;
  c.lineCap='round';
  c.lineJoin='round';
  c.fillStyle='#050b1c';
  c.fillRect(0,0,w,h);
  // Sample the actual classifier between cells to expose its decision boundary.
  const scale=8, cols=w/scale;
  const prev=[];
  if(examples.length)for(let y=0;y<h;y+=scale){
    let left;
    for(let x=0;x<w;x+=scale){
      const {label,votes}=predict(examples,[(x+scale/2)/120-.5,(y+scale/2)/120-.5],k,stretch);
      const i=x/scale%cols;
      c.fillStyle=label?'#23baff':'#ff7948';
      c.globalAlpha=.12+.14/(1+votes[0].d2*.65);
      c.fillRect(x,y,scale,scale);
      c.globalAlpha=1;
      c.fillStyle='#fff1cd';
      if(x && left!==label)c.fillRect(x-1,y-1,3,scale+2);
      if(y && prev[i]!==label)c.fillRect(x-1,y-1,scale+2,3);
      prev[i]=left=label;
    }
  }
  for(let i=1;i<=380;i++) {
    const x=(i*457)%w, y=(i*i*781+i*17)%h;
    disk(c,x,y,i%9===0?2.7:1.5,i%8?'#d9eaff59':'#f2fffdbe');
  }
  for(let x=0;x<9;x++)for(let y=0;y<7;y++){
    const [a,b]=xy([x,y]);
    c.strokeStyle='#aecbff25';c.lineWidth=1.5;
    c.strokeRect(a-59,b-59,118,118);
    path(c,[[a-6,b],[a+6,b]],'#ffffff69',3);
    path(c,[[a,b-6],[a,b+6]],'#ffffff69',3);
  }
  for(const label of [0,1]){
    path(c,results.filter(r=>r.star[2]===label).map(r=>xy(r.star)),colors[label]+'66',3);
  }
  if(inspect!==null){
    const {star,votes}=results[inspect];
    c.setLineDash([12,12]);
    for(const {point} of votes) path(c,[xy(star),xy(point)],'#ffffff',5);
    c.setLineDash([]);
    disk(c,...xy(star),52,null,'white',4);
  }
  for(const p of examples){
    const [x,y]=xy(p),color=colors[p[2]];
    glow(c,x,y,110,color);
    c.save();c.translate(x,y);c.rotate(Math.PI/4);
    c.fillStyle=color;c.strokeStyle='#fff';c.lineWidth=3;
    c.beginPath();c.roundRect(-34,-34,68,68,12);c.fill();c.stroke();
    c.restore();
    glyph(c,x,y,p[2],'#0b1429');
  }
  for(const {star,hit,label} of results){
    const [x,y]=xy(star),color=colors[star[2]];
    glow(c,x,y,72,color);
    disk(c,x,y,39,'#091329',color,4);
    glyph(c,x,y,star[2],color);
    if(label===null)continue;
    const a=x+31,b=y+29;
    disk(c,a,b,19,hit?'#83ffcf':'#ff899b','#0b1429',3);
    if(hit) path(c,[[a-9,b],[a-2,b+6],[a+9,b-7]],'#071322',5);
    else for(const s of [-1,1])path(c,[[a-6,b-6*s],[a+6,b+6*s]],'#16091c',5);
  }
}
