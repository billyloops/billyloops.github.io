/**
 * Billy Loops — Interactive 60s AI Cinema Reel & Social Video/Poster Exporter
 *
 * Renders the 5-chapter `assets/multimedia_digest.json` edition on a crisp 16:9 or 9:16
 * HTML5 Canvas synchronized to Billy & Kaia's audio briefing (or a silent 60s chapter clock),
 * reactive to the global 3-Mode Hype Tuner and 3-Tier Depth Dial, with 1-click PNG & WebM export.
 */
import { getActiveDepth, getActiveNewsMode } from './depth-dial.js';

const ACCENT_HEX = {
  amber: '#fbbf24',
  cyan: '#22d3ee',
  violet: '#c084fc',
  emerald: '#34d399',
  rose: '#fb7185',
  cobalt: '#60a5fa',
};

export function wrapCanvasLines(text, maxChars, maxLines = 3) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let cur = '';
  for (const w of words) {
    const candidate = cur ? `${cur} ${w}` : w;
    if (candidate.length <= maxChars || !cur) {
      cur = candidate;
    } else {
      lines.push(cur);
      cur = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (cur && lines.length < maxLines) {
    lines.push(cur);
  } else if (cur && lines.length === maxLines) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = last.length > 3 ? `${last.slice(0, maxChars - 1).trimEnd()}…` : last;
  }
  return lines;
}

