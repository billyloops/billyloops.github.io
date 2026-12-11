import { copyText } from './clipboard.js';

const id = name => document.getElementById(name);
const CARD_W = 1200;
const CARD_H = 675;
const MONO = '"JetBrains Mono", monospace';

const modes = {
  llm: {
    title: 'HOW LLMS THINK',
    accentVar: '--tone-llm',
    fallbackAccent: '#58a6ff',
    shareText: state => state?.forkOpen
      ? 'Comparing Temp 0.20 greedy vs Temp 1.40 creative LLM decoding live in @billyloopsdev’s interactive AI Lab:'
      : state?.head === 3
        ? 'Tracing multi-head RGB Prism self-attention live in @billyloopsdev’s How LLMs Think sandbox:'
        : 'Exploring live token self-attention and temperature sampling in @billyloopsdev’s AI Lab:',
    stats: () => [
      ['TOKENS ', 'llmTokenCount'],
      ['HEAD ', 'llmHeadValue'],
      ['TEMP ', 'llmHudTemp'],
      ['ENTROPY ', 'llmEntropy']
    ]
  },
  arm: {
    title: 'ROBOTIC ARM LAB',
    accentVar: '--tone-arm',
    fallbackAccent: '#ffb347',
    shareText: () => 'Playing with real-time 4-joint inverse kinematics in @billyloopsdev’s interactive Lab:',
    stats: () => [['CLAW ', 'labClaw'], ['', 'labReach'], ['TIP ', 'labTip']]
  },
  swarm: {
    title: 'SWARM PLAYGROUND',
    accentVar: '--tone-swarm',
    fallbackAccent: '#2ee4f7',
    shareText: () => 'Steering 52 autonomous boids around custom walls in @billyloopsdev’s Swarm Lab:',
    stats: () => [['AGENTS ', 'swarmAgents'], ['NEAR GOAL ', 'swarmNear'], ['WALLS ', 'swarmWallCount']]
  },
  evolve: {
    title: 'LIDAR EVOLUTION LAB',
    accentVar: '--tone-evolve',
    fallbackAccent: '#c08cff',
    shareText: () => 'Watching 28 LiDAR rovers evolve a 5→6→2 neural net from scratch in @billyloopsdev’s Lab:',
    stats: () => [['GEN #', 'evolveGen'], ['ALIVE ', 'evolveAlive'], ['BEST ', 'evolveBest']]
  },
  slam: {
    title: 'LIDAR SLAM LAB',
    accentVar: '--tone-slam',
    fallbackAccent: '#30e8b4',
    shareText: () => 'Mapping an unknown room with 56 LiDAR rays and A* frontier planning in @billyloopsdev’s Lab:',
    stats: () => [['MAPPED ', 'slamMapped'], ['FRONTIERS ', 'slamFrontiers'], ['PATH STEPS ', 'slamPathSteps']]
  }
};

let lab, clearStatus, recording = false;

function announce(text, holdMs = 3200) {
  clearTimeout(clearStatus);
  const status = id('labToolStatus');
  if (!status) return;
  status.textContent = text;
  if (holdMs > 0) {
    clearStatus = setTimeout(() => { status.textContent = ''; }, holdMs);
  }
}

export function currentShareUrl() {
  const signalOpen = id('statusToggle')?.getAttribute('aria-expanded') === 'true';
  const pulseEl = id('pulse');
  const pulseVisible = pulseEl && pulseEl.getBoundingClientRect().top <= innerHeight / 2;
  const archiveVisible = id('pulse-archive')?.getBoundingClientRect().top <= innerHeight / 2;
  const hash = lab?.isOpen
    ? (lab.hash || '#lab=' + lab.mode)
    : signalOpen
      ? '#signal'
        : archiveVisible ? '#pulse-archive'
        : (pulseVisible || location.hash === '#pulse') ? '#pulse' : '';
  return 'https://billyloops.com/' + hash;
}

export function buildLabXIntent() {
  const mode = lab?.mode || 'llm';
  const spec = modes[mode] || modes.llm;
  const url = 'https://billyloops.com/' + (lab?.isOpen ? (lab.hash || '#lab=' + mode) : '#lab=' + mode);
  const text = spec.shareText(mode === 'llm' ? lab?.getState?.() : null);
  return 'https://x.com/intent/tweet?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(url);
}

export async function copyViewLink() {
  const url = currentShareUrl();
  const container = id('cmdPalette').open ? id('cmdPalette') : lab.isOpen ? id('ikLab') : document.body;
  const ok = await copyText(url, container);
  if (lab.isOpen && !id('cmdPalette').open) announce(ok ? 'Link copied' : 'Copy unavailable. Use the address bar.');
  return ok;
}

