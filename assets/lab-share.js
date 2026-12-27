import { copyText } from './clipboard.js';
import { formatLabTelemetryText } from './telemetry-share.js';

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
      ? 'Comparing the same random draws at temperatures 0.20 and 1.40 in @billyloopsdev’s AI Lab.'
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
  const container = id('cmdPalette')?.open ? id('cmdPalette') : lab?.isOpen ? id('ikLab') : document.body;
  const ok = await copyText(url, container);
  if (lab?.isOpen && !id('cmdPalette')?.open) announce(ok ? 'Link copied' : 'Copy unavailable. Use the address bar.');
  return ok;
}

export async function copyLabTelemetry() {
  const mode = lab?.mode || 'llm';
  const spec = modes[mode] || modes.llm;
  const pairs = spec.stats().map(([label, elId]) => [label.trim(), (id(elId)?.textContent || '').trim()]);
  const text = formatLabTelemetryText({ mode, title: spec.title, pairs, url: currentShareUrl() });
  const container = lab?.isOpen ? id('ikLab') : document.body;
  const ok = await copyText(text, container);
  if (lab?.isOpen) announce(ok ? 'Telemetry grid copied' : 'Copy unavailable. Use Copy link instead.');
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
      ctx.fillText('Attention demo', stageX + padIn, stageY + 28);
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
    ctx.fillText(state?.forkOpen ? 'Compare temperatures (0.20 vs 1.40)' : 'Next-Token Distribution', rightX + 20, stageY + 30);

    ctx.fillStyle = '#92a4bd';
    ctx.font = '400 13px Inter, sans-serif';
    const promptLine = String(state?.prompt || id('llmPrompt')?.value || '').trim();
    ctx.fillText(promptLine.length > 52 ? '…' + promptLine.slice(-50) : promptLine, rightX + 20, stageY + 56, rightW - 40);

    if (state?.forkOpen && state.fork) {
      const boxes = [
        ['LOW · TEMP 0.20', '#58a6ff', (state.fork.lowTokens || []).join('')],
        ['HIGH · TEMP 1.40', '#c08cff', (state.fork.highTokens || []).join('')]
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
    if (lab.isOpen && lab.mode === mode) announce(picture.width + '×' + picture.height + ' PNG downloaded');
    return true;
  } catch {
    if (lab.isOpen && lab.mode === mode) announce('Snapshot unavailable. Try again.');
    return false;
  }
}

const PORTRAIT_W = 720;
const PORTRAIT_H = 1280;

function paintPortrait(ctx, mode, fraction) {
  const spec = modes[mode];
  const main = id(mode + 'Canvas');
  const style = getComputedStyle(main);
  const accent = style.getPropertyValue(spec.accentVar).trim() || spec.fallbackAccent;
  const state = mode === 'llm' && lab.getState();
  const line = (text, x, y, size, color, maxWidth = 632, mono = false) => {
    ctx.font = '600 ' + size + 'px ' + (mono ? MONO : 'Inter, sans-serif');
    ctx.fillStyle = color;
    ctx.fillText(String(text), x, y, maxWidth);
  };
  ctx.save();
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, PORTRAIT_W, PORTRAIT_H);
  const light = ctx.createRadialGradient(620, 100, 0, 620, 100, 880);
  light.addColorStop(0, accent);
  light.addColorStop(1, 'transparent');
  ctx.globalAlpha = .18;
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, PORTRAIT_W, PORTRAIT_H);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  line('BillyLoops', 44, 110, 35, '#faf9f4');
  ctx.textAlign = 'right';
  line('INTERACTIVE LAB', 676, 107, 19, accent, 420, true);
  ctx.textAlign = 'left';
  line(id('labTitle').textContent, 43, 193, 62, '#faf9f4');
  const detail = mode === 'llm' ? state.prompt : id('labHelp').textContent;
  line(detail.length > 58 ? '…' + detail.slice(-55) : detail, 44, 242, 24, '#c9c9cd');

  // Fit the full field, including any stacked canvas layers. Phone and desktop
  // simulations have very different aspect ratios.
  const x = 24, y = 288, w = 672, h = 492;
  drawStageBackground(ctx, x, y, w, h, mode, style);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.clip();
  const scale = Math.min(w / main.width, h / main.height);
  const dw = main.width * scale, dh = main.height * scale;
  for (const layer of main.parentElement.querySelectorAll(':scope > canvas')) {
    if (layer.width && layer.height) ctx.drawImage(layer, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }
  ctx.restore();
  ctx.strokeStyle = '#ffffff24';
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.fillRect(x + 12, y + h + 8, (w - 24) * fraction, 4);

  if (state?.forkOpen) {
    const endings = [state.fork.lowTokens, state.fork.highTokens];
    endings.forEach((tokens, i) => {
      line(i ? 'HIGH  /  1.40' : 'LOW  /  0.20', 44, 854 + i * 123, 21, i ? '#cb9ffe' : accent, 632, true);
      line(tokens.join('').trim() || 'Sampling…', 44, 908 + i * 123, 35, '#f7f6f3');
    });
  } else if (state) {
    line('NEXT TOKEN  /  BEFORE TOP-P', 44, 854, 22, accent, 632, true);
    state.rows.slice(0, 3).forEach((row, i) => {
      const top = 912 + i * 62;
      line(row.text.trim() || row.text, 44, top, 29, '#f7f6f3', 205);
      ctx.fillStyle = '#25262c';
      ctx.fillRect(264, top - 16, 248, 10);
      ctx.fillStyle = row.retained ? accent : '#84828b';
      ctx.fillRect(264, top - 16, 248 * row.probability, 10);
      ctx.textAlign = 'right';
      line((row.probability * 100).toFixed(1) + '%', 676, top, 27, '#f7f6f3', 136, true);
      ctx.textAlign = 'left';
    });
  } else {
    spec.stats().forEach(([label, field], i) => {
      const top = 875 + i * 79;
      line(label || 'REACH', 44, top, 24, accent, 248, true);
      ctx.textAlign = 'right';
      line(id(field)?.textContent || '–', 676, top, 34, '#f7f6f3', 354, true);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff20';
      ctx.fillRect(44, top + 22, 632, 1);
    });
  }
  line('billyloops.com/#lab=' + mode, 44, 1142, 26, '#e1dfda', 632, true);
  ctx.restore();
}

