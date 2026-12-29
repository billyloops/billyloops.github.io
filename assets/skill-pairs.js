// Six verified Photo <-> Claim practice pairs that exercise the same evidence skill twice.
// Practice links always include `&practice=1` so they leave the daily streak untouched.

export const SKILL_PAIRS = Object.freeze([
  {
    skill: 'dates',
    label: 'Check a date',
    photoId: 'fox',
    photoKey: 'fox-d62bcc0949',
    photoTitle: 'Red fox',
    claimId: 'snow-photo',
    claimTitle: 'The mystery snow photo',
    lessonHref: '/teachers/photo-fact-checking/',
    lessonTitle: 'Photo fact-checking',
    photoToClaimTip: 'A dated archive shows when a photo already existed, while leaving its capture date open. Try the same check on a snow claim (keeps your streak unchanged).',
    claimToPhotoTip: 'Now test the same date check on a photo pair with an original wildlife archive link (keeps your streak unchanged).',
  },
  {
    skill: 'sources',
    label: 'Trace a source',
    photoId: 'turtle',
    photoKey: 'turtle-2a4ecfa426',
    photoTitle: 'Sea turtle',
    claimId: 'the-library-citation',
    claimTitle: 'The library citation',
    lessonHref: '/teachers/check-ai-citations/',
    lessonTitle: 'AI citations',
    photoToClaimTip: 'Open the underlying record — can you spot when a library citation misses what the source actually says?',
    claimToPhotoTip: 'Try tracing an original photo source on the Sea turtle pair (keeps your streak unchanged).',
  },
  {
    skill: 'independent',
    label: 'Count sources',
    photoId: 'volcano',
    photoKey: 'volcano-86d192827a',
    photoTitle: 'Volcanic eruption',
    claimId: 'one-source',
    claimTitle: 'Two headlines, one source',
    lessonHref: '/teachers/check-ai-citations/',
    lessonTitle: 'AI citations',
    photoToClaimTip: 'Do two headlines mean two independent checks, or one announcement repeated? Try this claim round next.',
    claimToPhotoTip: 'Practice checking independent photo evidence on the Volcanic eruption pair next.',
  },
  {
    skill: 'tests',
    label: 'Test fairly',
    photoId: 'guitar',
    photoKey: 'guitar-7bfbd500f1',
    photoTitle: 'Acoustic guitar',
    claimId: 'which-battery-lasts',
    claimTitle: 'Which battery lasts',
    lessonHref: '/teachers/test-ai-captions/',
    lessonTitle: 'Speech recognition',
    photoToClaimTip: 'Which conditions must stay fixed for a comparison to mean anything? Try Which battery lasts next.',
    claimToPhotoTip: 'Try the paired Acoustic guitar photo check next (keeps your streak unchanged).',
  },
  {
    skill: 'selection',
    label: 'Check the sample',
    photoId: 'pizza',
    photoKey: 'pizza-ee749bff1f',
    photoTitle: 'Pizza',
    claimId: 'review-filter',
    claimTitle: 'The five-star sample',
    lessonHref: '/teachers/ai-accuracy-and-errors/',
    lessonTitle: 'Accuracy and errors',
    photoToClaimTip: 'Which examples were left out? Test sample selection on The five-star sample next.',
    claimToPhotoTip: 'Try the paired Pizza photo check next (keeps your streak unchanged).',
  },
  {
    skill: 'wording',
    label: 'Check the wording',
    photoId: 'bison',
    photoKey: 'bison-69b23cffbf',
    photoTitle: 'American bison',
    claimId: 'conditional-quote',
    claimTitle: 'The quote that changed',
    lessonHref: '/teachers/check-ai-summaries/',
    lessonTitle: 'AI summaries',
    photoToClaimTip: 'Find the single word that turns a possibility into a promise in The quote that changed.',
    claimToPhotoTip: 'Try the paired American bison photo check next (keeps your streak unchanged).',
  },
]);

export function photoPracticeHref(pair) {
  return '/real-or-ai/?round=' + encodeURIComponent(pair.photoKey) + '&practice=1';
}

export function claimPracticeHref(pair) {
  return '/hallucination-hunter/?round=' + encodeURIComponent(pair.claimId) + '&practice=1';
}

export function pairedPracticeFor(round) {
  if (!round || typeof round !== 'object') return null;
  const id = round.id;
  for (const pair of SKILL_PAIRS) {
    if (round.type === 'real_or_ai' && id === pair.photoId) {
      return {
        skill: pair.skill,
        label: pair.label,
        title: pair.claimTitle,
        game: 'Hallucination Hunter',
        href: claimPracticeHref(pair),
        tip: pair.photoToClaimTip,
        lessonHref: pair.lessonHref,
      };
    }
    if (round.type === 'hallucination_hunter' && id === pair.claimId) {
      return {
        skill: pair.skill,
        label: pair.label,
        title: pair.photoTitle,
        game: 'Real or AI?',
        href: photoPracticeHref(pair),
        tip: pair.claimToPhotoTip,
        lessonHref: pair.lessonHref,
      };
    }
  }
  return null;
}

export function pairedPickMarkup(pair, hostName = 'Billy') {
  if (!pair) return '';
  const guide = String(hostName || 'Billy').toLowerCase();
  const safeHost = String(hostName || 'Billy');
  return `<a class="family-pick skill-pair-pick" data-guide="${guide}" data-skill-pair="${pair.skill}" href="${pair.href}">
    <span class="guide-face" aria-hidden="true"></span>
    <span class="pick-copy"><span class="pick-by">Try the same skill · ${pair.label} (${safeHost})</span>
      <strong>${pair.title}</strong><span class="pick-tip">${pair.tip}</span></span>
    <svg class="pick-go" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>
  </a>`;
}
