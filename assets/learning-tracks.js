/**
 * Billy Loops Guided Learning Tracks (4 named 3-game progressions).
 * Pure ES module safe in both browser DOM and Node unit tests, with graceful
 * fallback when browser storage is blocked or disabled.
 */

export const TRACKS_STORAGE_KEY = 'billyloops.tracks.v1';

export const GUIDED_TRACKS = [
  {
    id: 'detective',
    name: 'AI Detective',
    tag: 'Track 01 · Media & Evidence',
    accent: '#78f6d5',
    summary: 'Spot AI-generated photos, catch false claims, and inspect a viral video clip against the original.',
    steps: [
      { title: 'Real or AI?', href: '/real-or-ai/', role: 'First game' },
      { title: 'Hallucination Hunter', href: '/hallucination-hunter/', role: 'Next activity' },
      { title: 'The Deepfake Detective', href: '/ai-news-lab/detective/', role: 'Final challenge' },
    ],
  },
  {
    id: 'builder',
    name: 'AI Builder',
    tag: 'Track 02 · Prompts & Agents',
    accent: '#c7b6ff',
    summary: 'Write clearer instructions, build your own playable rules, and debug a 6-node AI agent loop.',
    steps: [
      { title: 'Fix the Prompt', href: '/games/fix-the-prompt/', role: 'First game' },
      { title: 'AI Creator Studio', href: '/creator-studio/', role: 'Next activity' },
      { title: 'Glass-Box AI Agent Lab', href: '/agent-lab/', role: 'Final challenge' },
    ],
  },
  {
    id: 'engineer',
    name: 'AI Engineer',
    tag: 'Track 03 · How Models Work',
    accent: '#8adaff',
    summary: 'Test neural generalization on a winding track, fly through 3D attention beams, and route MoE tokens.',
    steps: [
      { title: 'Neural Racing', href: '/games/neural-racing/', role: 'First game' },
      { title: 'Attention Galaxy 3D', href: '/games/attention-galaxy/', role: 'Next activity' },
      { title: 'MoE Switchboard 3D', href: '/games/moe-router/', role: 'Final challenge' },
    ],
  },
  {
    id: 'safety',
    name: 'AI Safety',
    tag: 'Track 04 · Scams & Defenses',
    accent: '#ffc991',
    summary: 'Flag phishing clues, test 3-second voice cloning forensics, and defend an assistant against prompt injection.',
    steps: [
      { title: 'Spot the Scam', href: '/spot-the-scam/', role: 'First game' },
      { title: 'Voice & Deepfake Lab', href: '/voice-lab/', role: 'Next activity' },
      { title: 'AI Safety Red-Team', href: '/red-team/', role: 'Final challenge' },
    ],
  },
];

function safeStorage(storage) {
  if (storage !== undefined) return storage;
  try {
    return typeof globalThis !== 'undefined' ? globalThis.localStorage || null : null;
  } catch {
    return null;
  }
}

