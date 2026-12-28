import { copyText } from './clipboard.js';
import { ORIGIN, missionUrl } from './routes.js';

let lastAnnouncement = '';
const feedbackTimers = new WeakMap();

function formatStreakTag(streak) {
  return Number.isInteger(streak) && streak >= 2 ? `  🔥${streak}` : '';
}

function formatEditionTag(edition) {
  if (Number.isInteger(edition) && edition > 0) return ` #${edition}`;
  if (typeof edition === 'string' && /^\d+$/.test(edition.trim())) return ` #${edition.trim()}`;
  return '';
}

// Zero-spoiler vertical emoji share cards across all playable formats.
// Never includes challenge titles, picked option indices, or answer text.
export function buildDailyEmojiShare({
  game,
  loopNumber = null,
  daily = true,
  won = false,
  followUpWon = null,
  streak = 0,
  seconds = null,
  date = '',
  path = '/',
} = {}) {
  const streakTag = daily ? formatStreakTag(streak) : '';
  const editionTag = daily ? `${formatEditionTag(loopNumber)} · Daily` : ' · Practice';
  const safePath = typeof path === 'string' && path.startsWith('/') ? path : '/' + String(path || '');
  const url = ORIGIN + safePath;

  if (game === 'real_or_ai') {
    const follow = typeof followUpWon === 'boolean' ? (followUpWon ? ' 🔍🟢' : ' 🔍🔴') : '';
    const grid = `📸 ${won ? '🟢' : '🔴'}${follow}${streakTag}`;
    const hook = won
      ? 'Spotted the AI photo — can you?'
      : 'This AI photo fooled me — test your eye:';
    return `Billy Loops · Real or AI?${editionTag}\n${grid}\n${hook}\n${url}`;
  }

  if (game === 'hallucination_hunter') {
    // Deliberately omits which numbered statement (1-4) was picked so group chats stay spoiler-free.
    const follow = typeof followUpWon === 'boolean' ? (followUpWon ? ' 🔍🟢' : ' 🔍🔴') : '';
    const grid = `🕵️ ${won ? '🟢' : '🔴'}${follow}${streakTag}`;
    const hook = won
      ? 'Caught the fabricated AI claim — your turn:'
      : 'Tricky AI fact-check — can you spot the false claim?';
    return `Billy Loops · Hallucination Hunter${editionTag}\n${grid}\n${hook}\n${url}`;
  }

  if (game === 'spot_the_scam') {
    const flags = Number.isInteger(won) ? Math.max(0, Math.min(3, won)) : won ? 3 : 0;
    const pins = '🚩'.repeat(flags) + '⚪'.repeat(3 - flags);
    const verify = typeof followUpWon === 'boolean' ? (followUpWon ? ' ✅' : ' ⚠️') : '';
    const grid = `🛡️ ${pins}${verify}${streakTag}`;
    const hook = followUpWon === false
      ? 'Found the phishing clues — test your scam radar:'
      : 'Spotted all 3 phishing clues + safe verification:';
    return `Billy Loops · Spot the Scam\n${grid}\n${hook}\n${url}`;
  }

  if (game === 'play_the_news') {
    const rounds = Array.isArray(won)
      ? [Boolean(won[0]), Boolean(won[1])]
      : [Number(won) >= 1, Number(won) >= 2];
    const score = Number(rounds[0]) + Number(rounds[1]);
    const r1 = rounds[0] ? '🟢' : '🔴';
    const r2 = rounds[1] ? '🟢' : '🔴';
    const timeTag = Number.isFinite(seconds) && seconds > 0 ? ` · ${Math.round(seconds)}s` : '';
    const dateTag = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? ` · ${date}` : editionTag;
    return (
      `Billy Loops · Play the News${dateTag}\n` +
      `🗞️ ${r1} ${r2}${timeTag}${streakTag}\n` +
      `${score}/2 evidence checks passed — can you spot the evidence? ${url}`
    );
  }

  return `Billy Loops\n${url}`;
}

const MISSION_ICONS = Object.freeze({
  loophole: '🪙',
  racing: '🏎️',
  mountain: '⛰️',
  hand: '🖐️',
  sketch: '✏️',
  walk: '🌬️',
  playground: '✨',
  duel: '🎯',
  sculptor: '🌌',
  pixel: '👾',
  compass: '🧭',
  forger: '💠',
});

export function buildMissionEmojiShare({ id, title, summary, question = '' } = {}) {
  if (typeof id !== 'string' || !Object.hasOwn(MISSION_ICONS, id)) return null;
  const cleanTitle = typeof title === 'string' && title.trim() ? title.trim() : 'AI Mission';
  const cleanSummary = typeof summary === 'string' ? summary.replace(/\s+/g, ' ').trim().slice(0, 240) : '';
  if (!cleanSummary) return null;
  const icon = MISSION_ICONS[id];
  const hook = typeof question === 'string' && question.trim() ? question.trim() : 'Can you beat this run?';
  const url = missionUrl(id);
  return `Billy Loops · ${cleanTitle}\n${icon} ${cleanSummary}\n${hook}\n${url}`;
}

// Accessible copy confirmation following Modern Web Guidance copy-button pattern:
// - Never disables the button (preserves keyboard focus and allows instant retry)
// - Announces outcome in an external role="status" element toggled via opacity/data-state
// - Appends NBSP on consecutive identical strings so VoiceOver re-announces repeat copies
export function announceCopy(button, statusEl, ok, okText = 'Score copied', failText = 'Copy failed') {
  if (!button) return;
  clearTimeout(feedbackTimers.get(button));
  button.removeAttribute('data-copied');
  button.removeAttribute('data-failed');

  let msg = ok ? okText : failText;
  if (msg === lastAnnouncement) msg += '\u00A0';
  lastAnnouncement = msg;

  if (statusEl) statusEl.textContent = '';
  void button.offsetWidth;
  button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
  if (statusEl) {
    statusEl.setAttribute('data-visible', 'true');
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        statusEl.textContent = msg;
      });
    } else {
      statusEl.textContent = msg;
    }
  }

  feedbackTimers.set(
    button,
    setTimeout(() => {
      button.removeAttribute('data-copied');
      button.removeAttribute('data-failed');
      if (statusEl) {
        statusEl.removeAttribute('data-visible');
        statusEl.textContent = '';
      }
    }, 2400)
  );
}

export async function copyShareCard(text, { button = null, statusEl = null, container = document.body } = {}) {
  const ok = await copyText(text, container);
  if (button) announceCopy(button, statusEl, ok);
  return ok;
}
