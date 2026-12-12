// Original cover illustrations. Render once per cover, then animate the light
// and foreground independently so the screen can go completely idle offstage.
const {sin,cos,sqrt,PI,pow}=Math, tau=PI*2;
export function coverKind(story) {
  const text=story.headline;
  if (/hardware|keyboard|peripheral|chip(s|set)?\b/i.test(text)) return 'hardware';
  if (/video|cinema|codec|audio|sound|music/i.test(text)) return 'wave';
  if (/inference|stack|compute|server|infrastructure/i.test(text)) return 'stack';
  return ({'AI Tools':'stack','AI Models':'model','AI Agents':'agents','AI Research':'knot','AI Industry':'hardware'})[story.category] || 'model';
}
const palette={
  stack:['#21f5e4','#02a0ea','#ff9360','#045f76'],
  hardware:['#ff9661','#f53853','#ffef81','#902542'],
  wave:['#27cfff','#3155ff','#fa55b1','#2739ac'],
  model:['#83ecff','#346aff','#b581ff','#143997'],
  knot:['#ff81ed','#8648ff','#ffad75','#611fb6'],
  agents:['#cbff54','#28c483','#6feaff','#00684e']
};
export function drawCover(canvas,story,thumb=false) {
  const kind=coverKind(story), [hi,mid,hot,base]=palette[kind];
  canvas.width=thumb?288:1440;canvas.height=thumb?208:960;
  const c=canvas.getContext('2d',{alpha:false});
  c.scale(canvas.width/1200,canvas.width/1200);
  let seed=907;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  function glow(x,y,r,color,strength=1){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color+'00');
    c.save();c.globalAlpha=strength;c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore();
  }
  function path(points,paint,width,fill=false) {
    c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
    if(fill){c.closePath();c.fillStyle=paint;c.fill()}
    else{c.lineWidth=width;c.strokeStyle=paint;c.stroke()}
  }
  function gradient(x,y,a,b,colors){
    const g=c.createLinearGradient(x,y,a,b);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
  }
  function pin(x,y,color,size=2) {
    c.fillStyle=color;c.fillRect(x-size/2,y-size/2,size,size);
  }
  c.fillStyle='#050815';c.fillRect(0,0,1200,950);
  c.save();
  if(thumb){c.translate(-134,68);c.scale(1.16,1.16)}
  glow(780,260,700,base,.98);glow(280,445,540,mid,.48);
  glow(1070,335,490,hot,.46);
  c.globalCompositeOperation='lighter';
  for(let i=0;i<(thumb?290:2100);i++){
    const x=rand()*1400-100,y=rand()*890;
    pin(x,y,(i%9?hi:hot)+(i%6?'65':'d0'),1+rand()*2);
    if(i%23===0)glow(x,y,rand()*11+3,i%3?hi:hot,.65);
  }
  c.translate(thumb?655:696,thumb?304:292);
  if(kind==='stack'||kind==='hardware'){
    const X=(u,v,h=0)=>[u*.905-v*.86,u*.387+v*.45-h];
    const loop=(s,h)=>[X(-s,-s,h),X(s,-s,h),X(s,s,h),X(-s,s,h),X(-s,-s,h)];
    const streak=(x,y,color,r)=>{
      glow(x,y,75*r,color,.65);glow(x,y,19*r,color);
      c.save();c.translate(x,y);c.scale(1,.024);glow(0,0,223*r,color,.85);c.restore();
      pin(x,y,'#fff',4*r);
    };
    // Copper traces travel along the projected circuit board.
    for(let i=0;i<(thumb?100:340);i++){
      const sign=i%2?1:-1, shift=rand()*720-360, run=225+rand()*510;
      const pts=[[75,shift],[run,shift],[run+41,shift+41],[1100,shift+41]].map(([u,v])=>i%4<2?X(sign*u,v,-137):X(v,sign*u,-137));
      const color=pts[1][0]>200&&i%3?hot:hi;
      path(pts,color+(i%5?'43':'aa'),rand()*1.6+.5);pin(...pts[1],color,3);
      if(i%12===0)streak(...pts[2],color,.38);
    }
    for(let i=0;i<140;i++){
      const u=rand()*720-360,v=rand()*650-325;
      const [x,y]=X(u,v,rand()*260-100);
      path([[x,y],[x,y-150*rand()]],hi+'50',1);
      pin(x,y,i%3?hi:hot,2+rand()*3);
    }
    function slab(s,h,depth,light) {
      const top=loop(s,h),low=loop(s,h-depth);
      c.globalCompositeOperation='source-over';
      for(const side of [1,2]){
        const a=top[side],b=top[side+1];
        path([a,b,low[side+1],low[side]],gradient(...a,...b,[mid,'#071326',base,'#040c21',hi]),0,true);
        for(let i=1;i<58;i++){
          const x=a[0]+(b[0]-a[0])*i/58,y=a[1]+(b[1]-a[1])*i/58;
          path([[x,y+2],[x,y+depth-2]],i%7?'#000917b0':hi,2.6);
        }
      }
      path(top,gradient(-s,-s-h,s,s-h,['#070b1e',base,'#03111cee','#041c35',mid]),0,true);
      c.globalCompositeOperation='lighter';
      path(low,hi+'b5',2.2);path(top,hi,3);
      for(const t of [1,4,7,11])path(loop(s-t,h),hi+'70',1);
      if(light){
        for(let i=-15;i<=15;i++){
          const u=(s-12)*i/15;
          for(let a of [-1,1]){
            const d=s*(.34+rand()*.5);
            path([X(u,a*(s-14),h),X(u,a*d,h),X(u+9,a*(d-9),h)],hi+'86',1.3);
            pin(...X(u,a*d,h),i%3?hi:hot,3);
          }
        }
        for(let i=0;i<8;i++)path(loop(s*(.22+i*.055),h),hi+'ac',1.5);
      }
      glow(...top[1],64,hot,.83);streak(...top[3],hi,.7);
      streak(...top[2],hi,.55);
    }
    if(kind==='stack'){
      for(const h of [-108,-69,-6,69]){
        slab(175,h,16,h===69);
        for(let i=0;i<34;i++){
          const [x,y]=X(rand()*300-150,rand()*300-150,h);
          path([[x,y],[x,y-65*rand()]],hi+'80',1.5);
        }
        glow(0,-h,226,mid,.5);
      }
      slab(72,110,23,false);
      // A luminous infinity filament on the die.
      const ribbon=Array.from({length:161},(_,i)=>{const a=i*tau/160;return X(54*cos(a),30*sin(a*2),111)});
      path(ribbon,hi+'60',18);path(ribbon,gradient(-60,-110,60,-110,[hi,'#ffffff',hot]),7);
      streak(292,-50,hot,1.32);
    } else {
      for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
        const h=(2-Math.abs(i)-Math.abs(j))*54+(i===0&&j===0?46:0);
        const [x,y]=X(i*105,j*105,h);
        c.save();c.translate(x,y);slab(46,0,49,false);
        c.transform(.905,.387,-.86,.45,0,0);c.fillStyle='#fff7db';c.font='bold 42px monospace';c.textAlign='center';
        c.fillText('QWERTASDFGZX<>/1234509876'[(i+2)*5+j+2],0,13);c.restore();
      }
    }
  }else if(kind==='wave'){
    c.rotate(-.28);
    for(let i=0;i<133;i++){
      const a=i/133, points=[];
      for(let x=-950;x<=840;x+=6){
        const y=sin(x*.009+a*5)*148+cos(x*.016+a*3)*62+sin(x*.004-a*6)*94;
        points.push([x,y]);if(rand()<.045)pin(x,y+rand()*35,hi+'90',3);
      }
      path(points,gradient(-550,0,430,0,[hi+'3c',mid+'55',hot+'55',hi+'3c']),i%10?1.7:4);
    }
  }else{
    const knot=kind==='knot', agents=kind==='agents';
    const count=thumb?135:330, cols=thumb?42:102;
    // Torus knot, spherical latitudes, or a ring of orbiting nodes.
    for(let i=0;i<count;i++){
      const a=tau*i/count, points=[];
      for(let j=0;j<=cols;j++){
        const b=j*tau/cols;
        let x,y,z;
        if(knot){
          const r=169+77*cos(3*a)+56*cos(b);
          x=r*cos(2*a);y=r*sin(2*a);z=108*sin(3*a)+62*sin(b);
        }else{
          const r=agents?193+44*cos(8*a)+60*cos(b):234+18*cos(6*a+3*b)+13*sin(8*b);
          x=r*cos(a)*(agents?1:cos(b));y=r*sin(a)*(agents?1:cos(b));z=agents?98*sin(3*a)+64*sin(b):r*sin(b);
        }
        const xx=x+.38*y,yy=.7*y-.65*z-.12*x;
        const depth=(y+z+500)/1000;
        points.push([xx,yy]);
        pin(xx,yy,(cos(b*3-a)>.6?hot:hi)+(depth>.55?'bc':'39'),.44+depth*depth*4);
      }
      path(points,(i%8?mid:hi)+(i%8?'15':'53'),1);
    }
    for(let i=0;i<32;i++){
      c.save();c.rotate(-.46+rand()*.21);
      c.strokeStyle=i%4?hi+'56':hot+'aa';c.lineWidth=rand()*1.8;c.beginPath();
      c.ellipse(0,0,340+rand()*200,88+rand()*50,0,0,PI*.9);c.stroke();c.restore();
    }
    glow(-103,10,265,mid,.5);glow(190,-80,155,hot,.7);
  }
  c.restore();
  if(!thumb){
    c.globalAlpha=.14;
    for(let i=0;i<20000;i++)pin(rand()*1200,rand()*720,i%2?'#ffffff':'#000000',1.2);
    c.globalAlpha=1;
  }
}