function createRecorder(stream) {
  const options = {videoBitsPerSecond: 4_500_000};
  for (const mimeType of ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4']) {
    if (!MediaRecorder.isTypeSupported?.(mimeType)) continue;
    try {
      return new MediaRecorder(stream, {...options, mimeType});
    } catch {
      // Some encoders report support but reject canvas video streams.
    }
  }
  return new MediaRecorder(stream);
}

export async function recordLabClip(durationMs = 5000, portrait = false) {
  if (recording) return false;
  if (!lab.isOpen) lab.open();
  if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) {
    announce('This browser cannot record clips. You can still save an image.');
    return false;
  }
  const {mode, session} = lab;
  const isCurrent = () => lab.isOpen && lab.mode === mode && lab.session === session && !document.hidden;
  const clipBtn = id('labClipBtn');
  recording = true;
  clipBtn.dataset.recording = 'true';
  id('labShare').disabled = true;
  let recorder, stream, frame, watchdog, cancel;
  try {
    if (!await lab.ready() || !isCurrent()) throw Error('Lab not ready');
    const stage = document.createElement('canvas');
    stage.width = portrait ? PORTRAIT_W : CARD_W;
    stage.height = portrait ? PORTRAIT_H : CARD_H;
    const ctx = stage.getContext('2d', {alpha: false});
    const paint = elapsed => portrait
      ? paintPortrait(ctx, mode, Math.max(0, Math.min(1, elapsed / durationMs)))
      : paintCardFrame(ctx, mode);
    paint(0);
    stream = stage.captureStream(30);
    recorder = createRecorder(stream);
    const chunks = [];
    recorder.addEventListener('dataavailable', e => {
      if (e.data?.size) chunks.push(e.data);
    });
    lab.setClipActive?.(true, mode);
    await new Promise((resolve, reject) => {
      let complete = false, lastSec = -1, lastPaint = -Infinity;
      cancel = () => reject(Error('Interrupted'));
      document.addEventListener('visibilitychange', cancel);
      window.addEventListener('pagehide', cancel);
      recorder.addEventListener('error', cancel, {once: true});
      recorder.addEventListener('stop', () => complete ? resolve() : cancel(), {once: true});
      watchdog = setTimeout(cancel, durationMs + 4000);
      recorder.start(250);
      const start = performance.now();
      function step(now) {
        if (!isCurrent()) return cancel();
        const elapsed = Math.max(0, now - start);
        const remain = Math.max(1, Math.ceil((durationMs - elapsed) / 1000));
        if (remain !== lastSec) {
          lastSec = remain;
          announce('Recording ' + (portrait ? 'portrait' : 'landscape') + ' · ' + remain + 's', 0);
        }
        try {
          if (elapsed - lastPaint >= 32 || elapsed >= durationMs) {
            paint(elapsed);
            lastPaint = elapsed;
          }
          if (elapsed >= durationMs) {
            complete = true;
            recorder.stop();
          } else frame = requestAnimationFrame(step);
        } catch (error) {
          reject(error);
        }
      }
      frame = requestAnimationFrame(step);
    });
    if (!isCurrent() || !chunks.length) throw Error('No clip');
    const extensions = {'video/mp4': 'mp4', 'video/webm': 'webm', 'video/ogg': 'ogv', 'video/quicktime': 'mov'};
    const mime = [chunks.find(chunk => chunk.type)?.type, recorder.mimeType]
      .map(type => (type || '').toLowerCase().split(';')[0].trim())
      .find(type => Object.hasOwn(extensions, type));
    const ext = extensions[mime];
    if (!ext) throw Error('Unknown video type');
    const seconds = Math.round(durationMs / 1000);
    const filename = 'billyloops-' + mode + (portrait ? '-portrait' : '') + '-' + seconds + 's.' + ext;
    triggerDownload(new Blob(chunks, {type: mime}), filename);
    announce(seconds + 's ' + ext.toUpperCase() + ' clip downloaded');
    return true;
  } catch {
    announce(isCurrent() ? 'Clip unavailable. Try saving an image instead.' : 'Recording cancelled.');
    return false;
  } finally {
    clearTimeout(watchdog);
    cancelAnimationFrame(frame);
    if (cancel) {
      document.removeEventListener('visibilitychange', cancel);
      window.removeEventListener('pagehide', cancel);
    }
    if (recorder?.state === 'recording') {
      try { recorder.stop(); } catch {}
    }
    for (const track of stream?.getTracks() || []) track.stop();
    delete clipBtn.dataset.recording;
    id('labShare').disabled = false;
    recording = false;
    lab.setClipActive?.(false, mode);
  }
}

