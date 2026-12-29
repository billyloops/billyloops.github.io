// Zero-PII daily AI Bell-Ringer embed widget.
// Reads only /teachers/activities.json; never writes storage, cookies, or analytics,
// and never renders teacher answer keys or solutions.
import { pickBellRinger } from '/teachers/qotd.js';

const params = new URLSearchParams(location.search);
const themeParam = params.get('theme');
if (themeParam === 'dark' || themeParam === 'light') {
  document.body.dataset.theme = themeParam;
} else if (themeParam === 'auto' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
  document.body.dataset.theme = 'dark';
}

const rawOffset = Number.parseInt(params.get('offset') || '0', 10);
const offset = Number.isInteger(rawOffset) && Math.abs(rawOffset) <= 12 ? rawOffset : 0;
const pick = pickBellRinger(new Date(), offset);

const by = (id) => document.getElementById(id);

if (by('embedKicker')) {
  by('embedKicker').textContent =
    (pick.previewMonday ? 'Monday’s' : 'Today’s') + ` AI Bell-Ringer · ${pick.meta.minutes} min`;
}
if (by('embedStandards')) {
  by('embedStandards').textContent = `${pick.meta.subjectLabel} · ${pick.meta.ai4k12} · ${pick.meta.csta}`;
}
if (by('embedProjectLink')) {
  by('embedProjectLink').href = `https://billyloops.com/teachers/present/?activity=${pick.key}&qotd=1`;
}
if (by('embedGuideLink')) {
  by('embedGuideLink').href = `https://billyloops.com/teachers/${pick.meta.slug}/`;
}

fetch('/teachers/activities.json', { cache: 'no-cache' })
  .then((res) => (res.ok ? res.json() : null))
  .then((lessons) => {
    const lesson = lessons?.[pick.key];
    if (!lesson) return;
    if (by('embedTitle') && lesson.title) by('embedTitle').textContent = lesson.title;
    if (by('embedPrompt') && lesson.question) by('embedPrompt').textContent = lesson.question;
  })
  .catch(() => {});
