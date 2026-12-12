const {PI,sin,cos}=Math,TAU=2*PI;
const palettes=['#ffb33f','#4085ff'];
const hue=item=>palettes[Number(item.blue)];
export function paintLoop(ctx, item, t, tilt, scanning) {
  let color=hue(item),gap=item.whole?0:.385;
  const scale = ctx.canvas.width / 720;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, 720, 480);
  function line(pts,col,w=1){
    ctx.beginPath();ctx.lineCap='round';ctx.lineJoin='round';
    pts.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));
    ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke()
  }
  function glow(x,y,w,h,col,alpha=1) {
    ctx.save();ctx.translate(x,y);ctx.scale(w,h);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col);g.addColorStop(1,col+'00');
    ctx.fillStyle=g;ctx.globalAlpha=alpha;ctx.fillRect(-1,-1,2,2);ctx.restore()
  }
  function oval(x,y,w,h,col,width=1,start=0,end=TAU){
    ctx.beginPath();ctx.ellipse(x,y,w,h,0,start,end);ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke()
  }
  ctx.globalCompositeOperation='lighter';
  glow(318,179,343,238,color,.22);glow(321,288,192,57,color,.51);
  // Light field and gauge around the induction pad in the palm.
  for(let j=0;j<3;j++){
    let r=110-j*21;
    oval(313,302,r,r*.152,color+'bb',1.2);
    for(let k=0;k<3;k++){
      let u=k*TAU/3+t*(j%2?-.5:.6);
      oval(313,302,r,r*.152,'#e1fbffab',1.6,u,u+.58);
    }
  }
  for(let k=0;k<82;k++){
    let u=k*TAU/82 + t*.15;
    let r=116+(k%4?3:10);
    line([[313+115*cos(u),302+17.5*sin(u)],[313+r*cos(u),302+r*.152*sin(u)]],color+'cf',2)
  }
  let beam=ctx.createLinearGradient(0,130,0,307);beam.addColorStop(0,color+'00');beam.addColorStop(.8,color+'21');beam.addColorStop(1,color+'80');
  ctx.beginPath();ctx.moveTo(200,137);ctx.lineTo(423,137);ctx.lineTo(357,304);ctx.lineTo(273,304);ctx.closePath();ctx.fillStyle=beam;ctx.fill();
  glow(313,302,86,9,color);glow(313,302,46,5,'#effaff');
  glow(313,267,6,43,color,.86);
  for(let j=1;j<144;j++){
    const z=(j*.6180339+t*.062*(1+(j%4)))%1;
    let x=314+(j%2?-1:1)*(8+(j*71%303))*(.28+z*.8)+sin(j+t*.8)*9;
    let y=299-z*275;
    const a=sin(z*PI)*(.49+.4*sin(j+t*1.8));
    ctx.globalAlpha=a;
    if(j%4) {ctx.fillStyle=j%3?color:'#ddfaff';ctx.fillRect(x,y,j%2+1.2,j%2+1.2)}
    else line([[x,y],[x,y+2+j%6]],color,1);
  }
  ctx.globalAlpha=1;
  ctx.save();
  ctx.translate(310+tilt*7,137+sin(t*1.3)*5);ctx.scale(.942,.931);
  ctx.rotate(-.092+.03*sin(t*.73)+tilt*.05);
  function point(u,s=1,offset=0){
    let z=sin(u),factor=1+.074*z+.034*cos(t+u);
    return [s*(141*cos(u)*factor+11*z*sin(t*.7)+tilt*z*9),s*68*sin(2*u)*factor+offset+z*5]
  }
  const curve=(start,end,s=1,o=0,n=128)=>Array.from({length:n+1},(_,j)=>point(start+(end-start)*j/n,s,o));
  const outline = curve(gap, TAU-gap);
  const edge=(a,b)=>{
    const g=ctx.createLinearGradient(-155,0,156,0);
    for(const [i,h] of [[0,'#22ffda'],[.21,'#06bbff'],[.48,'#3864ff'],[.69,'#9640ff'],[.9,'#ff3eb7'],[1,'#ff936d']])g.addColorStop(i,h+a);
    line(outline, g, b);
  };
  glow(-89,0,145,113,'#0589ff',.27);glow(92,0,148,111,'#8924ff',.29);
  for(let k=0;k<10;k++)edge(['04','04','05','06','07','09','0b','0d','12','19'][k],74-k*5.55);
  ctx.globalCompositeOperation='source-over';
  // Back half first, then the front at the crossing. Multiple rims give the tube its thickness.
  for (let [a,b] of [[PI,TAU-gap],[gap,PI]]) {
    let g=ctx.createLinearGradient(-147,-8,145,5);
    ['#00f4ff','#0080dd','#2d3ac7','#8233ff','#f52a93','#ff7771'].forEach((h,i)=>g.addColorStop(i/5,h));
    let pts=curve(a,b);line(curve(a+.12,b-.12),'#07135099',24);line(pts,g,20);
    line(pts,'#070f6659',12);line(pts,'#edeaff51',7);
    ctx.globalCompositeOperation='lighter';
    for(let j=0;j<8;j++){
      let p=Array.from({length:101},(_,k)=>{
        const u=a+(b-a)*k/100, [x,y]=point(u);
        const ang=u*3+j*.85-t*.94;
        return [x+cos(ang)*9,y+sin(ang)*8]
      });
      line(p,j%3?'#988cff53':'#74ffffad',j%3?1:1.7)
    }
    line(curve(a,b,1,-5),'#d4fcff95',2.4);
    line(curve(a,b,1,6),'#feeaff8a',1.1);
    ctx.globalCompositeOperation='source-over';
  }
  ctx.globalCompositeOperation='lighter';
  for(let j=0;j<87;j++){
    const u=gap+((j*.618+t*.13)%1)*(TAU-gap*2), [x,y]=point(u,1);
    const r=j%3===0?3:1;
    const shift=17*sin(j*12.42+u*3);
    if(j%6===1)line(curve(u,Math.min(TAU-gap,u+.25),1,shift*.36,12),'#e0faff8a',1.8);
    ctx.fillStyle='#e7fdffa8';ctx.fillRect(x+cos(j)*shift,y+shift,r*.65,r*.65)
  }
  if(gap)for(let a of [gap,TAU-gap]){
    const [x,y]=point(a);glow(x,y,24,24,'#ff783b',.89);glow(x,y,13,11,'#fff5dd');
    line([[x-7,y],[x+7,y]],'#fff8ee',5);
  }
  const q=gap+((t*.16+.15)%1)*(TAU-2*gap),[x,y]=point(q);
  glow(x,y,24,24,'#8adfff',.66);glow(x,y,46,2,'#cdfaff',.79);glow(x,y,6,6,'#ffffff');
  ctx.restore();
  if(scanning>=0){
    let y=24+scanning*274;
    glow(326,y,294,22,'#74e6ff',.5);line([[97,y],[548,y]],'#94ffff',2);
  }
  ctx.globalCompositeOperation='source-over';
}
