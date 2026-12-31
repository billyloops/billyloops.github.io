/**
 * AI Explorer Passport & Daily 3-Minute AI Workout UI (`passport/main.js`)
 */
import {
  PASSPORT_BADGES,
  PASSPORT_STORAGE_KEY,
  todayLocalDateKey,
  getExplorerRank,
  computeStreakDays,
  loadPassportState,
  savePassportState,
  awardPassportBadge,
  getDailyWorkout,
  formatPassportShareText,
} from '../assets/passport-store.js?v=verified2';
import {renderFamily, showDestination} from './family-map.js?v=champion1';
import {renderChampion} from './champion.js?v=1';
import {mountGuidedTracks} from '../assets/learning-tracks.js?v=1';

const $ = (id) => document.getElementById(id);
const todayKey = todayLocalDateKey();
let toastTimer = 0;

function showToast(msg) {
  const el = $('ppToast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

function escapeHtml(s) {
  return String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function renderPassport() {
  const state = loadPassportState();
  const earnedCount = PASSPORT_BADGES.filter((b) => Boolean(state.earned[b.id])).length;
  const rank = getExplorerRank(earnedCount);
  const streak = computeStreakDays(state.activeDates, todayKey);

  $('rankDisplay').textContent = `${rank.icon} ${rank.title}`;
  $('streakDisplay').textContent = `🔥 ${streak} day${streak === 1 ? '' : 's'}`;
  $('countDisplay').textContent = `${earnedCount} / ${PASSPORT_BADGES.length}`;
  $('workoutDateBadge').textContent = todayKey;

  // Render Today's 3-Minute AI Workout
  const workout = getDailyWorkout(todayKey);
  $('workoutGrid').innerHTML = workout
    .map((item) => {
      const done = state.earned[item.badgeId] === todayKey || state.workoutDone[item.badgeId] === todayKey;
      return `<article class="pp-workout-card ${done ? 'is-done' : ''}">
        <div class="pp-wk-meta">
          <span>Step ${item.step} · ${escapeHtml(item.kind)}</span>
          <span>${done ? '✅ Completed' : `⏱️ ${item.duration}`}</span>
        </div>
        <h3>${escapeHtml(item.title)}</h3>
        <div class="pp-wk-actions">
          <a class="pp-link-btn" href="${escapeHtml(item.url)}">${done ? 'Play Again →' : 'Launch Now →'}</a>
          <button type="button" class="pp-mini-btn" data-workout="${escapeHtml(item.badgeId)}" ${done ? 'disabled' : ''}>${done ? 'Done today ✓' : 'Mark practiced'}</button>
        </div>
      </article>`;
    })
    .join('');

  renderFamily(state);
  const champion=renderChampion(state);
  mountGuidedTracks($('guidedTracks'));
  // Only the two reading activities still support self-reported stamps.
  $('badgesGrid').innerHTML = PASSPORT_BADGES.map((b) => {
    const earnedDate = state.earned[b.id];
    const earned = Boolean(earnedDate);
    return `<article id="badge-${b.id}" class="pp-badge-card ${earned ? 'is-earned' : ''}">
      <div class="pp-badge-top">
        <span class="pp-badge-icon" aria-hidden="true">${b.icon}</span>
        <span class="pp-stamp-tag">${earned ? `✓ ${escapeHtml(String(earnedDate))}` : 'Locked'}</span>
      </div>
      <h3>${escapeHtml(b.name)}</h3>
      <span class="pp-badge-src">${escapeHtml(b.source)}</span>
      <p class="pp-badge-desc">${escapeHtml(b.howToEarn)}</p>
      ${champion && b.category==='Family Adventure' ? '<a class="champion-link" href="#family-champion">View your Family Champion certificate →</a>' : ''}
      <div class="pp-badge-foot">
        <a class="pp-link-btn" href="${escapeHtml(b.url)}">${earned ? 'Replay →' : 'Earn Now →'}</a>
        ${b.category === 'Family Adventure' ? '<a class="map-return" href="#family-adventures">Map ↑</a>' : ['cinema-watcher', 'rsi-tracker'].includes(b.id) ? `<button type="button" class="pp-mini-btn" data-stamp="${escapeHtml(b.id)}">${earned ? '✓' : 'Mark read'}</button>` : ''}
      </div>
    </article>`;
  }).join('');

  $('sharePreviewBox').textContent = formatPassportShareText(state, todayKey);

  // Daily practice and durable game achievements have different meanings.
  document.querySelectorAll('[data-workout]').forEach(btn => {
    btn.addEventListener('click', () => {
      const latest = loadPassportState();
      latest.workoutDone[btn.dataset.workout] = todayKey;
      if (!savePassportState(latest)) return showToast('Practice could not be saved in this browser.');
      renderPassport();
      document.querySelector('[data-workout="' + btn.dataset.workout + '"]')?.previousElementSibling?.focus({preventScroll:true});
      showToast('Practice saved for today. Earn game stamps by playing.');
    });
  });
  // Wire stamp buttons
  document.querySelectorAll('[data-stamp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.stamp;
      if (!awardPassportBadge(id, { dateKey: todayKey })) return showToast('Stamp could not be saved.');
      renderPassport();
      showToast('Passport stamp unlocked & streak updated!');
    });
  });
}