export function pickChapterAtTime(chapters, sec) {
  if (!Array.isArray(chapters) || !chapters.length) return { index: 0, chapter: null, progress: 0 };
  const clamped = Math.max(0, Math.min(59.99, Number(sec) || 0));
  for (let i = 0; i < chapters.length; i++) {
    const ch = chapters[i];
    const s = Number(ch.start_sec) || i * 12;
    const e = Number(ch.end_sec) || s + 12;
    if (clamped >= s && clamped < e) {
      return { index: i, chapter: ch, progress: Math.max(0, Math.min(1, (clamped - s) / Math.max(1, e - s))) };
    }
  }
  const lastIdx = chapters.length - 1;
  return { index: lastIdx, chapter: chapters[lastIdx], progress: 1 };
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function drawCinemaFrame(ctx, w, h, {
  digest,
  chapterIdx = 0,
  chapterProgress = 0.35,
  depth = 'curious',
  newsMode = 'split',
  playing = false,
  wavePhase = 0,
  reducedMotion = false,
}) {
  if (!ctx || !digest) return;
  const isShorts = h > w;
  const chapters = Array.isArray(digest.chapters) ? digest.chapters : [];
  const ch = chapters[chapterIdx] || chapters[0] || {};
  const accent = ACCENT_HEX[ch.accent] || '#22d3ee';
  const isKaia = ch.speaker === 'Kaia' || ch.speaker === 'Lumi';
  const hostCol = isKaia ? '#fb7185' : '#22d3ee';

  // 1. Studio Neon Twilight Backdrop
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#060a17');
  bg.addColorStop(0.55, '#0c1831');
  bg.addColorStop(1, '#120f29');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const pad = isShorts ? 42 : 52;
  roundRectPath(ctx, 16, 16, w - 32, h - 32, 24);
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.38)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // 2. Top 5-Segment Story Progress Bars
  const segCount = Math.max(1, chapters.length);
  const segGap = 10;
  const segTotalW = w - pad * 2;
  const segW = (segTotalW - segGap * (segCount - 1)) / segCount;
  for (let i = 0; i < segCount; i++) {
    const sx = pad + i * (segW + segGap);
    roundRectPath(ctx, sx, 36, segW, 7, 3.5);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.fill();

    const fillFrac = i < chapterIdx ? 1 : i === chapterIdx ? Math.max(0.12, chapterProgress) : 0;
    if (fillFrac > 0) {
      roundRectPath(ctx, sx, 36, segW * fillFrac, 7, 3.5);
      ctx.fillStyle = i === chapterIdx ? accent : '#38bdf8';
      ctx.fill();
    }
  }

  // 3. Edition & Speaker Waveform Header
  ctx.fillStyle = '#67e8f9';
  ctx.font = `800 ${isShorts ? 18 : 17}px Inter, system-ui, sans-serif`;
  ctx.fillText(`BILLYLOOPS.COM · LOOP #${digest.loop_number || 1} · ${digest.date || ''}`, pad, 80);

  // Dual-Host Speaker Pill + Audio-Reactive Waveform Bars
  const pillW = isShorts ? 228 : 244;
  const pillX = isShorts ? pad : w - pad - pillW;
  const pillY = isShorts ? 98 : 56;
  roundRectPath(ctx, pillX, pillY, pillW, 38, 19);
  ctx.fillStyle = 'rgba(11, 19, 40, 0.92)';
  ctx.fill();
  ctx.strokeStyle = hostCol;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.fillStyle = hostCol;
  ctx.font = '800 13px Inter, system-ui, sans-serif';
  ctx.fillText(isKaia ? 'KAIA · CO-HOST' : 'BILLY · HOST', pillX + 16, pillY + 24);

  const barBaseX = pillX + 132;
  for (let b = 0; b < 12; b++) {
    const anim = playing && !reducedMotion
      ? 0.35 + 0.65 * Math.abs(Math.sin(wavePhase * 5.2 + b * 0.65))
      : 0.32 + ((b % 3) * 0.16);
    const bh = Math.round(6 + anim * 18);
    ctx.fillStyle = hostCol;
    ctx.fillRect(barBaseX + b * 7.5, pillY + 19 - bh / 2, 4, bh);
  }

  // 4. Chapter Kicker & Wrapped Headline
  const topY = isShorts ? 176 : 132;
  ctx.fillStyle = accent;
  ctx.font = `800 ${isShorts ? 19 : 16}px Inter, system-ui, sans-serif`;
  ctx.fillText(String(ch.kicker || '').toUpperCase(), pad, topY);

  const titleFontPx = isShorts ? 38 : 36;
  ctx.fillStyle = '#f8fafc';
  ctx.font = `900 ${titleFontPx}px Inter, system-ui, sans-serif`;
  const titleLines = wrapCanvasLines(ch.title || digest.headline, isShorts ? 28 : 48, isShorts ? 3 : 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, pad, topY + 46 + idx * (titleFontPx + 10));
  });

  // 5. Hype vs. Zero-Hype / Chapter Callout Boxes
  const cardsY = topY + 56 + titleLines.length * (titleFontPx + 10);
  const depthText = ch.depth?.[depth] || ch.callout || '';

  if (isShorts) {
    // Vertical 9:16 stacked cards
    const cardW = w - pad * 2;
    const boxes = [
      {
        label: newsMode === 'nohype' ? `ZERO-HYPE RECEIPT · ${digest.evidence_badge}` : `${ch.metric_pill || 'SIGNAL'}`,
        body: newsMode === 'nohype' ? digest.the_receipt : ch.callout,
        border: accent,
        bgCol: 'rgba(12, 24, 48, 0.88)',
      },
      {
        label: `DEPTH LENS · ${depth.toUpperCase()}`,
        body: depthText,
        border: '#38bdf8',
        bgCol: 'rgba(8, 33, 52, 0.84)',
      },
    ];
    boxes.forEach((box, idx) => {
      const by = cardsY + idx * 246;
      roundRectPath(ctx, pad, by, cardW, 224, 18);
      ctx.fillStyle = box.bgCol;
      ctx.fill();
      ctx.strokeStyle = box.border;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = box.border;
      ctx.font = '800 15px Inter, system-ui, sans-serif';
      ctx.fillText(box.label, pad + 22, by + 36);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '500 22px Inter, system-ui, sans-serif';
      wrapCanvasLines(box.body, 42, 5).forEach((ln, li) => {
        ctx.fillText(ln, pad + 22, by + 76 + li * 30);
      });
    });
  } else {
    // Landscape 16:9 side-by-side cards
    const colW = (w - pad * 2 - 24) / 2;
    const leftTitle = newsMode === 'nohype'
      ? `ZERO-HYPE RECEIPT · ${digest.evidence_badge || 'VERIFIED'}`
      : `${ch.metric_pill || 'CHAPTER HIGHLIGHT'}`;
    const leftBody = newsMode === 'nohype' && chapterIdx === 0 ? digest.the_receipt : ch.callout;
    const rightTitle = newsMode === 'split' && chapterIdx <= 1
      ? (chapterIdx === 0
        ? `ZERO-HYPE RECEIPT · ${digest.evidence_badge}`
        : Number.isInteger(digest.hype_score)
          ? `${String(digest.buzz_label || "TODAY'S BIG QUESTION").toUpperCase()} · ${digest.hype_score}/100`
          : `${String(digest.buzz_label || "TODAY'S BIG QUESTION").toUpperCase()} · ${digest.date || 'DATED CHECK'}`)
      : `DEPTH LENS (${depth.toUpperCase()})`;
    const rightBody = newsMode === 'split' && chapterIdx === 0
      ? digest.the_receipt
      : depthText;

    [
      { x: pad, title: leftTitle, body: leftBody, col: accent, fill: 'rgba(15, 23, 45, 0.9)' },
      { x: pad + colW + 24, title: rightTitle, body: rightBody, col: '#38bdf8', fill: 'rgba(8, 29, 48, 0.88)' },
    ].forEach((card) => {
      roundRectPath(ctx, card.x, cardsY, colW, 214, 18);
      ctx.fillStyle = card.fill;
      ctx.fill();
      ctx.strokeStyle = card.col;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = card.col;
      ctx.font = '800 14px Inter, system-ui, sans-serif';
      ctx.fillText(String(card.title).toUpperCase(), card.x + 22, cardsY + 34);

      ctx.fillStyle = '#f1f5f9';
      ctx.font = '500 19px Inter, system-ui, sans-serif';
      wrapCanvasLines(card.body, 46, 5).forEach((ln, li) => {
        ctx.fillText(ln, card.x + 22, cardsY + 70 + li * 28);
      });
    });
  }

  // 6. Bottom 5-Dial Singularity & RSI Telemetry Strip
  const dials = Array.isArray(digest.rsi_snapshot) ? digest.rsi_snapshot.slice(0, 5) : [];
  if (dials.length) {
    const stripY = isShorts ? h - 220 : h - 142;
    ctx.fillStyle = '#a5f3fc';
    ctx.font = '800 13px Inter, system-ui, sans-serif';
    ctx.fillText(`SINGULARITY & RSI TELEMETRY · ${String(digest.overall_rsi_phase || '').toUpperCase()}`, pad, stripY - 12);

    const cols = isShorts ? 2 : dials.length;
    const dGap = 12;
    const dW = (w - pad * 2 - dGap * (cols - 1)) / cols;
    const subset = isShorts ? dials.slice(0, 4) : dials;
    subset.forEach((d, idx) => {
      const row = isShorts ? Math.floor(idx / 2) : 0;
      const col = isShorts ? idx % 2 : idx;
      const dx = pad + col * (dW + dGap);
      const dy = stripY + row * 72;
      const dCol = ACCENT_HEX[d.accent] || '#22d3ee';

      roundRectPath(ctx, dx, dy, dW, 62, 11);
      ctx.fillStyle = 'rgba(11, 18, 36, 0.92)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '700 12px Inter, system-ui, sans-serif';
      const shortTitle = String(d.title || '').slice(0, 21);
      ctx.fillText(shortTitle, dx + 12, dy + 22);

      ctx.fillStyle = dCol;
      ctx.font = '800 14px ui-monospace, monospace';
      ctx.fillText(`${d.gauge_pct}%`, dx + dW - 46, dy + 22);

      roundRectPath(ctx, dx + 12, dy + 38, dW - 24, 7, 3.5);
      ctx.fillStyle = '#1e293b';
      ctx.fill();

      roundRectPath(ctx, dx + 12, dy + 38, Math.max(8, (dW - 24) * (d.gauge_pct / 100)), 7, 3.5);
      ctx.fillStyle = dCol;
      ctx.fill();
    });
  }

  // Footer watermark
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 14px Inter, system-ui, sans-serif';
  ctx.fillText('billyloops.com/briefing/ · Hype vs. Zero-Hype Daily Loop', pad, h - 30);
}

