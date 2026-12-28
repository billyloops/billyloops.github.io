import {copyText} from './clipboard.js';
import {drawMission} from './mission-art.js?v=stride1';
import {portraitReady} from './walk-art.js?v=stride1';
import {formatMissionEmojiGrid} from './telemetry-share.js';

// Keep challenge URLs independent of the current query, settings and notebook.
const missions = {
  loophole: ['07', '#ffda73', 'Can you fix Billy’s reward loop?'],
  sculptor: ['08', '#bfa2ff', 'What will you pull out of static?'],
  pixel: ['09', '#ff98c3', 'Can you fool it in fewer edits?'],
  mountain: ['10', '#57f9d0', 'Can you reach the valley in fewer steps?'],
  compass: ['11', '#beacff', 'Can you find the secret word in fewer guesses?'],
  forger: ['12', '#ffad70', 'Can you match the collection faster?'],
  hand:       ['01', '#78dfff', 'Can you fool the hand?'],
  racing:     ['02', '#d3adff', 'Can you outdrive my AI?'],
  sketch:     ['03', '#71f8c8', 'Can you fool the sketch model?'],
  walk:       ['04', '#ffb477', 'Can you get Billy farther?'],
  playground: ['05', '#92e4ff', 'Can you train a better model?'],
  duel:       ['06', '#ff97ce', 'Can you outsmart the AI?']
};

export function makeChallenge({id,title,summary}) {
  if (typeof id!=='string' || !Object.hasOwn(missions,id) ||
      typeof title!=='string' || typeof summary!=='string') return null;
  const [number,accent,question]=missions[id];
  const result=summary.replace(/\s+/g,' ').trim().slice(0,500);
  if (!result) return null;
  const url='https://billyloops.com/#mission='+id;
  const text=title+' · Billy Loops\n'+result+'\n\n'+question;
  return {id,title,number,accent,question,result,url,text};
}

// Generated summaries are short. Older notebook entries can have longer words.
export function wrapResult(text,measure,width) {
  const lines=[];
  let row='';
  for (const word of text.split(' ')) {
    const test=row ? row+' '+word : word;
    if (measure(test)<=width) {row=test; continue;}
    if (row) lines.push(row);
    row='';
    for (const char of word) {
      if (row && measure(row+char)>width) {lines.push(row);row='';}
      row+=char;
    }
  }
  if (row) lines.push(row);
  return lines;
}

function drawCard(canvas,data) {
  const {accent,number,title,question,id,result}=data;
  const ctx=canvas.getContext('2d');
  const font=(size,weight=570,family='Inter, sans-serif')=>{
    ctx.font=weight+' '+size+'px '+family;
  };
  function label(value,x,y,color='#f9faff',max=1060,align='left') {
    ctx.fillStyle=color;
    ctx.textAlign=align;
    ctx.fillText(value,x,y,max);
  }
  const shade=ctx.createLinearGradient(140,0,1010,1200);
  shade.addColorStop(0,'#151e36');
  shade.addColorStop(.58,'#080d1b');
  shade.addColorStop(1,'#0d182e');
  ctx.fillStyle=shade;
  ctx.fillRect(0,0,1200,1200);
  const ribbon=ctx.createLinearGradient(0,0,1200,0);
  ['#3ef9ff','#446aff','#af82ff','#ff94ce',accent].forEach((color,i)=>ribbon.addColorStop(i/4,color));
  ctx.fillStyle=ribbon;
  ctx.fillRect(0,0,1200,10);

  // Render the public gallery illustration. Never read the player's drawing pad.
  const scene=document.createElement('canvas');
  scene.width=1200;scene.height=525;
  const art=scene.getContext('2d');
  drawMission(art,id,1.75);
  art.setTransform(1,0,0,1,0,0);
  const fade=art.createLinearGradient(0,0,0,525);
  fade.addColorStop(0,'transparent');fade.addColorStop(.16,'black');
  fade.addColorStop(.86,'black');fade.addColorStop(1,'transparent');
  art.globalCompositeOperation='destination-in';
  art.fillStyle=fade;
  art.fillRect(0,0,1200,525);
  ctx.drawImage(scene,0,196);

  ctx.save();
  ctx.translate(60,32);ctx.scale(.81,.81);
  const logo=ctx.createLinearGradient(0,0,128,0);
  logo.addColorStop(0,'#4af6ff');logo.addColorStop(.48,'#547dff');logo.addColorStop(1,'#f19fff');
  ctx.lineCap='round';ctx.lineWidth=17;ctx.strokeStyle=logo;
  ctx.stroke(new Path2D('M17 68C17 45 32 30 51 50L78 77C98 95 111 81 111 60M18 60C10 91 32 100 51 78L79 48C99 28 114 39 111 65'));
  ctx.restore();
  font(45,680);
  label('Billy Loops',176,100);
  font(29,500,'"JetBrains Mono", monospace');
  label('MISSION  /  '+number,1130,96,accent,430,'right');
  font(92,690);
  label(title,66,216);

  font(28,500,'"JetBrains Mono", monospace');
  label('MY RESULT',70,757,accent);
  ctx.fillStyle=accent+'44';
  ctx.fillRect(267,746,863,2);
  let size=66, lines;
  do {
    font(size,530);
    lines=wrapResult(result,str=>ctx.measureText(str).width,1060);
    if (lines.length*size*1.23<=270 || size<=24) break;
    size-=2;
  } while (size>=24);
  const limit=Math.floor(270/(size*1.23));
  if(lines.length>limit) {
    lines.length=limit;
    lines[limit-1]+='…';
  }
  lines.forEach((line,i)=>label(line,70,780+size*(1+1.23*i)));
  ctx.fillStyle=accent+'15';
  ctx.fillRect(0,1070,1200,130);
  font(41,650);
  label(question,70,1150,accent,718);
  font(36,500,'"JetBrains Mono", monospace');
  label('billyloops.com',1130,1149,'#fcfcff',310,'right');
}

