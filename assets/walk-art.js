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
  portrait.src = 'assets/pocket-billy.webp?v=relaxed1';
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
function sleeve(c,i,swing,tilt){
  const x=i?-26:26, y=-58;
  const angle=(i?-.04:.08)+swing+tilt*.65;
  const ex=x+32*sin(angle),ey=y+32*cos(angle);
  const fx=ex+27*sin(angle+.56),fy=ey+27*cos(angle+.56);
  const blue=i?['#57cdff','#1c65f6','#073fd3','#072393','#04114d']:
    ['#4073fc','#153bc4','#082990','#071859','#030d3d'];
  fabric(c,x,y,ex,ey,24,blue);
  fabric(c,ex,ey,fx,fy,21,blue,false);
  c.save();c.translate(fx,fy);c.rotate(-angle-.56);
  oval(c,0,11,9.7,12,'#32101b');
  oval(c,0,11,9,11,fade(c,0,22,['#a23e1a','#ffb475','#e5844e','#984127']));
  for(let j=0;j<3;j++)line(c,-5+j*4,15,-5+j*4,19,'#9c402696',1);
  oval(c,6,9,4.5,6,'#ffb777');
  bar(c,-11,-4,22,9,'#061559',4);
  bar(c,-10,-3,20,7,fade(c,-3,7,['#0d4fee','#072189']),3);
  for(let j=-8;j<=8;j+=3)line(c,j,-2,j,3,'#587aff88',1);
  c.restore();
}
function hoodie(c){
  c.save();c.scale(.31,.31);c.translate(-192,-495);
  // Exclude the arms and crossed legs in the static pose.
  c.beginPath();c.moveTo(0,0);c.lineTo(420,0);c.lineTo(420,246);
  c.lineTo(306,250);c.quadraticCurveTo(326,270,308,321);c.lineTo(284,367);
  c.lineTo(283,414);c.lineTo(301,455);c.lineTo(278,510);
  c.lineTo(168,498);c.lineTo(108,458);c.lineTo(105,407);
  c.lineTo(101,300);c.quadraticCurveTo(102,268,132,255);
  c.lineTo(0,241);c.closePath();c.clip();
  c.drawImage(portrait,0,0);
  c.restore();
}
export function paintBilly(c,x,floorY,scale=1,pose={}){
  const {feet=[[-.27,0],[.31,.07]],tilt=0,phase=.42}=pose;
  c.save();c.translate(x,floorY);c.scale(scale,scale);c.lineCap='round';
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  const hip=-87-3*sin(PI*phase)+22*abs(tilt);
  oval(c,4,1,44,4,'#02061594');
  if(!portrait?.naturalWidth){
    c.fillStyle='#fff';c.font='bold 16px sans-serif';c.textAlign='center';
    c.fillText('Pocket Billy',0,-80);c.restore();return;
  }
  jeans(c,0,feet[0],hip);
  oval(c,0,hip+1,25,17,'#11111f');
  jeans(c,1,feet[1],hip);
  c.translate(0,hip);c.rotate(tilt+.025);
  const arm=Math.max(-.85,Math.min(.85,(feet[0][0]-feet[1][0])*1.55));
  sleeve(c,0,-arm,tilt);
  hoodie(c);
  sleeve(c,1,arm,tilt);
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
