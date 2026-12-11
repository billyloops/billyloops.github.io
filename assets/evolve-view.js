import { HIDDEN, HIDDEN_STRIDE, INPUTS, OUTPUTS, OUTPUT_START, OUTPUT_STRIDE } from './evolve-nn.js';
import { HEIGHT, PYLON_RADIUS, WIDTH } from './evolve-track.js';

function closedPath(points) {
  const path = new Path2D();
  path.moveTo(points[0].x, points[0].y);
  for (const p of points.slice(1)) path.lineTo(p.x, p.y);
  path.closePath();
  return path;
}

function dot(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fill();
}

function roverSprite(density, leader) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = Math.ceil(40 * density);
  const ctx = tile.getContext('2d'), k = tile.width / 40;
  ctx.setTransform(k, 0, 0, k, tile.width / 2, tile.height / 2);
  if (leader) {
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
    glow.addColorStop(0, '#f59e0b85');
    glow.addColorStop(1, '#f59e0b00');
    ctx.fillStyle = glow;
    ctx.fillRect(-20, -20, 40, 40);
  }
  ctx.fillStyle = leader ? '#cead70' : '#65717a';
  for (const x of [-6, 2]) {
    ctx.fillRect(x, -5.2, 3.8, 2.2);
    ctx.fillRect(x, 3, 3.8, 2.2);
  }
  ctx.beginPath();
  ctx.moveTo(-6.8, -3.5); ctx.lineTo(3.7, -3.5); ctx.lineTo(7.7, -1.8);
  ctx.lineTo(7.7, 1.8); ctx.lineTo(3.7, 3.5); ctx.lineTo(-6.8, 3.5); ctx.closePath();
  ctx.fillStyle = leader ? '#f59e0b' : '#46505b';
  ctx.fill();
  ctx.strokeStyle = leader ? '#ffe2a0' : '#899097';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.fillStyle = leader ? '#925918' : '#282e35';
  ctx.fillRect(-4.5, -1.8, 5, 3.6);
  ctx.fillStyle = leader ? '#fff2c8' : '#b79c6e';
  ctx.fillRect(3.4, -1.9, 2.6, 3.8);
  return tile;
}

export class EvolveView {
  constructor(canvas, network) {
    this.canvas = canvas;
    this.network = network;
    this.ctx = canvas.getContext('2d');
    this.net = network.getContext('2d');
    this.terrain = document.createElement('canvas');
    this.terrain.className = 'evolve-terrain';
    this.terrain.setAttribute('aria-hidden', 'true');
    canvas.before(this.terrain);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect(), net = this.network.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    if (!rect.width || !rect.height || !net.width || !net.height) return;
    if (this.width === rect.width && this.height === rect.height && this.dpr === dpr &&
        this.netWidth === net.width && this.netHeight === net.height) return;
    this.width = rect.width;
    this.height = rect.height;
    this.dpr = dpr;
    this.netWidth = net.width;
    this.netHeight = net.height;
    const flat = Math.min(rect.width / WIDTH, rect.height / HEIGHT);
    const tall = Math.min(rect.width / HEIGHT, rect.height / WIDTH);
    this.rotated = tall > flat * 1.12;
    this.scale = (this.rotated ? tall : flat) * 0.97;
    this.left = (rect.width - (this.rotated ? HEIGHT : WIDTH) * this.scale) / 2;
    this.top = (rect.height - (this.rotated ? WIDTH : HEIGHT) * this.scale) / 2;
    for (const c of [this.canvas, this.terrain]) {
      c.width = Math.round(rect.width * dpr);
      c.height = Math.round(rect.height * dpr);
    }
    this.network.width = Math.round(net.width * dpr);
    this.network.height = Math.round(net.height * dpr);
    this.bodyScale = Math.max(1, 0.73 / this.scale);
    const density = dpr * this.scale * this.bodyScale;
    this.gold = roverSprite(density, true);
    this.ghost = roverSprite(density, false);
    this.lastCircuit = null;
  }

  transform(ctx) {
    const k = this.scale * this.dpr;
    if (this.rotated) ctx.setTransform(0, k, -k, 0, (this.left + HEIGHT * this.scale) * this.dpr, this.top * this.dpr);
    else ctx.setTransform(k, 0, 0, k, this.left * this.dpr, this.top * this.dpr);
  }

