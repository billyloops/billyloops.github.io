const TAU = Math.PI * 2;
const HOUR = 3600000;
// The feed keeps its original category keys. Industry now uses rose,
// reserving warm orange for high-signal badges and late scans.
const PALETTE = {
  cobalt: '#80aaff', cyan: '#55deff', emerald: '#54eabb',
  violet: '#c292ff', amber: '#ff8bac'
};
export function pulseColor(accent) {
  return PALETTE[accent] || PALETTE.cyan;
}
const MONO = '"JetBrains Mono", monospace';
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

function geometry(width, height) {
  const side = Math.min(width, height);
  const outer = Math.max(1, side * .5 - (side < 250 ? 16 : 23));
  return {cx: width / 2, cy: height / 2, outer, inner: Math.min(outer * .32, 30)};
}

// Leave a little room around the antenna for simultaneous, just-published stories.
// The distance between the zero-hour circle and the 24-hour rim scales linearly with age.
function orbit(age, {inner, outer}) {
  return inner + clamp(age, 0, 24) / 24 * (outer - inner);
}

export function radarNodes(stories, width, height, now = Date.now()) {
  const scope = geometry(width, height);
  return stories.map(story => {
    const published = Date.parse(story.published_at);
    const age = Number.isFinite(published) ? (now - published) / HOUR : (Number(story.age_hours) || 0);
    const distance = orbit(age, scope);
    // Fixed spokes keep neighbors apart and preserve the same location through filtering.
    const angle = (story.rank - 1) * TAU / 5 - Math.PI * .26;
    const radius = (Math.min(width, height) < 250 ? 6 : 7) + 4.5 * clamp((story.impact_score - 60) / 39, 0, 1);
    return {story, distance, angle, radius, color: pulseColor(story.accent),
      x: scope.cx + Math.cos(angle) * distance, y: scope.cy + Math.sin(angle) * distance};
  });
}

function circle(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
}

function segment(ctx, x, y, angle, from, to) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  ctx.moveTo(x + dx * from, y + dy * from);
  ctx.lineTo(x + dx * to, y + dy * to);
}

function drawField(ctx, width, height, scope) {
  const {cx, cy, outer, inner} = scope;
  ctx.clearRect(0, 0, width, height);
  const glass = ctx.createRadialGradient(cx - outer * .15, cy + outer * .12, 0, cx, cy, outer);
  glass.addColorStop(0, '#193479');
  glass.addColorStop(.36, '#112658');
  glass.addColorStop(.76, '#0b1530');
  glass.addColorStop(1, '#101e41');
  ctx.fillStyle = glass;
  circle(ctx, cx, cy, outer);
  ctx.fill();
  ctx.save();
  ctx.clip();
  const step = outer > 130 ? 12 : 9;
  const dots = Math.ceil(outer / step);
  ctx.fillStyle = '#86bfff49';
  for (let i = -dots; i <= dots; i++) {
    for (let j = -dots; j <= dots; j++) ctx.fillRect(cx + i * step, cy + j * step, 1, 1);
  }
  ctx.strokeStyle = '#8bb7ff41';
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 5]);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) segment(ctx, cx, cy, i * TAU / 8, inner, outer);
  ctx.stroke();
  ctx.restore();

  const rim = ctx.createLinearGradient(cx - outer, cy - outer, cx + outer, cy + outer);
  rim.addColorStop(0, '#66e2ff');
  rim.addColorStop(.58, '#4c74ff');
  rim.addColorStop(1, '#c38aff');
  ctx.lineWidth = 1;
  for (const hour of [0, 6, 12, 24]) {
    ctx.strokeStyle = hour === 24 ? rim : hour === 0 ? '#6da3ff99' : '#739df880';
    circle(ctx, cx, cy, orbit(hour, scope));
    ctx.stroke();
  }
  circle(ctx, cx, cy, outer + 6);
  ctx.strokeStyle = '#6c94ee5e';
  ctx.stroke();
  for (let i = 0; i < 72; i++) {
    const major = i % 6 === 0;
    ctx.strokeStyle = major ? '#91bcffda' : '#6490f07d';
    ctx.beginPath();
    segment(ctx, cx, cy, i * TAU / 72, outer + 2, outer + (major ? 9 : 5));
    ctx.stroke();
  }
  ctx.font = (outer < 110 ? '9px ' : '10px ') + MONO;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const hours = outer - inner < 48 ? [12, 24] : [6, 12, 24];
  for (const hour of hours) {
    const y = cy - orbit(hour, scope);
    ctx.fillStyle = '#101d39';
    ctx.fillRect(cx - 12, y - 5, 24, 10);
    ctx.fillStyle = '#d5e8ff';
    ctx.fillText(hour + 'h', cx, y);
  }
  ctx.beginPath();
  for (let i = 0; i < 4; i++) segment(ctx, cx, cy, i * TAU / 4, 3, 7);
  ctx.strokeStyle = '#88cbff';
  ctx.stroke();
  circle(ctx, cx, cy, 1.6);
  ctx.fillStyle = '#e7ffff';
  ctx.fill();
}

