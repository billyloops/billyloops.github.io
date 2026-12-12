import { temperatureLabel } from './llm-temperature.js';
import { candidates, tokenize } from './llm-data.js?v=paired1';
import { distribution } from './llm-math.js';
import { percent } from './compare-runs.js?v=paired1';
import { labs } from './notebook-store.js?v=paired1';

const cyan = '#55deff', blue = '#80aaff', violet = '#c292ff';
const white = '#eef4fc', muted = '#afc0d6', mono = '"JetBrains Mono", monospace';
const tau = Math.PI * 2;

function label(ctx, str, x, y, size, color = white, align = 'left', family = 'Inter, sans-serif', max = 1100) {
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.font = '600 ' + size + 'px ' + family;
  ctx.fillText(str, x, y, max);
}

// Measure by code point as prompts can include long words, emoji and unspaced text.
function lines(ctx, value, width, size, limit) {
  ctx.font = '600 ' + size + 'px Inter, sans-serif';
  let text = Array.from(value.trim().replace(/\s+/gu, ' ')), result = [];
  while (text.length && result.length < limit) {
    let n = 1;
    while (n < text.length && ctx.measureText(text.slice(0, n + 1).join('')).width <= width) n++;
    const space = text.lastIndexOf(' ', n);
    if (n < text.length && space > n / 2) n = space;
    if (n < text.length && result.length === limit - 1) {
      while (n > 1 && ctx.measureText(text.slice(0, n).join('') + '…').width > width) n--;
      result.push(text.slice(0, n).join('').trimEnd() + '…');
      break;
    }
    result.push(text.splice(0, n).join(''));
    if (text[0] === ' ') text.shift();
  }
  return result;
}

function dot(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, tau);
  ctx.fill();
}

function orbit(ctx, run) {
  const {rows} = distribution(candidates(tokenize(run.prompt)), run.temperature, run.topP);
  const leader = rows[0], chance = leader.samplingProbability;
  ctx.save();
  ctx.translate(903, 332);
  const light = ctx.createRadialGradient(0, 0, 70, 0, 0, 318);
  light.addColorStop(0, '#123350');
  light.addColorStop(1, '#09102100');
  ctx.fillStyle = light;
  ctx.fillRect(-318, -318, 636, 636);
  const g = ctx.createLinearGradient(-190, -130, 190, 130);
  g.addColorStop(0, cyan);
  g.addColorStop(0.52, blue);
  g.addColorStop(1, violet);
  ctx.strokeStyle = g;
  ctx.lineWidth = 1.25;
  for (let i = 0; i < 54; i++) {
    ctx.globalAlpha = .19 + .16 * Math.sin(i * .21) ** 2;
    ctx.beginPath();
    for (let j = 0; j <= 240; j++) {
      const a = j * tau / 240;
      const r = 177 + 26 * Math.sin(3 * a + i * .06) + 21 * Math.sin(5 * a - i * .035 + run.temperature);
      ctx.lineTo(r * Math.cos(a), r * Math.sin(a));
    }
    ctx.closePath();
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 80; i++) {
    const a = i * 2.4, r = 161 + (i * 47 % 73);
    dot(ctx, r * Math.cos(a), r * Math.sin(a), i % 9 ? 1.3 : 3.5, i % 2 ? '#80aaffa6' : '#55deffaa');
  }
  dot(ctx, 0, 0, 139, '#0a101c');
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#213040';
  ctx.stroke();
  ctx.beginPath();
  ctx.lineCap = 'round';
  ctx.strokeStyle = cyan;
  ctx.arc(0, 0, 139, -tau / 4, tau * (chance - .25));
  ctx.stroke();
  label(ctx, 'TOP CHOICE', 0, -53, 17, muted, 'center', mono);
  label(ctx, '“' + leader.text.trim() + '”', 0, 12, 47, white, 'center', 'Inter, sans-serif', 235);
  label(ctx, percent(chance), 0, 71, 33, cyan, 'center', mono);
  ctx.restore();
  return 'Top choice ' + leader.text.trim() + ', ' + percent(chance) + '.';
}

const guides = {
  temperature: 'TEMPERATURE', pieces: 'TOKEN COUNT', shortlist: 'TOP-P', attention: 'ATTENTION'
};

function guidedResult(ctx, entry) {
  const [message, ...items] = entry.details;
  lines(ctx, message || '', 455, 30, 4).forEach((s, i) =>
    label(ctx, s, 669, 182 + i * 37, 30));
  items.slice(0, 3).forEach((s, i) => {
    const y = 355 + i * 75;
    const accent = [cyan, violet, blue][i];
    label(ctx, s, 669, y, 26, accent, 'left', mono, 455);
    const fraction = entry.bars?.[i];
    if (fraction === undefined) return;
    ctx.fillStyle = '#253349';
    ctx.fillRect(669, y + 16, 452, 9);
    ctx.fillStyle = accent;
    ctx.fillRect(669, y + 16, 452 * fraction, 9);
  });
}