// A spectrum of travelling sine waves for the masthead.
export function oscilloscope(canvas,canMove) {
  const c=canvas.getContext('2d');
  let active=false,frame=0,last=-100;
  function draw(time){
    c.clearRect(0,0,960,160);
    const g=c.createLinearGradient(0,0,960,0);
    ['#32fff000','#30edef','#507eff','#bc66ff','#ff6f98','#ffaf63','#ff995400'].forEach((v,i)=>g.addColorStop(i/6,v));
    c.strokeStyle=g;
    for(let n=0;n<25;n++){
      c.beginPath();
      for(let x=0;x<=960;x+=4){
        const k=x/960,amp=pow(sin(PI*k),2);
        const y=80+amp*(42*sin(.019*x+time+n*.095)+23*sin(x*.043-time*.8+n*.16)+10*cos(n*.33-x*.08+time));
        c.lineTo(x,y);
      }
      c.globalAlpha=.15+.7*pow(n/25,5);c.lineWidth=n===24?3:1.25;c.stroke();
    }
  }
  function loop(now){
    frame=0;
    if(!active||!canMove())return;
    if(now-last>48){draw(now*.00083);last=now}
    frame=requestAnimationFrame(loop);
  }
  function refresh(){if(active&&canMove()&&!frame)frame=requestAnimationFrame(loop)}
  draw(0);
  new IntersectionObserver(([e])=>{active=e.isIntersecting;refresh()}).observe(canvas);
  return refresh;
}