export function openResultCard({id,title,summary,onShare}) {
  const data=makeChallenge({id,title,summary});
  if (!data) return;
  const previous=document.getElementById('resultCard');
  if (previous?.open) previous.close();
  previous?.remove();
  const opener=document.activeElement;
  const owner=opener?.closest('dialog');
  const dialog=document.createElement('dialog');
  dialog.id='resultCard';
  dialog.setAttribute('aria-labelledby','resultCardTitle');
  dialog.style.setProperty('--card-accent',data.accent);
  dialog.innerHTML=`
    <header>
      <h2 id="resultCardTitle">Your result card</h2>
      <button type="button" data-card="close" aria-label="Close result card" autofocus>×</button>
    </header>
    <canvas width="1200" height="1200" role="img"></canvas>
    <div class="card-actions">
      <button type="button" data-card="download" disabled>Save PNG</button>
      <button type="button" data-card="grid">Emoji grid</button>
      <button type="button" data-card="copy">Copy challenge</button>
      <button type="button" data-card="share" hidden>Share</button>
    </div>
    <p data-card="status" role="status"></p>
    <textarea readonly hidden aria-label="Challenge text and link"></textarea>`;
  const find=key=>dialog.querySelector('[data-card="'+key+'"]');
  const canvas=dialog.querySelector('canvas');
  canvas.setAttribute('aria-label',data.text);
  const status=find('status'), download=find('download'), share=find('share');
  const manual=dialog.querySelector('textarea');
  const close=()=>dialog.close();
  const filename='BillyLoops-'+id+'.png';
  let pngURL, file;
  find('close').onclick=close;
  dialog.addEventListener('close',()=>{
    window.removeEventListener('hashchange',close);
    owner?.removeEventListener('close',close);
    if (pngURL) URL.revokeObjectURL(pngURL);
    dialog.remove();
    if (opener?.isConnected && (!owner || owner.open)) opener.focus({preventScroll:true});
  },{once:true});
  window.addEventListener('hashchange',close);
  owner?.addEventListener('close',close);
  document.body.append(dialog);
  dialog.showModal();
  status.textContent='Copy the result and a link to play this mission.';
  find('grid').onclick=async()=>{
    const grid=formatMissionEmojiGrid(data)||data.text+'\n'+data.url;
    if (await copyText(grid,dialog)) {
      manual.hidden=true;
      status.textContent='Emoji grid and link copied.';
      onShare?.('copy');
    } else {
      manual.value=grid;
      status.textContent='Select and copy the emoji grid below.';
      manual.hidden=false;
      manual.focus();
      manual.select();
    }
  };
  find('copy').onclick=async()=>{
    const text=data.text+'\n'+data.url;
    if (await copyText(text,dialog)) {
      manual.hidden=true;
      status.textContent='Challenge and link copied.';
      onShare?.('copy');
    } else {
      manual.value=text;
      status.textContent='Select and copy the challenge below.';
      manual.hidden=false;
      manual.focus();
      manual.select();
    }
  };
  download.onclick=()=>{
    if (!pngURL) return;
    const anchor=document.createElement('a');
    anchor.download=filename;
    anchor.href=pngURL;
    dialog.append(anchor);
    let action;
    anchor.onclick=e=>{action=e;};
    try {
      anchor.click();
      if (!action || action.defaultPrevented) throw new Error('Download blocked');
      status.textContent='PNG download requested.';
      onShare?.('download');
    } catch {
      status.textContent='Download blocked. Try copying the challenge.';
    } finally {anchor.remove();}
  };
  if (typeof navigator.share==='function') {
    share.hidden=false;
    share.onclick=async()=>{
      const payload={title:data.title+' · Billy Loops',text:data.text,url:data.url};
      try {
        if (file && navigator.canShare?.({...payload,files:[file]})) payload.files=[file];
        await navigator.share(payload);
        status.textContent='Challenge shared.';
        onShare?.('share');
      } catch (error) {
        status.textContent=error.name==='AbortError'?'Sharing cancelled.':'Try Save PNG or Copy challenge instead.';
      }
    };
  }
  const unavailable=()=>{
    canvas.hidden=true;
    status.textContent='PNG unavailable. You can still copy the challenge.';
  };
  const render=()=>{
    if (!dialog.open) return;
    try {
      drawCard(canvas,data);
      canvas.toBlob(blob=>{
        if (!dialog.open) return;
        if (!blob) {unavailable();return;}
        pngURL=URL.createObjectURL(blob);
        download.disabled=false;
        if (typeof File==='function') file=new File([blob],filename,{type:'image/png'});
      },'image/png');
    } catch {unavailable();}
  };
  Promise.all([document.fonts?.ready,(id==='walk'||id==='loophole') && portraitReady]).then(render,render);
  return dialog;
}
