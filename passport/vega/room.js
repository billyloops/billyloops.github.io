import {walls} from './design.js?v=1';

// Original vector scenery on a 1200 × 800 drawing grid. Use the same drawing
// for the comparison, the live preview and the full-resolution PNG.
export function drawRoom(canvas, room) {
  const c=canvas.getContext('2d');
  const night=room.time==='night', dusk=room.time==='sunset';
  const paint=walls[room.wall] || {light:'#ffebc0',dark:'#c78d79'};
  const left=room.side==='left';
  const wine='#4a233c', wood='#683343', ivory='#fff0cc', amber='#ffbc55';
  c.save();
  c.scale(canvas.width/1200,canvas.height/800);
  c.lineJoin=c.lineCap='round';
  function local(x,y,fn,angle=0) {
    c.save(); c.translate(x,y); c.rotate(angle); fn(); c.restore();
  }
  function colors(g,stops) {
    stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));
    return g;
  }
  const fade=(y,h,...stops)=>colors(c.createLinearGradient(0,y,0,y+h),stops);
  function finish(fill,line,width=2) {
    if (fill) {c.fillStyle=fill; c.fill()}
    if (line) {c.lineWidth=width; c.strokeStyle=line; c.stroke()}
  }
  function path(d,fill,line,width) {
    const shape=new Path2D(d);
    if (fill) {c.fillStyle=fill; c.fill(shape)}
    if (line) {c.strokeStyle=line; c.lineWidth=width; c.stroke(shape)}
  }
  function box(x,y,w,h,r,fill,line,width) {
    c.beginPath(); c.roundRect(x,y,w,h,r); finish(fill,line,width);
  }
  function oval(x,y,w,h,fill,line,width) {
    c.beginPath(); c.ellipse(x,y,w,h,0,0,2*Math.PI); finish(fill,line,width);
  }
  function glow(x,y,r,tint) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,tint); g.addColorStop(1,tint.slice(0,7)+'00');
    oval(x,y,r,r,g);
  }
  function spark(x,y,r,fill) {
    local(x,y,()=>{
      c.scale(r/12,r/12);
      path('M0-14Q1-1 11 0Q1 1 0 14Q-1 1-11 0Q-1-1 0-14',fill);
    });
  }
  function windowView(x) {
    local(x,0,()=>{
      function arch(radius,y,bottom,fill) {
        c.beginPath(); c.arc(0,y,radius,Math.PI,2*Math.PI);
        c.lineTo(radius,bottom); c.lineTo(-radius,bottom); c.closePath(); finish(fill);
      }
      arch(180,245,460,'#32123842');
      arch(177,232,454,wood);
      arch(170,232,444,ivory);
      arch(152,232,444,'#b56948');
      arch(146,232,444,null);
      c.save(); c.clip();
      const sky=night?['#111844','#3f479f','#ec93bd']:dusk?['#9651ad','#f68272','#ffdd70']:['#30b2eb','#92ebeb','#fff0ad'];
      box(-150,80,300,368,0,fade(82,282,...sky));
      glow(-50,179,107,'#fff0a1d0');
      oval(-50,179,night?30:35,night?30:35,night?'#ffffe2':'#fff99f');
      if (night) {
        for (let i=0;i<24;i++) spark(i*103%286-143,101+i*43%193,2+i%6,ivory);
      } else {
        for (const [a,b] of [[32,218],[-144,278],[88,160]]) {
          local(a,b,()=>path('M-26 0 Q-22-15-7-14 C-7-42 44-53 48-18 Q73-26 83 0Z',dusk?'#ffcf9d':'#fffdeb'));
        }
      }
      path('M-150 325L-72 244L-28 289L51 203L150 312V453H-150Z',night?'#473c83':dusk?'#c15c82':'#4a9bc3');
      path('M-2 261L51 203L93 249L59 232L42 248L42 235Z',night?'#beaadc':dusk?'#ffc583':'#e8ffff');
      path('M-150 304Q-30 361 150 271V449H-150',night?'#24295d':dusk?'#833c69':'#218f90');
      for (let i=0;i<18;i++) {
        const h=42+i*33%97;
        local(i*19-157,386-(i%3)*13,()=>{
          c.scale(h/100,h/100);
          path('M0-98L-16-57H-10L-27-24H-16L-36 12H36L16-24H27L10-57H16Z',night?'#101b4c':dusk?'#592753':'#176071');
        });
      }
      box(-150,383,300,62,0,night?'#18264b':dusk?'#68355d':'#206576');
      path('M-148 341L53 74H112L-149 416ZM-149 428L127 73H147L-131 441Z','#ffffee25');
      c.restore();
      const bars='M0 85V443 M-147 236H147 M-147 352H147';
      path(bars,null,'#935354',16); path(bars,null,ivory,11);
      box(-189,433,378,27,7,wood);
      box(-194,427,388,19,7,ivory);
      box(-94,458,190,16,8,'#2a102126');
    });
  }

  function prints(x) {
    local(x,226,()=>{
      box(-151,-103,313,226,8,'#30192e4a');
      box(-156,-115,312,227,6,wood);
      box(-149,-108,298,212,3,'#ffcc81');
      box(-143,-102,286,200,2,ivory);
      c.save();
      box(-125,-84,250,164,0,fade(-84,164,'#f67863','#ffdf8a'));
      c.clip();
      oval(39,-28,38,38,'#fff2a9');
      path('M-130 25L-21-44L111 86H-130','#d64c51');
      path('M-130 16Q-30 85 52 9T165-14V85H-130','#914573');
      path('M-125 10Q-34 1 46 66L134 37V83H-125','#343e75');
      for(const dx of [-95,-66,-42]) path(`M${dx} -38q7 -6 12 3q4 -9 12 -7`,null,wine,3);
      c.restore();
    });
    local(600,211,()=>{
      oval(3,6,52,52,'#511f4233');
      oval(0,0,52,52,wood); oval(0,0,46,46,'#ffce79');
      oval(0,0,39,39,'#234773');
      spark(0,0,25,'#ffdb75'); spark(-19,7,7,ivory); spark(18,-13,5,ivory);
    });
  }

  function lights() {
    const points=[[-16,2],[165,55],[370,8],[601,77],[835,8],[1042,54],[1210,3]];
    for(let i=1;i<points.length;i++) {
      const [a,b]=points[i-1], [x,y]=points[i];
      const mid=(a+x)/2, low=(b+y)/2+46;
      path(`M${a} ${b}Q${mid} ${low} ${x} ${y}`,null,wine,3);
      for(let j=0;j<4;j++) {
        const t=(j+.55)/4;
        const px=a+(x-a)*t, py=(1-t)**2*b+2*(1-t)*t*low+t*t*y;
        box(px-3,py,6,12,2,wood);
        glow(px,py+17,night?55:28,'#ffd04b99');
        oval(px,py+17,7,9,'#fff6ad','#ffb444');
      }
    }
  }

  function floor() {
    box(0,544,1200,256,0,fade(544,256,'#71384a','#ca7958','#f7a961'));
    for (let i=557;i<800;i+=(i-480)*.24) {
      path(`M0 ${i}H1200`,null,'#58263a77',3);
      path(`M0 ${i+3}H1200`,null,'#ffe1926b',2);
    }
    for(let i=-9;i<=9;i++) path(`M${600+i*83} 544L${600+i*157} 800`,null,'#64304344',3);
    box(0,516,1200,40,0,wood);
    box(0,512,1200,11,2,'#ffce87');
    box(0,524,1200,20,0,'#b26248');
  }
  function rug() {
    if (room.rug==='none') return;
    const rugColors={stripes:['#206f89','#64dcca'],check:['#b94160','#ff926c'],stars:['#463d88','#786ccd']};
    const [edge,center]=rugColors[room.rug];
    local(600,678,()=>{
      c.scale(.94,.204);
      oval(0,20,522,504,'#46173990');
      oval(0,0,522,507,edge); oval(0,0,503,489,ivory); oval(0,0,489,472,edge);
      oval(0,0,460,445,center); c.clip();
      if (room.rug==='stars') {
        oval(0,0,430,415,null,'#ffbc74',8);
        for(let i=0;i<18;i++) {
          const a=i*Math.PI/9;
          spark(345*Math.cos(a),345*Math.sin(a),i%2?44:66,i%2?'#fff4cc':'#ffc061');
        }
        oval(0,0,222,222,edge); spark(0,0,160,ivory);
      } else if (room.rug==='check') {
        for(let i=-5;i<5;i++) for(let j=-5;j<5;j++)
          if ((i+j)%2===0) box(i*104,j*104,104,104,0,ivory);
      } else {
        for(let i=-5;i<=5;i++) {
          box(-460,i*98,920,42,0,ivory);
          box(-460,i*98+56,920,12,0,edge);
        }
      }
    });
  }

  function plant(x,y,scale) {
    local(x,y,()=>{
      c.scale(scale,scale);
      oval(0,3,87,14,'#3c153c77');
      for(const [a,h] of [[-.96,1],[-.36,1.08],[.72,1.18],[.2,1.32],[-.65,.87],[1.18,.77],[.49,.8],[-1.3,.79],[-.12,.93]]) {
        local(0,-83,()=>{
          c.scale(h,h);
          path('M0 0Q-1-102 18-175',null,'#164856',5);
          path('M5-47Q-59-117 21-202Q77-125 5-47Z',a>0?'#136169':'#187779');
          path('M5-47Q-59-117 21-202Q4-124 5-47Z',a>0?'#2f9b82':'#71bc79');
          path('M4-38Q2-123 17-179',null,'#bbdd80',2);
        },a);
      }
      path('M-63-91L-50-15Q-47 7 0 6Q47 7 50-15L63-91Z',fade(-85,95,'#ad4050','#ec7055','#b94d50'),wood,3);
      box(-68,-101,136,24,9,'#ffb576',wood,3);
      path('M-57-65Q0-55 57-65M-52-27Q0-16 52-27',null,'#ffcc87',5);
      for(let i=-2;i<=2;i++) spark(i*21,-42,9,'#ffdd8c');
    });
  }
  function lamp() {
    local(1059,0,()=>{
      oval(0,609,88,16,'#37203888');
      oval(0,600,66,16,wood);
      oval(0,596,61,12,'#e49746');
      box(-9,334,18,265,7,wood);
      box(-5,335,7,257,2,amber);
      path('M48 341V419',null,'#7f4543',3);
      oval(48,420,5,8,amber);
      glow(0,360,183,night?'#ffaf33db':'#ffca5280');
      box(-10,240,20,40,8,wood);
      path('M-69 260Q0 244 69 260L101 361H-101Z',fade(252,109,'#fc7c32','#ffbd37','#ffeb86'),wood,4);
      for (let n=-3;n<=3;n++) path(`M${n*19} 260L${n*27} 355`,null,'#ffed9955',6);
      oval(0,360,101,16,'#ffe891',wood,4);
      oval(0,362,84,10,'#fffac7');
    });
  }
  function table() {
    local(207,571,()=>{
      oval(0,58,98,16,'#48223b88');
      path('M-64-20L-79 56M64-20L79 56',null,wood,18);
      box(-80,-46,160,64,9,wood);
      box(-75,-31,150,42,5,'#c46543');
      oval(0,-10,8,8,amber,wood,2);
      box(-92,-56,184,21,8,'#f3ac5a',wood,4);
      for(const [n,tint] of ['#da4c51','#36507c',amber].entries()) {
        const y=-74-n*18,x=n%2?-54:-62;
        box(x,y,116,17,4,tint,wood,2);
        box(x+22,y+4,90,9,2,ivory);
      }
      local(0,-110,()=>{
        path('M21-34Q61-47 43-16Q35-6 19-7',null,ivory,9);
        path('M-30-44H29Q29-1 12 0H-14Q-31-5-30-44Z',ivory);
        oval(0,-44,29,5,wood,ivory,4);
        spark(0,-22,12,'#e67243');
        path('M-10-58Q-22-68-10-80T-9-102 M8-57Q1-69 12-77',null,'#fff9ddae',4);
      });
    });
  }
  function cushion(x,y,angle,tint,accent) {
    local(x,y,()=>{
      const d='M-55-64Q-10-52 48-64Q67-69 60-47Q52 6 65 48Q70 68 50 60Q0 53-54 66Q-71 69-64 49Q-58-2-66-48Q-72-69-55-64Z';
      path(d,tint,wood,3);
      c.scale(.9,.9);
      path(d,null,accent,3);
      spark(0,0,43,accent); spark(36,-33,10,ivory); spark(-36,31,12,ivory);
    },angle);
  }
  function readingBuddy() {
    local(657,518,()=>{
      oval(25,15,104,16,'#541f4280');
      if (room.buddy==='rabbit') {
        oval(56,-20,38,37,'#fae1d3',wood,3);
        oval(19,-13,54,34,ivory,wood,3);
        oval(72,2,16,15,'#fffdfa',wood,3);
        for (const x of [-22,0]) local(x,-35,()=>{
          oval(0,-29,13,39,ivory,wood,3);
          oval(0,-32,6,28,'#f6968a');
        },x ? .08 : .42);
        oval(-14,-16,40,33,ivory,wood,3);
        oval(-36,10,14,8,ivory,wood,2); oval(13,10,14,8,ivory,wood,2);
        oval(-42,-10,7,4,'#ffafa3'); oval(13,-10,7,4,'#ffafa3');
        path('M-36-20q6 9 12 0M-4-20q6 9 12 0M-18-12h8l-4 4Z',null,wine,3);
        return;
      }
      if (room.buddy==='dog') {
        path('M68-26Q115-20 102-55Q140-34 90-2', '#fff1dd',wood,3);
        oval(41,-17,53,32,'#b86c45',wood,3);
        oval(69,-18,22,23,'#88402e');
        oval(-3,-26,42,38,ivory,wood,3);
        oval(12,-36,22,24,'#d87f49');
        path('M-30-55C-73-71-74 18-53 8Q-39 5-30-55 M26-57C71-72 73 17 52 6Q34-5 26-57','#89432e',wood,4);
        oval(-29,9,17,10,ivory,wood,2); oval(23,9,17,10,ivory,wood,2);
        path('M-28-28q7 8 14 0M7-28q7 8 14 0',null,wine,4);
        oval(-4,-15,10,7,wine); oval(-7,-17,3,1.5,'#ffd5b2');
        return;
      }
      oval(52,-14,62,36,'#ea7d39',wood,3);
      path('M42-48L47-26L56-49M70-48L70-30L82-44','#a04130');
      path('M-34-31L-37-60L-13-47Q-4-50 9-46L30-62L31-32Q48 14 0 14Q-53 14-34-31Z','#ffac4f',wood,3);
      path('M-30-49L-28-35L-19-41M24-50L15-40L25-36','#e36450');
      path('M-12-46L-6-32L-2-47M1-47L7-34L11-45','#ae4829');
      oval(-4,1,26,12,ivory);
      path('M-25-14q7 9 14 0M6-14q7 9 14 0 M-7-5h7l-4 4Z M-47-6l20 3 M-43 4l17-2',null,wine,3);
      oval(-35,10,17,9,ivory,wood,2);
      path('M101-18Q123 12 75 11H32',null,wood,21);
      path('M101-18Q123 12 75 11H32',null,'#ffae4c',16);
      path('M50 6v10M71 6v10M92 4l2 9',null,'#b45335',6);
    });
  }
  function sofa() {
    oval(600,632,312,31,'#31152f55');
    for(const x of [364,808]) path(`M${x} 595h38l-5 53h-27Z`,wood);
    box(324,364,552,218,57,fade(365,180,'#ffbb5c','#d8652b','#a83932'),wood,6);
    box(337,373,526,169,48,null,'#ffdc8d',5);
    for (const x of [357,603]) {
      box(x,379,240,166,30,fade(379,148,'#ffda76','#f9a235','#cb5327'),'#a64327',3);
      path(`M${x+17} 399q7-10 26-10h154`,null,'#ffe291',5);
      for(const dx of [63,179]) oval(x+dx,431,6,6,'#cd6129','#f7ac43');
    }
    box(316,512,568,115,25,fade(515,110,'#de622a','#d75529','#ac392c'),wood,5);
    box(369,501,462,63,24,fade(504,57,'#ffe495','#ffb044','#e6802f'),wood,3);
    path('M383 544H816M601 507V558',null,'#b9532477',4);
    cushion(477,461,-.19,'#147784','#88dcc0');
    cushion(799,460,.19,'#af3650','#ffb986');
    for (const x of [306,802]) {
      box(x,452,92,161,26,fade(449,163,'#ffdc7b','#ff9e36','#d96128'),wood,5);
      box(x+10,464,72,138,20,null,'#ffe78890',4);
    }
    // Folded throw and tassels.
    path('M416 521Q466 511 548 521L555 599Q484 614 409 603Z',fade(516,94,'#fff3cd','#ffcb83','#ffede0'),wood,2);
    for(let x=426;x<551;x+=17) path(`M${x} 524l-4 75`,null,'#c06046',3);
    path('M414 552Q471 561 548 553 M413 583Q471 592 548 584',null,'#c06046',5);
    for(let i=0;i<12;i++) {
      const y=601+5*Math.sin(i/3);
      path(`M${415+i*12} ${y}l-3 12`,null,ivory,5);
    }
    readingBuddy();
  }
  box(0,0,1200,800,0,fade(0,562,paint.light,paint.dark));
  for(let x=0;x<=1200;x+=64) box(x,0,2,518,0,'#41225216');
  floor();
  prints(left?897:303);
  if (night || dusk) box(0,0,1200,800,0,night?'#10155563':'#bc274428');
  windowView(left?303:897);
  glow(left?303:897,255,448,night?'#8291ff25':dusk?'#ff975544':'#fff4b839');
  rug();
  lamp();
  table();
  sofa();
  plant(65,675,.79);
  plant(1140,733,1.19);
  if (night || dusk) {
    box(0,0,1200,800,0,night?'#19144d17':'#fe7a4e0e');
    glow(1055,352,355,night?'#ffab368c':'#ffe48550');
    glow(1055,353,108,'#ffffaeae');
  }
  lights();
  const shade=c.createRadialGradient(600,400,336,600,400,766);
  shade.addColorStop(0,'#1d123200'); shade.addColorStop(1,'#26162f3b');
  box(0,0,1200,800,0,shade);
  c.restore();
}