function drawSweep(ctx, scope, angle) {
  const {cx, cy, outer} = scope;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  const trail = .92;
  const glow = ctx.createConicGradient(-trail, 0, 0);
  glow.addColorStop(0, '#2453ed00');
  glow.addColorStop(trail / TAU * .68, '#2453ed5e');
  glow.addColorStop(trail / TAU, '#55deff80');
  glow.addColorStop(1, '#55deff00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, outer - 1, -trail, 0);
  ctx.closePath();
  ctx.fill();
  const line = ctx.createLinearGradient(0, 0, outer, 0);
  line.addColorStop(0, '#80aaff42');
  line.addColorStop(.7, '#55deffbd');
  line.addColorStop(1, '#efffff');
  ctx.strokeStyle = line;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(outer - 1, 0);
  ctx.stroke();
  ctx.restore();
}

function drawNode(ctx, node, active, sweep, moving, briefingProgress) {
  const {x, y, radius: r, color} = node;
  const behind = (sweep - node.angle + TAU * 2) % TAU;
  const echo = moving ? Math.max(0, 1 - behind / .55) : 0;
  const haloRadius = r * (active ? 4 : 3.1) + echo * 6;
  const halo = ctx.createRadialGradient(x, y, r * .3, x, y, haloRadius);
  halo.addColorStop(0, color + 'b3');
  halo.addColorStop(.52, color + (active ? '59' : '30'));
  halo.addColorStop(1, color + '00');
  ctx.fillStyle = halo;
  ctx.fillRect(x - haloRadius, y - haloRadius, haloRadius * 2, haloRadius * 2);
  // Echoes radiate out from a story as the sweep passes. The story's
  // position and radius always encode age and score, even when selected.
  if (echo > 0) {
    ctx.save();
    circle(ctx, x, y, r + 4 + (1 - echo) * r * 1.55);
    ctx.globalAlpha = echo * .85;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }
  if (active) {
    circle(ctx, x, y, r + 4);
    ctx.strokeStyle = color + '88';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.strokeStyle = '#f0f6ff';
    ctx.lineWidth = 1.5;
    for (let n = 0; n < 4; n++) {
      const a = n * TAU / 4;
      ctx.beginPath();
      ctx.arc(x, y, r + 7, a - .31, a + .31);
      ctx.stroke();
    }
    if (briefingProgress > 0) {
      ctx.beginPath();
      ctx.arc(x, y, r + 10.5, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(briefingProgress, 0, 1));
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
  }
  if (node.story.is_buzz) {
    ctx.save();
    ctx.setLineDash([3, 3]);
    circle(ctx, x, y, r + 3.2);
    ctx.strokeStyle = '#ffb379d8';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }
  circle(ctx, x, y, r);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = active ? '#f2f9ff' : '#dcebf7a0';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#071023';
  ctx.font = '600 ' + (r < 8 ? 9 : 11) + 'px ' + MONO;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(String(node.story.rank), x, y + .4);
}

export function initRadar(canvas, {onSelect, onTap, motionAllowed, isCovered}) {
  const ctx = canvas.getContext('2d');
  const field = document.createElement('canvas');
  let stories = [], activeRank, nodes = [], scope, width = 0, height = 0, scale = 0;
  let frame = 0, seen = false, sweep = -1.8, bearing = 0, lastFrame = 0;
  let active = false, destroyed = false, needsMeasure = true;
  let briefingPlaying = false, briefingProgress = 0;

  function measure(fallbackSize = 0) {
    const bounds = canvas.getBoundingClientRect();
    const w = bounds.width || fallbackSize;
    const h = bounds.height || fallbackSize;
    const ratio = window.devicePixelRatio || 1;
    if (!w || !h) return;
    needsMeasure = false;
    if (width === w && height === h && scale === ratio) return;
    width = w; height = h; scale = ratio;
    field.width = canvas.width = Math.round(width * scale);
    field.height = canvas.height = Math.round(height * scale);
    scope = geometry(width, height);
    const layer = field.getContext('2d');
    layer.setTransform(field.width / width, 0, 0, field.height / height, 0, 0);
    drawField(layer, width, height, scope);
    nodes = radarNodes(stories, width, height);
  }

  function renderFrame(now, allowSchedule = true) {
    if (!ctx || destroyed) return;
    if (needsMeasure || !scope || scale !== window.devicePixelRatio) measure(allowSchedule ? 0 : 280);
    if (!scope) return;
    const moving = allowSchedule && motionAllowed() && nodes.length > 0;
    const dt = moving && lastFrame ? clamp((now - lastFrame) / 1000, 0, .10) : 0;
    lastFrame = moving ? now : 0;
    sweep = (sweep + dt * (briefingPlaying ? .95 : .54)) % TAU;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(field, 0, 0);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    if (nodes.length) drawSweep(ctx, scope, sweep);
    const selected = nodes.find(n => n.story.rank === activeRank);
    if (selected) {
      const delta = Math.atan2(Math.sin(selected.angle - bearing), Math.cos(selected.angle - bearing));
      bearing = moving && dt ? bearing + delta * (1 - Math.exp(-dt * 13)) : selected.angle;
      ctx.beginPath();
      segment(ctx, scope.cx, scope.cy, bearing, 8, Math.max(8, selected.distance - selected.radius - 8));
      ctx.setLineDash([2, 4]);
      ctx.strokeStyle = selected.color + '99';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.setLineDash([]);
      if (briefingPlaying && briefingProgress > 0) {
        ctx.beginPath();
        ctx.arc(scope.cx, scope.cy, scope.outer + 6, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(briefingProgress, 0, 1));
        ctx.strokeStyle = selected.color;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    for (const node of nodes) {
      drawNode(ctx, node, node === selected, sweep, moving, briefingPlaying ? briefingProgress : 0);
    }
    if (moving && active) frame = requestAnimationFrame(paint);
  }

  function paint(now) {
    frame = 0;
    if (!active || destroyed) return;
    renderFrame(now, true);
  }

  function updateMotion() {
    active = seen && !document.hidden && !isCovered() && !destroyed;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    lastFrame = 0;
    if (active) paint(performance.now());
  }

  const visibility = new IntersectionObserver(entries => {
    seen = entries[entries.length - 1].isIntersecting;
    updateMotion();
  });
  const resize = new ResizeObserver(() => {
    needsMeasure = true;
    if (active && !frame) paint(performance.now());
  });

  function hit(event) {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left, y = event.clientY - rect.top;
    let closest = null, best = Infinity;
    for (const node of nodes) {
      const distance = Math.hypot(x - node.x, y - node.y);
      if (distance < Math.max(node.radius + 6, 22) && distance < best) { closest = node; best = distance; }
    }
    return closest;
  }
  function point(event) {
    if (!active || (event.type === 'pointermove' && event.pointerType === 'touch')) return;
    const node = hit(event);
    canvas.style.cursor = node ? 'pointer' : '';
    if (node && event.type === 'click') onTap?.(node.story.rank);
    if (node && node.story.rank !== activeRank) onSelect(node.story.rank, event.type === 'click');
  }

  visibility.observe(canvas);
  resize.observe(canvas);
  document.addEventListener('visibilitychange', updateMotion);
  canvas.addEventListener('pointermove', point);
  canvas.addEventListener('click', point);
  return {
    update(nextStories, selectedRank) {
      stories = nextStories;
      activeRank = selectedRank;
      if (width && height) nodes = radarNodes(stories, width, height);
      if (active && !frame) paint(performance.now());
    },
    setBriefing(progress, playing) {
      briefingProgress = clamp(Number(progress) || 0, 0, 1);
      briefingPlaying = Boolean(playing);
      if (active && !frame) paint(performance.now());
    },
    ensurePainted() {
      if (!canvas.width || !nodes.length) {
        measure(280);
        renderFrame(performance.now(), false);
      }
      return canvas;
    },
    updateMotion,
    destroy() {
      destroyed = true;
      updateMotion();
      resize.disconnect();
      visibility.disconnect();
      document.removeEventListener('visibilitychange', updateMotion);
      canvas.removeEventListener('pointermove', point);
      canvas.removeEventListener('click', point);
    }
  };
}