export async function initCinemaReel() {
  const section = document.getElementById('cinemaReel');
  const canvas = document.getElementById('cinemaCanvas');
  if (!section || !canvas) return null;

  let digest;
  try {
    const resp = await fetch('/assets/multimedia_digest.json', { cache: 'no-cache' });
    if (!resp.ok) return null;
    digest = await resp.json();
  } catch {
    return null;
  }
  if (!digest || !Array.isArray(digest.chapters) || !digest.chapters.length) return null;

  section.hidden = false;
  const reelUpdatedRow = document.getElementById('reelUpdatedRow');
  const reelUpdatedAt = document.getElementById('reelUpdatedAt');
  if (reelUpdatedRow && reelUpdatedAt && digest.updated_at) {
    const dt = new Date(digest.updated_at);
    let label = String(digest.updated_at);
    if (!Number.isNaN(dt.getTime())) {
      try {
        label = new Intl.DateTimeFormat(undefined, {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          timeZoneName: 'short',
        }).format(dt);
      } catch {
        label = String(digest.updated_at).replace('T', ' ').replace(/Z$/, ' UTC');
      }
    }
    reelUpdatedAt.setAttribute('datetime', String(digest.updated_at));
    reelUpdatedAt.title = String(digest.updated_at);
    reelUpdatedAt.textContent = label;
    reelUpdatedRow.hidden = false;
  }
  const ctx = canvas.getContext('2d');
  const audioEl = document.getElementById('audio');
  const playBtn = document.getElementById('reelPlayBtn');
  const wideBtn = document.getElementById('reelWideBtn');
  const shortsBtn = document.getElementById('reelShortsBtn');
  const chapBar = document.getElementById('reelChapters');
  const pngBtn = document.getElementById('reelExportPngBtn');
  const videoBtn = document.getElementById('reelExportVideoBtn');
  const statusEl = document.getElementById('reelStatus');
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;

  let aspect = '16:9';
  let silentPlaying = false;
  let silentClockSec = 0;
  let manualChapterIdx = 0;
  let useManualChapter = true;
  let wavePhase = 0;
  let lastTs = performance.now();

  const setStatus = (msg) => {
    if (statusEl) statusEl.textContent = msg;
  };

  function isPlaying() {
    return Boolean((audioEl && !audioEl.paused && !audioEl.ended) || silentPlaying);
  }

  function syncPlayLabel() {
    if (!playBtn) return;
    playBtn.textContent = isPlaying() ? '⏸ Pause Visual Reel' : '▶ Play 60s Visual Reel';
  }

  function renderChapterButtons(activeIdx) {
    if (!chapBar) return;
    if (chapBar.children.length !== digest.chapters.length) {
      chapBar.innerHTML = '';
      digest.chapters.forEach((ch, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'cr-chap-btn';
        b.dataset.chapIdx = String(idx);
        b.textContent = `0${idx + 1} · ${ch.speaker}: ${ch.title}`;
        b.setAttribute('aria-pressed', String(idx === activeIdx));
        b.addEventListener('click', () => {
          manualChapterIdx = idx;
          silentClockSec = Number(ch.start_sec) || idx * 12;
          if (audioEl && audioEl.src && Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
            audioEl.currentTime = (idx / digest.chapters.length) * audioEl.duration;
          } else {
            useManualChapter = !silentPlaying;
          }
          paint();
        });
        chapBar.appendChild(b);
      });
    } else {
      [...chapBar.children].forEach((b, idx) => {
        b.setAttribute('aria-pressed', String(idx === activeIdx));
      });
    }
  }

  function currentTimeline() {
    if (audioEl && !audioEl.paused && Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
      const normSec = (audioEl.currentTime / audioEl.duration) * 60;
      return pickChapterAtTime(digest.chapters, normSec);
    }
    if (silentPlaying || !useManualChapter) {
      return pickChapterAtTime(digest.chapters, silentClockSec);
    }
    return {
      index: manualChapterIdx,
      chapter: digest.chapters[manualChapterIdx],
      progress: 0.4,
    };
  }

  function paint() {
    const tl = currentTimeline();
    renderChapterButtons(tl.index);
    drawCinemaFrame(ctx, canvas.width, canvas.height, {
      digest,
      chapterIdx: tl.index,
      chapterProgress: tl.progress,
      depth: getActiveDepth(),
      newsMode: getActiveNewsMode('split'),
      playing: isPlaying(),
      wavePhase,
      reducedMotion,
    });
  }

  function setAspect(next) {
    aspect = next === '9:16' ? '9:16' : '16:9';
    if (aspect === '9:16') {
      canvas.width = 720;
      canvas.height = 1280;
      canvas.classList.add('is-shorts');
    } else {
      canvas.width = 1280;
      canvas.height = 720;
      canvas.classList.remove('is-shorts');
    }
    wideBtn?.setAttribute('aria-pressed', String(aspect === '16:9'));
    shortsBtn?.setAttribute('aria-pressed', String(aspect === '9:16'));
    paint();
  }

  wideBtn?.addEventListener('click', () => setAspect('16:9'));
  shortsBtn?.addEventListener('click', () => setAspect('9:16'));

  playBtn?.addEventListener('click', () => {
    if (isPlaying()) {
      silentPlaying = false;
      if (audioEl && !audioEl.paused) audioEl.pause();
      syncPlayLabel();
      paint();
      return;
    }
    useManualChapter = false;
    if (audioEl && audioEl.src && !audioEl.hidden) {
      audioEl.play().then(() => {
        syncPlayLabel();
      }).catch(() => {
        silentPlaying = true;
        syncPlayLabel();
      });
    } else {
      silentPlaying = true;
      syncPlayLabel();
    }
  });

  audioEl?.addEventListener('play', () => {
    useManualChapter = false;
    syncPlayLabel();
  });
  audioEl?.addEventListener('pause', syncPlayLabel);
  audioEl?.addEventListener('ended', () => {
    silentPlaying = false;
    syncPlayLabel();
  });

  pngBtn?.addEventListener('click', () => {
    paint();
    const a = document.createElement('a');
    a.download = `billyloops-reel-loop-${digest.loop_number}-${aspect === '9:16' ? 'shorts' : 'wide'}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
    setStatus(`Saved ${canvas.width}×${canvas.height} PNG slide.`);
  });

  videoBtn?.addEventListener('click', () => {
    if (typeof canvas.captureStream !== 'function' || typeof window.MediaRecorder === 'undefined') {
      setStatus('Video clip capture is unsupported in this browser; use Save Slide PNG.');
      return;
    }
    const wasSilent = silentPlaying;
    silentPlaying = true;
    useManualChapter = false;
    syncPlayLabel();

    const stream = canvas.captureStream(30);
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    const chunks = [];
    const rec = new MediaRecorder(stream, { mimeType: mime });
    videoBtn.disabled = true;
    setStatus('Recording 6-second Cinema Reel clip…');

    rec.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };
    rec.onstop = () => {
      videoBtn.disabled = false;
      silentPlaying = wasSilent;
      syncPlayLabel();
      const blob = new Blob(chunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.download = `billyloops-reel-loop-${digest.loop_number}-${aspect === '9:16' ? 'shorts' : 'wide'}.webm`;
      a.href = url;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      setStatus('Downloaded 6-second WebM Cinema Reel clip!');
    };
    rec.start();
    setTimeout(() => {
      if (rec.state === 'recording') rec.stop();
    }, 6000);
  });

  window.addEventListener('billyloops:depthchange', paint);
  window.addEventListener('billyloops:newsmode', paint);

  function loop(ts) {
    const dt = Math.min(0.1, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    if (isPlaying()) {
      wavePhase += dt;
      if (silentPlaying) {
        silentClockSec = (silentClockSec + dt) % 60;
      }
      paint();
    }
    requestAnimationFrame(loop);
  }

  paint();
  requestAnimationFrame(loop);
  return { digest, setAspect, paint };
}

if (typeof document !== 'undefined' && document.getElementById('cinemaReel')) {
  initCinemaReel();
}