function branch(ctx, text, y, temp, accent) {
  ctx.fillStyle = '#111c2b';
  ctx.beginPath();
  ctx.roundRect(665, y, 474, 172, 20);
  ctx.fill();
  label(ctx, 'TEMP ' + temp, 690, y + 40, 19, accent, 'left', mono);
  lines(ctx, text.replace(/^\d\.\d\d\s*/, ''), 418, 27, 3).forEach((line, i) =>
    label(ctx, line, 690, y + 82 + 33 * i, 27));
}

async function snapshot(ctx, entry) {
  let drawn = false;
  if (entry.image) {
    const image = new Image();
    image.src = entry.image;
    try {
      await image.decode();
      const scale = Math.min(515 / image.width, 386 / image.height);
      const w = image.width * scale, h = image.height * scale;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(886 - w / 2, 328 - h / 2, w, h, 20);
      ctx.clip();
      ctx.drawImage(image, 886 - w / 2, 328 - h / 2, w, h);
      ctx.restore();
      drawn = true;
    } catch { /* The saved readings still work without a thumbnail. */ }
  }
  if (!drawn) lines(ctx, entry.details.join(' · '), 490, 30, 6).forEach((s, i) =>
    label(ctx, s, 650, 218 + 41 * i, 30, cyan));
}

export async function drawDiscovery(canvas, entry) {
  await Promise.all([document.fonts.load('600 48px Inter'), document.fonts.load('600 20px "JetBrains Mono"')]).catch(() => {});
  canvas.width = 2400;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);
  const bg = ctx.createLinearGradient(0, 0, 1200, 675);
  bg.addColorStop(0, '#141d2b');
  bg.addColorStop(.5, '#080b11');
  bg.addColorStop(1, '#101726');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 675);
  for (let x = 599; x < 1200; x += 24) {
    for (let y = 120; y < 565; y += 24) dot(ctx, x, y, 1.15, '#b8dfff25');
  }
  const wordmark = document.querySelector('#brandHome img');
  if (wordmark?.complete && wordmark.naturalWidth) {
    ctx.drawImage(wordmark, 56, 28, 255, 44);
  } else {
    label(ctx, 'Billy Loops', 60, 67, 34);
  }
  const {run} = entry;
  const guide = run?.ran && guides[run.exercise];
  const type = !run ? labs[entry.mode].toUpperCase() + '  /  SNAPSHOT' :
    run.forkOpen ? 'LLM LAB  /  TWO ENDINGS' : 'LLM LAB  /  ' + (guide || 'NEXT TOKEN');
  label(ctx, type, 1140, 64, 21, cyan, 'right', mono);
  ctx.fillStyle = '#ffffff22';
  ctx.fillRect(60, 101, 1080, 1.5);
  ctx.fillRect(60, 574, 1080, 1.5);
  const title = run ? run.prompt : entry.title;
  const size = title.length > 92 ? 38 : 46;
  const rows = lines(ctx, title, 551, size, size === 38 ? 6 : 5);
  const start = 332 - (rows.length - 1) * size * .59;
  label(ctx, run ? 'PROMPT' : 'LAB SNAPSHOT', 60, start - size - 18, 20, muted, 'left', mono);
  rows.forEach((line, i) => label(ctx, line, 60, start + i * size * 1.18, size));
  const settings = !run ? entry.settings : run.forkOpen ? 'Same prompt  /  ' + run.forkSteps + (run.forkSteps === 1 ? ' step' : ' steps') :
    'Temp ' + temperatureLabel(run.temperature) + '   ·   Top-P ' + run.topP.toFixed(2);
  label(ctx, settings, 60, 520, 22, cyan, 'left', mono, 535);
  let reading = entry.details.join(' ');
  if (!run) await snapshot(ctx, entry);
  else if (run.forkOpen) {
    branch(ctx, entry.details.at(-2) || '', 152, '0.20', cyan);
    branch(ctx, entry.details.at(-1) || '', 344, '1.40', violet);
  } else if (guide) guidedResult(ctx, entry);
  else reading = orbit(ctx, run);
  canvas.setAttribute('aria-label', [type, title, settings, reading].join('. '));
  label(ctx, 'Building with AI. Learning in public.', 60, 634, 25, muted);
  label(ctx, 'billyloops.com', 1140, 634, 26, white, 'right', mono);
}