export function syncLabShareLinks() {
  const postX = id('labPostX');
  if (postX) postX.href = buildLabXIntent();
}

export function initLabShare(controller) {
  lab = controller;
  const trigger = id('labShare');
  const menu = document.createElement('dialog');
  menu.id = 'labExport';
  menu.setAttribute('aria-labelledby', 'labExportTitle');
  menu.setAttribute('aria-describedby', 'labExportHint');
  menu.innerHTML = `
    <header>
      <h3 id="labExportTitle">Share this lab</h3>
      <button type="button" id="labExportClose" aria-label="Close sharing options">×</button>
    </header>
    <p id="labExportHint"></p>
    <div class="lab-export-options">
      <button type="button" id="labCopy">Copy link <span>↗</span></button>
      <button type="button" id="labCopyTelemetry">Copy telemetry grid <span>📋</span></button>
      <button type="button" id="labPortrait">Portrait clip <span>5s · 9:16</span></button>
    </div>
    <p id="labExportFormat"></p>`;
  id('ikLab').append(menu);
  const clip = id('labClipBtn'), image = id('labSnapshot'), post = id('labPostX');
  id('labCopy').after(image, clip);
  id('labPortrait').after(post);
  id('labCardBtn').hidden = true;
  id('labCardBtn').addEventListener('click', downloadLabSnapshot);
  image.removeAttribute('aria-label');
  image.innerHTML = 'Save image <span>PNG</span>';
  clip.innerHTML = 'Landscape clip <span>5s · 16:9</span>';
  clip.title = 'Record a five-second landscape clip';
  trigger.title = 'Share or export this lab';
  trigger.setAttribute('aria-label', trigger.title);
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-controls', menu.id);
  trigger.querySelector('path').setAttribute('d', 'M12 15V3m-5 5 5-5 5 5M4 13v7h16v-7');
  trigger.insertAdjacentHTML('beforeend', '<span>Share</span>');
  const supported = typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream;
  clip.disabled = id('labPortrait').disabled = !supported;
  id('labExportFormat').textContent = supported
    ? 'Clips capture the next five seconds without sound. Keep this tab open.'
    : 'This browser supports image downloads only.';
  trigger.addEventListener('click', () => {
    if (recording) return;
    id('labExportHint').textContent = lab.mode === 'llm'
      ? 'Your prompt can appear in links and exports. Notebook notes stay private.'
      : 'Links open this lab. Save an image or clip to keep the current scene.';
    syncLabShareLinks();
    menu.showModal();
    id('labCopy').focus();
  });
  menu.addEventListener('keydown', e => e.stopPropagation());
  menu.addEventListener('cancel', e => e.stopPropagation());
  menu.addEventListener('click', e => {
    const rect = menu.getBoundingClientRect();
    if (e.target === menu && (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)) menu.close();
  });
  const choose = (button, action) => button.addEventListener('click', () => {
    menu.close();
    action();
  });
  id('labExportClose').addEventListener('click', () => menu.close());
  choose(id('labCopy'), copyViewLink);
  choose(id('labCopyTelemetry'), copyLabTelemetry);
  choose(image, downloadLabSnapshot);
  choose(clip, () => recordLabClip());
  choose(id('labPortrait'), () => recordLabClip(5000, true));
  choose(post, syncLabShareLinks);
  post.addEventListener('pointerenter', syncLabShareLinks);
  post.addEventListener('focus', syncLabShareLinks);
  syncLabShareLinks();
}
