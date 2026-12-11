import { copyText } from './clipboard.js';

const id = name => document.getElementById(name);
const modes = {
  arm: { title: 'ROBOTIC ARM LAB', stats: [['CLAW ', 'labClaw'], ['', 'labReach'], ['TIP ', 'labTip']] },
  swarm: { title: 'SWARM PLAYGROUND', stats: [['AGENTS ', 'swarmAgents'], ['NEAR GOAL ', 'swarmNear'], ['WALLS ', 'swarmWallCount']] },
  evolve: { title: 'LIDAR EVOLUTION LAB', stats: [['GEN #', 'evolveGen'], ['ALIVE ', 'evolveAlive'], ['BEST LAPS / GATES ', 'evolveBest']] },
  slam: { title: 'LIDAR SLAM LAB', stats: [['MAPPED ', 'slamMapped'], ['FRONTIERS ', 'slamFrontiers'], ['PATH STEPS ', 'slamPathSteps']] }
};
let lab, clearStatus;

function announce(text) {
  clearTimeout(clearStatus);
  const status = id('labToolStatus');
  status.textContent = text;
  clearStatus = setTimeout(() => { status.textContent = ''; }, 3200);
}

export async function copyViewLink() {
  const signalOpen = id('statusToggle').getAttribute('aria-expanded') === 'true';
  const pulseVisible = document.getElementById('pulse').getBoundingClientRect().top <= innerHeight / 2;
  const hash = lab.isOpen ? (lab.hash || '#lab=' + lab.mode) : signalOpen ? '#signal' : pulseVisible || location.hash === '#pulse' ? '#pulse' : '';
  const container = id('cmdPalette').open ? id('cmdPalette') : lab.isOpen ? id('ikLab') : document.body;
  const ok = await copyText('https://billyloops.com/' + hash, container);
  if (lab.isOpen && !id('cmdPalette').open) announce(ok ? 'Link copied' : 'Copy unavailable. Use the address bar.');
  return ok;
}

function background(ctx, width, height, mode, style) {
  const glow = ctx.createRadialGradient(width * .5, height * .7, 0, width * .5, height * .7, Math.max(width, height) * .68);
  glow.addColorStop(0, style.getPropertyValue('--field-glow').trim() || '#27231d');
  glow.addColorStop(1, '#101115');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  // These two fields use a CSS dot grid behind their transparent terrain canvases.
  if (mode === 'swarm' || mode === 'evolve') {
    ctx.beginPath();
    for (let y = 9; y < height; y += 18) {
      for (let x = 9; x < width; x += 18) {
        ctx.moveTo(x + .8, y);
        ctx.arc(x, y, .8, 0, Math.PI * 2);
      }
    }
    ctx.fillStyle = style.getPropertyValue('--field-dot').trim() || '#b8b2a430';
    ctx.fill();
  }
}

function capture(mode) {
  const main = id(mode + 'Canvas');
  const style = getComputedStyle(main);
  const accent = style.getPropertyValue('--tone-' + mode).trim() || '#ffbf69';
  const bounds = main.getBoundingClientRect();
  if (!bounds.width || !bounds.height || !main.width || !main.height) throw Error('Canvas is not visible');
  const scale = main.width / bounds.width;
  const width = bounds.width, height = main.height / scale;
  const compact = width < 600;
  const pad = compact ? 14 : 24;
  const footer = compact ? 78 : 72;
  const result = document.createElement('canvas');
  result.width = main.width;
  result.height = main.height + Math.ceil(footer * scale);
  const ctx = result.getContext('2d', {alpha: false});
  ctx.scale(scale, scale);
  background(ctx, width, height, mode, style);

  // Grid, terrain and moving pieces share a field. Preserve their paint order and backing resolution.
  for (const layer of main.parentElement.querySelectorAll(':scope > canvas')) {
    ctx.drawImage(layer, 0, 0, width, height);
  }

  ctx.translate(0, height);
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(0, 0, width, result.height / scale - height);
  ctx.fillStyle = '#343a48';
  ctx.fillRect(0, 0, width, 1);
  ctx.fillStyle = accent;
  ctx.fillRect(pad, 0, 34, 2);
  ctx.fillStyle = '#f2f5fb';
  ctx.font = '600 ' + (compact ? 13 : 17) + 'px Inter, sans-serif';
  ctx.fillText('BILLY LOOPS · ' + modes[mode].title, pad, compact ? 24 : 30, width - pad * 2);

  const stats = modes[mode].stats.slice(0, compact ? 2 : 3)
    .map(([label, field]) => label + id(field).textContent).join('  ·  ');
  ctx.fillStyle = accent;
  ctx.font = (compact ? 11 : 12) + 'px "JetBrains Mono", monospace';
  ctx.fillText(stats, pad, compact ? 45 : 54, width - pad * 2);
  ctx.fillStyle = '#b6bdcd';
  ctx.font = '11px "JetBrains Mono", monospace';
  ctx.textAlign = compact ? 'left' : 'right';
  ctx.fillText('billyloops.com · @billyloopsdev', compact ? pad : width - pad, compact ? 65 : 30, width - pad * 2);
  return result;
}

export async function downloadLabSnapshot() {
  if (!lab.isOpen) lab.open();
  const mode = lab.mode;
  try {
    const ready = await lab.ready();
    if (!lab.isOpen || lab.mode !== mode) return false;
    if (!ready) throw Error('Lab is not ready');
    const picture = mode === 'llm' ? lab.snapshot() : capture(mode);
    const png = await new Promise(resolve => picture.toBlob(resolve, 'image/png'));
    if (!png?.size) throw Error('Empty PNG');
    const url = URL.createObjectURL(png);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'billyloops-' + mode + '-snapshot.png';
    link.hidden = true;
    (lab.isOpen ? id('ikLab') : document.body).append(link);
    try { link.click(); }
    finally {
      link.remove();
      // Keep the URL valid while the browser hands the file to its download manager.
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    }
    if (lab.isOpen && lab.mode === mode) announce('Snapshot downloaded');
    return true;
  } catch {
    if (lab.isOpen && lab.mode === mode) announce('Snapshot unavailable. Try again.');
    return false;
  }
}

export function initLabShare(controller) {
  lab = controller;
  id('labShare').addEventListener('click', copyViewLink);
  id('labSnapshot').addEventListener('click', downloadLabSnapshot);
}
