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
export function paintBilly(c,x,floorY,scale=1,pose={}){
  const {feet=[[-.27,0],[.31,.07]],tilt=0,phase=.42}=pose;
  c.save();c.translate(x,floorY);c.scale(scale,scale);c.lineCap='round';
  const hip=-89-4*sin(PI*phase)+24*abs(tilt);
  function leg(i){
    const px=feet[i][0]*108, py=-10-feet[i][1]*108;
    const d=Math.hypot(px,py-hip);
    const k=Math.sqrt(Math.max(0,46*46-d*d/4))/d;
    const mx=px/2+(py-hip)*k, my=(py+hip)/2-px*k;
    const tint=i?'#4279ff':'#263e90';
    line(c,0,hip,mx,my,'#070e27',25);line(c,mx,my,px,py,'#070e27',20);
    line(c,0,hip,mx,my,tint,18);line(c,mx,my,px,py,tint,14);
    dot(c,mx,my,12,'#101937');dot(c,mx,my,7,i?ice:'#4a82aa');
    bar(c,px-10,py-6,35,15,'#101a44',8);bar(c,px-11,py+5,38,5,i?'#ffd9bb':amber,4);
  }
  leg(0);leg(1);
  c.translate(0,hip);c.rotate(tilt+.045);
  const blue=fade(c,-115,100,['#adebff','#477dff','#1846ea','#102b85']);
  function arm(i){
    c.save();c.translate(i? -12:17,-43);
    c.rotate((feet[i][0]-feet[1-i][0])*1.07+tilt*.6);
    line(c,0,0,0,29,'#0e143c',20);line(c,0,29,14,47,'#131e47',19);
    line(c,0,0,0,25,i?'#417eff':'#29397a',13);line(c,0,29,14,47,i?'#bacfff':'#476aba',11);
    dot(c,0,0,12,'#0d194a');dot(c,0,0,7,amber);dot(c,14,48,10,'#081333');c.restore();
  }
  arm(0);
  bar(c,-27,-60,55,63,'#0b1440',18);bar(c,-25,-60,52,53,blue,15);
  line(c,9,-29,20,-31,ice,4);
  bar(c,-18,-62,47,10,'#ff8e4a',6);
  line(c,-14,-108,-21,-134,'#9ed7ff',4);dot(c,-21,-134,7,amber);
  bar(c,-38,-121,87,64,'#10277a',27);bar(c,-36,-121,84,61,blue,25);
  bar(c,-16,-111,69,44,'#080e26',19);bar(c,-10,-108,55,9,'#354471',8);
  dot(c,-28,-87,14,'#172758');dot(c,-28,-87,10,amber);dot(c,-28,-87,6,'#262d57');
  c.shadowBlur=11;c.shadowColor=ice;
  for(const eye of [11,38]){
    if(tilt){line(c,eye-4,-95,eye+4,-84,amber,4);line(c,eye+4,-95,eye-4,-84,amber,4);}
    else bar(c,eye-4,-98,8,18,ice,4);
  }
  c.shadowBlur=0;arm(1);c.restore();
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
