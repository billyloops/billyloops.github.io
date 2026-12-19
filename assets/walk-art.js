const {sin,cos,PI,abs}=Math;
const amber='#ffb46e', ice='#8efaff';
function bar(c,x,y,w,h,color,r=0){
  c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}
function dot(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*PI);c.fill();
}
function line(c,x,y,u,v,color,width){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
}
function fade(c,y,h,colors){
  const g=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));return g;
}
// Use the same transparent portrait as the hero, including its original face
// and infinity hoodie. Decode once across the gallery, game and PNG export.
const portrait = typeof Image === 'function' ? new Image() : null;
export const portraitReady = new Promise(resolve => {
  if (!portrait) return resolve(false);
  portrait.onload = () => resolve(true);
  portrait.onerror = () => resolve(false);
  portrait.src = 'assets/billy-guide.webp';
});

function oval(c,x,y,rx,ry,fill){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*PI);c.fillStyle=fill;c.fill();
}
function fabric(c,x,y,u,v,w,colors,outline=true){
  const d=Math.max(1,Math.hypot(u-x,v-y)), dx=(v-y)*w/(2*d), dy=(x-u)*w/(2*d);
  const g=c.createLinearGradient(x-dx,y-dy,x+dx,y+dy);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  if(outline)line(c,x,y,u,v,'#050d22',w+1.8);
  line(c,x,y,u,v,g,w);
}
function sneaker(c,x,y,lift,far){
  c.save();c.translate(x,y);
  c.rotate(-lift*.15);
  c.beginPath();c.moveTo(-14,-7);c.quadraticCurveTo(-13,-14,-6,-12);
  c.lineTo(6,-12);c.quadraticCurveTo(10,-6,18,-5);
  c.quadraticCurveTo(26,-4,25,5);c.lineTo(21,9);
  c.lineTo(-12,9);c.quadraticCurveTo(-16,3,-14,-7);c.closePath();
  c.fillStyle=fade(c,-12,21,far?['#2443a3','#0a215c','#111938']:['#4383ff','#0c38c0','#071c70']);
  c.fill();c.strokeStyle='#081029';c.lineWidth=2;c.stroke();
  const white=far?'#929cc1':'#fffaff';
  bar(c,-14,3,40,7,white,3);
  line(c,-10,8,22,8,far?'#687093':'#b2bbd9',1.6);
  for(let i=0;i<3;i++)line(c,4+3*i,-9+3*i,10+3*i,-10+3*i,white,1.6);
  line(c,-11,-5,-10,0,'#68baff',2);c.restore();
}
function jeans(c,i,foot,hip){
  const x=i?-10:10, px=108*foot[0], py=-10-108*foot[1];
  // Bend the knee forward between the hip and the simulated ankle.
  const dx=px-x, dy=py-hip, d=Math.max(1,Math.hypot(dx,dy));
  const bend=Math.sqrt(Math.max(0,40.5**2-d*d/4))/d;
  const mx=x+dx*.5+dy*bend, my=hip+dy*.5-dx*bend;
  const cloth=i?['#2a4978','#11182c','#262634','#363440','#101022']:
    ['#182544','#0a0c19','#141622','#262435','#100e21'];
  fabric(c,x,hip, mx,my,29,cloth);
  fabric(c,mx,my,px,py-12,23,cloth,false);
  sneaker(c,px,py,foot[1]/.135,!i);
  line(c,mx-8,my+2,mx+5,my-2,'#77759455',2);
  line(c,px-10,py-12,px+6,py-12,'#535673',1.5);
}
function sleeve(c,near,swing){
  // Pivot the real rolled sleeve at the shoulder. Only the near wrist has a watch.
  c.save();
  c.translate(near?144:320,240);
  c.rotate(swing-.07);
  if(!near)c.scale(.90,.94);
  c.translate(-144,-240);
  c.save();
  c.beginPath();c.moveTo(125,201);
  c.bezierCurveTo(186,195,195,267,164,327);
  c.lineTo(156,368);c.lineTo(near?188:169,427);
  c.lineTo(near?154:128,near?455:433);
  c.lineTo(47,376);c.lineTo(47,249);
  c.closePath();c.clip();
  c.drawImage(portrait,0,0);
  c.restore();
  // A relaxed hand continues beyond the cuff instead of returning to the pocket.
  c.translate(near?169:144,near?432:412);c.rotate(-.58);
  const skin=fade(c,-4,69,['#bf623d','#ffb576','#fb9e61','#b7583d']);
  bar(c,-23,0,49,60,skin,20);
  oval(c,19,23,12,18,skin);
  for(let j=-1;j<=1;j++)line(c,10*j,51,10*j,57,'#a14c3980',2.4);
  if(near){
    bar(c,-27,-10,54,22,'#201933',6);
    bar(c,-18,-16,36,34,'#4b5471',9);
    bar(c,-15,-13,30,28,'#0d1021',7);
    dot(c,-5,1,5,'#59dfff');dot(c,5,1,5,'#ef8aff');
  }
  c.restore();
}
function hoodie(c){
  // Portrait coordinates are in the 420 x 887 guide. Fill under the pocket
  // where the stationary wrist and thumb used to cross the jacket.
  c.save();
  c.beginPath();c.moveTo(126,199);c.lineTo(123,150);c.lineTo(148,1);
  c.lineTo(314,1);c.lineTo(348,200);c.quadraticCurveTo(377,225,369,287);
  c.quadraticCurveTo(368,368,357,459);
  c.lineTo(268,456);c.lineTo(249,468);c.lineTo(155,456);
  c.lineTo(158,353);c.lineTo(146,269);c.closePath();c.clip();
  c.drawImage(portrait,0,0);
  c.beginPath();c.moveTo(145,355);c.lineTo(168,367);
  c.quadraticCurveTo(170,418,222,429);c.lineTo(260,459);
  c.lineTo(241,486);c.lineTo(142,470);c.closePath();
  c.fillStyle=fade(c,359,99,['#071645','#01103b','#0c2b72','#051237']);c.fill();
  c.restore();
}