function drawStageBackground(ctx, x, y, width, height, mode, style) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 14);
  ctx.clip();
  const glow = ctx.createRadialGradient(x + width * .5, y + height * .7, 0, x + width * .5, y + height * .7, Math.max(width, height) * .68);
  glow.addColorStop(0, style.getPropertyValue('--field-glow').trim() || '#171c26');
  glow.addColorStop(1, '#0b0e14');
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, width, height);
  if (mode === 'swarm' || mode === 'evolve') {
    ctx.beginPath();
    for (let py = y + 9; py < y + height; py += 18) {
      for (let px = x + 9; px < x + width; px += 18) {
        ctx.moveTo(px + .8, py);
        ctx.arc(px, py, .8, 0, Math.PI * 2);
      }
    }
    ctx.fillStyle = style.getPropertyValue('--field-dot').trim() || 'rgba(160, 178, 208, 0.16)';
    ctx.fill();
  }
  ctx.restore();
}

function paintCardFrame(ctx, mode, scale = 1) {
  const spec = modes[mode] || modes.llm;
  const main = id(mode + 'Canvas');
  const style = getComputedStyle(main || document.documentElement);
  const accent = style.getPropertyValue(spec.accentVar).trim() || spec.fallbackAccent;
  const pad = 28;

  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  // Matte Carbon backdrop
  ctx.fillStyle = '#07090d';
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  const topGlow = ctx.createRadialGradient(CARD_W * 0.78, 0, 0, CARD_W * 0.78, 0, 560);
  topGlow.addColorStop(0, accent + '1c');
  topGlow.addColorStop(1, '#07090d00');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Header
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(pad, 20, 8, 22, 4);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4f8ff';
  ctx.font = '600 19px Inter, sans-serif';
  ctx.fillText('BILLY LOOPS · ' + spec.title, pad + 18, 37);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#b4c2d8';
  ctx.font = '500 12px ' + MONO;
  ctx.fillText('billyloops.com/#lab=' + mode + '  ·  @billyloopsdev', CARD_W - pad, 36);

  const stageX = pad, stageY = 56, stageW = CARD_W - pad * 2, stageH = 548;

  if (mode === 'llm') {
    const state = lab?.getState?.();
    // Composite live animated #llmCanvas on the left + live token/sampler HUD on the right
    const leftW = 716;
    drawStageBackground(ctx, stageX, stageY, leftW, stageH, mode, style);
    if (main && main.width && main.height) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(stageX, stageY, leftW, stageH, 14);
      ctx.clip();
      ctx.fillStyle = '#090c12';
      ctx.fillRect(stageX, stageY, leftW, stageH);
      const padIn = 18;
      ctx.fillStyle = '#eef5ff';
      ctx.font = '600 16px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Live Self-Attention', stageX + padIn, stageY + 28);
      ctx.textAlign = 'right';
      ctx.fillStyle = accent;
      ctx.font = '500 11px ' + MONO;
      ctx.fillText((id('llmHeadValue')?.textContent || '1 · Context').toUpperCase(), stageX + leftW - padIn, stageY + 27);
      ctx.drawImage(main, stageX + 12, stageY + 40, leftW - 24, stageH - 86);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#a6b6cc';
      ctx.font = '400 12.5px Inter, sans-serif';
      ctx.fillText(id('llmAttentionSummary')?.textContent || '', stageX + padIn, stageY + stageH - 18, leftW - padIn * 2);
      ctx.restore();
    }
    ctx.beginPath();
    ctx.roundRect(stageX, stageY, leftW, stageH, 14);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
    ctx.stroke();

    const rightX = stageX + leftW + 14;
    const rightW = CARD_W - pad - rightX;
    ctx.beginPath();
    ctx.roundRect(rightX, stageY, rightW, stageH, 14);
    ctx.fillStyle = '#0e121a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#eef5ff';
    ctx.font = '600 16px Inter, sans-serif';
    ctx.fillText(state?.forkOpen ? 'Dual-Decode Fork (0.20 vs 1.40)' : 'Next-Token Distribution', rightX + 20, stageY + 30);

    ctx.fillStyle = '#92a4bd';
    ctx.font = '400 13px Inter, sans-serif';
    const promptLine = String(state?.prompt || id('llmPrompt')?.value || '').trim();
    ctx.fillText(promptLine.length > 52 ? '…' + promptLine.slice(-50) : promptLine, rightX + 20, stageY + 56, rightW - 40);

    if (state?.forkOpen && state.fork) {
      const boxes = [
        ['GREEDY · TEMP 0.20', '#58a6ff', (state.fork.lowTokens || []).join('')],
        ['CREATIVE · TEMP 1.40', '#c08cff', (state.fork.highTokens || []).join('')]
      ];
      boxes.forEach(([label, col, out], idx) => {
        const by = stageY + 80 + idx * 210;
        ctx.beginPath();
        ctx.roundRect(rightX + 18, by, rightW - 36, 192, 10);
        ctx.fillStyle = '#090c12';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.fillRect(rightX + 18, by + 10, 3, 172);
        ctx.fillStyle = col;
        ctx.font = '600 11px ' + MONO;
        ctx.fillText(label, rightX + 32, by + 26);
        ctx.fillStyle = '#e7f0fd';
        ctx.font = '500 15px Inter, sans-serif';
        ctx.fillText(out.trim() || 'Sampling…', rightX + 32, by + 62, rightW - 64);
      });
    } else if (Array.isArray(state?.rows)) {
      state.rows.slice(0, 8).forEach((row, idx) => {
        const ry = stageY + 94 + idx * 54;
        ctx.textAlign = 'left';
        ctx.fillStyle = row.retained ? '#e5effd' : '#7b879c';
        ctx.font = '500 13px ' + MONO;
        ctx.fillText(row.text.trim() || row.text, rightX + 20, ry, 110);
        const bx = rightX + 136, bw = rightW - 216;
        ctx.fillStyle = '#1b2230';
        ctx.fillRect(bx, ry - 8, bw, 7);
        ctx.fillStyle = row.retained ? accent : '#49556a';
        ctx.fillRect(bx, ry - 8, bw * row.probability, 7);
        ctx.textAlign = 'right';
        ctx.fillText((row.probability * 100).toFixed(1) + '%', rightX + rightW - 20, ry);
      });
    }
  } else {
    drawStageBackground(ctx, stageX, stageY, stageW, stageH, mode, style);
    if (main && main.width && main.height) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(stageX, stageY, stageW, stageH, 14);
      ctx.clip();
      const srcAspect = main.width / main.height;
      const dstAspect = stageW / stageH;
      let dw = stageW, dh = stageH;
      if (srcAspect > dstAspect) dh = stageW / srcAspect;
      else dw = stageH * srcAspect;
      const dx = stageX + (stageW - dw) / 2;
      const dy = stageY + (stageH - dh) / 2;
      for (const layer of main.parentElement.querySelectorAll(':scope > canvas')) {
        if (layer.width && layer.height) ctx.drawImage(layer, dx, dy, dw, dh);
      }
      if (mode === 'evolve') {
        const net = id('evolveNetwork');
        if (net && net.width && net.height) {
          const nw = 216, nh = 114, nx = stageX + stageW - nw - 18, ny = stageY + 18;
          ctx.beginPath();
          ctx.roundRect(nx, ny, nw, nh, 10);
          ctx.fillStyle = '#0d1118eb';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
          ctx.stroke();
          ctx.fillStyle = accent;
          ctx.font = '500 10px ' + MONO;
          ctx.textAlign = 'left';
          ctx.fillText('LEAD NETWORK · 5 → 6 → 2', nx + 12, ny + 18);
          ctx.drawImage(net, nx + 10, ny + 24, nw - 20, nh - 32);
        }
      }
      ctx.restore();
    }
    ctx.beginPath();
    ctx.roundRect(stageX, stageY, stageW, stageH, 14);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
    ctx.stroke();
  }

  // Footer
  const footY = 618;
  ctx.fillStyle = '#0c1017';
  ctx.fillRect(0, footY, CARD_W, CARD_H - footY);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.fillRect(0, footY, CARD_W, 1);
  ctx.fillStyle = accent;
  ctx.fillRect(pad, footY, 56, 2);

  const stats = spec.stats()
    .map(([label, field]) => label + (id(field)?.textContent || '–'))
    .join('   ·   ');
  ctx.textAlign = 'left';
  ctx.fillStyle = accent;
  ctx.font = '500 12px ' + MONO;
  ctx.fillText(stats, pad, footY + 33, CARD_W - 360);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#8d9cb3';
  ctx.font = '500 11px ' + MONO;
  ctx.fillText('BUILDING WITH AI · LEARNING IN PUBLIC', CARD_W - pad, footY + 33);

  ctx.restore();
}

