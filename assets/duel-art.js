// Scaled in CSS as a single 1000 x 420 arena. The beam is always the
// revealed move. Nothing in the scene reads the next prediction.
const mint = '#65ffde', rose = '#ff658c', ice = '#8abaff';
const tau = Math.PI * 2;
const xAt = side => side === 'L' ? 185 : 815;

export function arena(c, move, progress) {
  const t = 1 - (1 - progress) ** 3;
  const pulse = Math.sin(progress * Math.PI);
  function oval(x,y,w,h,fill,line,width = 1) {
    c.beginPath(); c.ellipse(x,y,w,h,0,0,tau);
    if (fill) { c.fillStyle=fill; c.fill(); }
    if (line) { c.strokeStyle=line; c.lineWidth=width; c.stroke(); }
  }
  function path(points, color, width, closed=false) {
    c.beginPath();
    for (const [x,y] of points) c.lineTo(x,y);
    if (closed) { c.closePath(); c.fillStyle=color; c.fill(); }
    else { c.strokeStyle=color; c.lineWidth=width; c.stroke(); }
  }
  function halo(x,y,r,color) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7)+'00');
    c.fillStyle=g; c.fillRect(x-r,y-r,r*2,r*2);
  }
  c.save();
  c.fillStyle='#060b1a'; c.fillRect(0,0,1000,420);
  halo(500,145,430,'#2e51ae72');
  for (let n=1;n<=99;n++) {
    const x=n*157.13%1000,y=n*n*47.52%232;
    oval(x,y,1+n%3*.55,1+n%3*.55,n%3?'#8cb5ff66':'#a1d6ffb5');
  }
  path([[0,247],[1000,247]],'#7e99fd69',2);
  for (let i=-12;i<=12;i++)
    path([[500+i*39,247],[500+i*177,420]],'#648afa39',2);
  for(let i=1;i<7;i++){
    const y=248+i*i*4.5; path([[0,y],[1000,y]],'#6085ff46',2);
  }
  // Directional field lines around the robot.
  for(let i=0;i<3;i++){
    c.beginPath(); c.arc(500,144,114+i*20,Math.PI*.78,Math.PI*2.22);
    c.strokeStyle='#76aaff4d'; c.lineWidth=2; c.stroke();
  }
  for(const side of ['L','R']) {
    const x=xAt(side), target=side===move?.guess;
    const color=target?rose:move?mint:ice;
    halo(x,229,202,color+'3b');
    oval(x,301,130,27,color+'12',color+'80',2);
    oval(x,301,96,15,color+'36',color,3);
    c.save();
    c.shadowBlur=23;c.shadowColor=color;
    for(const s of [-1,1]){
      const rail=[[x+s*89,291],[x+s*89,136],[x+s*64,111],[x+s*17,111]];
      path(rail,'#111e3a',22);path(rail,color,7);path(rail,'#f1ffff',2);
      for(let i=0;i<3;i++) path([[x+s*108,240+i*13],[x+s*108,246+i*13]],color,4);
    }
    c.restore();
    c.fillStyle=color;c.textAlign='center';c.font='bold 26px monospace';
    c.fillText(side==='L'?'LEFT':'RIGHT',x,77);
    if(target) {
      const end=500+(x-500)*t;
      path([[500,115],[end,146],[end,286],[500,154]],rose+'4f',0,true);
      path([[500,134],[end,209]],rose,8);
      path([[500,134],[end,209]],'#ffe7ef',3);
      for(let i=0;i<9;i++) path([[x-70,142+16*i],[x+70,142+16*i]],rose+'97',2);
      c.fillStyle='#ff97ad';c.fillText(move.escaped?'AI':'CAUGHT',x,375);
    }
  }
  const sx=move?xAt(move.pick):500;
  const tx=500+(sx-500)*t,ty=335-115*t-75*pulse;
  if(move) {
    for(let j=0;j<26;j++) {
      const a=j*2.4,r=(43+j%8*8)*t;
      oval(sx+r*Math.cos(a),220+r*Math.sin(a),2,2,mint);
    }
    c.fillStyle=mint;c.textAlign='center';c.font='bold 26px monospace';
    if(move.escaped)c.fillText('YOU',sx,375);
  }
  c.save();c.shadowColor=mint;c.shadowBlur=24;
  const diamond=[[tx,ty-31],[tx+27,ty],[tx,ty+31],[tx-27,ty],[tx,ty-31]];
  path(diamond,'#093838',0,true);path(diamond,mint,6);
  oval(tx,ty,10,10,'#dcffff');
  c.restore();
  // The scanner's mechanical iris follows the selected gate.
  const color=move?rose:ice, y=134-pulse*11;
  halo(500,y,141,color+'64');
  const chrome=c.createLinearGradient(500,y-83,500,y+83);
  for(const [n,v] of [[0,'#eef6ff'],[.13,'#87b7ff'],[.4,'#314872'],[.66,'#122344'],[.96,'#526c9d'],[1,'#abcfff']])
    chrome.addColorStop(n,v);
  oval(500,y,94,85,chrome,'#9fc5ff',2);
  oval(500,y,82,72,'#060916','#0d1634',5);
  const eye=500+(move?(move.guess==='L'?-1:1)*28*t:0);
  halo(eye,y,64,color+'b2');
  for(let i=0;i<26;i++){
    const a=i*tau/26+progress;
    path([[eye+40*Math.cos(a),y+40*Math.sin(a)],[eye+45*Math.cos(a),y+45*Math.sin(a)]],color,3);
  }
  oval(eye,y,33,33,'#04071a',color,6);
  halo(eye,y,22,color);
  oval(eye,y,9,9,'#fff');
  oval(eye-17,y-14,6,6,'#ffffffbb');
  c.restore();
}
