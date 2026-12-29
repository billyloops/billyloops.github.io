// Hydrates the "AI Question of the Day (Bell-Ringer)" spotlight and 1-click embed generator on /teachers/
// directly from the static lesson cards—zero extra network requests or storage.
import { pickBellRinger } from '/teachers/qotd.js';
import { buildEmbedSnippet } from '/teachers/embed/snippet.js';
import { copyText } from '/assets/clipboard.js';

const banner = document.getElementById('bell-ringer');
if (banner) {
  let offset = 0;
  const by = (id) => document.getElementById(id);

  function renderSpotlight() {
    const pick = pickBellRinger(new Date(), offset);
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

  by('qotdNextBtn')?.addEventListener('click', () => {
    offset = (offset + 1) % 12;
    renderSpotlight();
  });

  renderSpotlight();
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