// One grid move is one step. Only the advancing foot leaves the ground.
// Teach Billy to Walk supplies its own simulated foot positions instead.
export function stepPose(travel){
  const phase=travel%1, swing=Math.floor(travel)%2, reach=.26*cos(PI*phase);
  const feet=[[-reach,.13*sin(PI*phase)],[reach,0]];
  if(swing)feet.reverse();
  return {feet,phase,tilt:.035};
}

export function paintBilly(c,x,floorY,scale=1,pose={}){
  const {feet=[[.16,0],[-.16,0]],tilt=0,phase=0}=pose;
  c.save();c.translate(x,floorY);c.scale(scale,scale);c.lineCap='round';
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  const hip=pose.feet ? -88-3*sin(PI*phase)+22*abs(tilt) : -90.5;
  oval(c,4,1,44,4,'#02061594');
  if(!portrait?.naturalWidth){
    c.fillStyle='#fff';c.font='bold 16px sans-serif';c.textAlign='center';
    c.fillText('Billy',0,-80);c.restore();return;
  }
  jeans(c,0,feet[0],hip);
  oval(c,0,hip+1,25,17,'#11111f');
  jeans(c,1,feet[1],hip);
  c.translate(0,hip);c.rotate(tilt+.025);
  const swing=!pose.feet?0:Math.max(-.68,Math.min(.68,(feet[1][0]-feet[0][0])*1.12));
  c.scale(.29,.29);c.translate(-242,-456);
  sleeve(c,false,-swing-.20);
  hoodie(c);
  sleeve(c,true,swing+.12);
  c.restore();
}
export function paint(c,p,inspect,gust){
  const W=960,H=474,y=383,metre=141,start=189-Math.max(0,p.x-1.7)*metre;
  c.save();
  bar(c,0,0,W,H,fade(c,0,y,['#0a1332','#37226a','#be487d','#ffac5d']));
  for(let i=1;i<72;i++)dot(c,i*37%W,i*i*7%196,1+i%3*.25,'#fff3cb99');
  const sun=656-p.x*10;
  c.save();c.beginPath();c.arc(sun,234,137,0,2*PI);c.clip();
  bar(c,sun-139,94,278,278,fade(c,94,250,['#fff3ab','#ff895e','#ff4376']));
  for(let i=0;i<9;i++)bar(c,sun-140,188+i*17,280,2+i*.72,'#ac3c73');c.restore();
  for(let j=0;j<3;j++){
    c.beginPath();c.moveTo(-80,y);
    for(let i=-3;i<25;i++){
      const h=235+45*j+42*sin(i*5+j)+17*cos(i*3);
      c.lineTo(i*58-p.x*(8+9*j),h);
    }
    c.lineTo(W,y);c.closePath();
    c.fillStyle=['#3e245f','#211844','#12132f'][j];c.fill();
  }
  bar(c,0,y,W,H-y,'#090e24');
  for(let i=-12;i<25;i++){
    const x=start+i*metre/2;
    line(c,x,y,x+(x-480)*.45,H,'#26335b',2);
    if(i%2===0){
      c.fillStyle='#f4d7bf';c.font='22px "JetBrains Mono",monospace';c.textAlign='center';
      if(i>=0)c.fillText(i/2+' m',x,443);
      line(c,x,y,x,y+13,amber,4);
    }
  }
  const gate=start+4*metre;
  line(c,gate,y,gate,79,'#fff5d4',4);
  for(let j=0;j<4;j++)for(let i=0;i<6;i++)bar(c,gate+2+13*i,79+j*13,13,13,(j+i)%2?'#fff5db':'#1f1942');
  c.shadowColor='#ff9146';c.shadowBlur=14;
  line(c,0,y,W,y,amber,4);
  c.shadowBlur=0;
  const x=start+p.x*metre;
  if(gust && p.step===7)for(let j=0;j<5;j++)line(c,x-180+25*j%47,159+26*j,x-67,159+26*j,ice,4);
  paintBilly(c,x,y,metre/108,p);
  if(inspect){
    c.setLineDash([6,5]);line(c,x,y-120,x,y+31,ice,3);c.setLineDash([]);
    dot(c,x+p.feet[p.support][0]*metre,y,10,ice);
    const marker=x+p.target*metre;
    line(c,marker-12,y+19,marker+12,y+19,amber,7);
  }
  c.restore();
}
