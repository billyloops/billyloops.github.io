const MONO = '"JetBrains Mono", monospace';
const BLUE = '#60a5fa';
const VIOLET = '#818cf8';
const PAD = 32;
const WIDTH = 800;
const FIELD = WIDTH - PAD * 2;

function layoutTokens(ctx, tokens) {
  ctx.font = '500 14px ' + MONO;
  let x = PAD, y = 56;
  return tokens.map(({piece, id}, index) => {
    const w = Math.min(FIELD, Math.max(68, Math.ceil(ctx.measureText(piece).width) + 22));
    if (x + w > WIDTH - PAD) { x = PAD; y += 50; }
    const chip = {piece, id, index, x, y, w};
    x += w + 6;
    return chip;
  });
}

function section(ctx, title, detail, y) {
  ctx.textAlign = 'left';
  ctx.font = '600 19px Inter, sans-serif';
  ctx.fillStyle = '#eff4ff';
  ctx.fillText(title, PAD, y);
  ctx.textAlign = 'right';
  ctx.font = '500 11px ' + MONO;
  ctx.fillStyle = '#a7b9d7';
  ctx.fillText(detail, WIDTH - PAD, y);
  ctx.textAlign = 'left';
}

// Rebuild all three live stages at print resolution, including chips outside the scrollport.
export function renderSnapshot(state, drawAttention, headNames) {
  const result = document.createElement('canvas');
  const ctx = result.getContext('2d', {alpha: false});
  const chips = layoutTokens(ctx, state.tokens);
  const graphY = (chips.at(-1)?.y ?? 56) + 102;
  const graphH = 172;
  const barsY = graphY + graphH + 65;
  const footerY = barsY + 28 * state.rows.length + 16;
  const height = footerY + 94;
  result.width = WIDTH * 2;
  result.height = height * 2;
  ctx.scale(2, 2);
  ctx.fillStyle = '#090a0d';
  ctx.fillRect(0, 0, WIDTH, height);

  section(ctx, 'Prompt tokens', chips.length + ' TOKENS', 36);
  for (const chip of chips) {
    ctx.beginPath(); ctx.roundRect(chip.x, chip.y, chip.w, 43, 7);
    const selected = chip.index === state.focus;
    ctx.fillStyle = selected ? '#172744' : '#111925'; ctx.fill();
    ctx.strokeStyle = selected ? BLUE : '#2c394c'; ctx.stroke();
    ctx.fillStyle = selected ? '#dfeeff' : '#bfcee3';
    ctx.font = '500 14px ' + MONO;
    ctx.fillText(chip.piece, chip.x + 10, chip.y + 18, chip.w - 20);
    ctx.fillStyle = selected ? '#a8b4fb' : '#8a9dbb';
    ctx.font = '11px ' + MONO;
    ctx.fillText('#' + chip.id, chip.x + 10, chip.y + 34);
  }
  section(ctx, 'Self-attention', 'HEAD ' + (state.head + 1) + ' / ' + headNames[state.head].toUpperCase(), graphY - 16);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(PAD, graphY, FIELD, graphH, 10); ctx.clip();
  ctx.translate(PAD, graphY);
  drawAttention(ctx, FIELD, graphH, state);
  ctx.restore();
  ctx.beginPath(); ctx.roundRect(PAD, graphY, FIELD, graphH, 10);
  ctx.strokeStyle = '#2e3e57'; ctx.stroke();

  section(ctx, 'Next-token probabilities', 'BEFORE TOP-P', barsY - 23);
  const barX = 188, barWidth = WIDTH - barX - 147;
  const spectrum = ctx.createLinearGradient(barX, 0, barX + barWidth, 0);
  spectrum.addColorStop(0, BLUE); spectrum.addColorStop(1, VIOLET);
  state.rows.forEach((row, index) => {
    const y = barsY + index * 28;
    ctx.textAlign = 'left'; ctx.font = '500 13px ' + MONO;
    ctx.fillStyle = row.retained ? '#dbe9fb' : '#8692aa';
    ctx.fillText(row.text.trimStart(), PAD, y + 8, barX - PAD - 16);
    ctx.fillStyle = '#202939'; ctx.fillRect(barX, y, barWidth, 6);
    ctx.fillStyle = row.retained ? spectrum : '#526077';
    ctx.fillRect(barX, y, barWidth * row.probability, 6);
    ctx.fillStyle = row.retained ? '#b1cbef' : '#93a1b9';
    ctx.textAlign = 'right';
    ctx.fillText((row.probability * 100).toFixed(1) + '%', WIDTH - PAD - 48, y + 8);
    if (!row.retained) {
      ctx.fillStyle = '#9ba7b9'; ctx.font = '10px ' + MONO;
      ctx.fillText('CUT', WIDTH - PAD, y + 7);
    }
  });

  ctx.textAlign = 'left'; ctx.fillStyle = '#101624'; ctx.fillRect(0, footerY, WIDTH, 94);
  ctx.fillStyle = '#35445f'; ctx.fillRect(0, footerY, WIDTH, 1);
  ctx.fillStyle = BLUE; ctx.fillRect(PAD, footerY, 48, 3);
  ctx.fillStyle = '#edf4ff'; ctx.font = '600 18px Inter, sans-serif';
  ctx.fillText('BILLY LOOPS \u00b7 HOW LLMS THINK', PAD, footerY + 36);
  ctx.fillStyle = '#c4d1e5'; ctx.textAlign = 'right'; ctx.font = '12px ' + MONO;
  ctx.fillText('billyloops.com \u00b7 @billyloopsdev', WIDTH - PAD, footerY + 36);
  ctx.fillStyle = '#a2c6ff'; ctx.textAlign = 'left';
  const telemetry = ['TEMP ' + state.temperature.toFixed(2), 'TOP-P ' + state.topP.toFixed(2), 'ENTROPY ' + state.entropy.toFixed(2) + ' bits'];
  ctx.fillText(telemetry.join('  \u00b7  '), PAD, footerY + 65);
  return result;
}
