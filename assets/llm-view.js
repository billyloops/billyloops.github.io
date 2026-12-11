import { renderSnapshot } from './llm-export.js';

const COBALT = [96, 165, 250];
const PRISM = [129, 140, 248];
const MONO = '"JetBrains Mono", monospace';
export const HEAD_NAMES = ['Context', 'Grammar', 'Meaning'];

function rgba(rgb, alpha) {
  return 'rgba(' + rgb.join(',') + ',' + alpha + ')';
}

function grid(ctx, width, height) {
  ctx.fillStyle = '#0b101b';
  ctx.fillRect(0, 0, width, height);
  const wash = ctx.createRadialGradient(width * .77, height, 0, width * .77, height, Math.max(width * .72, height));
  wash.addColorStop(0, '#161f38'); wash.addColorStop(1, '#0b101b');
  ctx.fillStyle = wash; ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#8295c132';
  for (let y = 8; y < height; y += 16) {
    for (let x = 8; x < width; x += 16) ctx.fillRect(x, y, 1, 1);
  }
}

function disc(ctx, x, y, radius, color) {
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color; ctx.fill();
}

function arcPoint(arc, t) {
  const u = 1 - t;
  return {
    x: arc.start + (arc.end - arc.start) * (3 * t * t - 2 * t * t * t),
    y: arc.base - 4 * u * t * arc.rise
  };
}

function labels(ctx, width, baseline, nodes, priorities) {
  ctx.font = '11px ' + MONO;
  ctx.textAlign = 'left';
  const occupied = [];
  // Reserve label space for the query and strongest links before fitting other names.
  for (const i of priorities) {
    const node = nodes[i];
    const word = node.piece.replace(/^▁/, '') || '▁';
    const labelWidth = ctx.measureText(word).width;
    const left = Math.max(4, Math.min(width - labelWidth - 4, node.x - labelWidth / 2));
    if (occupied.some(([a, b]) => left < b + 5 && left + labelWidth > a - 5)) continue;
    occupied.push([left, left + labelWidth]);
    ctx.fillStyle = node.focus ? '#e3ecff' : node.strong ? '#bdd8fe' : '#8a98b4';
    ctx.fillText(word, left, baseline + 19);
  }
}

function badge(ctx, arc, width, occupied) {
  const text = Math.round(arc.weight * 100) + '%';
  ctx.font = '500 10px ' + MONO;
  const w = ctx.measureText(text).width + 12;
  // Keep each badge on its own curve. Try several positions on dense sentences.
  for (const t of [.48, .29, .66, .15, .80]) {
    const dot = arcPoint(arc, t);
    const x = Math.max(2, Math.min(width - w - 2, dot.x - w / 2));
    const y = Math.max(2, dot.y - 10);
    if (occupied.some(b => x < b.x + b.w + 3 && x + w > b.x - 3 && y < b.y + 22 && y + 18 > b.y - 3)) continue;
    occupied.push({x, y, w});
    ctx.beginPath(); ctx.roundRect(x, y, w, 18, 5);
    ctx.fillStyle = '#17253c'; ctx.fill();
    ctx.strokeStyle = '#5881b1'; ctx.lineWidth = 1; ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillStyle = '#e0edff'; ctx.fillText(text, x + w / 2, y + 12.5);
    return;
  }
}

