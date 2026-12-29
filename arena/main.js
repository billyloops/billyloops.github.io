import { setFamilyPick } from '../assets/family-picks.js?v=pickstats1';
/**
 * Blind Frontier Model Arena & Daily News-to-Game UI Controller (`arena/main.js`)
 */
import {
  ARENA_ROUNDS,
  buildBlindMatchup,
  tallyVotes,
  explainArenaByDepth,
} from './arena-engine.js';
import { counter, bindPlayStats } from '../assets/engagement.js?v=stats34';
import { awardPassportBadge } from '../assets/passport-store.js?v=earned1';

const DEPTH_KEY = 'billyloops.depth_lens.v1';
const VOTES_KEY = 'billyloops.arena.votes.v1';
const SEED_KEY = 'billyloops.arena.seed.v1';
const $ = (id) => document.getElementById(id);

const params = new URLSearchParams(window.location.search);
let currentDepth = ['curious', 'power', 'builder'].includes(params.get('depth'))
  ? params.get('depth')
  : (() => {
      try {
        const s = localStorage.getItem(DEPTH_KEY);
        if (['curious', 'power', 'builder'].includes(s)) return s;
      } catch {}
      return 'curious';
    })();

let sessionSeed = (() => {
  try {
    const saved = Number(localStorage.getItem(SEED_KEY));
    if (saved > 0) return saved;
    const fresh = Math.floor(Math.random() * 9000) + 100;
    localStorage.setItem(SEED_KEY, String(fresh));
    return fresh;
  } catch {
    return 101;
  }
})();

let votes = (() => {
  try {
    return JSON.parse(localStorage.getItem(VOTES_KEY) || '{}') || {};
  } catch {
    return {};
  }
})();

let currentRoundId = ARENA_ROUNDS[0].id;
let toastTimer = 0;

function showToast(msg) {
  const el = $('arToast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

function escapeHtml(s) {
  return String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function renderLens() {
  const info = explainArenaByDepth(currentDepth);
  $('arLensBadge').textContent = info.badge;
  $('arLensBody').textContent = info.body;
  document.querySelectorAll('.ar-depth-btn').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.depth === currentDepth));
  });
}

function renderMatchup() {
  const { round, sideA, sideB } = buildBlindMatchup(currentRoundId, sessionSeed);
  const myVote = votes[round.id] || null;
  const revealed = Boolean(myVote);

  $('roundTierPill').textContent = round.tier;
  $('roundPromptText').textContent = round.prompt;
  $('roundStatusText').textContent = revealed
    ? `Unlocked! You voted: ${myVote === 'tie' ? 'Tie' : myVote}`
    : 'Names hidden until you vote';

  $('responseA').textContent = sideA.response;
  $('responseB').textContent = sideB.response;

  $('cardA').classList.toggle('is-winner', myVote === sideA.modelName);
  $('cardB').classList.toggle('is-winner', myVote === sideB.modelName);

  $('compareSplit').hidden = !revealed;
  $('compareSplit').setAttribute('aria-expanded', 'false');
  $('compareSplit').textContent = 'Compare sample votes';
  $('reasonPrompt').textContent = revealed
    ? 'Does knowing the names change your view? The optional split is an example, not live voting.'
    : 'Which answer would you use? Think of one reason before voting.';
  if (revealed) {
    $('labelA').textContent = `🤖 ${sideA.modelName} (${sideA.lab})`;
    $('labelB').textContent = `🤖 ${sideB.modelName} (${sideB.lab})`;
    $('metaA').textContent = `${sideA.latencyMs}ms · ${sideA.tokens} tok · ${sideA.costPer10k}/10k`;
    $('metaB').textContent = `${sideB.latencyMs}ms · ${sideB.tokens} tok · ${sideB.costPer10k}/10k`;
    $('metaA').hidden = false;
    $('metaB').hidden = false;
    $('priorBarA').hidden = true;
    $('priorBarB').hidden = true;
    $('priorPctA').textContent = `${sideA.communityPriorPct}%`;
    $('priorPctB').textContent = `${sideB.communityPriorPct}%`;
    $('priorFillA').style.width = `${sideA.communityPriorPct}%`;
    $('priorFillB').style.width = `${sideB.communityPriorPct}%`;
  } else {
    $('labelA').textContent = '🎭 Model A (Hidden)';
    $('labelB').textContent = '🎭 Model B (Hidden)';
    $('metaA').hidden = true;
    $('metaB').hidden = true;
    $('priorBarA').hidden = true;
    $('priorBarB').hidden = true;
  }

  $('voteABtn').disabled = revealed;
  $('voteTieBtn').disabled = revealed;
  $('voteBBtn').disabled = revealed;

  renderTally();
}