export function readTrackProgress(storage) {
  const store = safeStorage(storage);
  if (!store) return {};
  try {
    const raw = store.getItem(TRACKS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean = {};
    for (const track of GUIDED_TRACKS) {
      const allowed = new Set(track.steps.map((s) => s.href));
      const list = Array.isArray(parsed[track.id]) ? parsed[track.id] : [];
      clean[track.id] = [...new Set(list.filter((href) => allowed.has(href)))];
    }
    return clean;
  } catch {
    return {};
  }
}

function writeTrackProgress(progress, storage) {
  const store = safeStorage(storage);
  if (!store) return false;
  try {
    store.setItem(TRACKS_STORAGE_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function markTrackStep(trackId, stepHref, storage) {
  const track = GUIDED_TRACKS.find((t) => t.id === trackId);
  if (!track || !track.steps.some((s) => s.href === stepHref)) return readTrackProgress(storage);
  const progress = readTrackProgress(storage);
  const current = new Set(progress[trackId] || []);
  current.add(stepHref);
  progress[trackId] = track.steps.map((s) => s.href).filter((href) => current.has(href));
  writeTrackProgress(progress, storage);
  return progress;
}

export function toggleTrackStep(trackId, stepHref, storage) {
  const track = GUIDED_TRACKS.find((t) => t.id === trackId);
  if (!track || !track.steps.some((s) => s.href === stepHref)) return readTrackProgress(storage);
  const progress = readTrackProgress(storage);
  const current = new Set(progress[trackId] || []);
  if (current.has(stepHref)) current.delete(stepHref);
  else current.add(stepHref);
  progress[trackId] = track.steps.map((s) => s.href).filter((href) => current.has(href));
  writeTrackProgress(progress, storage);
  return progress;
}

export function trackSummary(track, progress = {}) {
  const doneSet = new Set(Array.isArray(progress[track.id]) ? progress[track.id] : []);
  const doneCount = track.steps.filter((s) => doneSet.has(s.href)).length;
  const total = track.steps.length;
  const nextStep = track.steps.find((s) => !doneSet.has(s.href)) || track.steps[0];
  const complete = doneCount === total;
  const ctaLabel = complete
    ? `Replay ${track.name} →`
    : doneCount === 0
      ? `Start ${track.name} →`
      : `Continue: ${nextStep.title} →`;
  return { doneCount, total, complete, nextStep, ctaLabel, doneSet };
}

export function mountGuidedTracks(sectionEl, { storage } = {}) {
  if (!sectionEl) return null;
  const grid = sectionEl.querySelector('[data-tracks-grid]') || sectionEl;
  const statusEl = sectionEl.querySelector('[data-tracks-status]');
  const doc = sectionEl.ownerDocument;

  function render() {
    const progress = readTrackProgress(storage);
    const frag = doc.createDocumentFragment();
    let totalDone = 0;
    let totalSteps = 0;

    for (const track of GUIDED_TRACKS) {
      const info = trackSummary(track, progress);
      totalDone += info.doneCount;
      totalSteps += info.total;

      const card = doc.createElement('article');
      card.className = 'gt-card';
      card.dataset.trackId = track.id;
      card.style.setProperty('--gt-accent', track.accent);

      const head = doc.createElement('div');
      head.className = 'gt-head';

      const tag = doc.createElement('span');
      tag.className = 'gt-tag';
      tag.textContent = track.tag;

      const badge = doc.createElement('span');
      badge.className = info.complete ? 'gt-badge is-done' : 'gt-badge';
      badge.textContent = info.complete ? '3/3 Complete' : `${info.doneCount}/${info.total} tried`;
      head.append(tag, badge);

      const title = doc.createElement('h3');
      title.textContent = track.name;

      const desc = doc.createElement('p');
      desc.className = 'gt-desc';
      desc.textContent = track.summary;

      const list = doc.createElement('ol');
      list.className = 'gt-steps';

      track.steps.forEach((step, idx) => {
        const done = info.doneSet.has(step.href);
        const li = doc.createElement('li');
        li.className = done ? 'gt-step is-done' : 'gt-step';

        const toggleBtn = doc.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.className = 'gt-check';
        toggleBtn.setAttribute('aria-pressed', String(done));
        toggleBtn.setAttribute('aria-label', `${done ? 'Unmark' : 'Mark'} ${step.title} in ${track.name}`);
        toggleBtn.textContent = done ? '✓' : String(idx + 1);
        toggleBtn.addEventListener('click', () => {
          toggleTrackStep(track.id, step.href, storage);
          render();
        });

        const link = doc.createElement('a');
        link.className = 'gt-step-link';
        link.href = step.href;
        link.textContent = step.title;
        link.addEventListener('click', () => {
          markTrackStep(track.id, step.href, storage);
        });

        const role = doc.createElement('small');
        role.className = 'gt-role';
        role.textContent = step.role;

        li.append(toggleBtn, link, role);
        list.append(li);
      });

      const cta = doc.createElement('a');
      cta.className = 'gt-cta';
      cta.href = info.nextStep.href;
      cta.textContent = info.ctaLabel;
      cta.addEventListener('click', () => {
        markTrackStep(track.id, info.nextStep.href, storage);
      });

      card.append(head, title, desc, list, cta);
      frag.append(card);
    }

    grid.replaceChildren(frag);
    if (statusEl) {
      statusEl.textContent = totalDone > 0
        ? `${totalDone} of ${totalSteps} track steps tried in this browser (saved locally, zero login).`
        : 'Pick any 3-step path below — progress stays private in this browser with zero login.';
    }
    sectionEl.hidden = false;
  }

  render();
  return { render };
}