// Draw only the selected token's causal prefix. Earlier tokens keep their sequence order.
export function drawAttention(ctx, width, height, state) {
  grid(ctx, width, height);
  const {tokens, focus, weights} = state;
  if (!tokens.length || !tokens[focus]) {
    ctx.font = '13px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#b8c4da';
    ctx.fillText('Type a prompt to see its connections.', width / 2, height / 2);
    return [];
  }

  const pad = width < 350 ? 17 : 25;
  const base = height - 34;
  const nodes = tokens.slice(0, focus + 1).map((token, i) => ({
    x: focus ? pad + (width - pad * 2) * i / focus : width / 2,
    piece: token.piece, focus: i === focus, strong: false
  }));
  const query = nodes[focus].x;
  const arcs = nodes.slice(0, -1).map((node, i) => ({
    i, start: node.x, end: query, base,
    rise: (base - 19) * Math.sqrt((query - node.x) / (width - 2 * pad)),
    weight: weights[i] || 0
  })).sort((a, b) => b.weight - a.weight);
  const strong = arcs.slice(0, width < 370 ? 2 : 3);
  for (const arc of strong) nodes[arc.i].strong = true;

  ctx.lineWidth = 1; ctx.strokeStyle = '#4f62874d';
  ctx.beginPath(); ctx.moveTo(pad / 2, base); ctx.lineTo(width - pad / 2, base); ctx.stroke();
  if (!focus) {
    ctx.font = '12px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#a9b8d1';
    ctx.fillText('The first token has no earlier tokens.', width / 2, height / 2 - 3);
  }

  const color = state.head === 1 ? PRISM : COBALT;
  for (let j = arcs.length - 1; j >= 0; j--) {
    const a = arcs[j], weight = a.weight;
    ctx.beginPath();
    ctx.moveTo(a.start, base);
    ctx.bezierCurveTo(a.start, base - 4 * a.rise / 3, a.end, base - 4 * a.rise / 3, a.end, base);
    ctx.lineWidth = .65 + 5 * weight;
    ctx.strokeStyle = rgba(color, .13 + .85 * weight);
    ctx.shadowBlur = 10 * weight;
    ctx.shadowColor = rgba(color, .1 + .7 * weight);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  for (const node of nodes) {
    disc(ctx, node.x, base, node.strong || node.focus ? 4 : 2, node.focus ? '#d3ceff' : node.strong ? '#acd6ff' : '#7087a9');
  }
  ctx.beginPath(); ctx.arc(query, base, 7, 0, Math.PI * 2);
  ctx.lineWidth = 1.4; ctx.strokeStyle = '#a6aafa'; ctx.stroke();
  const order = [focus, ...arcs.map(a => a.i)];
  labels(ctx, width, base, nodes, order);
  const occupied = [];
  for (const arc of strong) badge(ctx, arc, width, occupied);
  return strong;
}

export class LlmView {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.chart = document.createElement('canvas');
    this.previous = document.createElement('canvas');
    this.width = this.height = 0;
    this.dpr = 0;
    this.cached = null;
  }

  resize() {
    const {width, height} = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    if (!width || !height || (this.width === width && this.height === height && this.dpr === dpr)) return;
    this.width = width; this.height = height; this.dpr = dpr;
    for (const layer of [this.canvas, this.chart, this.previous]) {
      layer.width = Math.max(1, Math.round(width * dpr));
      layer.height = Math.max(1, Math.round(height * dpr));
    }
    this.cached = null;
  }

  setSnapshotState(getState) { this.getState = getState; }

  draw(state, seconds, animate) {
    if (!this.width || this.dpr !== window.devicePixelRatio) this.resize();
    if (!this.width || !this.height) return;
    const {tokens, focus, head, weights} = state;
    const last = this.cached;
    if (!last || tokens !== last.tokens || focus !== last.focus || head !== last.head || weights !== last.weights) {
      if (last && animate) this.previous.getContext('2d').drawImage(this.chart, 0, 0);
      this.transition = last && animate ? seconds : -Infinity;
      const ctx = this.chart.getContext('2d');
      ctx.setTransform(this.chart.width / this.width, 0, 0, this.chart.height / this.height, 0, 0);
      this.strong = drawAttention(ctx, this.width, this.height, state);
      this.cached = {tokens, focus, head, weights};
    }
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.chart, 0, 0);
    if (!animate) { this.transition = -Infinity; return; }
    const fade = Math.max(0, 1 - Math.max(0, seconds - this.transition) / .18);
    if (fade > 0) {
      ctx.globalAlpha = fade; ctx.drawImage(this.previous, 0, 0); ctx.globalAlpha = 1;
    }
    ctx.setTransform(this.canvas.width / this.width, 0, 0, this.canvas.height / this.height, 0, 0);
    for (let i = 0; i < this.strong.length; i++) {
      const arc = this.strong[i], phase = (seconds * .40 + i * .34) % 1;
      const pos = arcPoint(arc, 1 - phase);
      const opacity = (1 - fade) * Math.sin(Math.PI * phase);
      disc(ctx, pos.x, pos.y, 2.8 + 2.5 * arc.weight, rgba(PRISM, opacity * .25));
      disc(ctx, pos.x, pos.y, 1 + 1.5 * arc.weight, rgba([215, 230, 255], opacity * (.3 + .7 * arc.weight)));
    }
  }

  snapshot() {
    return renderSnapshot(this.getState(), drawAttention, HEAD_NAMES);
  }
}
