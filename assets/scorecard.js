import {copyText} from './clipboard.js';
import {MISSION_PATHS} from './routes.js';

const brand='https://billyloops.com/';
export function cardData(r) {
  let title,accent,tint,badge,score,unit,detail,lesson,question,path,pose;
  const count=n=>Number.isSafeInteger(n)&&n>=0;
  const {id}=r;
  if(id==='loophole'&&Number.isSafeInteger(r.points)&&count(r.steps)){
    title='Loophole Bot';accent='#ffda74';tint='#db6823';
    score=String(r.points);unit='PTS';
    badge=r.won?'Rule fixer':r.farming?'Loophole hunter':'Loop detective';
    detail=(r.won?'Flag reached':r.farming?'Coin loop':'Repeated route')+'  ·  '+r.steps+' steps';
    lesson=r.won?['The bot follows the points.','Make finishing worth more.']:['A bot can score big without finishing.','Check what the rules reward.'];
    if(r.guided&&r.won&&['once','small'].includes(r.fix)){
      detail='Final challenge solved  ·  '+r.steps+' steps';
      lesson=[r.fix==='once'?'I made the coin pay only once.':'I made the coin worth one point.','A second lap cost more than it paid.'];
    }
    question='Can you get Billy to the flag?';
    path=r.guided?'games/loophole-bot/#tutorial':'games/loophole-bot/';
    pose=r.won?'excited':'curious';
  }else if(id==='real'&&typeof r.won==='boolean'){
    title='Real or AI?';accent='#6ffff1';tint='#078cb6';
    score=r.won?'1 / 1':'0 / 1';unit='';
    badge=r.won?'Sharp eye':'Clue explorer';
    detail=r.won?'AI image spotted':'The AI fooled me';
    lesson=['Visual clues can be misleading.','Check where the image came from.'];
    question='Can you spot the AI image?';
    path=typeof r.round==='string' && /^[a-z0-9-]{1,90}$/.test(r.round)
      ? 'real-or-ai/?round='+r.round : 'real-or-ai/';
    pose=r.won?'excited':'curious';
  }else if(id==='racing'&&count(r.gates)&&count(r.gen)&&typeof r.alive==='boolean'){
    title='Neural Racing';accent='#d4b1ff';tint='#7342e3';
    score=String(r.gates);unit=r.gates===1?'GATE':'GATES';
    badge=r.sensor?'Sensor tester':r.alive?'Curve master':'Track tester';
    detail='Gen '+r.gen+'  ·  '+(r.sensor?'One sensor off':'S-curves')+'  ·  '+(r.alive?'Survived':'Crashed');
    lesson=r.sensor?['One missing sensor can change','how the driver takes a turn.']:['An AI trained on an oval still','needs a test on unfamiliar curves.'];
    question='Can your AI survive the bends?';
    path='games/neural-racing/';pose=r.alive?'excited':'friendly-wave';
  }else if(typeof id==='string'&&Object.hasOwn(MISSION_PATHS,id)&&id!=='loophole'&&id!=='racing'&&typeof r.summary==='string'&&r.summary.trim()){
    title=typeof r.title==='string'&&r.title.trim()?r.title.trim():'AI Mission';
    accent='#58e6ff';tint='#1d4ed8';
    score=typeof r.score==='string'&&r.score.trim()?r.score.trim():'DONE';unit='';
    badge=typeof r.badge==='string'&&r.badge.trim()?r.badge.trim():'Mission explorer';
    detail=r.summary.replace(/\s+/g,' ').trim().slice(0,90);
    lesson=['Interactive AI experiments build intuition','faster than memorizing definitions.'];
    question=typeof r.question==='string'&&r.question.trim()?r.question.trim():'Can you beat this run?';
    path=MISSION_PATHS[id].slice(1);
    pose='excited';
  }else throw Error('Incomplete result');
  const text=title+' · '+badge+'\n'+score+(unit?' '+unit:'')+' · '+detail+'\n'+lesson.join(' ')+'\n\n'+question;
  return {id,title,accent,tint,badge,score,unit,detail,lesson,question,pose,text,url:brand+path};
}

