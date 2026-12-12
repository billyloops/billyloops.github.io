import { renderSnapshot } from './llm-export.js?v=paired1';

const MONO = '"JetBrains Mono", monospace';
export const HEAD_NAMES = ['Context', 'Grammar', 'Meaning', 'RGB Prism'];
export const HEAD_RGB = [
  [128, 170, 255],   // H1 Context — Cobalt (#80AAFF)
  [194, 146, 255],  // H2 Grammar — Ultraviolet (#C292FF)
  [84, 234, 187]    // H3 Meaning — Emerald (#54EABB)
];
const HEAD_SHORT = ['C', 'G', 'M'];

function rgba(rgb, alpha) {
  return 'rgba(' + rgb.join(',') + ',' + alpha.toFixed(3) + ')';
}

function grid(ctx, width, height, head) {
  ctx.fillStyle = '#090c12';
  ctx.fillRect(0, 0, width, height);
  const tint = head === 3 ? 'rgba(128, 170, 255, 0.10)'
    : rgba(HEAD_RGB[head] || HEAD_RGB[0], 0.095);
  const wash = ctx.createRadialGradient(width * .74, height, 0, width * .74, height, Math.max(width * .74, height));
  wash.addColorStop(0, tint);
  wash.addColorStop(1, 'rgba(9, 12, 18, 0)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = 'rgba(138, 156, 186, 0.16)';
  for (let y = 8; y < height; y += 16) {
    for (let x = 8; x < width; x += 16) ctx.fillRect(x, y, 1, 1);
  }
}

function disc(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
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
  for (const i of priorities) {
    const node = nodes[i];
    if (!node) continue;
    const word = node.piece.replace(/^▁/, '') || '▁';
    const labelWidth = ctx.measureText(word).width;
    const left = Math.max(4, Math.min(width - labelWidth - 4, node.x - labelWidth / 2));
    if (occupied.some(([a, b]) => left < b + 5 && left + labelWidth > a - 5)) continue;
    occupied.push([left, left + labelWidth]);
    ctx.fillStyle = node.focus ? '#f2f7ff' : node.strong ? '#cde2ff' : node.masked ? '#59667a' : '#8d9bb2';
    ctx.fillText(word, left, baseline + 19);
  }
}

function badge(ctx, arc, width, occupied, prism) {
  const pct = Math.round(arc.weight * 100) + '%';
  const text = prism ? HEAD_SHORT[arc.head] + ' ' + pct : pct;
  ctx.font = '500 10px ' + MONO;
  const w = ctx.measureText(text).width + 12;
  const rgb = arc.rgb || HEAD_RGB[0];
  for (const t of [.48, .31, .65, .18, .79]) {
    const dot = arcPoint(arc, t);
    const x = Math.max(3, Math.min(width - w - 3, dot.x - w / 2));
    const y = Math.max(prism ? 24 : 3, dot.y - 9);
    if (occupied.some(b => x < b.x + b.w + 3 && x + w > b.x - 3 && y < b.y + b.h + 3 && y + 18 > b.y - 3)) continue;
    occupied.push({x, y, w, h: 18});
    ctx.beginPath();
    ctx.roundRect(x, y, w, 18, 5);
    ctx.fillStyle = '#101723f0';
    ctx.fill();
    ctx.strokeStyle = rgba(rgb, 0.68);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ebf4ff';
    ctx.fillText(text, x + w / 2, y + 12.5);
    return;
  }
}

function drawPrismLegend(ctx, width, occupied) {
  if (width < 250) return;
  const items = [
    ['Context', HEAD_RGB[0]],
    ['Grammar', HEAD_RGB[1]],
    ['Meaning', HEAD_RGB[2]]
  ];
  ctx.font = '500 10px ' + MONO;
  ctx.textAlign = 'left';
  let x = 10;
  const y = 14;
  for (const [name, rgb] of items) {
    disc(ctx, x + 3, y - 3.2, 3.2, rgba(rgb, 0.95));
    ctx.fillStyle = '#c8d5e8';
    ctx.fillText(name, x + 10, y);
    x += 18 + ctx.measureText(name).width;
  }
  occupied.push({x: 6, y: 2, w: x, h: 18});
}

// Plot full prompt timeline along baseline so every token is directly clickable,
// while causal attention arcs connect strictly from the focused query token backward.
export function drawAttention(ctx, width, height, state) {
  const head = Number.isInteger(state.head) ? state.head : 0;
  const prism = head === 3;
  grid(ctx, width, height, head);
  const {tokens, focus, weights} = state;
  if (!tokens.length || !tokens[focus]) {
    ctx.font = '13px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#b8c4da';
    ctx.fillText('Type a prompt to see its connections.', width / 2, height / 2);
    const empty = [];
    empty.nodes = [];
    empty.base = height - 34;
    return empty;
  }

  const pad = width < 350 ? 17 : 25;
  const base = height - 34;
  const span = Math.max(1, width - pad * 2);
  const count = tokens.length;
  const nodes = tokens.map((token, i) => ({
    index: i,
    x: count > 1 ? pad + span * i / (count - 1) : width / 2,
    piece: token.piece,
    focus: i === focus,
    masked: i > focus,
    strong: false,
    rgb: null
  }));
  const query = nodes[focus].x;
  const topHeadroom = prism ? 30 : 20;
  const maxRise = Math.max(28, base - topHeadroom);

  // Causal prefix baseline (solid) vs future masked tokens (dashed)
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(95, 118, 158, 0.36)';
  ctx.beginPath();
  ctx.moveTo(pad / 2, base);
  ctx.lineTo(Math.max(pad / 2, query), base);
  ctx.stroke();
  if (focus < count - 1) {
    ctx.save();
    ctx.setLineDash([2, 4]);
    ctx.strokeStyle = 'rgba(95, 118, 158, 0.18)';
    ctx.beginPath();
    ctx.moveTo(query, base);
    ctx.lineTo(width - pad / 2, base);
    ctx.stroke();
    ctx.restore();
  }

  if (!focus) {
    ctx.font = '12px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#a9b8d1';
    ctx.fillText('First token — tap a later word on the line to trace causal links.', width / 2, height / 2 - 2);
  }

  const allArcs = [];
  const strong = [];
  if (prism && focus > 0) {
    const multi = Array.isArray(state.multiWeights) && state.multiWeights.length === 3
      ? state.multiWeights
      : [weights, weights, weights];
    const scales = [0.85, 0.99, 1.13];
    const perHeadCap = width < 400 ? 1 : 2;
    for (let h = 0; h < 3; h++) {
      const hw = multi[h] || [];
      const rgb = HEAD_RGB[h];
      const headArcs = [];
      for (let i = 0; i < focus; i++) {
        const w = hw[i] || 0;
        if (w < 0.025) continue;
        const distRatio = Math.max(0.06, (query - nodes[i].x) / span);
        const rise = Math.min(maxRise, maxRise * Math.pow(distRatio, 0.42) * scales[h]);
        headArcs.push({i, head: h, rgb, start: nodes[i].x, end: query, base, rise, weight: w});
      }
      headArcs.sort((a, b) => b.weight - a.weight);
      allArcs.push(...headArcs);
      for (const arc of headArcs.slice(0, perHeadCap)) {
        if (arc.weight >= 0.07) {
          strong.push(arc);
          nodes[arc.i].strong = true;
          if (!nodes[arc.i].rgb) nodes[arc.i].rgb = rgb;
        }
      }
    }
    allArcs.sort((a, b) => a.weight - b.weight);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const a of allArcs) {
      ctx.beginPath();
      ctx.moveTo(a.start, base);
      ctx.bezierCurveTo(a.start, base - 4 * a.rise / 3, a.end, base - 4 * a.rise / 3, a.end, base);
      if (a.weight > 0.14) {
        ctx.lineWidth = 3.2 + 7.5 * a.weight;
        ctx.strokeStyle = rgba(a.rgb, .05 + .14 * a.weight);
        ctx.stroke();
      }
      ctx.lineWidth = .7 + 4.2 * a.weight;
      ctx.strokeStyle = rgba(a.rgb, .14 + .80 * a.weight);
      ctx.stroke();
    }
    ctx.restore();
    strong.sort((a, b) => b.weight - a.weight);
  } else if (focus > 0) {
    const rgb = HEAD_RGB[head] || HEAD_RGB[0];
    const arcs = nodes.slice(0, focus).map((node, i) => {
      const distRatio = Math.max(0.06, (query - node.x) / span);
      return {
        i,
        head,
        rgb,
        start: node.x,
        end: query,
        base,
        rise: Math.min(maxRise, maxRise * Math.pow(distRatio, 0.42)),
        weight: weights[i] || 0
      };
    }).sort((a, b) => b.weight - a.weight);
    const top = arcs.slice(0, width < 370 ? 2 : 3).filter(a => a.weight > 0);
    for (const arc of top) {
      nodes[arc.i].strong = true;
      nodes[arc.i].rgb = rgb;
      strong.push(arc);
    }
    for (let j = arcs.length - 1; j >= 0; j--) {
      const a = arcs[j], weight = a.weight;
      ctx.beginPath();
      ctx.moveTo(a.start, base);
      ctx.bezierCurveTo(a.start, base - 4 * a.rise / 3, a.end, base - 4 * a.rise / 3, a.end, base);
      if (weight > 0.14) {
        ctx.lineWidth = 3.4 + 8 * weight;
        ctx.strokeStyle = rgba(rgb, .05 + .16 * weight);
        ctx.stroke();
      }
      ctx.lineWidth = .65 + 4.8 * weight;
      ctx.strokeStyle = rgba(rgb, .14 + .84 * weight);
      ctx.stroke();
    }
  }

  const activeRgb = prism ? [220, 234, 255] : (HEAD_RGB[head] || HEAD_RGB[0]);
  for (const node of nodes) {
    const fill = node.focus
      ? '#eef5ff'
      : node.strong
        ? rgba(node.rgb || activeRgb, 0.95)
        : node.masked
          ? '#3f4b5e'
          : '#7186a6';
    disc(ctx, node.x, base, node.focus ? 4.4 : node.strong ? 3.8 : node.masked ? 1.8 : 2.3, fill);
  }
  ctx.beginPath();
  ctx.arc(query, base, 7.2, 0, Math.PI * 2);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = prism ? '#d8e6ff' : rgba(activeRgb, 0.92);
  ctx.stroke();

  const strongIdx = [...new Set(strong.map(a => a.i))];
  const prefixIdx = [];
  for (let i = focus - 1; i >= 0; i--) if (!strongIdx.includes(i)) prefixIdx.push(i);
  const futureIdx = [];
  for (let i = focus + 1; i < count; i++) futureIdx.push(i);
  labels(ctx, width, base, nodes, [focus, ...strongIdx, ...prefixIdx, ...futureIdx]);

  const occupied = [];
  if (prism) drawPrismLegend(ctx, width, occupied);
  for (const arc of strong.slice(0, prism ? (width < 420 ? 3 : 4) : 3)) {
    badge(ctx, arc, width, occupied, prism);
  }
  strong.nodes = nodes;
  strong.base = base;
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
    this.nodes = [];
    this.base = 0;
  }

  resize() {
    const {width, height} = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    if (!width || !height || (this.width === width && this.height === height && this.dpr === dpr)) return;
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    for (const layer of [this.canvas, this.chart, this.previous]) {
      layer.width = Math.max(1, Math.round(width * dpr));
      layer.height = Math.max(1, Math.round(height * dpr));
    }
    this.cached = null;
  }

  setSnapshotState(getState) {
    this.getState = getState;
  }

  nodeAt(clientX, clientY) {
    if (!this.nodes.length || !this.width || !this.height) return -1;
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (y < this.base - 24 || y > this.height) return -1;
    const maxDist = Math.max(18, Math.min(34, this.width / Math.max(4, this.nodes.length)));
    let best = -1, bestDist = maxDist;
    for (const node of this.nodes) {
      const dx = Math.abs(x - node.x);
      if (dx <= bestDist) {
        bestDist = dx;
        best = node.index;
      }
    }
    return best;
  }

  draw(state, seconds, animate) {
    if (!this.width || this.dpr !== window.devicePixelRatio) this.resize();
    if (!this.width || !this.height) return;
    const {tokens, focus, head, weights, multiWeights} = state;
    const last = this.cached;
    if (!last || tokens !== last.tokens || focus !== last.focus || head !== last.head ||
        weights !== last.weights || multiWeights !== last.multiWeights) {
      if (last && animate) this.previous.getContext('2d').drawImage(this.chart, 0, 0);
      this.transition = last && animate ? seconds : -Infinity;
      const ctx = this.chart.getContext('2d');
      ctx.setTransform(this.chart.width / this.width, 0, 0, this.chart.height / this.height, 0, 0);
      this.strong = drawAttention(ctx, this.width, this.height, state);
      this.nodes = this.strong.nodes || [];
      this.base = this.strong.base || (this.height - 34);
      this.cached = {tokens, focus, head, weights, multiWeights};
    }
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.chart, 0, 0);
    if (!animate) {
      this.transition = -Infinity;
      return;
    }
    const fade = Math.max(0, 1 - Math.max(0, seconds - this.transition) / .18);
    if (fade > 0) {
      ctx.globalAlpha = fade;
      ctx.drawImage(this.previous, 0, 0);
      ctx.globalAlpha = 1;
    }
    ctx.setTransform(this.canvas.width / this.width, 0, 0, this.canvas.height / this.height, 0, 0);
    for (let i = 0; i < this.strong.length; i++) {
      const arc = this.strong[i];
      const rgb = arc.rgb || HEAD_RGB[0];
      const phase = (seconds * .42 + i * .27) % 1;
      const pos = arcPoint(arc, 1 - phase);
      const opacity = (1 - fade) * Math.sin(Math.PI * phase);
      disc(ctx, pos.x, pos.y, 2.8 + 2.4 * arc.weight, rgba(rgb, opacity * .30));
      disc(ctx, pos.x, pos.y, 1.1 + 1.4 * arc.weight, rgba([232, 243, 255], opacity * (.34 + .66 * arc.weight)));
    }
  }

  snapshot() {
    return renderSnapshot(this.getState(), drawAttention, HEAD_NAMES);
  }
}