async function copyShareGrid() {
  const txt = $('sharePreviewBox').textContent;
  try {
    await navigator.clipboard.writeText(txt);
    showToast('Copied Wordle-style Passport grid to clipboard!');
  } catch {
    showToast('Select and copy the Passport grid below.');
  }
}

function downloadPassportPng() {
  const state = loadPassportState();
  const earnedCount = PASSPORT_BADGES.filter((b) => Boolean(state.earned[b.id])).length;
  const rank = getExplorerRank(earnedCount);
  const streak = computeStreakDays(state.activeDates, todayKey);

  const c = document.createElement('canvas');
  c.width = 1200;
  c.height = 304 + Math.ceil(PASSPORT_BADGES.length / 3) * 104;
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 1200, c.height);
  g.addColorStop(0, '#061124');
  g.addColorStop(1, '#0b223e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1200, c.height);

  ctx.strokeStyle = '#34f5c5';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 1152, c.height - 48);

  ctx.fillStyle = '#38bdf8';
  ctx.font = '800 24px Inter, system-ui, sans-serif';
  ctx.fillText(`BILLY LOOPS · AI EXPLORER PASSPORT (${todayKey})`, 56, 86);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 48px Inter, system-ui, sans-serif';
  ctx.fillText(`${rank.icon} ${rank.title}`, 56, 158);

  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 28px Inter, system-ui, sans-serif';
  ctx.fillText(`🔥 ${streak}-Day Streak   ·   ${earnedCount} / ${PASSPORT_BADGES.length} Holographic Stamps Earned`, 56, 212);

  PASSPORT_BADGES.forEach((b, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const rowSize = Math.min(3, PASSPORT_BADGES.length - row * 3);
    const x = 58 + (3 - rowSize) * 184 + col * 368;
    const y = 236 + row * 104;
    const earned = Boolean(state.earned[b.id]);

    ctx.fillStyle = earned ? 'rgba(16, 185, 129, 0.22)' : 'rgba(30, 41, 59, 0.55)';
    ctx.strokeStyle = earned ? '#34f5c5' : 'rgba(148, 163, 184, 0.32)';
    ctx.lineWidth = 2;
    ctx.fillRect(x, y, 348, 93);
    ctx.strokeRect(x, y, 348, 93);

    ctx.fillStyle = earned ? '#f8fafc' : '#94a3b8';
    ctx.font = '800 22px Inter, system-ui, sans-serif';
    ctx.fillText(`${b.icon} ${b.name}`, x + 16, y + 39, 316);
    ctx.font = '600 16px Inter, system-ui, sans-serif';
    ctx.fillStyle = earned ? '#34f5c5' : '#64748b';
    ctx.fillText(earned ? `✓ EARNED ${state.earned[b.id]}` : 'LOCKED', x + 16, y + 72);
  });

  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 20px Inter, system-ui, sans-serif';
  ctx.fillText(`Collect all ${PASSPORT_BADGES.length} AI Explorer badges at billyloops.com/passport/`, 56, c.height - 46);

  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = `billyloops-ai-passport-${todayKey}.png`;
  a.click();
  showToast('Saved AI Explorer Passport Card (.png)!');
}

$('copyEmojiBtn').addEventListener('click', copyShareGrid);
$('copyEmojiBtn2').addEventListener('click', copyShareGrid);
$('downloadPngBtn').addEventListener('click', downloadPassportPng);
$('resetPassportBtn').addEventListener('click', () => {
  if (!savePassportState({ earned: {}, activeDates: [], workoutDone: {} })) return showToast('Passport could not be reset.');
  renderPassport();
  showToast('Local Passport reset.');
});

try {
  // Check read access only. Viewing the map should never change a passport.
  localStorage.getItem(PASSPORT_STORAGE_KEY);
} catch {
  $('map-storage').hidden=false;
  $('storage-label').textContent='Local storage unavailable';
}

renderPassport();
window.addEventListener('hashchange', () => {
  renderFamily(loadPassportState());
  showDestination();
});
window.addEventListener('pageshow', event => { if (event.persisted) renderPassport(); });
window.addEventListener('storage', event => {
  if (!event.key || event.key === PASSPORT_STORAGE_KEY) renderPassport();
});
