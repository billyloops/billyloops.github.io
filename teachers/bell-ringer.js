// Hydrates the "AI Question of the Day (Bell-Ringer)" spotlight, midnight-safe student link copy buttons,
// and 1-click embed generator on /teachers/ directly from the static lesson cards—zero extra network requests or storage.
import { LESSON_ORDER, buildFixedStudentPath, pickBellRinger } from '/teachers/qotd.js';
import { ORIGIN } from '/assets/routes.js';
import { buildEmbedSnippet } from '/teachers/embed/snippet.js';
import { copyText } from '/assets/clipboard.js';

const fixedStudentUrl = (key) => ORIGIN + buildFixedStudentPath(key);

const copyTimers = new WeakMap();
let lastCopyAnnouncement = '';

async function copyWithFeedback(button, statusEl, text, okMsg = 'Fixed student link copied') {
  const ok = await copyText(text);
  clearTimeout(copyTimers.get(button));
  let msg = ok ? okMsg : 'Copy failed — select link manually';
  if (msg === lastCopyAnnouncement) msg += '\u00A0';
  lastCopyAnnouncement = msg;
  button.toggleAttribute('data-copied', ok);
  button.toggleAttribute('data-failed', !ok);
  if (statusEl) statusEl.textContent = msg;
  copyTimers.set(button, setTimeout(() => {
    button.removeAttribute('data-copied');
    button.removeAttribute('data-failed');
    if (statusEl) statusEl.textContent = '';
  }, 2400));
}

const banner = document.getElementById('bell-ringer');
if (banner) {
  let offset = 0;
  let activeKey = LESSON_ORDER[0];
  const by = (id) => document.getElementById(id);

  function renderSpotlight() {
    const pick = pickBellRinger(new Date(), offset);
    activeKey = pick.key;
    const card = document.getElementById(pick.key);
    if (!card) return;

    const titleLink = card.querySelector('h3 a');
    const summaryP = card.querySelector('h3 + p');
    const headingText = titleLink ? titleLink.textContent.replace('→', '').trim() : '';
    const descText = summaryP ? summaryP.textContent.trim() : '';

    if (by('qotdKicker')) {
      by('qotdKicker').textContent = offset !== 0
        ? `Bell-Ringer Preview (${offset > 0 ? '+' + offset : offset}d) · ${pick.meta.minutes} min`
        : `${pick.previewMonday ? 'Monday’s' : 'Today’s'} AI Bell-Ringer · ${pick.meta.minutes} min`;
    }
    if (by('qotdHeading') && headingText) by('qotdHeading').textContent = headingText;
    if (by('qotdDesc') && descText) by('qotdDesc').textContent = descText;
    if (by('qotdStandards')) {
      by('qotdStandards').textContent = `${pick.meta.subjectLabel} · ${pick.meta.ai4k12} · ${pick.meta.csta} · ${pick.meta.iste}`;
    }
    if (by('qotdProjectLink')) {
      by('qotdProjectLink').href = offset === 0
        ? `/teachers/present/?activity=${pick.key}&qotd=1`
        : `/teachers/present/?activity=${pick.key}&qotd=1&offset=${offset}`;
    }
    if (by('qotdGuideLink')) {
      by('qotdGuideLink').href = `/teachers/${pick.meta.slug}/`;
    }
    if (by('qotdSheetLink')) {
      by('qotdSheetLink').href = `/teachers/${pick.key}-student.pdf`;
    }
  }

  by('qotdCopyLinkBtn')?.addEventListener('click', (e) => {
    copyWithFeedback(
      e.currentTarget,
      by('qotdCopyStatus'),
      fixedStudentUrl(activeKey),
      'Copied fixed student link (stays locked past midnight)',
    );
  });

  by('qotdNextBtn')?.addEventListener('click', () => {
    offset = (offset + 1) % 12;
    renderSpotlight();
  });

  renderSpotlight();
}

// Add 1-click midnight-safe Copy fixed link button to all 12 activity cards
const activitiesGrid = document.getElementById('activities');
if (activitiesGrid) {
  for (const key of LESSON_ORDER) {
    const card = document.getElementById(key);
    const actions = card?.querySelector('.actions');
    if (!actions || actions.querySelector('[data-copy-activity-link]')) continue;
    const wrap = document.createElement('span');
    wrap.className = 'copy-wrap';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'copy-link-btn';
    btn.dataset.copyActivityLink = key;
    btn.textContent = 'Copy student link';
    const status = document.createElement('span');
    status.className = 'copy-status';
    status.setAttribute('role', 'status');
    btn.addEventListener('click', () => {
      copyWithFeedback(btn, status, fixedStudentUrl(key), 'Copied');
    });
    wrap.append(btn, status);
    actions.append(wrap);
  }
}

const embedBox = document.getElementById('embed-bell-ringer');
if (embedBox) {
  let theme = 'light';
  let lastMsg = '';
  const codeEl = document.getElementById('embedCodeSnippet');
  const previewEl = document.getElementById('previewEmbedLink');
  const copyBtn = document.getElementById('copyEmbedBtn');
  const statusEl = document.getElementById('copyEmbedStatus');
  const themeBtns = [...embedBox.querySelectorAll('[data-embed-theme]')];

  function updateEmbed() {
    const snippet = buildEmbedSnippet(theme);
    if (codeEl) codeEl.textContent = snippet;
    if (previewEl) previewEl.href = `/teachers/embed/?theme=${theme}`;
    for (const btn of themeBtns) {
      btn.setAttribute('aria-pressed', String(btn.dataset.embedTheme === theme));
    }
  }

  for (const btn of themeBtns) {
    btn.addEventListener('click', () => {
      theme = btn.dataset.embedTheme === 'dark' ? 'dark' : 'light';
      updateEmbed();
    });
  }

  copyBtn?.addEventListener('click', async () => {
    const ok = await copyText(buildEmbedSnippet(theme));
    let msg = ok ? 'Embed code copied' : 'Select and copy the snippet above';
    if (msg === lastMsg) msg += '\u00A0';
    lastMsg = msg;
    if (statusEl) statusEl.textContent = msg;
  });

  updateEmbed();
}
