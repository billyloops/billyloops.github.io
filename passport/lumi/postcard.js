import {greetings, palettes, places, predict, subjects} from './model.js?v=1';

// The picture is drawn in layers. Only the palette comes from the learner.
// Keep the composition deterministic so the two skies make a fair comparison.
export function drawCard(canvas, card) {
  const subject = card.subject || 'balloon';
  const place = card.place || 'peaks';
  const stars = card.stars || 4;
  const palette = card.matched ? palettes[predict(card).color] : card.step===1
    ? {sky:['#182045','#515d88','#9faacb','#f2e4d3'],ink:'#19213f'}
    : palettes.berry;
  const {sky, ink} = palette;
  const c = canvas.getContext('2d');
  const paper = '#fff5dc';
  let seed = 704;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const fill = (color,x,y,w,h) => { c.fillStyle=color; c.fillRect(x,y,w,h); };
  function path(d, color, edge, width=2) {
    const shape = new Path2D(d);
    if (color) {c.fillStyle=color; c.fill(shape);}
    if (edge) {c.strokeStyle=edge; c.lineWidth=width; c.stroke(shape);}
  }
  function oval(x,y,rx,ry,color) {
    c.beginPath();
    c.ellipse(x,y,rx,ry,0,0,2*Math.PI);
    c.fillStyle=color;
    c.fill();
  }
  function gradient(x,y,u,v,...colors) {
    const g=c.createLinearGradient(x,y,u,v);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  }
  function glow(x,y,r,color) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);
    g.addColorStop(1,'rgba(255,238,189,0)');
    oval(x,y,r,r,g);
  }
  function at(x,y,k,paint,angle=0) {
    c.save();
    c.translate(x,y);
    c.scale(k,k);
    c.rotate(angle);
    paint();
    c.restore();
  }
  function cloud(x,y,size) {
    at(x,y,size,()=>{
      path('M-206 6Q-170 -4 -132 -4Q-108 -28 -74 -18C-59 -46 -10 -62 23 -28Q40 -31 55 -19C123 -20 129 2 199 3Q118 11 -206 6', gradient(0,-46,0,7,'#ffebcbb3','#ffc9da54'));
      oval(-32,16,92,1.6,'#ffebcbb3');
      oval(96,12,42,1.4,'#ffebcba0');
    });
  }
  function star(x,y,size) {
    glow(x,y,size*2.8,'#ffeb97af');
    at(x,y,size/20,()=>{
      path('M0 -26Q2 -3 19 0Q2 3 0 26Q-2 3 -19 0Q-2 -3 0 -26Z','#fff6b6',paper,1.6);
    });
  }
  function skyLayer(){
    fill(gradient(0,20,0,510,...sky),0,0,1200,700);
    glow(905,235,370,'#fff2a388');
    for(const r of [164,132,105]) oval(905,235,r,r,'#ffefca17');
    oval(905,235,87,87,gradient(905,148,905,320,'#fffde4','#ffd692'));
    oval(942,202,16,16,'#ffcf9a55');
    oval(918,183,9,9,'#ffcf9a55');
    cloud(30,282,1.4); cloud(1045,330,1.3); cloud(716,263,0.54);
    cloud(110,415,1.55); cloud(575,372,0.68);
    const points=[[129,117,22],[634,123,22],[752,337,14],[1085,212,21],
      [208,217,14],[565,270,16],[758,185,18],[1014,96,13]];
    for(const p of points.slice(0,stars)) star(...p);
  }
  function pine(x,y,size,color){
    at(x,y,size,()=>{
      path('M-3 0V-19L-24 -17L-12 -34L-20 -32L-8 -52L-14 -50L0 -85L14 -50L8 -52L20 -32L12 -34L24 -17L3 -19V0Z',color);
    });
  }
  function ridge(y,height,base,color,trees=false){
    const land = x=>y+height*(0.72*Math.sin(x/174+base)+0.28*Math.sin(x/74+base));
    let d='M0 700';
    for(let x=0;x<=1200;x+=5){
      d+='L'+x+' '+land(x);
      if(trees) pine(x,land(x)+9,trees*(0.3+0.7*rand()),color);
    }
    path(d+'V700Z',color);
  }
  function mountains(){
    ridge(464,42,2,sky[2]);
    const mountain=(x,y,k)=>at(x,y,k,()=>{
      path('M-215 210L-103 100L-74 88L0 0L44 45L61 48L205 210Z',gradient(0,0,0,205,sky[1],sky[2]));
      path('M-215 210L-103 100L-74 88L0 0L-27 71L-7 63L-69 143L-28 131L-90 210Z',ink+'b8');
      path('M-74 88L0 0L44 45L61 48L111 104L41 70L30 82L1 47L-15 83L-27 71Z',paper);
      path('M-74 88L0 0L-27 71Z','#bebee3');
      path('M0 0L44 45L61 48L111 104L54 63Z','#ffd295');
    });
    mountain(54,363,1.36); mountain(453,403,1.4); mountain(680,319,1.55);
    mountain(1099,320,1.65); mountain(903,395,1.2);
    ridge(543,50,1.6,sky[0]+'a8');
    ridge(592,53,-0.4,ink+'e0',0.5);
    ridge(646,42,1,ink,0.85);
    for(let i=0;i<13;i++) pine(i*22,712,1.2+1.35*rand(),ink);
  }
  function water(y){
    fill(gradient(0,y,0,701,sky[2],sky[1],ink),0,y,1200,710-y);
    for(let i=0;i<210;i++){
      const h=rand(), x=rand()*1200;
      oval(x,y+207*h,4+rand()*45,0.6+rand()*1.7,rand()<0.5?'#fff0c338':ink+'44');
    }
    for(let i=0;i<56;i++){
      const h=rand();
      oval(900+(rand()-0.5)*(h*260+25),y+180*h,rand()*57+4,1+rand()*2,'#fff3bcaa');
    }
  }
  function coast(){
    ridge(484,14,0,sky[1]+'70');
    water(494);
    path('M0 427L100 450L180 491L250 488L415 553H0Z',sky[0]+'99');
    path('M1200 445L1113 461L1051 493L978 506L1200 511Z',ink+'bb');
    path('M0 580L84 544L125 565L204 537L375 583L386 612L469 641L518 706H0Z',ink);
    at(153,552,1.1,()=>{
      path('M-40 3L-20 -160H20L40 3Z',paper);
      path('M-34 -45L-27 -94H27L34 -45Z','#ff6842');
      path('M-40 3L-20 -160H-5L-12 3Z',ink+'5a');
      fill(ink,-9,-22,17,26);
      fill(ink,-5,-128,10,16);
      fill(ink,-30,-168,60,10);
      fill(ink,-19,-198,38,31);
      fill('#ffe395',-13,-192,26,22);
      path('M-27 -196L0 -222L27 -196Z','#f34f46');
      glow(0,-180,68,'#fff098dc');
    });
    for(let i=0;i<4;i++)at(531+i*54,455-32*Math.sin(i),1.3-i*0.14,()=>{
      path('M-11 -5Q-3 -6 0 0Q3 -6 11 -5',null,ink,2);
    });
  }
  function forest(){
    ridge(432,38,1,sky[1]+'80',0.7);
    ridge(481,50,2,sky[0]+'ab',0.95);
    ridge(518,32,4,ink+'bd',0.8);
    water(525);
    path('M0 555Q370 564 770 679L800 710H0Z',ink);
    path('M1200 542Q1117 582 1057 603L936 639L854 700H1200Z',ink);
    for(let x=0;x<560;x+=24) pine(x,604+0.17*x,(560-x)/280+rand()+0.5,ink);
    for(let x=925;x<1210;x+=25) pine(x,707-(x-925)*0.37,(x-925)/160+rand()+0.15,ink);
    for(let i=0;i<20;i++) {
      const x=45+rand()*375, y=497+rand()*157;
      glow(x,y,12,'#ffcf56c0'); oval(x,y,2,2,'#fffba2');
    }
  }
  function balloon(){
    const red=gradient(-106,-90,103,46,'#b82257','#f94846','#ff9840');
    path('M-70 45L-17 125L17 125L70 45M-30 62L-9 125M30 62L9 125',null,ink,3);
    path('M-21 120H21L16 151H-16Z','#8c392b',ink,3);
    fill('#f7a742',-20,120,40,7);
    fill('#da762f',-12,130,22,16);
    glow(0,103,35,'#fff997ae');
    path('M0 -148C-110 -148 -146 -56 -94 18L-24 96H24L94 18C146 -56 110 -148 0 -148Z',red,'#fff1bd',3);
    for(const direction of [-1,1]){
      c.save(); c.scale(direction,1);
      path('M0 -148C-75 -138 -114 -64 -73 10L-18 96H-6L-34 6C-58 -82 -33 -135 0 -148Z',gradient(-75,-134,0,71,'#fff9d6','#ffdea4','#ffb773'));
      path('M0 -148Q-42 -120 -37 -40Q-37 0 -10 96H0Z','#ac17452b');
      path('M-111 -25Q-95 12 -81 -9Q-62 30 -37 1Q-24 30 0 11',null,'#fffbd9',4);
      c.restore();
    }
    oval(0,-146,15,3,'#ffd490');
    fill(ink,-23,92,46,7);
    oval(54,-102,12,7,'#fff9df9c');
    oval(74,-84,5,5,'#fff9df9c');
  }
  function rocket(){
    glow(0,111,90,'#ffbe58b0');
    path('M-23 62Q-38 92 0 177Q38 92 23 62Z','#ff7927');
    path('M-14 74Q-18 90 0 139Q18 90 14 74Z','#fff2a9');
    path('M-34 -7Q-90 38 -73 102L-25 52H25L73 102Q90 38 34 -7Z','#fb5150',ink,3);
    path('M-32 62Q-74 -54 0 -145Q74 -54 32 62Z',gradient(-51,0,47,0,'#8d98ce','#fefaff','#fff5cd'),ink,3);
    path('M-35 -83Q-24 -120 0 -145Q24 -120 35 -83Q0 -69 -35 -83Z','#ff5947',ink,3);
    oval(0,-28,31,31,ink); oval(0,-28,27,27,'#ffce62');
    oval(0,-28,21,21,gradient(-21,-44,16,-7,'#2068b3','#72f7dd'));
    oval(7,-35,6,6,paper);
    path('M-32 62H32L27 80H-27Z',ink);
    fill('#fc7252',-32,58,64,7);
    path('M0 12Q-14 39 0 90Q14 39 0 12Z','#f24d57');
  }
  function kite(){
    c.save(); c.scale(0.73,1);
    path('M0 77C0 148 -137 120 -122 176S-230 218 -193 280',null,paper,3);
    for(const [x,y,r] of [[-29,117,-0.6],[-95,135,-0.35],[-122,171,0.9],[-157,211,-0.4],[-196,252,0.72]]){
      at(x,y,1,()=>path('M-18 -11L18 11V-11L-18 11Z','#ff884b','#ffe49a',2),r);
    }
    c.restore();
    path('M0 -133L-104 -39L0 96L104 -39Z','#ff9940',paper,4);
    path('M0 -133V-39H104Z','#ff5a73');
    path('M-104 -39H0V96Z','#4be9d4');
    path('M0 -133V96M-104 -39H104',null,paper,3);
    path('M-14 -98L-61 -52H-14ZM14 -17V53L70 -17Z',paper);
  }
  c.save();
  c.scale(canvas.width/1200,canvas.height/800);
  c.lineJoin='round'; c.lineCap='round';
  fill(paper,0,0,1200,800);
  c.save(); c.beginPath(); c.rect(18,18,1164,666); c.clip();
  skyLayer();
  ({peaks:mountains,bay:coast,pines:forest})[place]();
  if(subject==='balloon') at(406,244,1.23,balloon,0.09);
  if(subject==='rocket') at(403,249,1.24,rocket,0.59);
  if(subject==='kite') at(409,211,1.05,kite,0.19);
  c.restore();

  // Printed margin and a two-loop postmark. The PNG and preview use the same canvas.
  c.fillStyle=ink;
  c.font='italic bold 56px Georgia,serif';
  c.fillText(greetings[card.greeting] || 'Greetings from Lumi',42,757,628);
  c.fillStyle='#3b3853';
  c.font='bold 21px Inter, sans-serif';
  c.fillText('BILLY LOOPS',758,732);
  c.font='20px Inter, sans-serif';
  c.fillText(card.matched?'AI matched the sky colors':'Lumi’s postcard studio',758,760);
  at(1112,742,1,()=>{
    for(const y of [-15,0,15]) path('M-98 '+y+'q13 -9 26 0t26 0t26 0t26 0',null,ink,2);
    oval(0,0,42,42,ink); oval(0,0,39,39,paper); oval(0,0,34,34,ink);
    path('M0 0C-32 -44 -32 44 0 0S32 44 0 0',null,paper,7);
  },-0.12);
  c.restore();
  canvas.setAttribute('aria-label', greetings[card.greeting] ? greetings[card.greeting]+' '+describe(card) : describe(card));
}

export function describe(card) {
  const color = card.matched ? palettes[predict(card).color].name : card.step===1 ? 'gray' : 'Berry';
  const object = subjects[card.subject || 'balloon'][1];
  return object[0].toUpperCase()+object.slice(1)+' over '+places[card.place || 'peaks'][1]
    +' under a '+color+' sky with '+(card.stars || 4)+' stars.';
}