function capture(mode) {
  const main = id(mode + 'Canvas');
  if (!main || !main.width || !main.height) throw Error('Canvas is not visible');
  const result = document.createElement('canvas');
  result.width = CARD_W * 2;
  result.height = CARD_H * 2;
  const ctx = result.getContext('2d', {alpha: false});
  paintCardFrame(ctx, mode, 2);
  return result;
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.hidden = true;
  (lab?.isOpen ? id('ikLab') : document.body).append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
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
    triggerDownload(png, 'billyloops-' + mode + '-card.png');
    if (lab.isOpen && lab.mode === mode) announce('1200×675 X card downloaded');
    return true;
  } catch {
    if (lab.isOpen && lab.mode === mode) announce('Snapshot unavailable. Try again.');
    return false;
  }
}

function supportedWebmType() {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const type of ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']) {
    if (!MediaRecorder.isTypeSupported || MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

export async function recordLabClip(durationMs = 5000) {
  if (recording) return false;
  if (!lab.isOpen) lab.open();
  const mode = lab.mode;
  const clipBtn = id('labClipBtn');
  const mime = supportedWebmType();
  if (mime === null || typeof HTMLCanvasElement.prototype.captureStream !== 'function') {
    announce('Video clip recording is not supported in this browser.');
    return false;
  }
  recording = true;
  const setBtnState = (label, active) => {
    if (!clipBtn) return;
    clipBtn.textContent = label;
    if (active) clipBtn.dataset.recording = 'true';
    else delete clipBtn.dataset.recording;
  };
  try {
    const ready = await lab.ready();
    if (!ready || !lab.isOpen) throw Error('Lab closed');
    const stage = document.createElement('canvas');
    stage.width = CARD_W;
    stage.height = CARD_H;
    const ctx = stage.getContext('2d', {alpha: false});
    paintCardFrame(ctx, lab.mode, 1);

    const stream = stage.captureStream(30);
    const recorder = mime ? new MediaRecorder(stream, {mimeType: mime, videoBitsPerSecond: 4_500_000}) : new MediaRecorder(stream);
    const chunks = [];
    recorder.addEventListener('dataavailable', e => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    });

    const stopped = new Promise((resolve, reject) => {
      recorder.addEventListener('stop', resolve, {once: true});
      recorder.addEventListener('error', () => reject(Error('Recorder error')), {once: true});
    });

    lab.setClipActive?.(true);
    recorder.start(250);
    const start = performance.now();
    let rafId = 0, lastSec = -1;

    await new Promise(resolve => {
      function stepFrame(now) {
        if (!lab.isOpen) {
          resolve();
          return;
        }
        const elapsed = now - start;
        const remain = Math.max(1, Math.ceil((durationMs - elapsed) / 1000));
        if (remain !== lastSec) {
          lastSec = remain;
          setBtnState('Rec ' + remain + 's…', true);
          announce('Recording 5s WebM clip… ' + remain + 's', 0);
        }
        paintCardFrame(ctx, lab.mode, 1);
        if (elapsed >= durationMs) {
          resolve();
          return;
        }
        rafId = requestAnimationFrame(stepFrame);
      }
      rafId = requestAnimationFrame(stepFrame);
    });
    cancelAnimationFrame(rafId);
    lab.setClipActive?.(false);
    if (recorder.state !== 'inactive') recorder.stop();
    await stopped;
    for (const track of stream.getTracks()) track.stop();

    if (!lab.isOpen) return false;
    const blob = new Blob(chunks, {type: mime || 'video/webm'});
    if (!blob.size) throw Error('Empty WebM');
    triggerDownload(blob, 'billyloops-' + lab.mode + '-5s.webm');
    announce('5s WebM clip downloaded');
    return true;
  } catch {
    lab.setClipActive?.(false);
    if (lab.isOpen && lab.mode === mode) announce('Clip unavailable. Try Save X Card instead.');
    return false;
  } finally {
    recording = false;
    setBtnState('5s Clip', false);
  }
}

export function syncLabShareLinks() {
  const postX = id('labPostX');
  if (postX) postX.href = buildLabXIntent();
}

export function initLabShare(controller) {
  lab = controller;
  id('labShare').addEventListener('click', copyViewLink);
  id('labSnapshot').addEventListener('click', downloadLabSnapshot);
  id('labCardBtn')?.addEventListener('click', downloadLabSnapshot);
  id('labClipBtn')?.addEventListener('click', () => { void recordLabClip(5000); });
  const postX = id('labPostX');
  if (postX) {
    postX.addEventListener('pointerenter', syncLabShareLinks);
    postX.addEventListener('focus', syncLabShareLinks);
    postX.addEventListener('click', syncLabShareLinks);
    syncLabShareLinks();
  }
}
