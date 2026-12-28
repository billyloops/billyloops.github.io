// Standalone Lab launcher & query-replay boot script for /labs/<slug>/ pages
// and animated canvas thumbnails on /labs/ and /missions/ directory hubs.
import { initEngagement } from './engagement.js?v=insights1';
import { readReplay } from './discovery-link.js?v=paired1';
import { drawMission } from './mission-art.js?v=stride1';
import { thumb } from './loop-art.js?v=cobalt1';
import { LAB_PATHS, labUrl } from './routes.js';
import { announceCopy } from './share-card.js';
import { copyText } from './clipboard.js';

const by = (id) => document.getElementById(id);
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
const motionAllowed = () => !reducedMotion?.matches;

// 1. Animate hero/card preview canvases on /labs/* and /missions/
function initPreviewCanvases() {
  const canvases = [...document.querySelectorAll('canvas[data-art-kind]')];
  if (!canvases.length) return;
  const paint = (c, sec) => {
    const ctx = c.getContext('2d');
    if (!ctx) return;
    if (c.dataset.artKind === 'mission') {
      drawMission(ctx, c.dataset.artId || 'mountain', sec);
    } else if (c.dataset.artKind === 'lab') {
      const idx = Number(c.dataset.artId || 0);
      ctx.save();
      ctx.scale(c.width / 360, c.height / 200);
      thumb(ctx, idx, sec);
      ctx.restore();
    }
  };
  for (const c of canvases) paint(c, 0.4);
  if (!motionAllowed()) return;

  let raf = 0;
  const t0 = performance.now();
  const visible = new Set();
  const tick = (now) => {
    raf = 0;
    if (document.hidden || !motionAllowed() || !visible.size) return;
    const sec = (now - t0) / 1000;
    for (const c of visible) paint(c, sec);
    raf = requestAnimationFrame(tick);
  };
  const kick = () => {
    if (!raf && visible.size && !document.hidden && motionAllowed()) raf = requestAnimationFrame(tick);
  };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visible.add(e.target);
        else visible.delete(e.target);
      }
      kick();
    }, { rootMargin: '120px 0px' });
    for (const c of canvases) io.observe(c);
  } else {
    for (const c of canvases) visible.add(c);
    kick();
  }
  document.addEventListener('visibilitychange', kick);
}

// 2. Parse ?replay=1&... or ?prompt=...&t=...&fork=1 query params on /labs/<slug>/
function parseStandaloneQuery(mode, search) {
  if (!search) return { autoOpen: false, options: undefined };
  const params = new URLSearchParams(search);
  if (mode === 'llm' && params.get('replay') === '1') {
    const replay = readReplay(params);
    if (replay) return { autoOpen: true, options: { replay } };
  }
  const prompt = params.get('prompt');
  const tok = params.has('tok') ? Number(params.get('tok')) : null;
  const head = params.has('head') ? Number(params.get('head')) : null;
  const t = params.has('t') ? Number(params.get('t')) : null;
  const p = params.has('p') ? Number(params.get('p')) : null;
  const fork = params.get('fork') === '1' ? true : params.get('fork') === '0' ? false : null;
  const hasOpts = Boolean(prompt) || tok !== null || head !== null || t !== null || p !== null || fork !== null;
  const autoOpen = hasOpts || params.get('open') === '1';
  return {
    autoOpen,
    options: hasOpts
      ? {
          prompt: prompt ? prompt.slice(0, 180) : null,
          exercise: prompt ? params.get('try') : null,
          ran: params.get('ran') === '1',
          tok: Number.isInteger(tok) && tok >= 0 ? tok : null,
          head: Number.isInteger(head) && head >= 0 && head <= 3 ? head : null,
          t: Number.isFinite(t) ? t : null,
          p: Number.isFinite(p) ? p : null,
          fork,
        }
      : undefined,
  };
}

initPreviewCanvases();

const pageMode = document.body?.dataset?.labPage || '';
if (pageMode && Object.hasOwn(LAB_PATHS, pageMode) && by('ikLab')) {
  const stats = initEngagement({ autoVisit: false });
  let labInstance = null;
  let bootPromise = null;

  async function getLab() {
    if (labInstance) return labInstance;
    if (!bootPromise) {
      bootPromise = Promise.all([
        import('./lab.js?v=paired1'),
        import('./lab-share.js?v=paired1'),
      ]).then(([{ initLab }, { initLabShare, syncLabShareLinks }]) => {
        labInstance = initLab({
          motionAllowed,
          onVisibilityChange: () => labInstance?.updateMotion(),
          onViewChange(nextMode) {
            if (nextMode) stats?.track?.('lab', nextMode);
            syncLabShareLinks();
            if (nextMode && nextMode !== pageMode && Object.hasOwn(LAB_PATHS, nextMode)) {
              // Keep URL aligned if user switches tabs inside the sandbox
              history.replaceState(history.state, '', LAB_PATHS[nextMode]);
            }
          },
          playSound: () => {},
        });
        initLabShare(labInstance);
        labInstance.updateMotion();
        return labInstance;
      });
    }
    return bootPromise;
  }

  for (const btn of document.querySelectorAll('[data-open-lab]')) {
    btn.addEventListener('click', async () => {
      const targetMode = btn.dataset.openLab || pageMode;
      const presetQuery = btn.dataset.labQuery || '';
      const parsed = parseStandaloneQuery(targetMode, presetQuery);
      const l = await getLab();
      l.open(targetMode, btn, parsed.options);
    });
  }

  const copyBtn = by('labPageCopyBtn');
  const copyStatus = by('labPageCopyStatus');
  copyBtn?.addEventListener('click', async () => {
    const url = labUrl(pageMode, window.location.search);
    const ok = await copyText(url);
    announceCopy(copyBtn, copyStatus, ok, 'Lab link copied', 'Copy address bar URL');
  });

  const initial = parseStandaloneQuery(pageMode, window.location.search);
  if (initial.autoOpen) {
    void getLab().then((l) => l.open(pageMode, by('labToggle') || document.body, initial.options));
  }
}
