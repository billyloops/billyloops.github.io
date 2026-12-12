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

export function renderPulseCard({story, stories, scanLabel, theme, momentum, radarCanvas}) {
  if (!story) throw Error('No active story');
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W * 2;
  canvas.height = CARD_H * 2;
  const ctx = canvas.getContext('2d', {alpha: false});
  ctx.scale(2, 2);

  const accent = pulseColor(story.accent);
  const pad = 28;

  // Matte Carbon backdrop
  ctx.fillStyle = '#070910';
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  const glow = ctx.createRadialGradient(CARD_W * 0.78, 80, 0, CARD_W * 0.78, 80, 560);
  glow.addColorStop(0, accent + '39');
  glow.addColorStop(1, '#07091000');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Header
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(pad, 20, 8, 22, 4);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4f8ff';
  ctx.font = '600 19px Inter, sans-serif';
  ctx.fillText('BILLY LOOPS · 24H AI PULSE', pad + 18, 37);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#b5c3d8';
  ctx.font = '500 12px ' + MONO;
  ctx.fillText((scanLabel ? 'SCAN ' + scanLabel + '  ·  ' : '') + 'billyloops.com/#pulse  ·  @billyloopsdev', CARD_W - pad, 36);

  // Left instrument column: Live Signal Radar + Top 5 Digest
  const leftX = pad, leftY = 56, leftW = 414, colH = 548;
  ctx.beginPath();
  ctx.roundRect(leftX, leftY, leftW, colH, 16);
  ctx.fillStyle = '#0b1224';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#cfd9e8';
  ctx.font = '500 10.5px ' + MONO;
  ctx.fillText('SIGNAL RADAR · 24H WINDOW', leftX + 20, leftY + 26);
  ctx.textAlign = 'right';
  ctx.fillStyle = accent;
  ctx.fillText(stories.length + (stories.length === 1 ? ' STORY' : ' STORIES'), leftX + leftW - 20, leftY + 26);

  if (radarCanvas && radarCanvas.width && radarCanvas.height) {
    const size = 236;
    const rx = leftX + (leftW - size) / 2;
    const ry = leftY + 36;
    ctx.drawImage(radarCanvas, rx, ry, size, size);
  }

  // Ranked digest list inside left column
  let dy = leftY + 286;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8f9eb3';
  ctx.font = '500 10px ' + MONO;
  ctx.fillText('EDITION RANKING', leftX + 20, dy);
  dy += 12;

  for (const item of stories.slice(0, 5)) {
    const isCurrent = item.rank === story.rank;
    const itemAccent = pulseColor(item.accent);
    ctx.beginPath();
    ctx.roundRect(leftX + 14, dy, leftW - 28, 42, 8);
    ctx.fillStyle = isCurrent ? itemAccent + '22' : '#10192c';
    ctx.fill();
    ctx.strokeStyle = isCurrent ? itemAccent + '99' : 'rgba(255, 255, 255, 0.07)';
    ctx.stroke();

    ctx.fillStyle = itemAccent;
    ctx.font = '600 11.5px ' + MONO;
    ctx.textAlign = 'left';
    ctx.fillText(String(item.rank).padStart(2, '0'), leftX + 24, dy + 25);

    ctx.fillStyle = isCurrent ? '#f3f8ff' : '#c3cede';
    ctx.font = (isCurrent ? '600 ' : '500 ') + '12.5px Inter, sans-serif';
    const oneLine = wrapLines(ctx, item.headline, leftW - 82, 1)[0] || '';
    ctx.fillText(oneLine, leftX + 48, dy + 25);
    dy += 47;
  }

  // Right spotlight column
  const rightX = leftX + leftW + 16;
  const rightW = CARD_W - pad - rightX;
  ctx.beginPath();
  ctx.roundRect(rightX, leftY, rightW, colH, 16);
  const spotGrad = ctx.createLinearGradient(rightX, leftY, rightX + rightW * 0.5, leftY + colH);
  spotGrad.addColorStop(0, '#182342');
  spotGrad.addColorStop(1, '#0b101e');
  ctx.fillStyle = spotGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.fillRect(rightX + 24, leftY, 84, 2.5);

  const inX = rightX + 32;
  const inW = rightW - 64;
  ctx.textAlign = 'left';
  ctx.fillStyle = accent;
  ctx.font = '600 11.5px ' + MONO;
  const metaLeft = 'RANK #' + story.rank + '  ·  ' + story.category.toUpperCase() + (momentum ? '  ·  ' + momentum.toUpperCase() : '');
  ctx.fillText(metaLeft, inX, leftY + 38);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#aebccc';
  ctx.font = '500 11.5px ' + MONO;
  ctx.fillText(story.source_name, rightX + rightW - 32, leftY + 38);

  // Headline
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f6f9fe';
  ctx.font = '600 31px Inter, sans-serif';
  const headLines = wrapLines(ctx, story.headline, inW, 3);
  headLines.forEach((line, i) => {
    ctx.fillText(line, inX, leftY + 86 + i * 38);
  });

  let sy = leftY + 86 + headLines.length * 38 + 20;

  // What happened
  ctx.fillStyle = accent;
  ctx.font = '600 11px ' + MONO;
  ctx.fillText('WHAT HAPPENED', inX, sy);
  sy += 24;
  ctx.fillStyle = '#d3dce8';
  ctx.font = '400 16px Inter, sans-serif';
  const whatLines = wrapLines(ctx, story.what_happened, inW, 3);
  whatLines.forEach((line, i) => {
    ctx.fillText(line, inX, sy + i * 24);
  });
  sy += whatLines.length * 24 + 22;

  // Why it matters
  ctx.fillStyle = accent;
  ctx.font = '600 11px ' + MONO;
  ctx.fillText('WHY IT MATTERS', inX, sy);
  sy += 24;
  ctx.fillStyle = '#e5edf8';
  ctx.font = '400 16px Inter, sans-serif';
  const whyLines = wrapLines(ctx, story.why_it_matters, inW, 3);
  whyLines.forEach((line, i) => {
    ctx.fillText(line, inX, sy + i * 24);
  });

  // Impact meter inside right card bottom
  const footCardY = leftY + colH - 42;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(inX, footCardY - 18, inW, 1);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#96a5ba';
  ctx.font = '500 11px ' + MONO;
  ctx.fillText(theme ? 'PATTERN · ' + wrapLines(ctx, theme, inW - 190, 1)[0] : 'VERIFIED 24H SOURCE SCAN', inX, footCardY + 6);

  const meterW = 110;
  const meterX = rightX + rightW - 32 - meterW;
  ctx.textAlign = 'right';
  ctx.fillStyle = accent;
  ctx.font = '600 12px ' + MONO;
  ctx.fillText('IMPACT ' + story.impact_score + '/99', rightX + rightW - 32, footCardY - 1);
  ctx.beginPath();
  ctx.roundRect(meterX, footCardY + 6, meterW, 5, 2.5);
  ctx.fillStyle = '#202733';
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(meterX, footCardY + 6, meterW * (story.impact_score / 100), 5, 2.5);
  ctx.fillStyle = accent;
  ctx.fill();

  // Bottom bar
  const footY = 618;
  ctx.fillStyle = '#0c1017';
  ctx.fillRect(0, footY, CARD_W, CARD_H - footY);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.fillRect(0, footY, CARD_W, 1);
  const spectrum = ctx.createLinearGradient(pad, 0, pad + 142, 0);
  spectrum.addColorStop(0, pulseColor('cyan'));
  spectrum.addColorStop(.42, '#2453ed');
  spectrum.addColorStop(1, pulseColor('violet'));
  ctx.fillStyle = spectrum;
  ctx.fillRect(pad, footY, 142, 3);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#b4c5dc';
  ctx.font = '500 11.5px ' + MONO;
  ctx.fillText('UPDATED EVERY 6 HOURS  ·  EXPLORE THIS STORY IN #LAB=LLM', pad, footY + 33);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#8d9cb3';
  ctx.font = '500 11px ' + MONO;
  ctx.fillText('BUILDING WITH AI · LEARNING IN PUBLIC', CARD_W - pad, footY + 33);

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