function draw(canvas,d,portrait,logo){
  const c=canvas.getContext('2d'),a=d.accent;
  const text=(str,x,y,size,color='#fff',max=1060,weight=720)=>{
    c.font=weight+' '+size+'px Inter, sans-serif';c.fillStyle=color;c.fillText(str,x,y,max);
  };
  const box=(x,y,w,h,r,color)=>{c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()};
  const circle=(x,y,r,color)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()};
  const glow=c.createRadialGradient(952,470,15,946,490,855);
  glow.addColorStop(0,d.tint);glow.addColorStop(.54,'#20234a');glow.addColorStop(1,'#090e23');
  box(0,0,1200,1200,0,glow);
  c.save();c.beginPath();c.rect(0,0,1200,790);c.clip();
  for(let x=23;x<1200;x+=37)for(let y=23;y<800;y+=37)circle(x,y,1.7,'#ffffff20');
  c.strokeStyle=a+'70';c.lineWidth=3;
  for(const r of [245,286,357]){
    c.beginPath();c.arc(944,550,r,0,Math.PI*2);c.stroke();
  }
  if(d.id==='racing'){
    for(let i=0;i<8;i++)for(let j=0;j<3;j++)if((i+j)%2===0)box(862+i*45,138+j*45,45,45,0,a+'6b');
  }else if(d.id==='loophole'){
    for(const [x,y,r] of [[1090,212,58],[694,347,34],[1155,370,27]]){
      circle(x,y+6,r,'#ce641c');circle(x,y,r,'#ffed91');circle(x,y,r*.8,'#f69e25');box(x-r*.13,y-r*.5,r*.26,r,6,'#fff3a9');
    }
  }else{
    c.strokeStyle=a;c.lineWidth=9;c.lineCap='round';
    for(const x of [703,1144])for(const y of [243,701]){
      c.beginPath();c.moveTo(x+(x>800?-58:58),y);c.lineTo(x,y);c.lineTo(x,y+(y>400?-58:58));c.stroke();
    }
  }
  if(portrait){
    const w=613,h=w*portrait.naturalHeight/portrait.naturalWidth;
    c.drawImage(portrait,608,805-h,w,h);
  }
  c.restore();
  if(logo)c.drawImage(logo,66,53,335,58);else text('Billy Loops',70,105,53);
  text('AI ARCADE   /   RESULT',766,96,28,a,360,650);
  text(d.title,63,239,101,'#fff',d.id==='racing'?777:810);
  const badge=d.badge.toUpperCase();
  c.font='750 32px Inter, sans-serif';
  box(70,299,Math.ceil(c.measureText(badge).width)+108,77,39,a);
  text('★',94,350,39,'#101733');text(badge,147,349,32,'#101733',465,750);
  text(d.score,56,602,213,a,d.unit?365:520,800);
  if(d.unit)text(d.unit,76+Math.min(365,c.measureText(d.score).width),593,43,a,142);
  text(d.detail,72,697,41,'#fff',549,600);
  box(0,790,1200,410,0,'#0c1128');box(0,785,1200,6,0,a);
  text('WHAT I LEARNED',72,866,30,a);
  d.lesson.forEach((line,i)=>text(line,70,942+i*62,51,'#f5f7ff',1060,610));
  box(70,1066,1060,2,0,'#394262');
  text(d.question,70,1147,38,a,689);text('billyloops.com',832,1147,39,'#fff',298,650);
}
function picture(path){
  const img=new Image();img.src=new URL(path,import.meta.url).href;
  return img.decode().then(()=>img,()=>null);
}
export async function paintResult(canvas,d){
  const [portrait,logo]=await Promise.all([picture('character/'+d.pose+'.webp'),picture('billy-loops.svg'),document.fonts?.ready]);
  draw(canvas,d,portrait,logo);
}
export function showResult(result,onShare){
  const d=cardData(result);
  if(document.getElementById('scorecard'))return;
  const el=document.createElement('dialog');
  el.id='scorecard';el.setAttribute('aria-labelledby','sc-title');
  el.style.setProperty('--sc',d.accent);
  el.innerHTML=`<div class="sc-head"><h2 id="sc-title">Your result card</h2><button data-close aria-label="Close result card" autofocus>×</button></div>
    <canvas width="1200" height="1200" role="img"></canvas>
    <button data-send disabled>Challenge a friend</button>
    <div class="sc-row"><button data-save disabled>Save PNG</button><button data-copy>Copy link</button><a target="_blank" rel="noopener noreferrer" data-x>Post on X</a></div>
    <p role="status">Preparing your card…</p><textarea aria-label="Challenge text and link" hidden readonly></textarea>`;
  const q=s=>el.querySelector(s),msg=s=>q('p').textContent=s;
  const canvas=q('canvas'),save=q('[data-save]'),send=q('[data-send]'),manual=q('textarea');
  canvas.setAttribute('aria-label',d.text);
  const opener=document.activeElement,owner=opener?.closest('dialog'),close=()=>el.close();
  const name='BillyLoops-'+d.title.replace(/[^a-z]/gi,'')+'.png';
  let file,src;
  q('[data-close]').onclick=close;
  el.addEventListener('close',()=>{
    if(src)URL.revokeObjectURL(src);
    owner?.removeEventListener('close',close);window.removeEventListener('hashchange',close);
    el.remove();if(opener?.isConnected&&(!owner||owner.open))opener.focus({preventScroll:true});
  },{once:true});
  owner?.addEventListener('close',close);window.addEventListener('hashchange',close);
  const x=q('[data-x]');
  x.href='https://x.com/intent/tweet?'+new URLSearchParams({text:d.text,url:d.url});
  x.onclick=()=>msg('X opens with text and a link. Attach the saved PNG to include the image.');
  const copy=async text=>{
    if(await copyText(text,el)){msg(text===d.url?'Game link copied.':'Challenge and link copied.');onShare?.('copy');}
    else{manual.value=text;manual.hidden=false;manual.focus();manual.select();msg('Select and copy the text below.');}
  };
  q('[data-copy]').onclick=()=>copy(d.url);
  send.onclick=async()=>{
    if(typeof navigator.share!=='function')return copy(d.text+'\n'+d.url);
    const payload={title:d.title+' · Billy Loops',text:d.text,url:d.url};
    try{
      if(file&&navigator.canShare?.({...payload,files:[file]}))payload.files=[file];
      await navigator.share(payload);msg('Shared with your chosen app.');onShare?.('share');
    }catch(e){msg(e.name==='AbortError'?'Sharing cancelled.':'Try Save PNG or Copy link instead.');}
  };
  save.onclick=()=>{
    const link=document.createElement('a');link.download=name;link.href=src;
    el.append(link);link.click();link.remove();msg('PNG download requested.');onShare?.('download');
  };
  if(result.fix&&location.origin!=='https://billyloops.com'){
    const note=document.createElement('p');
    note.textContent='Shared links open the current public game. Your preview stays private.';
    el.append(note);
  }
  document.body.append(el);el.showModal();
  const fallback=()=>{canvas.hidden=true;send.disabled=false;msg('Image unavailable. You can still send the challenge link.');};
  paintResult(canvas,d).then(()=>{
    if(!el.open)return;
    canvas.toBlob(blob=>{
      if(!el.open)return;
      if(!blob)return fallback();
      src=URL.createObjectURL(blob);
      if(typeof File==='function')file=new File([blob],name,{type:'image/png'});
      save.disabled=send.disabled=false;
      msg(typeof navigator.share==='function'?'Choose Messages or another app to share.':'Challenge a friend copies your result and game link.');
    },'image/png');
  }).catch(fallback);
}