function renderTally() {
  const t = tallyVotes(votes);
  $('tallySummary').textContent = `${t.totalVotes} / ${ARENA_ROUNDS.length} rounds voted (stored privately in your browser)`;
  const row = $('leaderboardRow');
  setFamilyPick(row.parentElement, t.totalVotes === ARENA_ROUNDS.length ? 'arena' : null);
  if (t.totalVotes === 0) {
    row.innerHTML = '<span class="ar-tally-sub">Vote on Round 01 above to unlock your blind preference leaderboard!</span>';
    return;
  }
  row.innerHTML =
    t.leaderboard
      .map((item) => `<span class="ar-leader-chip">🏆 ${escapeHtml(item.modelName)} · ${item.wins} win${item.wins === 1 ? '' : 's'}</span>`)
      .join('') + (t.ties > 0 ? `<span class="ar-leader-chip">🤝 ${t.ties} tie${t.ties === 1 ? '' : 's'}</span>` : '');
}

const stats = counter(window, undefined, { autoVisit: false });
bindPlayStats(stats);
stats.watchGame('arena', document.querySelector('.ar-vote-bar'));

function castVote(choice) {
  const { round, sideA, sideB } = buildBlindMatchup(currentRoundId, sessionSeed);
  const resolved = choice === 'A' ? sideA.modelName : choice === 'B' ? sideB.modelName : 'tie';
  if (votes[round.id]) return;
  votes[round.id] = resolved;
  // Restoring previous votes only renders the scorecard. Never send choices.
  stats.noteGame('arena', 'start');
  if (ARENA_ROUNDS.every(r => votes[r.id])) stats.noteGame('arena', 'finish');
  try { localStorage.setItem(VOTES_KEY, JSON.stringify(votes)); } catch {}
  awardPassportBadge('blind-judge');
  renderMatchup();
  showToast(resolved === 'tie' ? 'Revealed! Marked as a Tie.' : `Revealed! You picked ${resolved}!`);
}

async function loadNewsToGameSeeds() {
  try {
    const resp = await fetch('/assets/news_game_seed.json', { cache: 'no-cache' });
    if (!resp.ok) throw new Error('Seed JSON unavailable');
    const data = await resp.json();
    $('seedsTheme').textContent = data.edition_theme || 'Auto-matched playable AI challenges from today’s verified news.';
    $('seedsUpdatedBadge').textContent = `Updated ${(data.updated_at || '').slice(0, 10)}`;

    const grid = $('newsSeedsGrid');
    grid.innerHTML = (data.daily_seeds || [])
      .map(
        (seed) => `<article class="ar-seed-card">
          <div class="ar-seed-top">
            <span>#${seed.rank} · ${escapeHtml(seed.story_category)}</span>
            <span>${escapeHtml(seed.matched_game.badge)}</span>
          </div>
          <h3>${escapeHtml(seed.story_headline)}</h3>
          <p class="ar-seed-why">${escapeHtml(seed.matched_game.why_play)}</p>
          <a class="ar-seed-cta" href="${escapeHtml(seed.matched_game.url)}">${escapeHtml(seed.matched_game.cta)}</a>
        </article>`
      )
      .join('');
  } catch {
    $('seedsTheme').textContent = 'Playable AI challenges synced from the latest 24h AI Pulse.';
  }
}