  point(event) {
    const rect = this.canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left - this.left) / this.scale;
    const y = (event.clientY - rect.top - this.top) / this.scale;
    return this.rotated ? {x: y, y: HEIGHT - x} : {x, y};
  }

  drawTerrain(track) {
    const ctx = this.terrain.getContext('2d');
    ctx.resetTransform();
    ctx.clearRect(0, 0, this.terrain.width, this.terrain.height);
    this.transform(ctx);
    const ribbon = closedPath(track.outer);
    ribbon.addPath(closedPath(track.inner));
    const asphalt = ctx.createLinearGradient(160, 40, 395, 328);
    asphalt.addColorStop(0, '#35303e');
    asphalt.addColorStop(0.6, '#252632');
    asphalt.addColorStop(1, '#2d2737');
    ctx.fillStyle = asphalt;
    ctx.fill(ribbon, 'evenodd');
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#07080b'; ctx.lineWidth = 5; ctx.stroke(ribbon);
    ctx.strokeStyle = '#87769b'; ctx.lineWidth = 1.25; ctx.stroke(ribbon);
    for (let i = 0; i < track.gates.length; i++) {
      const gate = track.gates[i], width = track.halfWidth - 2;
      ctx.save();
      ctx.translate(gate.x, gate.y);
      ctx.rotate(gate.heading);
      if (i === 0) {
        const size = width / 6;
        for (let row = 0; row < 12; row++) {
          for (let col = 0; col < 2; col++) {
            ctx.fillStyle = (row + col) % 2 ? '#bdb2cd' : '#30303a';
            ctx.fillRect(col * size - size, -width + row * size, size, size);
          }
        }
      } else {
        ctx.fillStyle = '#b29ac8';
        ctx.fillRect(-0.85, -width, 1.7, 4);
        ctx.fillRect(-0.85, width - 4, 1.7, 4);
        ctx.strokeStyle = '#c8b4e436'; ctx.lineWidth = 0.7;
        ctx.beginPath(); ctx.moveTo(0, -width + 6); ctx.lineTo(0, width - 6); ctx.stroke();
        if (i % 6 === 0) {
          ctx.strokeStyle = '#c0aed368'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(-4, -4); ctx.lineTo(2, 0); ctx.lineTo(-4, 4); ctx.stroke();
        }
      }
      ctx.restore();
    }
    for (const p of track.pylons) {
      ctx.fillStyle = '#08090b'; dot(ctx, p.x, p.y, PYLON_RADIUS + 1.3);
      ctx.fillStyle = '#b77a26'; dot(ctx, p.x, p.y, PYLON_RADIUS);
      ctx.fillStyle = '#34291b'; dot(ctx, p.x, p.y, PYLON_RADIUS - 1.6);
      ctx.fillStyle = '#fbbf24'; dot(ctx, p.x, p.y, 2.5);
    }
    this.lastCircuit = track;
    this.revision = track.revision;
  }

  drawNetwork(rover) {
    const ctx = this.net, w = this.netWidth, h = this.netHeight;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const left = 7, middle = w * 0.51, right = w - 7;
    const y = (i, count) => 4 + (h - 8) * (i + 0.5) / count;
    function wire(x1, y1, x2, y2, weight, activation) {
      const strength = Math.min(1, Math.abs(weight * activation));
      ctx.globalAlpha = 0.19 + strength * 0.76;
      ctx.strokeStyle = weight >= 0 ? '#f5a62e' : '#70889d';
      ctx.lineWidth = 0.65 + strength * 1.15;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    for (let n = 0; n < HIDDEN; n++) {
      for (let i = 0; i < INPUTS; i++) {
        wire(left, y(i, INPUTS), middle, y(n, HIDDEN), rover.genes[n * HIDDEN_STRIDE + i], 2 * rover.inputs[i] - 1);
      }
      for (let o = 0; o < OUTPUTS; o++) {
        wire(middle, y(n, HIDDEN), right, y(o, OUTPUTS), rover.genes[OUTPUT_START + o * OUTPUT_STRIDE + n], rover.hidden[n]);
      }
    }
    for (const [x, values] of [[left, rover.inputs], [middle, rover.hidden], [right, rover.outputs]]) {
      values.forEach((v, i) => {
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#15171b'; dot(ctx, x, y(i, values.length), 3.8);
        ctx.globalAlpha = 0.40 + 0.60 * Math.min(1, Math.abs(v));
        ctx.fillStyle = v < 0 ? '#92a8bc' : '#ffca67';
        dot(ctx, x, y(i, values.length), 2.4 + Math.min(1, Math.abs(v)));
      });
    }
    ctx.globalAlpha = 1;
  }

  drawCheckpointCount(ctx, track, rover) {
    // Keep the infield readout upright when the circuit turns to fit a phone.
    const centerY = track.name === 'Loop' ? 180 : 162;
    const x = this.left + (this.rotated ? HEIGHT - centerY : WIDTH / 2) * this.scale;
    const y = this.top + (this.rotated ? WIDTH / 2 : centerY) * this.scale;
    const size = Math.max(11, Math.min(24, 18 * this.scale));
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#afa8bf';
    ctx.font = Math.max(7, Math.min(10, size * 0.53)) + 'px "JetBrains Mono", monospace';
    ctx.fillText('CHECKPOINT', x, y - size * 0.42);
    ctx.fillStyle = '#e0d1f2';
    ctx.font = '500 ' + size + 'px "JetBrains Mono", monospace';
    const count = track.gates.length;
    ctx.fillText(String(rover.checkpoints % count).padStart(2, '0') + ' / ' + count, x, y + size * 0.76);
    ctx.restore();
  }

  body(ctx, rover, tile) {
    ctx.save();
    ctx.translate(rover.x, rover.y);
    ctx.rotate(rover.heading);
    const side = 40 * this.bodyScale;
    ctx.drawImage(tile, -side / 2, -side / 2, side, side);
    ctx.restore();
  }

  draw(world, cursor) {
    if (!this.scale) return;
    const track = world.circuit, leader = world.leader, ctx = this.ctx;
    if (track !== this.lastCircuit || track.revision !== this.revision) this.drawTerrain(track);
    ctx.resetTransform();
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.transform(ctx);
    const next = track.gates[(leader.checkpoints + 1) % track.gates.length];
    ctx.fillStyle = '#fbbf24';
    for (const side of [-1, 1]) {
      dot(ctx, next.x - next.ty * side * (track.halfWidth - 2), next.y + next.tx * side * (track.halfWidth - 2), 2.4);
    }
    for (const rover of world.rovers) {
      if (rover === leader) continue;
      ctx.globalAlpha = rover.alive ? 0.78 : 0.26;
      this.body(ctx, rover, this.ghost);
    }
    ctx.globalAlpha = 1;
    this.drawCheckpointCount(ctx, track, leader);
    ctx.beginPath();
    for (let i = 0; i < INPUTS; i++) {
      ctx.moveTo(leader.sensorX, leader.sensorY);
      ctx.lineTo(leader.hitX[i], leader.hitY[i]);
    }
    ctx.strokeStyle = '#ba86ff28';
    ctx.lineWidth = Math.max(3.6, 2.4 / this.scale);
    ctx.stroke();
    ctx.strokeStyle = '#c7a4ffcf';
    ctx.lineWidth = Math.max(0.95, 0.8 / this.scale);
    ctx.stroke();
    for (let i = 0; i < INPUTS; i++) {
      const radius = Math.max(1.65, 1.15 / this.scale);
      ctx.fillStyle = leader.inputs[i] < 0.9999 ? '#efddff' : '#9a83ae';
      dot(ctx, leader.hitX[i], leader.hitY[i], radius);
    }
    this.body(ctx, leader, this.gold);
    if (cursor) {
      ctx.strokeStyle = '#f7d9a0'; ctx.lineWidth = 1.3 / this.scale; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.arc(cursor.x, cursor.y, PYLON_RADIUS + 2, 0, 2 * Math.PI); ctx.stroke();
      ctx.setLineDash([]);
    }
    this.drawNetwork(leader);
  }
}
