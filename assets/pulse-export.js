import { pulseColor } from './ai-radar.js?v=cobalt1';

const CARD_W = 1200;
const CARD_H = 675;
const MONO = '"JetBrains Mono", monospace';

function wrapLines(ctx, text, maxWidth, maxLines) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = current + ' ' + words[i];
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else if (lines.length + 1 < maxLines) {
      lines.push(current);
      current = words[i];
    } else {
      let trimmed = current.replace(/[,;:\s]+$/u, '');
      while (trimmed.length > 1 && ctx.measureText(trimmed + '…').width > maxWidth) {
        trimmed = trimmed.slice(0, -1).replace(/[,;:\s]+$/u, '');
      }
      lines.push(trimmed + '…');
      return lines;
    }
  }
  lines.push(current);
  return lines;
}

export function buildPulseXIntent(story) {
  const headline = story?.headline ? '“' + story.headline + '” — ' : '';
  const text = headline + 'from @billyloopsdev’s autonomous 24h AI Pulse scan:';
  return 'https://x.com/intent/tweet?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent('https://billyloops.com/#pulse');
}

export function renderPulseCard({story, scanLabel, artwork}) {
  if (!story || !artwork) throw Error('No active story');
  const canvas=document.createElement('canvas');
  canvas.width=CARD_W;
  canvas.height=CARD_H;
  const ctx=canvas.getContext('2d',{alpha:false});
  const accent=pulseColor(story.accent);
  ctx.fillStyle='#070910';
  ctx.fillRect(0,0,CARD_W,CARD_H);
  ctx.drawImage(artwork,0,-15,1200,800);
  const shade=ctx.createLinearGradient(0,0,0,640);
  for(const [position,alpha] of [[0,.6],[.18,.03],[.35,.14],[.72,.9],[1,1]]){
    shade.addColorStop(position,'rgba(4,8,19,'+alpha+')');
  }
  ctx.fillStyle=shade;
  ctx.fillRect(0,0,CARD_W,CARD_H);
  ctx.fillStyle='#fff';
  ctx.font='650 40px Inter, sans-serif';
  ctx.fillText('AI',46,67);
  const spectrum=ctx.createLinearGradient(93,0,210,0);
  ['#74eaff','#c498ff','#ff9e9e','#ffc979'].forEach((color,i)=>spectrum.addColorStop(i/3,color));
  ctx.fillStyle=spectrum;
  ctx.font='italic 44px Fraunces, Georgia, serif';
  ctx.fillText('Pulse',99,67);
  ctx.fillStyle='#fff';
  ctx.textAlign='right';
  ctx.font='500 18px '+MONO;
  ctx.fillText(scanLabel,1150,60);
  ctx.textAlign='left';
  let size=58, lines;
  do {
    ctx.font='650 '+size+'px Inter, sans-serif';
    lines=wrapLines(ctx,story.headline,1098,8);
    if (lines.length<=3)break;
    size-=2;
  } while(size>=36);
  const first=535-(lines.length-1)*size*1.08;
  ctx.fillStyle='#fff';
  lines.forEach((line,i)=>ctx.fillText(line,46,first+i*size*1.08,1098));
  ctx.fillStyle=accent;
  ctx.font='500 19px '+MONO;
  ctx.fillText(story.category.toUpperCase()+'   /   '+story.source_name,48,first-size-19,1080);
  ctx.fillStyle='#ffffff38';
  ctx.fillRect(48,579,1104,1);
  ctx.fillStyle='#fafbff';
  ctx.font='650 25px Inter, sans-serif';
  ctx.fillText('Billy Loops',48,636);
  ctx.font='500 19px '+MONO;
  ctx.textAlign='right';
  ctx.fillText('billyloops.com/#pulse',1150,634);
  return canvas;
}

export async function downloadPulseCard(snapshot) {
  const picture = renderPulseCard(snapshot);
  const png = await new Promise(resolve => picture.toBlob(resolve, 'image/png'));
  if (!png?.size) throw Error('Empty PNG');
  const url = URL.createObjectURL(png);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'billyloops-pulse-rank' + (snapshot.story?.rank || 1) + '.png';
  link.hidden = true;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  return true;
}
