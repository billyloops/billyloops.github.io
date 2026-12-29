// Loaded only when all five family badges have been earned. Render in layout
// coordinates for live editing and at full resolution for print and PNG.
const faces={
  // x, y, side in the 1536 × 1024 family master, with each host's map color
  Billy:[423,19,390,'#83ccff'], Kaia:[706,32,392,'#ff9e93'],
  Kip:[271,361,352,'#ffb06b'], Lumi:[602,418,380,'#c9a1ff'], Vega:[944,352,366,'#ffdc66'],
};
const navy='#142957',teal='#116b70',gold='#bc7d22',cream='#fffaf0';
const sans='Inter, Arial, sans-serif',serif='Georgia, "Times New Roman", serif';

function image(src) {
  return new Promise(resolve=>{
    const img=new Image();
    img.onload=()=>resolve(img);
    img.onerror=()=>resolve(null);
    img.src=src;
  });
}

export async function makeCertificate(trails,date) {
  const [family,logo]=await Promise.all([
    image('/assets/family-portrait-v1.webp'),image('/assets/billy-loops.svg'),
    document.fonts?.load('700 24px Inter').catch(()=>{}),
  ]);
  return (canvas,recipient,exporting)=>{
    const scale=exporting?2.5:1;
    if (canvas.width!==1200*scale || canvas.height!==840*scale) {
      canvas.width=1200*scale;
      canvas.height=840*scale;
    }
    const c=canvas.getContext('2d');
    c.save();
    c.scale(scale,scale);
    c.imageSmoothingQuality='high';
    c.textAlign='center';
    c.lineJoin='round';
    c.lineCap='round';

    function label(text,x,y,font,color,max=1100,spacing=0) {
      c.fillStyle=color;
      c.font=font;
      c.letterSpacing=spacing+'px';
      c.fillText(text,x,y,max);
    }
    function disc(x,y,r,fill) {
      c.beginPath(); c.arc(x,y,r,0,2*Math.PI);
      c.fillStyle=fill; c.fill();
    }
    function shape(points,fill) {
      c.beginPath();
      for (const [x,y] of points) c.lineTo(x,y);
      c.closePath(); c.fillStyle=fill; c.fill();
    }
    function line(x1,y1,x2,y2,color,width=2) {
      c.beginPath(); c.moveTo(x1,y1); c.lineTo(x2,y2);
      c.lineWidth=width; c.strokeStyle=color; c.stroke();
    }
    function star(x,y,r,fill,n=4,inner=.4) {
      shape(Array.from({length:2*n},(_,i)=>{
        const a=i*Math.PI/n,s=i%2?r*inner:r;
        return [x+Math.sin(a)*s,y-Math.cos(a)*s];
      }),fill);
    }

    // Paper, double keyline and compass corners.
    const paper=c.createRadialGradient(600,320,180,600,320,720);
    paper.addColorStop(0,'#fffefa'); paper.addColorStop(1,'#fceac8');
    c.fillStyle=paper;
    c.fillRect(0,0,1200,840);
    for (const [inset,width,color] of [[14,11,navy],[27,3,gold],[34,1.5,'#dfbd79']]) {
      c.strokeStyle=color; c.lineWidth=width;
      c.strokeRect(inset,inset,1200-2*inset,840-2*inset);
    }
    for (const side of [1,-1]) {
      c.save();
      c.translate(side===1?0:1200,0); c.scale(side,1);
      line(35,94,94,35,gold,3);
      line(46,116,46,188,gold); line(116,46,188,46,gold);
      star(72,72,27,cream); star(72,72,23,gold); star(72,72,11,navy);
      disc(46,198,3,gold); disc(198,46,3,gold);

      // Laurel branches framing the name line.
      c.save();
      c.translate(210,398); c.rotate(-1.23);
      for (let i=0;i<11;i++) {
        line(0,0,0,-23,'#b77c27',2.5);
        for (const direction of [1,-1]) {
          c.save();
          c.scale(direction,1); c.rotate(.82);
          c.beginPath(); c.moveTo(0,0);
          c.quadraticCurveTo(14,-11,0,-39); c.quadraticCurveTo(-12,-18,0,0);
          c.fillStyle=direction===1?'#c78c33':'#e5b950'; c.fill(); c.restore();
        }
        c.translate(0,-22); c.rotate(.129);
      }
      c.restore();
      star(154,183,13,gold); star(128,150,7,teal); star(183,162,6,teal);
      shape([[354,67],[460,67],[460,132],[354,132],[375,99]],navy);
      shape([[408,110],[458,110],[458,132]],'#060e2b');
      line(192,91,306,91,gold);
      star(326,91,12,gold,5,.5);
      c.restore();
    }
    c.fillStyle=navy; c.fillRect(408,41,384,74);
    line(410,46,790,46,'#d2a249'); line(410,110,790,110,'#d2a249');
    if (logo) c.drawImage(logo,464,55,272,47);
    else label('Billy Loops',600,92,'800 42px '+sans,'white');

    label('CERTIFICATE OF ACHIEVEMENT',600,160,'700 20px '+sans,teal,750,4);
    label('Family Champion',600,250,'bold 100px '+serif,navy,885);
    label('PRESENTED TO',600,305,'700 17px '+sans,teal,440,4);
    if (recipient) {
      c.letterSpacing='0px';
      c.font='italic bold 62px '+serif;
      const size=Math.min(62,62*710/c.measureText(recipient).width);
      label(recipient,600,366,'italic bold '+size+'px '+serif,'#154786',710);
    }
    line(235,385,965,385,gold);
    star(235,385,8,gold); star(965,385,8,gold);
    label('For completing 15 challenges across five family adventures.',600,432,'600 24px '+sans,navy,960);

    trails.forEach(({host,title},i)=>{
      const [sx,sy,size,accent]=faces[host],x=172+i*214,y=527;
      disc(x,y,67,gold); disc(x,y,64,cream); disc(x,y,60,navy); disc(x,y,57,accent);
      if (family) {
        c.save();
        c.beginPath(); c.arc(x,y,52,0,Math.PI*2); c.clip();
        c.drawImage(family,sx,sy,size,size,x-52,y-52,104,104);
        c.restore();
      } else label(host[0],x,y+19,'800 56px '+sans,navy);
      disc(x,y+57,16,navy); disc(x,y+57,13,'#ffda71');
      star(x,y+57,10,navy,5,.49);
      label(host,x,632,'800 25px '+sans,navy);
      label(title,x,658,'600 18px '+sans,'#305277',200);
    });

    // Distant mountains and a sheltered bay echo the Family Adventure Map.
    c.save();
    c.beginPath(); c.rect(35,668,1130,137); c.clip();
    disc(600,775,100,'#ffdda0');
    for (const side of [1,-1]) {
      c.save(); c.translate(side===1?0:1200,0); c.scale(side,1);
      shape([[32,694],[96,678],[183,714],[246,693],[330,724],[440,701],[600,756],[600,810],[32,810]],'#a2d7cd');
      shape([[33,710],[148,734],[205,722],[312,746],[461,728],[600,764],[600,810],[33,810]],'#418e9b');
      c.restore();
    }
    shape([[35,731],[195,748],[400,746],[600,756],[761,743],[1052,751],[1165,728],[1165,805],[35,805]],navy);
    for (const side of [1,-1]) {
      c.save(); c.translate(side===1?0:1200,0); c.scale(side,1);
      for (const [x,y,h] of [[49,750,58],[77,753,46],[98,754,31],[126,761,26],[171,758,19]]) {
        shape([[x,y-h],[x-h*.24,y-h*.43],[x-h*.14,y-h*.43],[x-h*.38,y],[x+h*.38,y],[x+h*.14,y-h*.43],[x+h*.24,y-h*.43]],navy);
      }
      star(76,776,12,'#ffda71'); star(491,778,9,'#ffda71');
      shape([[559,721],[601,736],[560,803],[550,782],[525,785]],'#204eae');
      line(538,781,565,738,'#8cbdff');
      c.restore();
    }
    label(date,295,784,'700 23px '+sans,cream,340);
    label('BillyLoops.com',905,784,'700 23px '+sans,cream,340);
    star(600,739,65,'#c78a2b',28,.94);
    disc(600,739,57,'#ffe298'); disc(600,739,51,navy); disc(600,739,47,'#ffcc55');
    disc(600,739,41,navy); star(600,739,33,'#ffdb77',5,.52);
    c.restore();
    c.restore();
  };
}
