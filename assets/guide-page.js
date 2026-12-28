import { copyText } from './clipboard.js';
import { drawMission } from './mission-art.js?v=stride1';
import { thumb } from './loop-art.js?v=cobalt1';

const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');

function paintCanvas(canvas, seconds) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const kind = canvas.dataset.artKind;
  if (kind === 'mission') {
    drawMission(ctx, canvas.dataset.artId || 'loophole', seconds);
  } else if (kind === 'lab') {
    const mode = Number(canvas.dataset.artId || 0);
    ctx.save();
    ctx.scale(canvas.width / 360, canvas.height / 200);
    thumb(ctx, mode, seconds);
    ctx.restore();
  }
}

function initArtCanvases() {
  const canvases = [...document.querySelectorAll('canvas[data-art-kind]')];
  if (!canvases.length) return;
  for (const c of canvases) paintCanvas(c, 0.35);
  if (reducedMotion?.matches) return;

  const active = new Set();
  let frameId = 0;
  const start = performance.now();

  function loop(now) {
    frameId = 0;
    if (document.hidden || reducedMotion?.matches || !active.size) return;
    const t = (now - start) / 1000;
    for (const c of active) paintCanvas(c, t);
    frameId = requestAnimationFrame(loop);
  }

  function kick() {
    if (!frameId && active.size && !document.hidden && !reducedMotion?.matches) {
      frameId = requestAnimationFrame(loop);
    }
  }

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) active.add(entry.target);
          else active.delete(entry.target);
        }
        kick();
      },
      { rootMargin: '120px 0px' }
    );
    for (const c of canvases) io.observe(c);
  } else {
    for (const c of canvases) active.add(c);
    kick();
  }

  document.addEventListener('visibilitychange', kick);
}

function initShareButtons() {
  for (const btn of document.querySelectorAll('[data-copy-url]')) {
    btn.addEventListener('click', async () => {
      const url = btn.dataset.copyUrl || window.location.href;
      const status = document.getElementById(btn.dataset.statusId || 'copyStatus');
      const ok = await copyText(url);
      if (status) {
        status.textContent = ok ? 'Copied clean page link to clipboard.' : url;
      }
    });
  }
}

async function hydratePulseHub() {
  const feedHost = document.getElementById('livePulseStories');
  if (!feedHost) return;
  try {
    const res = await fetch('../assets/pulse_24h.json', { cache: 'no-cache' });
    if (!res.ok) return;
    const pulse = await res.json();
    if (!Array.isArray(pulse?.stories) || !pulse.stories.length) return;
    const stamp = document.getElementById('livePulseUpdated');
    if (stamp && pulse.updated_at) stamp.textContent = 'Updated ' + pulse.updated_at;
    feedHost.replaceChildren();
    for (const story of pulse.stories.slice(0, 5)) {
      const card = document.createElement('article');
      card.className = 'card';
      const top = document.createElement('div');
      const kicker = document.createElement('div');
      kicker.className = 'card-kicker';
      kicker.textContent = `${story.category || 'AI Pulse'} · ${story.source_name || 'Source'} · Impact ${story.impact_score || ''}`;
      const h3 = document.createElement('h3');
      h3.textContent = story.headline || '';
      const p = document.createElement('p');
      p.textContent = `${story.what_happened || ''} ${story.why_it_matters || ''}`.trim();
      top.append(kicker, h3, p);

      const foot = document.createElement('div');
      foot.className = 'card-foot';
      const srcUrl = typeof story.source_url === 'string' && story.source_url.startsWith('https://') ? story.source_url : '';
      if (srcUrl) {
        const a = document.createElement('a');
        a.href = srcUrl;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = 'Read primary source ↗';
        foot.append(a);
      }
      card.append(top, foot);
      feedHost.append(card);
    }
  } catch {}
}

initArtCanvases();
initShareButtons();
void hydratePulseHub();
