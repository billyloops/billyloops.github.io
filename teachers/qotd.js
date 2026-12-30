// Shared offline weekday Bell-Ringer ("AI Question of the Day") schedule
// and K-12 curriculum standards metadata. Zero storage or network calls.
export const LESSON_ORDER = Object.freeze([
  'summary',
  'caption',
  'poll',
  'sound',
  'privacy',
  'voice',
  'sources',
  'prompt',
  'feed',
  'training',
  'reward',
  'errors',
]);

export const LESSON_STANDARDS = Object.freeze({
  summary: { slug: 'check-ai-summaries', minutes: 5, subject: 'ela', subjectLabel: 'ELA & Media', ai4k12: 'AI4K12 Big Idea 4', csta: 'CSTA 2-IC-20', iste: 'ISTE 1.3.b' },
  caption: { slug: 'photo-fact-checking', minutes: 5, subject: 'ela', subjectLabel: 'ELA & Media', ai4k12: 'AI4K12 Big Idea 5', csta: 'CSTA 2-IC-20', iste: 'ISTE 1.3.b' },
  poll: { slug: 'poll-percentages', minutes: 7, subject: 'math', subjectLabel: 'Math & Data', ai4k12: 'AI4K12 Big Idea 2', csta: 'CSTA 2-DA-08', iste: 'ISTE 1.5.b' },
  sound: { slug: 'test-ai-captions', minutes: 10, subject: 'cs', subjectLabel: 'CS & Science', ai4k12: 'AI4K12 Big Idea 1', csta: 'CSTA 2-IC-21', iste: 'ISTE 1.5.c' },
  privacy: { slug: 'ai-prompt-privacy', minutes: 5, subject: 'safety', subjectLabel: 'Advisory & Safety', ai4k12: 'AI4K12 Big Idea 5', csta: 'CSTA 2-IC-23', iste: 'ISTE 1.2.d' },
  voice: { slug: 'ai-voice-scams', minutes: 5, subject: 'safety', subjectLabel: 'Advisory & Safety', ai4k12: 'AI4K12 Big Idea 5', csta: 'CSTA 2-IC-23', iste: 'ISTE 1.2.b' },
  sources: { slug: 'check-ai-citations', minutes: 7, subject: 'ela', subjectLabel: 'ELA & Media', ai4k12: 'AI4K12 Big Idea 4', csta: 'CSTA 2-IC-20', iste: 'ISTE 1.3.b' },
  prompt: { slug: 'write-clear-ai-prompts', minutes: 7, subject: 'ela', subjectLabel: 'ELA & Media', ai4k12: 'AI4K12 Big Idea 4', csta: 'CSTA 2-AP-10', iste: 'ISTE 1.6.a' },
  feed: { slug: 'recommendation-algorithms', minutes: 7, subject: 'safety', subjectLabel: 'Advisory & Safety', ai4k12: 'AI4K12 Big Idea 2', csta: 'CSTA 2-IC-20', iste: 'ISTE 1.2.c' },
  training: { slug: 'training-data-shortcuts', minutes: 10, subject: 'cs', subjectLabel: 'CS & Science', ai4k12: 'AI4K12 Big Idea 3', csta: 'CSTA 2-IC-21', iste: 'ISTE 1.5.a' },
  reward: { slug: 'ai-reward-loopholes', minutes: 10, subject: 'cs', subjectLabel: 'CS & Science', ai4k12: 'AI4K12 Big Idea 3', csta: 'CSTA 2-AP-10', iste: 'ISTE 1.5.d' },
  errors: { slug: 'ai-accuracy-and-errors', minutes: 10, subject: 'math', subjectLabel: 'Math & Data', ai4k12: 'AI4K12 Big Idea 3', csta: 'CSTA 2-DA-08', iste: 'ISTE 1.3.d' },
});

// Anchor Monday: 2026-01-05 UTC. Counts Mon-Fri school days deterministically
// so consecutive weekdays never repeat and weekend prep previews upcoming Monday.
const ANCHOR_MONDAY_UTC = Date.UTC(2026, 0, 5);
const DAY_MS = 86_400_000;

export function schoolDayIndex(date = new Date()) {
  const utcMidnight = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const dow = new Date(utcMidnight).getUTCDay(); // 0=Sun .. 6=Sat
  let targetUtc = utcMidnight;
  let previewMonday = false;
  if (dow === 6) {
    targetUtc += 2 * DAY_MS;
    previewMonday = true;
  } else if (dow === 0) {
    targetUtc += 1 * DAY_MS;
    previewMonday = true;
  }
  const diffDays = Math.floor((targetUtc - ANCHOR_MONDAY_UTC) / DAY_MS);
  const fullWeeks = Math.floor(diffDays / 7);
  const rem = ((diffDays % 7) + 7) % 7;
  const weekdayCount = fullWeeks * 5 + Math.min(4, rem);
  return { weekdayCount, previewMonday };
}

export function pickBellRinger(date = new Date(), offset = 0) {
  const { weekdayCount, previewMonday } = schoolDayIndex(date);
  const safeOffset = Number.isInteger(offset) ? offset : 0;
  const total = LESSON_ORDER.length;
  const idx = (((weekdayCount + safeOffset) % total) + total) % total;
  const key = LESSON_ORDER[idx];
  return {
    key,
    index: idx,
    total,
    previewMonday: previewMonday && safeOffset === 0,
    meta: LESSON_STANDARDS[key],
  };
}

/**
 * Midnight-safe fixed student path: omits &qotd=1 so every signed-out device
 * opens this exact lesson question (answer hidden) even after midnight.
 */
export function buildFixedStudentPath(activityKey) {
  const safeKey = LESSON_ORDER.includes(activityKey) ? activityKey : LESSON_ORDER[0];
  return `/teachers/present/?activity=${safeKey}`;
}
