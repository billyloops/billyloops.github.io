import {dot,glow,rect,sky} from './wave-art.js';
const {PI,sin,cos}=Math,tau=PI*2;
export function line(c,pts,color,width=2,fill){
  c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  if(fill){c.fillStyle=fill;c.fill()}
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
export function ring(c,x,y,r,color,w=2,a=0,b=tau){
  c.beginPath();c.arc(x,y,r,a,b);c.lineWidth=w;c.strokeStyle=color;c.stroke();
}
function wash(c,a,b){
  const g=c.createLinearGradient(0,0,960,420);g.addColorStop(0,a);g.addColorStop(1,b);
  c.fillStyle=g;c.fillRect(0,0,960,420);
}
export function needle(c,x,y,r,angle){
  c.save();c.translate(x,y);c.rotate(angle);
  for(const pair of [['#fffbe5','#ffb568'],['#e3f6ff','#5d78fb']]){
    line(c,[[-r*.18,0],[0,-r],[0,r*.1]],pair[0],1,pair[0]);
    line(c,[[r*.18,0],[0,-r],[0,r*.1]],pair[1],1,pair[1]);c.rotate(PI);
  }
  dot(c,0,0,r*.1,'#17255c');ring(c,0,0,r*.105,'#ffebc2',r*.04);c.restore();
}
export function seal(c,x,y,s,i,color){
  c.save();c.translate(x,y);c.scale(s,s);
  for(let j=0;j<(i===2?8:i===0?3:1);j++){
    if(i===0||i===2){
      c.beginPath();c.ellipse(0,i===2?-34:0,i===2?19:33,i===2?43:78,0,0,tau);
      c.strokeStyle=color;c.lineWidth=5;c.stroke();c.rotate(i===2?PI/4:PI/3);
    }else{
      const count=i===1?3:8;
      for(let k=0;k<3;k++){
        const pts=Array.from({length:count+1},(_,n)=>{
          const a=n*tau/count+(i===1?k*.32:0),r=(i===3&&n%2?34:85)*(1-.23*k);
          return [r*sin(a),-r*cos(a)];
        });
        line(c,pts,color,5);
      }
    }
  }
  dot(c,0,0,10,color);c.restore();
}
export function stamp(c,x,y,scale,angle,i,warm){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);
  const ink=warm?'#ffcb89':'#91ffff',mid=warm?'#fa6c45':'#00b8ed';
  const g=c.createLinearGradient(-185,-108,185,112);
  [mid,warm?'#6a283d':'#173c84','#130e30',warm?'#973743':'#145093',mid].forEach((v,j)=>g.addColorStop(j/4,v));
  rect(c,-186,-112,384,236,20,'#03052290');
  rect(c,-192,-116,384,232,20,ink);rect(c,-189,-113,378,226,18,g);
  c.save();c.clip();
  for(let j=-16;j<=16;j++){
    const pts=[];
    for(let k=-192;k<=192;k+=6)pts.push([k,6*j+18*sin(k*.044+j*.25)+9*cos(k*.07-j*.18)]);
    line(c,pts,ink+'55',1.5);
  }
  for(let j=-1;j<=1;j+=2){
    for(let k=0;k<6;k++)rect(c,j*156-9,-33+k*12,18,4,1,ink);
    for(const y of [-78,78]){ring(c,j*156,y,13,ink);dot(c,j*156,y,5,ink)}
    rect(c,j*126,-98,2,196,1,ink+'a0');
  }
  glow(c,0,0,133,mid+'ce');dot(c,0,0,93,'#100e32a6');
  ring(c,0,0,96,ink,2);ring(c,0,0,89,ink+'aa',1);
  for(let a=0;a<60;a++)dot(c,103*sin(a*tau/60),103*cos(a*tau/60),1.5,ink);
  seal(c,0,0,.94,i,ink);c.restore();c.restore();
}
export function secondPreview(c,id,t){
  c.save();
  if(id==='mountain'){
    wash(c,'#101a42','#084d58');glow(c,650,100,360,'#23efc877');sky(c,'#95fff9',t);
    dot(c,635,128,70,'#bbfff2');glow(c,635,128,154,'#c2ffee77');
    for(let j=0;j<40;j++){
      const pts=[];
      for(let k=-10;k<=970;k+=10){
        const ridge=(x,w)=>Math.exp(-(((k-x)/w)**2));
        pts.push([k,240+j*6-183*ridge(250+j*3,105+j*3)-134*ridge(785-j*2,128+j*2)+10*sin(.035*k+.16*j)+5*sin(.067*k+.13*j)]);
      }
      line(c,[[0,425],...pts,[960,425]],j%5?'#47e7cc98':'#bbfff2',j%5?1.5:3,j<11?'#12616d':j<20?'#0b434f':'#0e2441');
    }
    const path=[[240,71],[330,160],[417,196],[390,239],[530,264],[640,242],[598,316]];
    line(c,path,'#ffdb85',5);for(const [x,y] of path)dot(c,x,y,7,'#fff4c3');
    glow(c,598,316,105,'#ffab32cd');ring(c,598,316,35+6*sin(t*3),'#fff99f',3);dot(c,598,316,15,'#fff');
  }else if(id==='compass'){
    wash(c,'#111443','#301561');glow(c,313,220,355,'#6250ffae');glow(c,745,125,235,'#cf54ff73');sky(c,'#bfccff',t,320);
    for(const pts of [[[25,90],[131,144],[209,95],[278,152],[154,285],[74,251]],[[680,130],[799,67],[892,166],[810,246],[874,352]]]){
      line(c,pts,'#99caffab',2);
      for(const [x,y] of pts){glow(c,x,y,34,'#5afaff99');dot(c,x,y,6,'#feffff')}
    }
    dot(c,480,210,182,'#0b124faf');glow(c,480,210,212,'#5393ffc4');
    for(const r of [100,149,179,185,245])ring(c,480,210,r,r===179?'#ffdfa8':'#fffaff65',r===179?4:2);
    for(let j=0;j<72;j++){const a=j*tau/72,r=j%6?159:143;line(c,[[480+r*sin(a),210+r*cos(a)],[480+170*sin(a),210+170*cos(a)]],'#ffebb8',j%6?2:5)}
    needle(c,480,210,156,.68+.38*sin(t*1.4));
  }else{
    wash(c,'#591d36','#0d2452');glow(c,260,200,320,'#ff6a4eda');glow(c,715,188,322,'#218bffc9');sky(c,'#ffccac',t);
    stamp(c,265,202+9*sin(t),1.03,-.18,3,true);stamp(c,688,202-9*sin(t),1.03,.14,0,false);
    const x=504+42*sin(t),y=188+22*cos(t);line(c,[[x+62,y+65],[x+166,y+170]],'#161332',39);
    line(c,[[x+62,y+65],[x+151,y+156]],'#ffd293',18);dot(c,x,y,98,'#141536d4');
    glow(c,x,y,92,'#7c7fff8a');seal(c,x,y,.86,0,'#fff6d5');ring(c,x,y,96,'#ffebb6',10);ring(c,x,y,85,'#fffaff66',3);
  }
  c.restore();
}