// Event bindings
document.querySelectorAll('.ar-tab').forEach((t, idx, all) => {
  t.addEventListener('click', () => {
    currentRoundId = t.dataset.round;
    all.forEach((b) => {
      const active = b === t;
      b.setAttribute('aria-selected', String(active));
      b.tabIndex = active ? 0 : -1;
      if (active) $('matchupStage').setAttribute('aria-labelledby', b.id);
    });
    renderMatchup();
  });
  t.addEventListener('keydown', (e) => {
    let next = -1;
    if (e.key === 'ArrowRight') next = (idx + 1) % all.length;
    else if (e.key === 'ArrowLeft') next = (idx - 1 + all.length) % all.length;
    if (next >= 0) { e.preventDefault(); all[next].focus(); all[next].click(); }
  });
});

$('compareSplit').addEventListener('click', () => {
  const show = $('priorBarA').hidden;
  $('priorBarA').hidden = $('priorBarB').hidden = !show;
  $('compareSplit').setAttribute('aria-expanded', String(show));
  $('compareSplit').textContent = show ? 'Hide sample votes' : 'Compare sample votes';
});

$('voteABtn').addEventListener('click', () => castVote('A'));
$('voteTieBtn').addEventListener('click', () => castVote('tie'));
$('voteBBtn').addEventListener('click', () => castVote('B'));

$('resetVotesBtn').addEventListener('click', () => {
  votes = {};
  sessionSeed = Math.floor(Math.random() * 9000) + 100;
  try {
    localStorage.removeItem(VOTES_KEY);
    localStorage.setItem(SEED_KEY, String(sessionSeed));
  } catch {}
  renderMatchup();
  showToast('Reset votes & reshuffled blind A/B sides!');
});

$('exportArenaCardBtn').addEventListener('click', () => {
  const t = tallyVotes(votes);
  const c = document.createElement('canvas');
  c.width = 1200; c.height = 630;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 1200, 630);
  g.addColorStop(0, '#071126'); g.addColorStop(1, '#0c2340');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1200, 630);
  ctx.strokeStyle = '#34f5c5'; ctx.lineWidth = 4; ctx.strokeRect(24, 24, 1152, 582);

  ctx.fillStyle = '#38bdf8'; ctx.font = '800 24px Inter, system-ui, sans-serif';
  ctx.fillText('BILLY LOOPS · BLIND FRONTIER MODEL TASTE-TEST', 60, 88);
  ctx.fillStyle = '#f8fafc'; ctx.font = '800 50px Inter, system-ui, sans-serif';
  ctx.fillText(`Completed ${t.totalVotes} / ${ARENA_ROUNDS.length} Blind Matchups`, 60, 165);

  let y = 250;
  ctx.font = '700 30px Inter, system-ui, sans-serif';
  if (t.leaderboard.length === 0) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('Vote on the blind matchups to reveal your favorite frontier model!', 60, y);
  } else {
    for (const item of t.leaderboard) {
      ctx.fillStyle = '#34f5c5';
      ctx.fillText(`🏆 ${item.modelName} — ${item.wins} Blind Win${item.wins === 1 ? '' : 's'}`, 60, y);
      y += 56;
    }
  }
  ctx.fillStyle = '#94a3b8'; ctx.font = '700 22px Inter, system-ui, sans-serif';
  ctx.fillText('Take the blind test yourself -> billyloops.com/arena/', 60, 574);

  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = 'billyloops-blind-arena-card.png';
  a.click();
  showToast('Saved Blind Arena Taste-Test Card (.png)!');
});

document.querySelectorAll('.ar-depth-btn').forEach((b) => {
  b.addEventListener('click', () => {
    currentDepth = b.dataset.depth;
    try { localStorage.setItem(DEPTH_KEY, currentDepth); } catch {}
    window.dispatchEvent(new CustomEvent('billyloops:depth', { detail: { depth: currentDepth } }));
    renderLens();
  });
});

renderLens();
renderMatchup();
loadNewsToGameSeeds();
