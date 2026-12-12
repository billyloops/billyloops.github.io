import { temperatureLabel } from './llm-temperature.js';

const MONO = '"JetBrains Mono", monospace';
const BLUE = '#80aaff';
const VIOLET = '#c292ff';
const EMERALD = '#54eabb';
const AMBER = '#ffb347';
const WIDTH = 1200;
const HEIGHT = 675;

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

function cardBox(ctx, x, y, w, h, accent = null) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  const grad = ctx.createLinearGradient(x, y, x + w * 0.4, y + h);
  grad.addColorStop(0, '#131822');
  grad.addColorStop(1, '#0b0e14');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
  ctx.stroke();
  if (accent) {
    ctx.fillStyle = accent;
    ctx.fillRect(x + 18, y, 42, 2);
  }
}

function drawForkPanel(ctx, state, x, y, w, h) {
  cardBox(ctx, x, y, w, h, VIOLET);
  const pad = 22;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f3f7fd';
  ctx.font = '600 18px Inter, sans-serif';
  ctx.fillText('Compare endings', x + pad, y + 32);
  ctx.textAlign = 'right';
  ctx.fillStyle = VIOLET;
  ctx.font = '500 10.5px ' + MONO;
  ctx.fillText('TEMP 0.20 VS 1.40', x + w - pad, y + 31);

  const fork = state.fork || {};
  const stem = String(fork.origin || state.prompt || '').trim();
  const tracks = [
    {
      title: 'LOW · TEMP 0.20 · TOP-P 1.00',
      entropy: (fork.lowEntropy ?? 0).toFixed(2) + ' bits',
      accent: BLUE,
      text: stem + (fork.lowTokens || []).join(''),
      high: false
    },
    {
      title: 'HIGH · TEMP 1.40 · TOP-P 1.00',
      entropy: (fork.highEntropy ?? 0).toFixed(2) + ' bits',
      accent: VIOLET,
      text: stem + (fork.highTokens || []).join(''),
      high: true
    }
  ];

  let ty = y + 52;
  const boxH = 186;
  for (const track of tracks) {
    ctx.beginPath();
    ctx.roundRect(x + pad, ty, w - pad * 2, boxH, 10);
    ctx.fillStyle = '#0c1017';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.stroke();
    ctx.fillStyle = track.accent;
    ctx.fillRect(x + pad, ty + 10, 3, boxH - 20);

    ctx.textAlign = 'left';
    ctx.fillStyle = track.accent;
    ctx.font = '600 10.5px ' + MONO;
    ctx.fillText(track.title, x + pad + 14, ty + 24);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#95a5bc';
    ctx.font = '500 10.5px ' + MONO;
    ctx.fillText(track.entropy, x + w - pad - 12, ty + 24);

    ctx.textAlign = 'left';
    ctx.font = '400 14px Inter, sans-serif';
    const lines = wrapLines(ctx, track.text || 'Type a prompt to compare branches.', w - pad * 2 - 28, 5);
    lines.forEach((line, idx) => {
      ctx.fillStyle = track.high ? '#f0e7ff' : '#d5e7ff';
      ctx.fillText(line, x + pad + 14, ty + 52 + idx * 22);
    });
    if (track.high && fork.divergeAt >= 0 && fork.highTokens?.[fork.divergeAt]) {
      ctx.fillStyle = AMBER;
      ctx.font = '500 10.5px ' + MONO;
      const lowWord = (fork.lowTokens?.[fork.divergeAt] || '').trim();
      const highWord = (fork.highTokens?.[fork.divergeAt] || '').trim();
      ctx.fillText(
        'DIVERGED AT +' + (fork.divergeAt + 1) + ': “' + lowWord + '” → “' + highWord + '”',
        x + pad + 14,
        ty + boxH - 14,
        w - pad * 2 - 28
      );
    }
    ty += boxH + 14;
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = '#9aa9bf';
  ctx.font = '400 12px Inter, sans-serif';
  ctx.fillText('Same prompt and random draws. Different temperatures can produce the same ending.', x + pad, y + h - 18, w - pad * 2);
}

function drawDistributionPanel(ctx, state, x, y, w, h) {
  cardBox(ctx, x, y, w, h, BLUE);
  const pad = 22;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f3f7fd';
  ctx.font = '600 18px Inter, sans-serif';
  ctx.fillText('Next-token probabilities', x + pad, y + 32);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9cb0cc';
  ctx.font = '500 10.5px ' + MONO;
  ctx.fillText('TEMP ' + temperatureLabel(state.temperature) + ' · TOP-P ' + state.topP.toFixed(2), x + w - pad, y + 31);

  const barX = x + pad + 118;
  const barW = w - pad * 2 - 196;
  const spectrum = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  spectrum.addColorStop(0, VIOLET);
  spectrum.addColorStop(1, BLUE);

  state.rows.slice(0, 8).forEach((row, idx) => {
    const ry = y + 66 + idx * 46;
    ctx.textAlign = 'left';
    ctx.font = '500 13.5px ' + MONO;
    ctx.fillStyle = row.retained ? '#e6f0ff' : '#7c889d';
    ctx.fillText(row.text.trim() || row.text, x + pad, ry + 5, 108);

    ctx.beginPath();
    ctx.roundRect(barX, ry - 4, barW, 8, 4);
    ctx.fillStyle = '#1b2230';
    ctx.fill();

    const fillW = Math.max(row.probability > 0 ? 3 : 0, barW * row.probability);
    if (fillW > 0) {
      ctx.beginPath();
      ctx.roundRect(barX, ry - 4, fillW, 8, 4);
      ctx.fillStyle = row.retained ? spectrum : '#49556a';
      ctx.fill();
    }

    ctx.textAlign = 'right';
    ctx.font = '500 12px ' + MONO;
    ctx.fillStyle = row.retained ? '#bfd7f7' : '#8592a8';
    ctx.fillText((row.probability * 100).toFixed(1) + '%', x + w - pad - (row.retained ? 0 : 34), ry + 5);
    if (!row.retained) {
      ctx.fillStyle = '#8d99ae';
      ctx.font = '600 9.5px ' + MONO;
      ctx.fillText('CUT', x + w - pad, ry + 4);
    }
  });

  ctx.textAlign = 'left';
  ctx.fillStyle = '#9aa9bf';
  ctx.font = '400 12px Inter, sans-serif';
  ctx.fillText('Example scores set the odds. The attention demo is separate.', x + pad, y + h - 22, w - pad * 2);
}

// Render standardized 1200×675 (2400×1350 @ 2x) 16:9 X Card in 85% Matte Carbon / 15% OKLab Neon.
export function renderSnapshot(state, drawAttention, headNames) {
  const result = document.createElement('canvas');
  result.width = WIDTH * 2;
  result.height = HEIGHT * 2;
  const ctx = result.getContext('2d', {alpha: false});
  ctx.scale(2, 2);

  // Matte Carbon chassis
  ctx.fillStyle = '#07090d';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const glow = ctx.createRadialGradient(WIDTH * 0.24, 0, 0, WIDTH * 0.24, 0, 620);
  glow.addColorStop(0, 'rgba(128, 170, 255, 0.10)');
  glow.addColorStop(1, 'rgba(7, 9, 13, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const pad = 28;
  const headLabel = state.head === 3
    ? 'RGB PRISM · ALL 3 HEADS'
    : 'HEAD ' + (state.head + 1) + ' · ' + (headNames[state.head] || 'CONTEXT').toUpperCase();
  const topAccent = state.head === 3 ? EMERALD : state.head === 1 ? VIOLET : state.head === 2 ? EMERALD : BLUE;

  // Top masthead
  ctx.fillStyle = topAccent;
  ctx.beginPath();
  ctx.roundRect(pad, 21, 8, 22, 4);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4f8ff';
  ctx.font = '600 19px Inter, sans-serif';
  ctx.fillText('BILLY LOOPS · HOW LLMS THINK', pad + 18, 38);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#b4c2d8';
  ctx.font = '500 12px ' + MONO;
  ctx.fillText('billyloops.com/#lab=llm  ·  @billyloopsdev', WIDTH - pad, 37);

  // Left column: Prompt Tokens + Self-Attention Graph
  const leftX = pad, leftW = 684;
  const tokY = 58, tokH = 166;
  cardBox(ctx, leftX, tokY, leftW, tokH, BLUE);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f3f7fd';
  ctx.font = '600 17px Inter, sans-serif';
  ctx.fillText('Prompt & tokens', leftX + 20, tokY + 29);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9cb0cc';
  ctx.font = '500 10.5px ' + MONO;
  ctx.fillText(state.tokens.length + ' TOKENS', leftX + leftW - 20, tokY + 28);

  // Token chips (up to 2 rows cleanly)
  ctx.textAlign = 'left';
  let cx = leftX + 20, cy = tokY + 44, rowNum = 0, hiddenCount = 0;
  for (let i = 0; i < state.tokens.length; i++) {
    const tok = state.tokens[i];
    ctx.font = '500 12.5px ' + MONO;
    const chipW = Math.min(200, Math.max(54, Math.ceil(ctx.measureText(tok.piece).width) + 18));
    if (cx + chipW > leftX + leftW - 20) {
      rowNum++;
      if (rowNum > 1) {
        hiddenCount = state.tokens.length - i;
        break;
      }
      cx = leftX + 20;
      cy += 52;
    }
    const selected = i === state.focus;
    ctx.beginPath();
    ctx.roundRect(cx, cy, chipW, 44, 7);
    ctx.fillStyle = selected ? '#16253f' : '#10151f';
    ctx.fill();
    ctx.strokeStyle = selected ? BLUE : 'rgba(255, 255, 255, 0.12)';
    ctx.stroke();
    ctx.fillStyle = selected ? '#eef6ff' : '#c9d7ea';
    ctx.font = '500 12.5px ' + MONO;
    ctx.fillText(tok.piece, cx + 9, cy + 18, chipW - 18);
    ctx.fillStyle = selected ? '#9ec6ff' : '#8596af';
    ctx.font = '10px ' + MONO;
    ctx.fillText('#' + tok.id, cx + 9, cy + 34);
    cx += chipW + 6;
  }
  if (hiddenCount > 0) {
    ctx.fillStyle = '#8fa1bb';
    ctx.font = '500 11px ' + MONO;
    ctx.textAlign = 'right';
    ctx.fillText('+' + hiddenCount + ' more', leftX + leftW - 20, tokY + tokH - 12);
  }

  // Self-attention card
  const attY = tokY + tokH + 12, attH = 368;
  cardBox(ctx, leftX, attY, leftW, attH, topAccent);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f3f7fd';
  ctx.font = '600 17px Inter, sans-serif';
  ctx.fillText('Attention demo · hand-set rules', leftX + 20, attY + 29);
  ctx.textAlign = 'right';
  ctx.fillStyle = topAccent;
  ctx.font = '600 10.5px ' + MONO;
  ctx.fillText(headLabel, leftX + leftW - 20, attY + 28);

  const plotX = leftX + 18, plotY = attY + 42, plotW = leftW - 36, plotH = 278;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(plotX, plotY, plotW, plotH, 10);
  ctx.clip();
  ctx.translate(plotX, plotY);
  drawAttention(ctx, plotW, plotH, state);
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(plotX, plotY, plotW, plotH, 10);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#a8b7cc';
  ctx.font = '400 12px Inter, sans-serif';
  ctx.fillText(state.summary || 'Causal attention weights connecting the selected token to earlier context.', plotX, attY + attH - 18, plotW);

  // Right column: Dual-Decode Fork OR Next-Token Distribution
  const rightX = leftX + leftW + 14;
  const rightW = WIDTH - pad - rightX;
  const rightH = tokH + 12 + attH;
  if (state.forkOpen) {
    drawForkPanel(ctx, state, rightX, tokY, rightW, rightH);
  } else {
    drawDistributionPanel(ctx, state, rightX, tokY, rightW, rightH);
  }

  // Bottom telemetry footer
  const footY = 618;
  ctx.fillStyle = '#0c1017';
  ctx.fillRect(0, footY, WIDTH, HEIGHT - footY);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.fillRect(0, footY, WIDTH, 1);
  ctx.fillStyle = topAccent;
  ctx.fillRect(pad, footY, 56, 2);

  const telemetry = state.forkOpen
    ? [
        'TOKENS ' + state.tokens.length,
        headLabel,
        'FORK 0.20 VS 1.40',
        'ENTROPY ' + (state.fork?.lowEntropy ?? 0).toFixed(1) + ' / ' + (state.fork?.highEntropy ?? 0).toFixed(1) + ' BITS'
      ]
    : [
        'TOKENS ' + state.tokens.length,
        headLabel,
        'TEMP ' + temperatureLabel(state.temperature),
        'TOP-P ' + state.topP.toFixed(2),
        'ENTROPY ' + state.entropy.toFixed(2) + ' BITS'
      ];
  ctx.textAlign = 'left';
  ctx.fillStyle = '#a7cbff';
  ctx.font = '500 11.5px ' + MONO;
  ctx.fillText(telemetry.join('   ·   '), pad, footY + 33);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#8d9cb3';
  ctx.font = '500 11px ' + MONO;
  ctx.fillText('BUILDING WITH AI · LEARNING IN PUBLIC', WIDTH - pad, footY + 33);

  return result;
}
