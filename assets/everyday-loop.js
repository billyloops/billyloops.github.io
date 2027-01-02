import { setFamilyPick } from './family-picks.js?v=pickstats1';
import { pairedPracticeFor } from './skill-pairs.js?v=1';
import { initFamilyBadges } from './family-badges.js?v=1';
import { FOLLOW_KEY, followUps, followUpCase, skillFor, skillLabel } from './follow-ups.js?v=calendar1';
import { findRound, roundKey, roundPath, createEvidenceCheck, showEvidence, roundQuestion, roundExplanation, revealDistance } from './rounds.js?v=feel1';
import { copyText } from './clipboard.js';
import { announceCopy, buildDailyEmojiShare } from './share-card.js';
import { requestPlayback, releasePlayback } from './playback.js';
import {
  computeCommunityTallies,
  getActiveDepth,
  getActiveNewsMode,
  initDepthAndNewsControls,
  readPollVote,
  recordPollVote,
  sourceTypeLabel,
} from './depth-dial.js';
import { initRsiDeck } from './rsi-deck.js';

const POSES = {
  wave: 'assets/character/friendly-wave.webp',
  excited: 'assets/character/excited.webp',
  curious: 'assets/character/curious.webp',
};

const STREAK_KEY = 'billyloops.daily_streak.v1';

const WORDS_DATA = {
  hallucination: {
    title: 'Hallucination',
    plain:
      'When an AI confidently invents a fake fact, quote, or detail because it predicts what sounds right rather than checking a verified database.',
    analogy:
      'Like a friendly stranger who has no idea where the restaurant is, but still gives you super confident turn-by-turn directions.',
    svg:
      '<svg viewBox="0 0 420 190" role="img" aria-label="Diagram showing a question flowing into AI word guessing and producing a confident fake fact" xmlns="http://www.w3.org/2000/svg">' +
      '<rect x="10" y="10" width="400" height="170" rx="14" fill="#111624" stroke="#22d3ee" stroke-opacity="0.25"/>' +
      '<rect x="28" y="62" width="104" height="56" rx="10" fill="#1e293b" stroke="#38bdf8"/>' +
      '<text x="80" y="87" fill="#e2e8f0" font-size="12" font-weight="700" text-anchor="middle">Your Question</text>' +
      '<text x="80" y="104" fill="#94a3b8" font-size="10" text-anchor="middle">"Who won in 1969?"</text>' +
      '<path d="M132 90 L166 90" stroke="#22d3ee" stroke-width="2" stroke-dasharray="4 3"/>' +
      '<rect x="168" y="54" width="110" height="72" rx="10" fill="#0f172a" stroke="#fbbf24"/>' +
      '<text x="223" y="82" fill="#fde68a" font-size="12" font-weight="700" text-anchor="middle">AI Guessing</text>' +
      '<text x="223" y="99" fill="#cbd5e1" font-size="10" text-anchor="middle">Picks words that</text>' +
      '<text x="223" y="113" fill="#cbd5e1" font-size="10" text-anchor="middle">sound smooth</text>' +
      '<path d="M278 90 L306 90" stroke="#fb7185" stroke-width="2"/>' +
      '<rect x="308" y="62" width="84" height="56" rx="10" fill="#3f1623" stroke="#fb7185"/>' +
      '<text x="350" y="87" fill="#fda4af" font-size="12" font-weight="700" text-anchor="middle">Fake Fact!</text>' +
      '<text x="350" y="104" fill="#fecdd3" font-size="10" text-anchor="middle">100% confident</text>' +
      '</svg>',
  },
  token: {
    title: 'Token',
    plain:
      'The bite-sized chunks of text (about three-quarters of a word) that AI breaks your message into so it can read, count, and reply.',
    analogy:
      'Like LEGO bricks of language—short words like "cat" are 1 brick, while big words like "unbelievable" snap together from 3 bricks.',
    svg:
      '<svg viewBox="0 0 420 190" role="img" aria-label="Diagram showing the word unbelievable split into three token bricks: un, believ, and able" xmlns="http://www.w3.org/2000/svg">' +
      '<rect x="10" y="10" width="400" height="170" rx="14" fill="#111624" stroke="#22d3ee" stroke-opacity="0.25"/>' +
      '<text x="210" y="48" fill="#94a3b8" font-size="12" text-anchor="middle">How AI slices a word into tokens:</text>' +
      '<rect x="46" y="72" width="84" height="48" rx="10" fill="#164e63" stroke="#22d3ee"/>' +
      '<text x="88" y="101" fill="#ecfeff" font-size="16" font-weight="700" text-anchor="middle">un</text>' +
      '<rect x="142" y="72" width="118" height="48" rx="10" fill="#1e3a8a" stroke="#60a5fa"/>' +
      '<text x="201" y="101" fill="#eff6ff" font-size="16" font-weight="700" text-anchor="middle">believ</text>' +
      '<rect x="272" y="72" width="102" height="48" rx="10" fill="#064e3b" stroke="#34d399"/>' +
      '<text x="323" y="101" fill="#ecfdf5" font-size="16" font-weight="700" text-anchor="middle">able</text>' +
      '<text x="210" y="150" fill="#cbd5e1" font-size="12" text-anchor="middle">1 everyday word = 3 AI tokens</text>' +
      '</svg>',
  },
  agent: {
    title: 'AI Agent',
    plain:
      'An AI that does not just answer a question—it can plan multiple steps, use tools (like search or a calendar), and finish a task for you.',
    analogy:
      'A chatbot gives you a recipe; an AI agent checks your fridge, orders missing groceries, and sets your oven timer.',
    svg:
      '<svg viewBox="0 0 420 190" role="img" aria-label="Diagram showing an AI Agent moving through 1 Plan, 2 Use Tools, and 3 Done" xmlns="http://www.w3.org/2000/svg">' +
      '<rect x="10" y="10" width="400" height="170" rx="14" fill="#111624" stroke="#22d3ee" stroke-opacity="0.25"/>' +
      '<rect x="30" y="65" width="90" height="54" rx="10" fill="#1e293b" stroke="#38bdf8"/>' +
      '<text x="75" y="96" fill="#fff" font-size="12" font-weight="700" text-anchor="middle">1. Plan</text>' +
      '<path d="M120 92 L156 92" stroke="#22d3ee" stroke-width="2"/>' +
      '<rect x="158" y="65" width="104" height="54" rx="10" fill="#164e63" stroke="#22d3ee"/>' +
      '<text x="210" y="96" fill="#fff" font-size="12" font-weight="700" text-anchor="middle">2. Use Tools</text>' +
      '<path d="M262 92 L296 92" stroke="#34d399" stroke-width="2"/>' +
      '<rect x="298" y="65" width="92" height="54" rx="10" fill="#064e3b" stroke="#34d399"/>' +
      '<text x="344" y="96" fill="#ecfdf5" font-size="12" font-weight="700" text-anchor="middle">3. Done ✓</text>' +
      '</svg>',
  },
};

const SCAM_EXPLANATIONS = [
  'Red Flag #1 (Lookalike Sender): A familiar logo does not verify a sender. Check the domain against the carrier’s official site.',
  'Red Flag #2 (Fake 45-Minute Panic): Scammers create artificial urgency so you click before thinking.',
  'Red Flag #3 (Tiny $1.99 Fee): They do not want $1.99—they want your credit card number once you type it in.',
];

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function localDateISO(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function previousLocalDateISO(now = new Date()) {
  return localDateISO(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
}

const HOSTS = [
  {
    name: 'Billy', badge: 'Curious Mind',
    photo: 'Pick A or B. What caught your eye first?',
    claim: 'Pick one claim. How would you check it?',
  },
  {
    name: 'Kaia', badge: 'Clue Detective',
    photo: 'Check the background before you pick A or B.',
    claim: 'Look for a detail you can disprove. Pick that claim.',
  },
  {
    name: 'Kip', badge: 'Experimenter',
    photo: 'Cover one photo, then the other. Pick A or B.',
    claim: 'Try to prove each claim wrong. Which one fails?',
  },
  {
    name: 'Lumi', badge: 'Puzzle Solver',
    photo: 'Look for repeating shapes. Pick A or B.',
    claim: 'Rule out the claims you can prove. What’s left?',
  },
  {
    name: 'Vega', badge: 'Detail Spotter',
    photo: 'Trace the edges with your eyes. Pick A or B.',
    claim: 'Which claim would you rewrite to make it true?',
  },
];

// Older recordings predate audio_mode. Mirror the dialogue synthesizer's turn limits.
export function recordedDialogue(data) {
  if (!data?.audio_url || !data.audio_updated_at || data.audio_mode === 'single' || !Array.isArray(data.dialogue_turns)) return [];
  const turns = data.dialogue_turns.slice(0, 8)
    .filter((t) => ['Billy', 'Kaia'].includes(t?.speaker) && typeof t.text === 'string' && t.text.trim());
  return turns.length >= 2 ? turns : [];
}

export function dailyHost(now = new Date()) {
  // Count calendar dates, independent of DST, the year and the puzzle pack.
  const day = Date.parse(localDateISO(now)) / 86400000;
  return HOSTS[((day % HOSTS.length) + HOSTS.length) % HOSTS.length];
}

export function dayOfYear(now = new Date()) {
  return (Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(now.getFullYear(), 0, 0)) / 86400000;
}

export function effectiveStreakCount(state, now = new Date()) {
  const count = Number.isInteger(state?.count) && state.count > 0 ? state.count : 0;
  const lastDate = typeof state?.lastDate === 'string' ? state.lastDate : '';
  if (!count || !lastDate) return 0;
  const today = localDateISO(now);
  const yesterday = previousLocalDateISO(now);
  return lastDate === today || lastDate === yesterday ? count : 0;
}

export function computeNextStreak(state, now = new Date()) {
  const today = localDateISO(now);
  const yesterday = previousLocalDateISO(now);
  const prevCount = Number.isInteger(state?.count) && state.count > 0 ? state.count : 0;
  const lastDate = typeof state?.lastDate === 'string' ? state.lastDate : '';
  if (lastDate === today) {
    return { count: Math.max(1, prevCount), lastDate: today };
  }
  if (lastDate === yesterday && prevCount > 0) {
    return { count: prevCount + 1, lastDate: today };
  }
  return { count: 1, lastDate: today };
}

export function annotateJargonHtml(text, map) {
  const raw = String(text ?? '');
  if (!map || !map.size) return escapeHtml(raw);
  const entries = [...map.entries()]
    .filter(([, item]) => typeof item?.term === 'string' && item.term.trim())
    .sort((a, b) => b[1].term.length - a[1].term.length);
  if (!entries.length) return escapeHtml(raw);

  const byLower = new Map();
  const patterns = [];
  for (const [key, item] of entries) {
    const term = item.term.trim();
    const lower = term.toLowerCase();
    if (byLower.has(lower)) continue;
    byLower.set(lower, key);
    patterns.push(escapeRegExp(term));
  }
  if (!patterns.length) return escapeHtml(raw);

  const re = new RegExp(`\\b(${patterns.join('|')})\\b`, 'gi');
  const usedKeys = new Set();
  let out = '';
  let lastIndex = 0;
  for (const match of raw.matchAll(re)) {
    const start = match.index;
    const matched = match[0];
    const key = byLower.get(matched.toLowerCase());
    if (!key || usedKeys.has(key)) continue;
    usedKeys.add(key);
    out += escapeHtml(raw.slice(lastIndex, start));
    out += `<button type="button" class="el-jargon-chip" data-jargon="${escapeHtml(key)}">${escapeHtml(matched)}</button>`;
    lastIndex = start + matched.length;
  }
  out += escapeHtml(raw.slice(lastIndex));
  return out;
}

export function hasBothRealPhotos(ch, readySet) {
  const a = ch?.assets?.photo_a;
  const b = ch?.assets?.photo_b;
  const local = (path) => /^assets\/challenges\/rounds\/[a-z0-9-]+\.webp$/.test(path) && (!readySet || readySet.has(path));
  const credit = ch?.source;
  return Boolean(a && b && a.src !== b.src && local(a.src) && local(b.src)
    && credit?.title && credit.author && credit.license
    && /^https:\/\//.test(credit.source_page) && /^https:\/\//.test(credit.license_url)
    && Array.isArray(ch.tells) && ch.tells.length === 3
    && typeof a.is_ai === 'boolean' && b.is_ai === !a.is_ai);
}

function isPlayableQuiz(ch) {
  return ch?.type === 'hallucination_hunter' && Array.isArray(ch.statements) && ch.statements.length === 4
    && ch.statements.every((s) => typeof s === 'string' && s.trim()) && new Set(ch.statements).size === 4
    && Number.isInteger(ch.hallucination_index) && ch.hallucination_index >= 0 && ch.hallucination_index < 4;
}

export function pickDailyChallenges(list, { now = new Date(), challengeRef = null, readyImages, additionalPhotos = [] } = {}) {
  if (!Array.isArray(list) || !list.length) {
    return { realChallenge: null, hallChallenge: null, defaultMode: 'real_or_ai' };
  }
  const today = localDateISO(now);
  // Subtract date-only labels in UTC so local midnight, DST and New Year never skip a slot.
  const start = Date.parse(list[0]?.id);
  const day = (Date.parse(today) - (Number.isFinite(start) ? start : 0)) / 86400000;
  const rotate = (pool) => pool.length ? pool[((day % pool.length) + pool.length) % pool.length] : null;
  const byRef = challengeRef?.id && list.find((c) =>
    c?.id === challengeRef.id && (!challengeRef.type || c.type === challengeRef.type));
  // IDs identify shared puzzles, including six legacy IDs that resemble dates.
  // Advance both games daily. A full rotation has 90 photo pairs and 90 claims.
  const photos = list.concat(Array.isArray(additionalPhotos) ? additionalPhotos : [])
    .filter((c) => c?.type === 'real_or_ai' && hasBothRealPhotos(c, readyImages));
  const quizzes = list.filter(isPlayableQuiz);
  let realChallenge = rotate(photos);
  if (realChallenge && photos.length > 1 && Math.floor(day / photos.length) % 2 !== 0) {
    // Swap sides on the next pass, without changing the answer on reload or retry.
    const { photo_a, photo_b } = realChallenge.assets;
    realChallenge = { ...realChallenge, assets: {
      photo_a: { ...photo_b, label: 'Photo A' }, photo_b: { ...photo_a, label: 'Photo B' },
    } };
  }
  const hallChallenge = quizzes.includes(byRef) ? byRef : rotate(quizzes);
  // Keep the launch month, then reverse the lead every 90 days. The same
  // puzzle is featured on exactly one of its two passes in 180 days.
  // Mirror this calendar in scripts/pulse_curate.py.
  const reversed = Math.floor((day - 30) / 90) % 2 === 0;
  const photoDay = byRef ? byRef.type === 'real_or_ai' : (day % 2 === 0) !== reversed;
  const defaultMode = realChallenge && (photoDay || !hallChallenge)
    ? 'real_or_ai' : 'hallucination_hunter';

  return { realChallenge, hallChallenge, defaultMode };
}

export function challengeShareText(challenge, won, daily = true, extra = {}) {
  const game = challenge?.type === 'real_or_ai' ? 'real_or_ai' : 'hallucination_hunter';
  return buildDailyEmojiShare({
    game,
    daily,
    won: Boolean(won),
    followUpWon: typeof extra?.followUpWon === 'boolean' ? extra.followUpWon : null,
    streak: Number.isInteger(extra?.streak) ? extra.streak : 0,
    loopNumber: extra?.loopNumber ?? null,
    path: roundPath(challenge),
  });
}

export function renderDailyLoopCardDom(
  by,
  data,
  {
    depth = getActiveDepth(),
    mode = getActiveNewsMode('split'),
    userVote = undefined,
    jargonMap = new Map(),
  } = {}
) {
  if (!data || typeof data !== 'object') return false;
  const cards = data.news_cards || {};
  const bs = cards.big_story;
  if (!bs) return false;

  const layer = data.depth_layers?.[depth] || null;
  const hvr = data.hype_vs_reality || null;

  const ratingEl = by('dailyBigRating');
  if (ratingEl) {
    const rating = bs.reality_rating || 'Real & Useful';
    ratingEl.textContent =
      mode === 'nohype'
        ? 'Zero-Hype Verified'
        : mode === 'buzz'
          ? String(hvr?.buzz_label || "Today's big question")
          : rating;
    ratingEl.className =
      mode === 'buzz' || rating === 'Mostly Hype'
        ? 'el-pill amber'
        : rating === 'Watch & Wait'
          ? 'el-pill amber'
          : 'el-pill emerald';
  }

  const baseHeadline = String(layer?.headline || bs.headline || '').replace(/^Show HN:\s*/i, '').trim() || String(bs.headline || '');
  const hEl = by('dailyBigHeadline');
  if (hEl && baseHeadline) hEl.textContent = baseHeadline;

  const activeSummary =
    mode === 'nohype' && hvr?.the_receipt
      ? hvr.the_receipt
      : mode === 'buzz' && hvr?.the_buzz
        ? hvr.the_buzz
        : layer?.summary || bs.summary;

  const sEl = by('dailyBigSummary');
  if (sEl && activeSummary) sEl.innerHTML = annotateJargonHtml(activeSummary, jargonMap);

  const activeWhy = layer?.why_care || bs.why_care;
  const wEl = by('dailyBigWhy');
  if (wEl && activeWhy) wEl.innerHTML = `<strong>Why care:</strong> ${escapeHtml(activeWhy)}`;

  const splitWrap = by('dailyHypeSplitWrap');
  const buzzPane = by('dailyBuzzPane');
  const receiptPane = by('dailyReceiptPane');
  if (splitWrap && hvr) {
    const showBuzz = mode === 'split' || mode === 'buzz';
    const showReceipt = mode === 'split' || mode === 'nohype';
    splitWrap.classList?.toggle?.('is-split', mode === 'split');
    if (buzzPane) buzzPane.hidden = !showBuzz;
    if (receiptPane) receiptPane.hidden = !showReceipt;
    if (by('dailyBuzzLabel')) by('dailyBuzzLabel').textContent = String(hvr.buzz_label || "Today's big question");
    if (by('dailyBuzzCopy')) by('dailyBuzzCopy').textContent = String(hvr.the_buzz ?? '');
    if (by('dailyReceiptBadge')) by('dailyReceiptBadge').textContent = String(hvr.evidence_badge || 'Verified');
    if (by('dailyReceiptCopy')) by('dailyReceiptCopy').textContent = String(hvr.the_receipt ?? '');
  }

  const pollWrap = by('dailyHypePoll');
  const voteStatus = by('hypeVoteStatus');
  const realBtn = by('hypeVoteRealBtn');
  const overBtn = by('hypeVoteOverBtn');
  if (pollWrap && hvr?.poll_id) {
    const activeVote = userVote === undefined ? readPollVote(hvr.poll_id) : userVote;
    const hasNumericScore = typeof hvr.hype_score === 'number' && Number.isFinite(hvr.hype_score);
    if (voteStatus) {
      if (hasNumericScore) {
        const base = computeCommunityTallies(hvr.hype_score, null);
        voteStatus.textContent = activeVote
          ? `Your call: ${activeVote === 'real' ? 'Real Leap' : 'Overhyped'} (saved locally) · Billy’s preset split: ${base.realPct}% / ${base.hypePct}% (editorial)`
          : `Billy’s preset split: ${base.realPct}% Real Leap · ${base.hypePct}% Overhyped (editorial) · Your call: Not voted yet`;
      } else {
        const verdict = String(bs.reality_rating || 'Watch & Wait');
        voteStatus.textContent = activeVote
          ? `Your call: ${activeVote === 'real' ? 'Real Leap' : 'Overhyped'} (saved locally) · Billy’s judgment: ${verdict} (editorial)`
          : `Billy’s judgment: ${verdict} (editorial) · Your call: Not voted yet`;
      }
    }
    if (realBtn) realBtn.setAttribute('aria-pressed', String(activeVote === 'real'));
    if (overBtn) overBtn.setAttribute('aria-pressed', String(activeVote === 'hype'));
  }
  return true;
}

function launchConfetti(motionAllowed) {
  if (!motionAllowed()) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'el-confetti-canvas';
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  document.body.append(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return;
  }
  const palette = ['#22d3ee', '#3b82f6', '#ec4899', '#34d399', '#fbbf24'];
  const pieces = Array.from({ length: 42 }, (_, i) => ({
    x: canvas.width * (0.45 + (Math.random() - 0.5) * 0.28),
    y: canvas.height * 0.45,
    vx: (Math.random() - 0.5) * 10,
    vy: -Math.random() * 9 - 3,
    size: 5 + Math.random() * 5,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.22,
    color: palette[i % palette.length],
    life: 1,
  }));
  let frame = 0;
  function tick() {
    frame += 1;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let alive = false;
    for (const p of pieces) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.28;
      p.rot += p.vrot;
      p.life -= 0.017;
      if (p.life > 0 && p.y < canvas.height + 20) {
        alive = true;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.restore();
      }
    }
    if (alive && frame < 95) requestAnimationFrame(tick);
    else canvas.remove();
  }
  requestAnimationFrame(tick);
}

export function initEverydayLoop({ stats, motionAllowed, toggleSfx, sfxOn, ping, duck, notify }) {
  const by = (id) => document.getElementById(id);

  // --- VEO HERO AMBIENT VIDEO & BILLY 3D POP-OUT LIVE PORTRAIT ---
  const heroVideo = by('heroAmbientVideo');
  const heroBillyVideo = by('heroBillyVideo');
  const heroBillyCanvas = by('heroBillyCanvas');
  const heroBillyPoster = by('heroBillyPoster');
  const motionToggleBtn = by('motionToggleBtn');
  const motionIcon = by('motionIcon');
  const prefsMotion = by('motionToggle');

  // Lightweight GPU WebGL (or 2D Canvas fallback) compositor for stacked-alpha MP4 (top=RGB, bottom=Alpha)
  const billyCompositor = (() => {
    if (!heroBillyVideo || !heroBillyCanvas) return null;
    let painted = false;
    let rafId = 0;
    let vfcId = 0;
    let lastTime = -1;

    const gl =
      heroBillyCanvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }) ||
      heroBillyCanvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });

    let drawFrame = null;
    if (gl) {
      const vsSrc =
        'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*0.5+0.5,0.5-p.y*0.5);gl_Position=vec4(p,0.0,1.0);}';
      const fsSrc =
        'precision mediump float;uniform sampler2D t;varying vec2 v;void main(){' +
        'vec3 rgb=texture2D(t,vec2(v.x,v.y*0.5)).rgb;' +
        'float a=texture2D(t,vec2(v.x,0.5+v.y*0.5)).r;' +
        'a=smoothstep(0.06,0.94,a);' +
        'gl_FragColor=vec4(rgb*a,a);}';
      const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return s;
      };
      const prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
      gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'p');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.clearColor(0, 0, 0, 0);

      drawFrame = () => {
        if (heroBillyVideo.readyState < 2 || !heroBillyVideo.videoWidth) return false;
        gl.viewport(0, 0, heroBillyCanvas.width, heroBillyCanvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, heroBillyVideo);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        return true;
      };
    } else {
      const ctx = heroBillyCanvas.getContext('2d', { willReadFrequently: true });
      const cw = heroBillyCanvas.width || 512;
      const ch = heroBillyCanvas.height || 480;
      const scratch = document.createElement('canvas');
      scratch.width = cw;
      scratch.height = ch * 2;
      const sctx = scratch.getContext('2d', { willReadFrequently: true });
      if (ctx && sctx) {
        drawFrame = () => {
          if (heroBillyVideo.readyState < 2 || !heroBillyVideo.videoWidth) return false;
          sctx.drawImage(heroBillyVideo, 0, 0, cw, ch * 2);
          const rgbData = sctx.getImageData(0, 0, cw, ch);
          const alphaData = sctx.getImageData(0, ch, cw, ch);
          const dst = rgbData.data;
          const src = alphaData.data;
          for (let i = 0; i < dst.length; i += 4) dst[i + 3] = src[i];
          ctx.putImageData(rgbData, 0, 0);
          return true;
        };
      }
    }

    function restorePoster() {
      stop();
      drawFrame = null;
      heroBillyCanvas.hidden = true;
      if (heroBillyPoster) heroBillyPoster.hidden = false;
    }
    heroBillyCanvas.addEventListener('webglcontextlost', restorePoster);
    heroBillyVideo.addEventListener('error', restorePoster);

    function paintOnce() {
      if (!drawFrame) return;
      try {
        if (!drawFrame() || painted) return;
      } catch {
        restorePoster();
        return;
      }
      painted = true;
      heroBillyCanvas.hidden = false;
      if (heroBillyPoster) heroBillyPoster.hidden = true;
    }

    function stop() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (vfcId && typeof heroBillyVideo.cancelVideoFrameCallback === 'function') {
        try {
          heroBillyVideo.cancelVideoFrameCallback(vfcId);
        } catch {}
        vfcId = 0;
      }
    }

    function schedule() {
      if (!drawFrame || heroBillyVideo.paused || document.hidden || !motionAllowed()) return;
      if (typeof heroBillyVideo.requestVideoFrameCallback === 'function') {
        vfcId = heroBillyVideo.requestVideoFrameCallback(() => {
          vfcId = 0;
          paintOnce();
          schedule();
        });
      } else {
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          if (heroBillyVideo.currentTime !== lastTime) {
            lastTime = heroBillyVideo.currentTime;
            paintOnce();
          }
          schedule();
        });
      }
    }

    return {
      start() {
        stop();
        paintOnce();
        schedule();
      },
      stop,
      paintOnce,
    };
  })();

  const heroSection = by('top-anchor');
  const billyPortraitTarget = heroBillyVideo?.parentElement || heroBillyCanvas || heroBillyVideo;
  let heroInView = true;
  let billyInView = !('IntersectionObserver' in window && billyPortraitTarget);
  let billyUnlocked = false;
  let ambientUnlocked = false;
  let manualMotionUnlock = false;

  const isConstrainedNetwork = () =>
    Boolean(navigator.connection?.saveData || /^(?:slow-)?2g$/.test(navigator.connection?.effectiveType || ''));
  const isCompactViewport = () =>
    Boolean(window.matchMedia?.('(max-width: 760px)').matches);
  const canRunBilly = () =>
    motionAllowed() && !document.hidden && billyInView && !navigator.connection?.saveData;
  const canRunAmbient = () =>
    motionAllowed() &&
    !document.hidden &&
    heroInView &&
    !isConstrainedNetwork() &&
    (!isCompactViewport() || manualMotionUnlock);

  function syncLoopingVideo(videoEl, active, allowLoad) {
    if (!videoEl) return;
    if (!active || navigator.connection?.saveData) {
      videoEl.pause();
      if (videoEl === heroBillyVideo) billyCompositor?.stop();
      return;
    }
    videoEl.defaultMuted = true;
    videoEl.muted = true;
    videoEl.playsInline = true;
    videoEl.loop = true;
    if (!videoEl.getAttribute('src')) {
      if (!allowLoad || !videoEl.dataset.src) return;
      videoEl.src = videoEl.dataset.src;
    }
    if (videoEl.paused) {
      videoEl.play().then(() => {
        if (videoEl === heroBillyVideo) billyCompositor?.start();
      }).catch(() => {});
    } else if (videoEl === heroBillyVideo) {
      billyCompositor?.start();
    }
  }

  function syncHeroVideo() {
    if (motionIcon) motionIcon.textContent = motionAllowed() ? '✨' : '⏸';
    if (motionToggleBtn) {
      motionToggleBtn.setAttribute('aria-pressed', String(!motionAllowed()));
      motionToggleBtn.title = motionAllowed() ? 'Pause ambient hero motion' : 'Resume ambient hero motion';
    }
    syncLoopingVideo(heroBillyVideo, canRunBilly(), billyUnlocked);
    syncLoopingVideo(heroVideo, canRunAmbient(), ambientUnlocked);
  }

  [heroVideo, heroBillyVideo].forEach((videoEl) => {
    const canPlayEl = () => (videoEl === heroBillyVideo ? canRunBilly() : canRunAmbient());
    videoEl?.addEventListener('loadeddata', () => {
      if (canPlayEl() && videoEl.paused) {
        videoEl.play().then(() => {
          if (videoEl === heroBillyVideo) billyCompositor?.start();
        }).catch(() => {});
      }
    });
    videoEl?.addEventListener('canplay', () => {
      if (canPlayEl() && videoEl.paused) {
        videoEl.play().then(() => {
          if (videoEl === heroBillyVideo) billyCompositor?.start();
        }).catch(() => {});
      }
    });
    videoEl?.addEventListener('playing', () => {
      if (videoEl === heroBillyVideo) billyCompositor?.start();
    });
    videoEl?.addEventListener('seeked', () => {
      if (videoEl === heroBillyVideo) billyCompositor?.paintOnce();
    });
  });

  if ('IntersectionObserver' in window && heroSection) {
    new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        heroInView = Boolean(entry?.isIntersecting);
        syncHeroVideo();
      },
      { rootMargin: '200px 0px' }
    ).observe(heroSection);
  }

  if ('IntersectionObserver' in window && billyPortraitTarget) {
    new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        billyInView = Boolean(entry?.isIntersecting);
        syncHeroVideo();
      },
      { rootMargin: '200px 0px' }
    ).observe(billyPortraitTarget);
  }

  if (motionToggleBtn && prefsMotion) {
    motionToggleBtn.addEventListener('click', () => {
      prefsMotion.click();
      if (motionAllowed()) {
        billyUnlocked = true;
        ambientUnlocked = true;
        manualMotionUnlock = true;
      }
      syncHeroVideo();
      notify(motionAllowed() ? 'Ambient hero motion active' : 'Ambient hero motion paused');
    });
    prefsMotion.addEventListener('change', () => {
      if (motionAllowed()) {
        billyUnlocked = true;
        ambientUnlocked = true;
        manualMotionUnlock = true;
      }
      syncHeroVideo();
    });
  }
  document.addEventListener('visibilitychange', syncHeroVideo);
  syncHeroVideo();

  // Let the WebP hero posters paint first, then hydrate Billy's 401 KB live portrait on the next frame,
  // and defer the 4.4 MB ambient background video until window load + idle.
  requestAnimationFrame(() => {
    billyUnlocked = true;
    syncHeroVideo();
  });

  const scheduleAmbientVideo = () => {
    const unlock = () => {
      ambientUnlocked = true;
      syncHeroVideo();
    };
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(unlock, { timeout: 1500 });
    } else {
      setTimeout(unlock, 900);
    }
  };
  if (document.readyState === 'complete') scheduleAmbientVideo();
  else window.addEventListener('load', scheduleAmbientVideo, { once: true });

  // --- NAV SFX TOGGLE ---
  const sfxToggleBtn = by('sfxToggleBtn');
  const sfxIcon = by('sfxIcon');
  const prefsEffects = by('effects');

  function syncSfxButton() {
    const on = Boolean(sfxOn?.());
    if (sfxIcon) sfxIcon.textContent = on ? '🔊' : '🔇';
    if (sfxToggleBtn) sfxToggleBtn.setAttribute('aria-pressed', String(on));
  }

  if (sfxToggleBtn) {
    sfxToggleBtn.addEventListener('click', async () => {
      await toggleSfx?.();
      syncSfxButton();
      notify(sfxOn?.() ? 'UI sound effects on' : 'UI sound effects muted');
    });
  }
  if (prefsEffects) {
    prefsEffects.addEventListener('change', () => setTimeout(syncSfxButton, 0));
    prefsEffects.addEventListener('mixer-sync', syncSfxButton);
  }
  by('volume')?.addEventListener('input', syncSfxButton);
  by('soundToggle')?.addEventListener('click', () => setTimeout(syncSfxButton, 0));
  syncSfxButton();
  setTimeout(syncSfxButton, 120);

  // --- BILLY LIVE PORTRAIT & CHALLENGE REACTION OVERLAY ---
  const heroBillyStage = by('heroBillyStage');
  const heroBillyImg = by('heroBillyImg');
  let billyPoseTimer = null;

  function setBillyPose(pose) {
    if (!heroBillyImg || !POSES[pose]) return;
    clearTimeout(billyPoseTimer);
    if (pose === 'wave' || !heroBillyVideo) {
      heroBillyImg.hidden = Boolean(heroBillyVideo);
      if (!heroBillyVideo) heroBillyImg.src = POSES[pose];
      return;
    }
    heroBillyImg.src = POSES[pose];
    heroBillyImg.hidden = false;
    billyPoseTimer = setTimeout(() => {
      heroBillyImg.hidden = true;
    }, 3400);
  }

  // --- NATIVE SUPPORT DIALOG (with light-dismiss fallback for Safari) ---
  const supportModal = by('supportModal');
  const openSupportBtn = by('openSupportBtn');
  const closeSupportBtn = by('closeSupportBtn');
  if (supportModal && openSupportBtn) {
    openSupportBtn.addEventListener('click', () => {
      ping?.(1);
      if (!supportModal.open) supportModal.showModal();
    });
    closeSupportBtn?.addEventListener('click', () => supportModal.close());
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const outside = (e) => {
        const r = supportModal.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      supportModal.addEventListener('pointerdown', (e) => {
        pressedOutside = outside(e);
      });
      supportModal.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e)) supportModal.close();
      });
    }
    by('supportShareBtn')?.addEventListener('click', async () => {
      ping?.(3, true);
      const copied = await copyText('https://billyloops.com/');
      supportModal.close();
      notify(copied ? 'Copied billyloops.com — thanks for sharing!' : 'Share https://billyloops.com/');
    });
  }

  // --- 90-SECOND AUDIO LOOP PLAYER (HTML5 MP3 + SILENT TTS FALLBACK, AUTO-DUCKS LYRIA SOUNDTRACK) ---
  const dailyLoopAudio = by('dailyLoopAudio') || document.createElement('audio');
  const audioPlayBtn = by('audioPlayBtn');
  const audioPlayIcon = by('audioPlayIcon');
  const audioStatusBadge = by('audioStatusBadge');
  const audioScrubber = by('audioScrubber');
  const audioCurrentTime = by('audioCurrentTime');
  const audioTotalTime = by('audioTotalTime');
  const audioSpeedBtn = by('audioSpeedBtn');
  const eqBars = by('eqBars');
  const toggleTranscriptBtn = by('toggleTranscriptBtn');
  const audioTranscript = by('audioTranscript');
  const audioUpdatedRow = by('audioUpdatedRow');
  const audioUpdatedAt = by('audioUpdatedAt');

  function formatAudioUpdatedAt(isoStamp, fallbackDate) {
    const raw = typeof isoStamp === 'string' && isoStamp.trim() ? isoStamp.trim() : '';
    if (raw) {
      const dt = new Date(raw);
      if (!Number.isNaN(dt.getTime())) {
        try {
          return {
            datetime: raw,
            label: new Intl.DateTimeFormat(undefined, {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
              timeZoneName: 'short',
            }).format(dt),
          };
        } catch {
          return { datetime: raw, label: raw.replace('T', ' ').replace(/Z$/, ' UTC') };
        }
      }
    }
    const fb = typeof fallbackDate === 'string' && fallbackDate.trim() ? fallbackDate.trim() : '';
    if (fb) return { datetime: fb, label: formatShortDate(fb) };
    return null;
  }

  function applyAudioUpdatedStamp(rowEl, timeEl, isoStamp, fallbackDate) {
    if (!rowEl || !timeEl) return;
    const formatted = formatAudioUpdatedAt(isoStamp, fallbackDate);
    if (!formatted) {
      rowEl.hidden = true;
      return;
    }
    timeEl.setAttribute('datetime', formatted.datetime);
    timeEl.title = formatted.datetime;
    timeEl.textContent = formatted.label;
    rowEl.hidden = false;
  }

  const audioSessionOwner = {};
  const speeds = [1, 1.25, 1.5];
  let speedIdx = 0;
  let audioPlaying = false;
  let frontierAudioPlaying = false;
  let stopFrontierAudio = () => {};
  let wordAudioPlaying = false;
  let usingFallbackTts = false;
  let mp3Failed = false;
  let isScrubbing = false;
  let elapsedSec = 0;
  let audioInterval = null;
  let targetAudioSrc = 'assets/daily_loop.mp3';
  let loadedAudioSrc = '';
  let briefingScript =
    "Hey, I'm Billy, and here's your 90-second AI loop. First, the big story: new phone updates are running smaller local AI models right on your device, meaning your phone can summarize long group texts without sending your messages to a cloud server. Second, try this today: snap a photo of your open fridge and ask AI for three easy 20-minute dinner ideas using only what you see. Finally, watch out for 3-second voice-clone scams. Agree on a simple family safe-word so nobody can fake an urgent emergency call.";

  function syncDuckState() {
    const active = audioPlaying || wordAudioPlaying || frontierAudioPlaying;
    if (active) requestPlayback(audioSessionOwner);
    else releasePlayback(audioSessionOwner);
    duck?.(active);
  }

  function formatTime(sec) {
    const safe = Number.isFinite(sec) && sec > 0 ? sec : 0;
    const s = Math.floor(safe);
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${rem < 10 ? '0' : ''}${rem}`;
  }

  function buildAudioUrl(url, updatedAt) {
    const base = typeof url === 'string' && url.trim() ? url.trim() : 'assets/daily_loop.mp3';
    if (!updatedAt) return base;
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}v=${encodeURIComponent(String(updatedAt))}`;
  }

  function getTotalDuration() {
    if (!usingFallbackTts && !mp3Failed && Number.isFinite(dailyLoopAudio.duration) && dailyLoopAudio.duration > 0) {
      return dailyLoopAudio.duration;
    }
    return 90;
  }

  function syncScrubberUi(current, total = getTotalDuration()) {
    const safeTotal = Number.isFinite(total) && total > 0 ? total : 90;
    const clamped = Math.max(0, Math.min(safeTotal, Number.isFinite(current) ? current : 0));
    const known = Number.isFinite(dailyLoopAudio.duration) && dailyLoopAudio.duration > 0 && !usingFallbackTts;
    const durationText = known ? formatTime(safeTotal) : usingFallbackTts ? '~' + formatTime(safeTotal) : '–:––';
    if (audioScrubber) {
      audioScrubber.min = '0';
      audioScrubber.max = String(safeTotal);
      audioScrubber.value = String(clamped);
      audioScrubber.style.setProperty('--attr-min', '0');
      audioScrubber.style.setProperty('--attr-max', String(safeTotal));
      audioScrubber.style.setProperty('--control-value', String(clamped));
      audioScrubber.setAttribute('aria-valuetext', known ? `${formatTime(clamped)} of ${durationText}` : formatTime(clamped));
    }
    if (audioCurrentTime) audioCurrentTime.textContent = formatTime(clamped);
    if (audioTotalTime) audioTotalTime.textContent = durationText;
  }

  function setPlayUi(playing, badgeText) {
    if (audioPlayIcon) audioPlayIcon.textContent = playing ? '❚❚' : '▶';
    if (audioPlayBtn) {
      audioPlayBtn.setAttribute('aria-pressed', String(playing));
      audioPlayBtn.setAttribute(
        'aria-label',
        playing ? 'Pause daily AI audio briefing' : 'Play daily AI audio briefing'
      );
    }
    eqBars?.classList.toggle('playing', playing);
    heroBillyStage?.classList.toggle('is-speaking', playing);
    if (audioStatusBadge && badgeText) audioStatusBadge.textContent = badgeText;
  }

  function ensureAudioAttached(shouldLoad = false) {
    if (loadedAudioSrc !== targetAudioSrc) {
      loadedAudioSrc = targetAudioSrc;
      mp3Failed = false;
      dailyLoopAudio.preload = shouldLoad ? 'auto' : 'metadata';
      dailyLoopAudio.src = targetAudioSrc;
      dailyLoopAudio.playbackRate = speeds[speedIdx];
      if (shouldLoad) dailyLoopAudio.load();
    }
  }

  function setAudioSource(url, updatedAt) {
    const nextSrc = buildAudioUrl(url, updatedAt);
    if (nextSrc === targetAudioSrc) return;
    targetAudioSrc = nextSrc;
    mp3Failed = false;
    if (loadedAudioSrc && loadedAudioSrc !== nextSrc) {
      loadedAudioSrc = '';
      if (audioPlaying) ensureAudioAttached(true);
    }
  }

  function clearFallbackPlayback() {
    clearInterval(audioInterval);
    audioInterval = null;
    usingFallbackTts = false;
    try {
      window.speechSynthesis?.cancel();
    } catch {}
  }

  function stopAudio(reset) {
    audioPlaying = false;
    clearFallbackPlayback();
    try {
      if (!dailyLoopAudio.paused) dailyLoopAudio.pause();
      if (reset && dailyLoopAudio.readyState >= 1) {
        dailyLoopAudio.currentTime = 0;
      }
    } catch {}
    setPlayUi(false, reset ? 'Done' : 'Paused');
    if (reset) {
      elapsedSec = 0;
      syncScrubberUi(0, getTotalDuration());
    }
    syncDuckState();
  }

  function renderTranscript(turns) {
    const label = by('audioCard')?.querySelector('.el-audio-label');
    if (label) label.textContent = turns.length ? 'Daily briefing · Billy & Kaia' : 'Daily briefing';
    if (!audioTranscript) return;
    if (turns.length) {
      audioTranscript.innerHTML = turns
        .map((t) => {
          const col = t.speaker === 'Billy' ? '#67e8f9' : '#fb7185';
          return `<p><strong style="color:${col}">${escapeHtml(t.speaker)}:</strong> ${escapeHtml(t.text)}</p>`;
        })
        .join('');
    } else {
      audioTranscript.innerHTML = `<p><strong style="color:#67e8f9">Daily transcript</strong> ${escapeHtml(briefingScript)}</p>`;
    }
  }

  function startFallbackSpeech() {
    if (!audioPlaying) return;
    usingFallbackTts = true;
    renderTranscript([]);
    const total = 90;
    if (elapsedSec >= total) elapsedSec = 0;
    setPlayUi(true, 'Playing');
    syncScrubberUi(elapsedSec, total);

    try {
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(briefingScript);
        utter.rate = speeds[speedIdx];
        utter.onend = () => {
          if (audioPlaying && usingFallbackTts && elapsedSec >= 3) {
            stopAudio(true);
            notify("Daily briefing complete.");
          }
        };
        utter.onerror = () => {};
        window.speechSynthesis.speak(utter);
      }
    } catch {}

    clearInterval(audioInterval);
    audioInterval = setInterval(() => {
      if (!audioPlaying || !usingFallbackTts) return;
      elapsedSec += 0.25 * speeds[speedIdx];
      if (elapsedSec >= total) {
        stopAudio(true);
        notify("Daily briefing complete.");
        return;
      }
      if (!isScrubbing) syncScrubberUi(elapsedSec, total);
    }, 250);
  }

  function startAudio() {
    stopFrontierAudio(false);
    wordAudioPlaying = false;
    clearFallbackPlayback();
    audioPlaying = true;
    syncDuckState();

    if (mp3Failed) {
      startFallbackSpeech();
      return;
    }

    ensureAudioAttached(false);
    const total = getTotalDuration();
    if (elapsedSec >= total - 0.25) {
      elapsedSec = 0;
      if (dailyLoopAudio.readyState >= 1) {
        try {
          dailyLoopAudio.currentTime = 0;
        } catch {}
      }
    } else if (dailyLoopAudio.readyState >= 1 && Math.abs((dailyLoopAudio.currentTime || 0) - elapsedSec) > 0.35) {
      try {
        dailyLoopAudio.currentTime = elapsedSec;
      } catch {}
    }

    dailyLoopAudio.playbackRate = speeds[speedIdx];
    setPlayUi(true, dailyLoopAudio.readyState >= 2 ? 'Playing' : 'Loading…');

    try {
      const playPromise = dailyLoopAudio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((err) => {
          if (!audioPlaying) return;
          if (err?.name === 'AbortError') return;
          mp3Failed = true;
          startFallbackSpeech();
        });
      }
    } catch {
      mp3Failed = true;
      startFallbackSpeech();
    }
  }

  dailyLoopAudio.addEventListener('loadedmetadata', () => {
    mp3Failed = false;
    const total = getTotalDuration();
    dailyLoopAudio.playbackRate = speeds[speedIdx];
    if (elapsedSec > 0 && elapsedSec < total && Math.abs((dailyLoopAudio.currentTime || 0) - elapsedSec) > 0.35) {
      try {
        dailyLoopAudio.currentTime = elapsedSec;
      } catch {}
    }
    if (!isScrubbing) {
      syncScrubberUi(dailyLoopAudio.currentTime || elapsedSec, total);
    }
  });

  dailyLoopAudio.addEventListener('durationchange', () => {
    if (!usingFallbackTts && !isScrubbing) {
      syncScrubberUi(dailyLoopAudio.currentTime || elapsedSec, getTotalDuration());
    }
  });

  dailyLoopAudio.addEventListener('timeupdate', () => {
    if (usingFallbackTts || isScrubbing) return;
    elapsedSec = dailyLoopAudio.currentTime || 0;
    syncScrubberUi(elapsedSec, getTotalDuration());
  });

  dailyLoopAudio.addEventListener('waiting', () => {
    if (audioPlaying && !usingFallbackTts && audioStatusBadge) {
      audioStatusBadge.textContent = 'Loading…';
    }
  });

  dailyLoopAudio.addEventListener('playing', () => {
    if (audioPlaying && !usingFallbackTts) {
      renderTranscript(recordedDialogue(latestDailyData));
      setPlayUi(true, 'Playing');
    }
  });

  dailyLoopAudio.addEventListener('pause', () => {
    if (!usingFallbackTts && audioPlaying && !dailyLoopAudio.ended) {
      audioPlaying = false;
      setPlayUi(false, 'Paused');
      syncDuckState();
    }
  });

  dailyLoopAudio.addEventListener('ended', () => {
    if (!usingFallbackTts) {
      stopAudio(true);
      notify("Daily briefing complete.");
    }
  });

  dailyLoopAudio.addEventListener('error', () => {
    mp3Failed = true;
    if (audioPlaying && !usingFallbackTts) {
      startFallbackSpeech();
    }
  });

  audioPlayBtn?.addEventListener('click', () => {
    if (audioPlaying) stopAudio(false);
    else startAudio();
  });

  function beginScrub() {
    isScrubbing = true;
  }

  function applyScrubPosition(commit = false) {
    if (!audioScrubber) return;
    const total = getTotalDuration();
    const targetSec = Math.max(0, Math.min(total, Number(audioScrubber.value) || 0));
    elapsedSec = targetSec;
    syncScrubberUi(targetSec, total);
    if (!usingFallbackTts && !mp3Failed) {
      ensureAudioAttached(false);
      if (dailyLoopAudio.readyState >= 1) {
        try {
          dailyLoopAudio.currentTime = targetSec;
        } catch {}
      }
    }
    if (commit) isScrubbing = false;
  }

  audioScrubber?.addEventListener('pointerdown', beginScrub);
  audioScrubber?.addEventListener('touchstart', beginScrub, { passive: true });
  audioScrubber?.addEventListener('input', () => applyScrubPosition(false));
  audioScrubber?.addEventListener('change', () => applyScrubPosition(true));
  audioScrubber?.addEventListener('pointerup', () => {
    isScrubbing = false;
  });
  audioScrubber?.addEventListener('pointercancel', () => {
    isScrubbing = false;
  });
  audioScrubber?.addEventListener('touchend', () => {
    isScrubbing = false;
  });

  audioSpeedBtn?.addEventListener('click', () => {
    speedIdx = (speedIdx + 1) % speeds.length;
    const rate = speeds[speedIdx];
    audioSpeedBtn.textContent = `${rate}×`;
    audioSpeedBtn.setAttribute('aria-label', `Playback speed ${rate}x`);
    dailyLoopAudio.playbackRate = rate;
    if (!audioPlaying) ping?.(2);
    if (audioPlaying && usingFallbackTts) {
      startFallbackSpeech();
    }
  });

  toggleTranscriptBtn?.addEventListener('click', () => {
    const isHidden = audioTranscript.toggleAttribute('hidden');
    toggleTranscriptBtn.textContent = isHidden ? 'Show transcript' : 'Hide transcript';
    toggleTranscriptBtn.setAttribute('aria-expanded', String(!isHidden));
  });

  window.addEventListener('pagehide', () => {
    if (audioPlaying || wordAudioPlaying) {
      wordAudioPlaying = false;
      stopAudio(false);
    }
    if (frontierAudioPlaying) {
      stopFrontierAudio(false);
    }
  });

  syncScrubberUi(0, 90);

  // --- BAND 3: 4-TAB SELECTOR DOCK (LAZY-LOADS INACTIVE TAB MEDIA) ---
  const tabOrder = ['news', 'slider', 'word', 'safety'];
  const visitedTabs = { news: true, slider: false, word: false, safety: false };
  const dockProgressBadge = by('dockProgressBadge');
  const tabButtons = tabOrder.map((name) => by(`tabBtn-${name}`)).filter(Boolean);

  function selectDockTab(tabName, focusTab = false) {
    if (!tabOrder.includes(tabName)) return;
    visitedTabs[tabName] = true;
    tabOrder.forEach((name) => {
      const btn = by(`tabBtn-${name}`);
      const panel = by(`panel-${name}`);
      const status = by(`tabStatus-${name}`);
      const active = name === tabName;
      if (btn) {
        btn.setAttribute('aria-selected', String(active));
        btn.tabIndex = active ? 0 : -1;
      }
      if (panel) {
        if (active) {
          panel.removeAttribute('hidden');
          hydrateLazyMedia(panel);
        } else {
          panel.setAttribute('hidden', 'until-found');
        }
      }
      if (status && visitedTabs[name]) {
        status.className = 'el-read-check';
        status.textContent = '✓';
      }
    });
    const count = Object.values(visitedTabs).filter(Boolean).length;
    if (dockProgressBadge) {
      dockProgressBadge.textContent = `${count} / 4 Explored`;
      dockProgressBadge.classList.toggle('complete', count === 4);
    }
    if (focusTab) by(`tabBtn-${tabName}`)?.focus({ preventScroll: true });
  }

  tabButtons.forEach((btn, i) => {
    const name = btn.dataset.tab;
    btn.addEventListener('click', () => {
      ping?.(1);
      selectDockTab(name);
    });
    btn.addEventListener('keydown', (e) => {
      const map = {
        ArrowRight: (i + 1) % tabButtons.length,
        ArrowLeft: (i + tabButtons.length - 1) % tabButtons.length,
        Home: 0,
        End: tabButtons.length - 1,
      };
      if (!Number.isInteger(map[e.key])) return;
      e.preventDefault();
      ping?.(1);
      selectDockTab(tabButtons[map[e.key]].dataset.tab, true);
    });
    const panel = by(`panel-${name}`);
    panel?.addEventListener('beforematch', () => selectDockTab(name));
  });

  // --- DAILY LOOP JSON HYDRATION (NEWS CARDS + JARGON BUSTER + AUDIO SCRIPT) ---
  let jargonMap = new Map([
    [
      'local model',
      {
        term: 'Local Model',
        plain_english:
          'An AI small enough to run directly on your phone or laptop chip so your info stays private instead of traveling to a company server.',
      },
    ],
    [
      'voice clone',
      {
        term: 'Voice Clone',
        plain_english:
          "Software that learns the tone of someone's voice from a tiny audio clip and can read any new script out loud sounding just like them.",
      },
    ],
  ]);
  let dailyStarterPrompt =
    'Give me 3 easy 20-minute dinner ideas using ONLY what you see here, plus basic salt, oil, and spices.';

  const jargonBar = by('jargonBar');
  const jargonTitle = by('jargonTitle');
  const jargonText = by('jargonText');

  function showJargon(termKey) {
    const item = jargonMap.get(termKey.toLowerCase());
    if (!item || !jargonBar) return;
    ping?.(2);
    jargonTitle.textContent = `${item.term}: `;
    jargonText.textContent = item.plain_english;
    jargonBar.hidden = false;
    hydrateLazyMedia(jargonBar);
  }

  by('closeJargonBtn')?.addEventListener('click', () => {
    if (jargonBar) jargonBar.hidden = true;
  });

  function wireJargonChips(root) {
    root?.querySelectorAll('.el-jargon-chip').forEach((chip) => {
      chip.addEventListener('click', () => showJargon(chip.dataset.jargon || chip.textContent || ''));
    });
  }

  by('copyDailyPromptBtn')?.addEventListener('click', async () => {
    ping?.(3);
    notify((await copyText(dailyStarterPrompt)) ? 'Starter prompt copied!' : dailyStarterPrompt);
  });

  initDepthAndNewsControls({ ping });
  initRsiDeck({ ping });

  let latestDailyData = null;

  function renderDailyLoopModeAndDepth() {
    if (!renderDailyLoopCardDom(by, latestDailyData, { jargonMap })) return;
    wireJargonChips(by('panel-news'));
  }

  function handleDailyPollVote(choice) {
    const pollId = latestDailyData?.hype_vs_reality?.poll_id || 'default-daily-poll';
    recordPollVote(pollId, choice);
    ping?.(2);
    renderDailyLoopModeAndDepth();
  }

  by('hypeVoteRealBtn')?.addEventListener('click', () => handleDailyPollVote('real'));
  by('hypeVoteOverBtn')?.addEventListener('click', () => handleDailyPollVote('hype'));
  globalThis.window?.addEventListener('billyloops:depthchange', () => {
    renderDailyLoopModeAndDepth();
    renderFrontierModels();
  });
  globalThis.window?.addEventListener('billyloops:newsmode', () => {
    renderDailyLoopModeAndDepth();
    renderFrontierModels();
  });

  async function loadDailyLoop() {
    try {
      const res = await fetch('assets/daily_loop.json', { cache: 'no-cache' });
      if (!res.ok) {
        setAudioSource('assets/daily_loop.mp3', '');
        return;
      }
      const data = await res.json();
      if (!data || typeof data !== 'object') {
        setAudioSource('assets/daily_loop.mp3', '');
        return;
      }

      const pillText = by('navLoopPillText');
      if (pillText && data.loop_number) {
        const shortDate = data.date ? ` · ${data.date}` : '';
        pillText.textContent = `Loop #${data.loop_number}${shortDate}`;
      }

      if (typeof data.audio_script_90s === 'string' && data.audio_script_90s.trim()) {
        briefingScript = data.audio_script_90s.trim();
      }
      renderTranscript(usingFallbackTts ? [] : recordedDialogue(data));

      // The previous MP3 may still be on disk if synthesis for this edition failed.
      if (data.audio_url && data.audio_updated_at) {
        setAudioSource(data.audio_url, data.audio_updated_at);
        applyAudioUpdatedStamp(audioUpdatedRow, audioUpdatedAt, data.audio_updated_at, data.date);
      } else {
        mp3Failed = true;
        applyAudioUpdatedStamp(audioUpdatedRow, audioUpdatedAt, data.audio_updated_at, data.date);
      }

      if (Array.isArray(data.jargon_terms) && data.jargon_terms.length) {
        jargonMap = new Map();
        for (const entry of data.jargon_terms) {
          if (entry?.term && entry?.plain_english) {
            jargonMap.set(entry.term.toLowerCase(), entry);
          }
        }
      }

      latestDailyData = data;
      const cards = data.news_cards || {};
      if (cards.big_story) {
        const bs = cards.big_story;
        const srcEl = by('dailyBigSource');
        if (srcEl) {
          const rawUrl = typeof bs.source_url === 'string' ? bs.source_url.trim() : '';
          if (/^https:\/\//.test(rawUrl)) {
            srcEl.href = rawUrl;
            srcEl.hidden = false;
          } else {
            srcEl.removeAttribute('href');
            srcEl.hidden = true;
          }
        }
        renderDailyLoopModeAndDepth();
      }

      if (cards.try_today) {
        const tt = cards.try_today;
        // Old cached editions must never put a medical exercise on the clipboard.
        if (/\b(health|medical|symptoms?|supplements?|dosage|diagnosis|medication)\b/i.test(JSON.stringify(tt))) {
          tt.title = 'Check a fictional timetable';
          tt.how_to = 'Compare the answer with the printed time.';
          tt.starter_prompt = 'A fictional timetable says 8 am. A friend says 9 am. What time is printed?';
        }
        const tEl = by('dailyTryTitle');
        if (tEl && tt.title) tEl.textContent = tt.title;
        const hEl = by('dailyTryHow');
        if (hEl && tt.how_to) hEl.textContent = tt.how_to;
        const pEl = by('dailyTryPrompt');
        if (pEl && tt.starter_prompt) {
          dailyStarterPrompt = tt.starter_prompt;
          pEl.textContent = `"${tt.starter_prompt}"`;
        }
      }

      if (cards.safety_watch) {
        const sw = cards.safety_watch;
        const tEl = by('dailySafetyTitle');
        if (tEl && sw.title) tEl.textContent = sw.title;
        const sEl = by('dailySafetySummary');
        if (sEl && sw.summary) sEl.innerHTML = annotateJargonHtml(sw.summary, jargonMap);
        const qEl = by('dailySafetyFix');
        if (qEl && sw.quick_fix) qEl.innerHTML = `<strong style="color:#fecdd3">Quick fix:</strong> ${escapeHtml(sw.quick_fix)}`;
      }

      wireJargonChips(by('panel-news'));
    } catch {
      setAudioSource('assets/daily_loop.mp3', '');
      wireJargonChips(by('panel-news'));
    }
  }

  // --- TAB 2: BEFORE & AFTER SLIDER ---
  const baRange = by('baRange');
  const baAfterWrap = by('baAfterWrap');
  const baDivider = by('baDivider');
  const baHandle = by('baHandle');

  function updateSlider(val) {
    const pct = Math.max(5, Math.min(95, Number(val)));
    if (baRange) baRange.value = String(pct);
    if (baAfterWrap) baAfterWrap.style.clipPath = `inset(0 0 0 ${pct}%)`;
    if (baDivider) baDivider.style.left = `${pct}%`;
    if (baHandle) baHandle.style.left = `${pct}%`;
  }

  baRange?.addEventListener('input', () => updateSlider(baRange.value));
  by('snapBeforeBtn')?.addEventListener('click', () => {
    updateSlider(92);
    ping?.(0);
  });
  by('snapSplitBtn')?.addEventListener('click', () => {
    updateSlider(50);
    ping?.(1);
  });
  by('snapAfterBtn')?.addEventListener('click', () => {
    updateSlider(8);
    ping?.(2);
  });

  // --- TAB 3: WORD OF THE DAY ---
  let activeWordKey = 'hallucination';
  const wordHeading = by('wordHeading');
  const wordPlain = by('wordPlain');
  const wordAnalogy = by('wordAnalogy');
  const wordDiagramWrap = by('wordDiagramWrap');

  function renderWord(key) {
    const w = WORDS_DATA[key];
    if (!w) return;
    activeWordKey = key;
    if (wordHeading) wordHeading.textContent = w.title;
    if (wordPlain) wordPlain.textContent = w.plain;
    if (wordAnalogy) wordAnalogy.textContent = w.analogy;
    if (wordDiagramWrap) wordDiagramWrap.innerHTML = w.svg;
    document.querySelectorAll('.el-word-pill').forEach((pill) => {
      const active = pill.dataset.word === key;
      pill.classList.toggle('active', active);
      pill.setAttribute('aria-pressed', String(active));
    });
  }

  document.querySelectorAll('.el-word-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      ping?.(1);
      renderWord(pill.dataset.word);
    });
  });

  by('playWordAudioBtn')?.addEventListener('click', () => {
    const w = WORDS_DATA[activeWordKey];
    if (!w) return;
    if (audioPlaying) stopAudio(false);
    try {
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
        wordAudioPlaying = true;
        syncDuckState();
        const u = new SpeechSynthesisUtterance(`${w.title}. ${w.plain} Think of it like this: ${w.analogy}`);
        u.onend = u.onerror = () => {
          wordAudioPlaying = false;
          syncDuckState();
        };
        window.speechSynthesis.speak(u);
        notify(`Playing 15-sec explainer for "${w.title}"`);
        return;
      }
    } catch {}
    notify(`Explainer: ${w.title}`);
  });
  renderWord('hallucination');

  if (by('parcelCheck')) initScam({ stats, ping, setBillyPose, notify });

  // --- BAND 4: SHOW ALL 12 MISSIONS TOGGLE ---
  const toggleMoreMissionsBtn = by('toggleMoreMissions');
  const moreMissionsGrid = by('moreMissionsGrid');
  if (toggleMoreMissionsBtn && moreMissionsGrid) {
    toggleMoreMissionsBtn.addEventListener('click', () => {
      const isHidden = moreMissionsGrid.toggleAttribute('hidden');
      toggleMoreMissionsBtn.textContent = isHidden ? 'Show all 12 playable missions ↓' : 'Hide extra missions ↑';
      toggleMoreMissionsBtn.setAttribute('aria-expanded', String(!isHidden));
      ping?.(1);
    });
  }

  // --- BAND 5: VISUAL PLAYBOOKS (assets/playbooks.json) ---
  const playbooksGrid = by('playbooksGrid');
  const playbooksDisclosure = by('playbooksDisclosure');
  let allPlaybooks = [];
  let playbookFilter = 'all';

  function renderPlaybooks() {
    if (!playbooksGrid) return;
    playbooksGrid.replaceChildren();
    const visible =
      playbookFilter === 'all' ? allPlaybooks : allPlaybooks.filter((p) => p.category === playbookFilter);

    visible.forEach((pb) => {
      const card = document.createElement('article');
      card.className = `el-playbook-card ${pb.category === 'stay_safe' ? 'stay-safe' : ''}`;

      const badgeClass = pb.category === 'stay_safe' ? 'el-pill rose' : 'el-pill emerald';
      const stepsHtml = (pb.steps || [])
        .map(
          (st) =>
            `<li class="el-step-item">` +
            `<span class="el-step-num">${escapeHtml(st.step)}</span>` +
            `<div><strong>${escapeHtml(st.label)}:</strong> ${escapeHtml(st.detail)}</div>` +
            `</li>`
        )
        .join('');

      const toolsHtml = (pb.tools_i_tested || [])
        .map((tool) => {
          const toolUrl = typeof tool.url === 'string' ? tool.url.trim() : '';
          const hasValidUrl = /^https:\/\//.test(toolUrl);
          const badgeLabel = typeof tool.badge === 'string' && tool.badge.trim() ? tool.badge.trim() : 'Tested Pick';
          const pillTone = badgeLabel.toLowerCase() === 'optional' ? 'blue' : 'emerald';
          const tag = `<span class="el-pill ${pillTone}">${escapeHtml(badgeLabel)}</span>`;
          const action = hasValidUrl
            ? `<div style="margin-top:5px"><a class="el-link-btn" href="${escapeHtml(toolUrl)}" target="_blank" rel="noopener noreferrer">Open tool ↗</a></div>`
            : '';
          return (
            `<div class="el-tested-item">` +
            `<div class="el-tested-item-head"><strong>${escapeHtml(tool.name)}</strong>${tag}</div>` +
            `<p>${escapeHtml(tool.verdict)}</p>` +
            action +
            `</div>`
          );
        })
        .join('');

      card.innerHTML =
        `<div>` +
        `<div class="el-news-card-head"><span class="${badgeClass}">${escapeHtml(pb.badge)}</span></div>` +
        `<h3>${escapeHtml(pb.title)}</h3>` +
        `<p class="el-playbook-sub">${escapeHtml(pb.subtitle)}</p>` +
        `<p class="el-billy-note">"${escapeHtml(pb.billy_intro)}"</p>` +
        `<ol class="el-step-list">${stepsHtml}</ol>` +
        `<div class="el-prompt-box">"${escapeHtml(pb.starter_prompt)}"</div>` +
        `</div>` +
        `<div style="display:flex;flex-direction:column;gap:10px">` +
        `<button type="button" class="el-btn el-btn-cyan pb-copy-btn">📋 Copy Starter Prompt</button>` +
        `<div class="el-watchout"><strong>Watch out:</strong> ${escapeHtml(pb.watch_out_for)}</div>` +
        `<div class="el-tested-list"><span class="el-tested-label">Tools I Tested</span>${toolsHtml}</div>` +
        `</div>`;

      card.querySelector('.pb-copy-btn')?.addEventListener('click', async () => {
        ping?.(3);
        notify((await copyText(pb.starter_prompt)) ? `Copied prompt for "${pb.title}"!` : pb.starter_prompt);
      });
      playbooksGrid.append(card);
    });
  }

  document.querySelectorAll('.pb-filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      playbookFilter = btn.dataset.filter || 'all';
      document.querySelectorAll('.pb-filter-btn').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('el-btn-cyan', active);
        b.setAttribute('aria-pressed', String(active));
      });
      ping?.(1);
      renderPlaybooks();
    });
  });

  async function loadPlaybooks() {
    try {
      const res = await fetch('assets/playbooks.json', { cache: 'no-cache' });
      if (!res.ok) return;
      const data = await res.json();
      allPlaybooks = Array.isArray(data?.playbooks) ? data.playbooks : [];
      const disclosure = data?.disclosure || data?.affiliate_disclosure;
      if (playbooksDisclosure && disclosure) {
        playbooksDisclosure.textContent = disclosure;
      }
      renderPlaybooks();
    } catch {}
  }

  // --- FRONTIER MODELS DAILY (BIG 6 AI LABS) ---
  const frontierGrid = by('frontierGrid');
  const frontierUpdatedBadge = by('frontierUpdatedBadge');
  let allFrontierModels = [];
  let frontierFilter = 'all';

  function formatShortDate(isoDate) {
    if (!isoDate || typeof isoDate !== 'string') return 'Recent';
    const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return isoDate;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const mIdx = Number(match[2]) - 1;
    const day = Number(match[3]);
    return months[mIdx] ? `${months[mIdx]} ${day}` : isoDate;
  }

  function safeHttpsUrl(url) {
    if (typeof url !== 'string') return '#frontier-models';
    const trimmed = url.trim();
    return trimmed.startsWith('https://') ? trimmed : '#frontier-models';
  }

  function renderFrontierModels() {
    if (!frontierGrid) return;
    const visible =
      frontierFilter === 'all'
        ? allFrontierModels
        : allFrontierModels.filter((item) => item.tier === frontierFilter);
    frontierGrid.innerHTML = '';
    if (!visible.length) {
      frontierGrid.innerHTML = '<p class="el-fm-loading">Frontier model updates are refreshing — check back shortly.</p>';
      return;
    }
    visible.forEach((item) => {
      const card = document.createElement('article');
      card.className = 'el-fm-card';
      card.dataset.tier = item.tier || 'closed';
      card.dataset.accent = item.accent || 'cyan';
      const href = safeHttpsUrl(item.source_url);
      const isExternal = href.startsWith('https://');
      const targetAttrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
      const dateStr = formatShortDate(item.published_date);
      const sourceLabel = item.source_label || item.lab || 'Official source';
      const depth = getActiveDepth();
      const mode = getActiveNewsMode('split');
      const whyText = item.depth?.[depth] || item.why_it_matters || '';
      const modeCallout =
        mode === 'buzz' && item.hype_claim
          ? `🔥 Buzz: ${item.hype_claim}`
          : mode === 'nohype' && item.verified_receipt
            ? `🧊 Receipt: ${item.verified_receipt}`
            : '';

      card.innerHTML =
        `<header>` +
        `<div class="el-fm-lab">` +
        `<span class="el-fm-badge" aria-hidden="true">${escapeHtml(item.monogram || (item.lab || 'AI').slice(0, 2).toUpperCase())}</span>` +
        `<div class="el-fm-lab-text">` +
        `<span class="el-fm-lab-name">${escapeHtml(item.lab || '')}</span>` +
        `<span class="el-fm-lab-family">${escapeHtml(item.family || '')}</span>` +
        `</div>` +
        `</div>` +
        `<span class="el-fm-flagship" title="${escapeHtml(item.flagship || '')}">${escapeHtml(item.flagship || item.family || '')}</span>` +
        `</header>` +
        `<h3><a class="card-link" href="${escapeHtml(href)}"${targetAttrs}>${escapeHtml(item.headline || '')}</a></h3>` +
        `<div class="el-fm-body">` +
        `<p class="el-fm-summary">${escapeHtml(item.summary || '')}</p>` +
        `<p class="el-fm-why">${escapeHtml(whyText)}</p>` +
        (modeCallout ? `<p class="el-fm-receipt-note">${escapeHtml(modeCallout)}</p>` : '') +
        `</div>` +
        `<div class="el-fm-foot">` +
        `<span class="el-fm-meta">${escapeHtml(sourceLabel)} · ${escapeHtml(dateStr)}</span>` +
        `<span class="el-fm-cta" aria-hidden="true">Source ↗</span>` +
        `</div>`;

      frontierGrid.append(card);
    });
  }

  document.querySelectorAll('.fm-filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      frontierFilter = btn.dataset.filter || 'all';
      document.querySelectorAll('.fm-filter-btn').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('el-btn-cyan', active);
        b.setAttribute('aria-pressed', String(active));
      });
      ping?.(1);
      renderFrontierModels();
    });
  });

  // --- FRONTIER MODELS DAILY AUDIO LOOP PLAYER ---
  const frontierLoopAudio = by('frontierLoopAudio') || document.createElement('audio');
  const frontierAudioPlayBtn = by('frontierAudioPlayBtn');
  const frontierAudioPlayIcon = by('frontierAudioPlayIcon');
  const frontierAudioStatusBadge = by('frontierAudioStatusBadge');
  const frontierAudioScrubber = by('frontierAudioScrubber');
  const frontierAudioCurrentTime = by('frontierAudioCurrentTime');
  const frontierAudioTotalTime = by('frontierAudioTotalTime');
  const frontierAudioSpeedBtn = by('frontierAudioSpeedBtn');
  const frontierEqBars = by('frontierEqBars');
  const toggleFrontierTranscriptBtn = by('toggleFrontierTranscriptBtn');
  const frontierAudioTranscript = by('frontierAudioTranscript');
  const frontierAudioUpdatedRow = by('frontierAudioUpdatedRow');
  const frontierAudioUpdatedAt = by('frontierAudioUpdatedAt');

  let fmSpeedIdx = 0;
  let fmUsingFallbackTts = false;
  let fmMp3Failed = false;
  let fmIsScrubbing = false;
  let fmElapsedSec = 0;
  let fmInterval = null;
  let fmTargetSrc = 'assets/frontier_models.mp3';
  let fmLoadedSrc = '';
  let fmScript = '';

  function getFmDuration() {
    if (!fmUsingFallbackTts && !fmMp3Failed && Number.isFinite(frontierLoopAudio.duration) && frontierLoopAudio.duration > 0) {
      return frontierLoopAudio.duration;
    }
    return 60;
  }

  function syncFmScrubber(current, total = getFmDuration()) {
    const safeTotal = Number.isFinite(total) && total > 0 ? total : 60;
    const clamped = Math.max(0, Math.min(safeTotal, Number.isFinite(current) ? current : 0));
    if (frontierAudioScrubber) {
      frontierAudioScrubber.min = '0';
      frontierAudioScrubber.max = String(safeTotal);
      frontierAudioScrubber.value = String(clamped);
      frontierAudioScrubber.style.setProperty('--attr-min', '0');
      frontierAudioScrubber.style.setProperty('--attr-max', String(safeTotal));
      frontierAudioScrubber.style.setProperty('--control-value', String(clamped));
      frontierAudioScrubber.setAttribute('aria-valuetext', `${formatTime(clamped)} of ${formatTime(safeTotal)}`);
    }
    if (frontierAudioCurrentTime) frontierAudioCurrentTime.textContent = formatTime(clamped);
    if (frontierAudioTotalTime) frontierAudioTotalTime.textContent = formatTime(safeTotal);
  }

  function setFmPlayUi(playing, badgeText) {
    if (frontierAudioPlayIcon) frontierAudioPlayIcon.textContent = playing ? '❚❚' : '▶';
    if (frontierAudioPlayBtn) {
      frontierAudioPlayBtn.setAttribute('aria-pressed', String(playing));
      frontierAudioPlayBtn.setAttribute(
        'aria-label',
        playing ? 'Pause Frontier Models daily audio roundup' : 'Play Frontier Models daily audio roundup'
      );
    }
    frontierEqBars?.classList.toggle('playing', playing);
    if (frontierAudioStatusBadge && badgeText) frontierAudioStatusBadge.textContent = badgeText;
  }

  function ensureFmAudioAttached(shouldLoad = false) {
    if (fmLoadedSrc !== fmTargetSrc) {
      fmLoadedSrc = fmTargetSrc;
      fmMp3Failed = false;
      frontierLoopAudio.preload = shouldLoad ? 'auto' : 'metadata';
      frontierLoopAudio.src = fmTargetSrc;
      frontierLoopAudio.playbackRate = speeds[fmSpeedIdx];
      if (shouldLoad) frontierLoopAudio.load();
    }
  }

  function setFmAudioSource(url, updatedAt) {
    const nextSrc = buildAudioUrl(url || 'assets/frontier_models.mp3', updatedAt);
    if (nextSrc === fmTargetSrc) return;
    fmTargetSrc = nextSrc;
    fmMp3Failed = false;
    if (fmLoadedSrc && fmLoadedSrc !== nextSrc) {
      fmLoadedSrc = '';
      if (frontierAudioPlaying) ensureFmAudioAttached(true);
    }
  }

  function clearFmFallback() {
    clearInterval(fmInterval);
    fmInterval = null;
    fmUsingFallbackTts = false;
    try {
      window.speechSynthesis?.cancel();
    } catch {}
  }

  stopFrontierAudio = function stopFmPlayback(reset = false) {
    if (!frontierAudioPlaying && !reset) return;
    frontierAudioPlaying = false;
    clearFmFallback();
    try {
      frontierLoopAudio.pause();
    } catch {}
    if (reset) {
      fmElapsedSec = 0;
      if (frontierLoopAudio.readyState >= 1) {
        try {
          frontierLoopAudio.currentTime = 0;
        } catch {}
      }
      syncFmScrubber(0, getFmDuration());
      setFmPlayUi(false, 'Ready');
    } else {
      setFmPlayUi(false, 'Paused');
    }
    syncDuckState();
  };

  function startFmFallbackSpeech() {
    clearFmFallback();
    fmUsingFallbackTts = true;
    const total = 60;
    if (fmElapsedSec >= total) fmElapsedSec = 0;
    syncFmScrubber(fmElapsedSec, total);
    setFmPlayUi(true, 'Playing');
    try {
      if ('speechSynthesis' in window && fmScript) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(fmScript);
        utter.rate = speeds[fmSpeedIdx];
        utter.onend = () => {
          if (frontierAudioPlaying && fmUsingFallbackTts) {
            stopFrontierAudio(true);
            notify("Finished today's Frontier Models Loop!");
          }
        };
        utter.onerror = () => {};
        window.speechSynthesis.speak(utter);
      }
    } catch {}
    fmInterval = setInterval(() => {
      if (!frontierAudioPlaying || !fmUsingFallbackTts) return;
      fmElapsedSec += 0.25 * speeds[fmSpeedIdx];
      if (fmElapsedSec >= total) {
        stopFrontierAudio(true);
        notify("Finished today's Frontier Models Loop!");
        return;
      }
      if (!fmIsScrubbing) syncFmScrubber(fmElapsedSec, total);
    }, 250);
  }

  function startFrontierAudio() {
    if (audioPlaying) stopAudio(false);
    wordAudioPlaying = false;
    clearFmFallback();
    frontierAudioPlaying = true;
    syncDuckState();

    if (fmMp3Failed) {
      startFmFallbackSpeech();
      return;
    }

    ensureFmAudioAttached(false);
    const total = getFmDuration();
    if (fmElapsedSec >= total - 0.25) {
      fmElapsedSec = 0;
      if (frontierLoopAudio.readyState >= 1) {
        try {
          frontierLoopAudio.currentTime = 0;
        } catch {}
      }
    } else if (frontierLoopAudio.readyState >= 1 && Math.abs((frontierLoopAudio.currentTime || 0) - fmElapsedSec) > 0.35) {
      try {
        frontierLoopAudio.currentTime = fmElapsedSec;
      } catch {}
    }

    frontierLoopAudio.playbackRate = speeds[fmSpeedIdx];
    setFmPlayUi(true, frontierLoopAudio.readyState >= 2 ? 'Playing' : 'Loading…');
    try {
      const p = frontierLoopAudio.play();
      if (p && typeof p.catch === 'function') {
        p.catch((err) => {
          if (!frontierAudioPlaying || err?.name === 'AbortError') return;
          fmMp3Failed = true;
          startFmFallbackSpeech();
        });
      }
    } catch {
      fmMp3Failed = true;
      startFmFallbackSpeech();
    }
  }

  frontierLoopAudio.addEventListener('loadedmetadata', () => {
    fmMp3Failed = false;
    const total = getFmDuration();
    frontierLoopAudio.playbackRate = speeds[fmSpeedIdx];
    if (!fmIsScrubbing) syncFmScrubber(frontierLoopAudio.currentTime || fmElapsedSec, total);
  });
  frontierLoopAudio.addEventListener('durationchange', () => {
    if (!fmUsingFallbackTts && !fmIsScrubbing) {
      syncFmScrubber(frontierLoopAudio.currentTime || fmElapsedSec, getFmDuration());
    }
  });
  frontierLoopAudio.addEventListener('timeupdate', () => {
    if (fmUsingFallbackTts || fmIsScrubbing) return;
    fmElapsedSec = frontierLoopAudio.currentTime || 0;
    syncFmScrubber(fmElapsedSec, getFmDuration());
  });
  frontierLoopAudio.addEventListener('waiting', () => {
    if (frontierAudioPlaying && !fmUsingFallbackTts && frontierAudioStatusBadge) {
      frontierAudioStatusBadge.textContent = 'Loading…';
    }
  });
  frontierLoopAudio.addEventListener('playing', () => {
    if (frontierAudioPlaying && !fmUsingFallbackTts) setFmPlayUi(true, 'Playing');
  });
  frontierLoopAudio.addEventListener('pause', () => {
    if (!fmUsingFallbackTts && frontierAudioPlaying && !frontierLoopAudio.ended) {
      frontierAudioPlaying = false;
      setFmPlayUi(false, 'Paused');
      syncDuckState();
    }
  });
  frontierLoopAudio.addEventListener('ended', () => {
    if (!fmUsingFallbackTts) {
      stopFrontierAudio(true);
      notify("Finished today's Frontier Models Loop!");
    }
  });
  frontierLoopAudio.addEventListener('error', () => {
    fmMp3Failed = true;
    if (frontierAudioPlaying && !fmUsingFallbackTts) startFmFallbackSpeech();
  });

  frontierAudioPlayBtn?.addEventListener('click', () => {
    if (frontierAudioPlaying) stopFrontierAudio(false);
    else startFrontierAudio();
  });

  function applyFmScrub(commit = false) {
    if (!frontierAudioScrubber) return;
    const total = getFmDuration();
    const targetSec = Math.max(0, Math.min(total, Number(frontierAudioScrubber.value) || 0));
    fmElapsedSec = targetSec;
    syncFmScrubber(targetSec, total);
    if (!fmUsingFallbackTts && !fmMp3Failed) {
      ensureFmAudioAttached(false);
      if (frontierLoopAudio.readyState >= 1) {
        try {
          frontierLoopAudio.currentTime = targetSec;
        } catch {}
      }
    }
    if (commit) fmIsScrubbing = false;
  }

  frontierAudioScrubber?.addEventListener('pointerdown', () => {
    fmIsScrubbing = true;
  });
  frontierAudioScrubber?.addEventListener('touchstart', () => {
    fmIsScrubbing = true;
  }, { passive: true });
  frontierAudioScrubber?.addEventListener('input', () => applyFmScrub(false));
  frontierAudioScrubber?.addEventListener('change', () => applyFmScrub(true));
  frontierAudioScrubber?.addEventListener('pointerup', () => {
    fmIsScrubbing = false;
  });
  frontierAudioScrubber?.addEventListener('pointercancel', () => {
    fmIsScrubbing = false;
  });
  frontierAudioScrubber?.addEventListener('touchend', () => {
    fmIsScrubbing = false;
  });

  frontierAudioSpeedBtn?.addEventListener('click', () => {
    fmSpeedIdx = (fmSpeedIdx + 1) % speeds.length;
    const rate = speeds[fmSpeedIdx];
    frontierAudioSpeedBtn.textContent = `${rate}×`;
    frontierAudioSpeedBtn.setAttribute('aria-label', `Playback speed ${rate}x`);
    frontierLoopAudio.playbackRate = rate;
    ping?.(1);
    if (frontierAudioPlaying && fmUsingFallbackTts) {
      startFmFallbackSpeech();
    }
  });

  toggleFrontierTranscriptBtn?.addEventListener('click', () => {
    if (!frontierAudioTranscript) return;
    const nextOpen = frontierAudioTranscript.hidden;
    frontierAudioTranscript.hidden = !nextOpen;
    toggleFrontierTranscriptBtn.textContent = nextOpen ? 'Hide transcript' : 'Show transcript';
    toggleFrontierTranscriptBtn.setAttribute('aria-expanded', String(nextOpen));
    ping?.(1);
  });

  async function loadFrontierModels() {
    try {
      const res = await fetch(`assets/frontier_models.json?ts=${Math.floor(Date.now() / 300000)}`, {
        cache: 'no-cache',
      });
      if (!res.ok) return;
      const data = await res.json();
      allFrontierModels = Array.isArray(data?.models) ? data.models : [];
      if (frontierUpdatedBadge && data?.edition_date) {
        frontierUpdatedBadge.textContent = `Updated ${formatShortDate(data.edition_date)}`;
      }
      if (data?.audio_script) {
        fmScript = String(data.audio_script);
        if (frontierAudioTranscript) {
          frontierAudioTranscript.innerHTML = `<p><strong style="color:#67e8f9">Today's Frontier Models Script:</strong> ${escapeHtml(fmScript)}</p>`;
        }
      }
      if (data?.audio_url) {
        setFmAudioSource(data.audio_url, data.audio_updated_at || data.updated_at);
      } else {
        setFmAudioSource('assets/frontier_models.mp3', data?.edition_date);
      }
      applyAudioUpdatedStamp(
        frontierAudioUpdatedRow,
        frontierAudioUpdatedAt,
        data?.audio_updated_at || data?.updated_at,
        data?.edition_date
      );
      renderFrontierModels();
    } catch {}
  }

  // --- STAY IN THE LOOP SHARE ACTION ---
  by('copySiteLinkBtn')?.addEventListener('click', async () => {
    ping?.(3, true);
    notify((await copyText('https://billyloops.com/')) ? 'Copied billyloops.com!' : 'https://billyloops.com/');
  });

  // Boot async JSON hydration
  void loadDailyLoop();
  initChallenge({ stats, motionAllowed, ping, notify, setBillyPose });
  void loadFrontierModels();
  void loadPlaybooks();

  return {
    updateMotion: syncHeroVideo,
  };
}

function hydrateLazyMedia(panel) {
  if (!panel) return;
  panel.querySelectorAll('img[data-src]').forEach((img) => {
    if (!img.getAttribute('src')) img.src = img.dataset.src;
  });
}

export function initChallenge({ detective, stats, motionAllowed, ping, notify, setBillyPose = () => {} }) {
  const by = id => document.getElementById(id);
  if (!by('daily-challenge')) return;
  function openWeek() {
    stats?.open('daily', () => ({
      streak:effectiveStreakCount(streakState),
      followUp:reviews?.status().due ? () => followJump.click() : null,
      practiceLink(skill) {
        const pool = [challengePack?.challenges, challengePack?.additional_photos].filter(Array.isArray).flat();
        const match = pool.find(q => (isPlayableQuiz(q) || (q?.type === 'real_or_ai' && hasBothRealPhotos(q))) &&
          skillFor(createEvidenceCheck(q).source) === skill);
        return match ? roundPath(match) + '&practice=1' : '/practice/';
      },
    }));
  }
  by('dailyStats')?.addEventListener('click', openWeek);
  by('weekStats')?.addEventListener('click', openWeek);
  const comparePhotos = by('comparePhotos');
  comparePhotos?.addEventListener('click', () => {
    const expanded = by('challengePhotos').classList.toggle('is-expanded');
    comparePhotos.setAttribute('aria-expanded', String(expanded));
    comparePhotos.textContent = expanded ? 'Side by side' : 'Enlarge photos';
  });

  // --- STREAK PERSISTENCE ---
  const streakPill = by('streakPill');
  let streakState = { count: 0, lastDate: '' };
  try {
    const saved = JSON.parse(localStorage.getItem(STREAK_KEY) || 'null');
    if (saved && Number.isInteger(saved.count) && saved.count >= 0) {
      streakState = { count: saved.count, lastDate: String(saved.lastDate || '') };
    }
  } catch {}

  const params = new URLSearchParams(location.search);
  const sharedKey = params.get('round');
  const pageMode = document.body.dataset.game;
  let practice = false;
  let pinned = false;
  const badges = initFamilyBadges(HOSTS);
  let host = null;

  function setHost(now) {
    const link = by('dailyHost');
    if (!link) return;
    host = dailyMode && !practice && !detective ? dailyHost(now) : null;
    badges?.setHost(host);
    link.hidden = !host;
    const game = by('daily-challenge');
    if (!host) {
      delete game.dataset.host;
      return;
    }
    const id = host.name.toLowerCase();
    game.dataset.host = id;
    link.href = '/family/#' + id;
    by('hostName').textContent = host.name;
  }

  function renderStreak() {
    const count = effectiveStreakCount(streakState);
    const weeks = Math.floor(count / 7);
    if (streakPill) streakPill.textContent = `🔥 Streak: ${count}` + (weeks ? ` · 🏅 ×${weeks}` : '');
    if (streakPill) streakPill.title = 'One medal for every seven days in your current streak.';
  }
  function bumpStreak() {
    if (practice || !dailyMode) return;
    try {
      const stored = JSON.parse(localStorage.getItem(STREAK_KEY));
      if (stored && effectiveStreakCount(stored)) streakState = stored;
    } catch {}
    streakState = computeNextStreak(streakState);
    try {
      localStorage.setItem(STREAK_KEY, JSON.stringify(streakState));
    } catch {}
    renderStreak();
  }
  function updateProgress() {
    if (practice || (pageMode && sharedKey && !pinned)) return;
    const hint = by('roundHint');
    if (!dailyMode) {
      hint.textContent = 'Practice only. The daily pack is unavailable.';
    } else if (streakState.lastDate === localDateISO()) {
      const left = 7 - (streakState.count % 7);
      hint.textContent = left === 7 ? 'Weekly medal earned! Come back tomorrow.' :
        `Done for today! ${left} more ${left === 1 ? 'day' : 'days'} to your next medal.`;
    } else if (host) {
      hint.textContent = engineReal.hidden ? host.claim : host.photo;
    } else {
      hint.textContent = engineReal.hidden ? 'Pick one of four claims to see why.' : 'Choose A or B to see why.';
    }
  }
  renderStreak();

  // --- TODAY'S 60-SECOND CHALLENGE (HYDRATED FROM assets/challenges.json) ---
  window.addEventListener('storage', event => {
    if (event.key !== STREAK_KEY && event.key !== null) return;
    try {
      const value = JSON.parse(event.newValue);
      streakState = effectiveStreakCount(value) ? value : { count: 0, lastDate: '' };
      renderStreak();
      updateProgress();
      showNextRound();
    } catch {}
  });
  const modeRealBtn = by('modeRealOrAiBtn');
  const modeHallBtn = by('modeHallucinationBtn');
  const engineReal = by('engineRealOrAi');
  const engineHall = by('engineHallucination');
  let dailyMode = null;
  let challengePack = null;
  let renderedDay = '';
  let midnightTimer;
  if (modeRealBtn) modeRealBtn.disabled = true;
  if (modeHallBtn) modeHallBtn.disabled = true;

  const question = by('heroTitle');
  const jump = by('viewExplanation');
  const photoClue = by('photoClue') || document.createElement('div');
  if (!photoClue.id) {
    // A cached game page may still have a single region for clues and results.
    photoClue.id = 'photoClue';
    photoClue.setAttribute('role', 'status');
    by('realOrAiResult').before(photoClue);
  }

  function bringIntoView(el, requested = false, context = el) {
    const viewport = window.visualViewport;
    const top = Math.max(viewport?.offsetTop || 0, by('top')?.getBoundingClientRect().bottom || 0);
    const bottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
    // Keep a hint and its remaining choices together where possible. On very
    // short screens or with enlarged text, start with the feedback itself.
    const bounds = context.getBoundingClientRect();
    const target = bounds.height <= bottom - top - 30 ? bounds : el.getBoundingClientRect();
    const distance = revealDistance(target, top + 12, bottom - 18, requested);
    // An explicit jump can interrupt a scroll toward the button itself. Even
    // if the answer is momentarily on screen, set its final position.
    if (distance || requested) {
      window.scrollTo({top:window.scrollY + distance, behavior:motionAllowed() ? 'smooth' : 'instant'});
    }
  }

  function focusAnswer(el, requested = false) {
    el.focus({preventScroll:true});
    bringIntoView(el, requested);
  }

  // Independent of the streak, stats and the active game. Returning players
  // can jump to this card or leave it for later without interrupting play.
  const nextRound = by('nextRound');
  const follow = by('followCheck');
  const followJump = by('jumpFollow');
  const back = by('backToRound');
  const notice = by('followNotice');
  const tomorrow = by('tomorrow');
  let reviews = null;
  let activeReview = null;

  function showNextRound() {
    if (!nextRound) return;
    const enabled = Boolean(dailyMode && !practice);
    const finished = enabled && streakState.lastDate === renderedDay;
    tomorrow.hidden = !finished || !by('tomorrowTitle').textContent;
    const status = reviews?.status();
    if (by('weekStats')) by('weekStats').hidden = !finished && !status?.reviewed;
    const visible = enabled && !follow.hidden;
    followJump.hidden = back.hidden = !visible;
    by('followPrivacy').hidden = !status?.saved;
    if (status?.pending && !status.due) {
      notice.textContent = 'Your next follow-up will be ready tomorrow. Try the skill in a new example.';
    } else if (status?.reviewed && !visible) {
      notice.textContent = 'You finished today’s follow-up!';
    } else {
      notice.textContent = '';
    }
    nextRound.hidden = !enabled || (!visible && tomorrow.hidden && !notice.textContent);
  }

  function loadReview() {
    if (!nextRound) return;
    followJump.firstChild.textContent = 'Try your follow-up ';
    follow.replaceChildren();
    follow.hidden = true;
    activeReview = reviews?.status().due;
    if (activeReview) {
      const current = activeReview;
      const example = followUpCase(current);
      showEvidence(follow, example, (feedback, answer) => {
        if (refreshCalendar() || current !== activeReview) return;
        if (answer.hint) {
          reviews.markHint(current);
        } else {
          // A page reload or another tab must not turn a hint into a solo win.
          const assisted = !answer.first || reviews.status().due?.hinted;
          if (answer.right && assisted) feedback.querySelector('strong').textContent = 'You used the clue and got it!';
          if (reviews.complete(current)) {
            const outcome = !answer.right ? 'miss' : assisted ? 'guided' : 'solo';
            stats?.noteReview?.(current.skill, outcome, renderedDay);
          }
          followJump.firstChild.textContent = 'View your follow-up ';
          const skill = document.createElement('small');
          skill.textContent = 'Skill practiced · ' + example.label;
          feedback.append(skill);
          showNextRound();
        }
        feedback.focus({preventScroll:true});
        bringIntoView(feedback, false, follow);
      }, true);
    }
    showNextRound();
  }

  function prepareNextRound(midnight) {
    if (!nextRound) return;
    reviews = null;
    by('tomorrowTitle').textContent = '';
    const tomorrowThumb = by('tomorrowThumb');
    if (tomorrowThumb) {
      tomorrowThumb.hidden = true;
      tomorrowThumb.removeAttribute('src');
    }
    if (dailyMode && !practice) {
      const next = pickDailyChallenges(challengePack.challenges, {
        now:midnight, additionalPhotos:challengePack.additional_photos,
      });
      const photo = next.defaultMode === 'real_or_ai';
      const nextRoundObj = photo ? next.realChallenge : next.hallChallenge;
      const title = nextRoundObj?.title;
      if (title) {
        const game = photo ? 'Real or AI?' : 'False claim';
        by('tomorrowTitle').textContent = game + (host ? ' with ' + dailyHost(midnight).name : '') + ' · ' + title;
      }
      if (tomorrowThumb && photo && nextRoundObj?.assets?.photo_a?.src && /^(CC0|Public domain)/i.test(nextRoundObj.source?.license || '')) {
        tomorrowThumb.src = nextRoundObj.assets.photo_a.src;
        tomorrowThumb.hidden = false;
      }
      try { reviews = followUps(window.localStorage, renderedDay); } catch {}
    }
    loadReview();
  }

  followJump?.addEventListener('click', () => {
    if (refreshCalendar() || follow.hidden) return;
    const feedback = follow.querySelector('[data-state]');
    const target = feedback || follow;
    target.focus({preventScroll:true});
    bringIntoView(target, true, follow);
  });
  back?.addEventListener('click', retryQuestion);
  by('forgetFollow')?.addEventListener('click', () => {
    if (!reviews?.clear()) {
      notice.textContent = 'Could not clear follow-ups. Check your browser storage settings.';
      return;
    }
    stats?.clearReviews?.();
    loadReview();
    nextRound.hidden = false;
    notice.textContent = 'Follow-ups cleared. Your streak is unchanged.';
    notice.tabIndex = -1;
    focusAnswer(notice);
  });
  window.addEventListener('storage', event => {
    if (!reviews || (event.key !== FOLLOW_KEY && event.key !== null)) return;
    const {due, saved} = reviews.status();
    // Another tab might add a second skill mid-question. Preserve this attempt.
    if (!saved || due?.skill !== activeReview?.skill || due?.slot !== activeReview?.slot ||
        due?.day !== activeReview?.day) loadReview();
    else showNextRound();
  });

  const hintBtn = by('dfHintBtn');
  const hintBox = by('dfHintBox');
  let waitingForHint = false;

  function setBillyHint(open) {
    if (!hintBtn || !hintBox) return;
    const photo = !engineReal.hidden;
    const active = photo ? activeRealChallenge : activeHallChallenge;
    waitingForHint = open && !active;
    hintBtn.setAttribute('aria-expanded', String(open));
    hintBtn.textContent = open ? '💡 Hide Billy’s hint' : '💡 Ask Billy for a hint';
    hintBox.hidden = !open;
    if (!open) {
      hintBox.replaceChildren();
      return;
    }
    if (waitingForHint) {
      hintBox.textContent = 'Loading today’s hint…';
      return;
    }
    const tip = photo
      ? active.tells?.[0]?.detail || 'Look closely at the lighting, edges, and small details in both photos.'
      : 'Find one detail you can prove wrong — check numbers, dates, and absolutes like “always.”';
    const label = document.createElement('strong');
    label.textContent = 'Billy’s hint: ';
    hintBox.replaceChildren(label, document.createTextNode(tip));
  }

  hintBtn?.addEventListener('click', () => {
    if (refreshCalendar()) return;
    const nextOpen = hintBtn.getAttribute('aria-expanded') !== 'true';
    setBillyHint(nextOpen);
    if (nextOpen) {
      setBillyPose('curious');
      ping?.(1);
    }
  });

  if (hintBtn && hintBox) hintBtn.disabled = false;

  function updateQuestion() {
    const photo = !engineReal.hidden;
    const active = photo ? activeRealChallenge : activeHallChallenge;
    if (!active) return;
    question.textContent = roundQuestion(active).question;
    // Honor a tap during the initial download only. A new question starts closed.
    setBillyHint(waitingForHint);
    updateProgress();
    if (!jump) return;
    jump.hidden = !(photo ? realSolved : hallSolved);
    jump.setAttribute('aria-controls', photo ? 'realOrAiResult' : 'hallucinationResult');
  }

  jump?.addEventListener('click', () => {
    if (!refreshCalendar() && !jump.hidden) focusAnswer(engineReal.hidden ? hallResultEl : realOrAiResult, true);
  });

  function clearResult(el) {
    el.hidden = true;
    el.replaceChildren();
    el.removeAttribute('role');
    el.removeAttribute('aria-labelledby');
    el.removeAttribute('aria-describedby');
    delete el.dataset.outcome;
  }

  function retryQuestion() {
    updateQuestion();
    question.focus({preventScroll:true});
    // Return to the beginning of the puzzle, including any reading passage.
    by('daily-challenge').scrollIntoView({block:'start', behavior:motionAllowed() ? 'smooth' : 'instant'});
  }

  // One result for the first tap, with a persistent explanation. The optional
  // evidence question and photo details have their own feedback areas.
  function finishRound(round, result) {
    const photo = round.type === 'real_or_ai';
    const game = photo ? 'photo' : 'claim';
    const box = photo ? realOrAiResult : hallResultEl;
    const heading = box.id + 'Title', detail = box.id + 'Detail';
    const pose = result.correct ? POSES.excited : POSES.curious;
    const portrait = host ? '<span class="host-face" aria-hidden="true"></span>' :
      '<img src="' + pose + '" alt="" width="52" height="52">';
    const tipLabel = host ? '<strong>' + escapeHtml(host.name) + '’s tip</strong> ' : '';
    const reply = (result.correct ? 'Correct! ' : '') + 'You picked ' + result.pick + '.';
    const quote = result.statement ? '<p class="answer-quote">“' + escapeHtml(result.statement) + '”</p>' : '';
    box.innerHTML =
      '<div class="answer-head"><div>' +
        '<p class="answer-kicker" id="' + box.id + 'Complete">Round complete</p>' +
        '<h2 id="' + heading + '">' + escapeHtml(result.verdict) + '</h2>' +
      '</div>' + portrait + '</div>' +
      '<div id="' + detail + '">' +
        '<p class="answer-pick">' + escapeHtml(reply) + '</p>' + quote +
        '<p class="answer-why"><strong>' + (photo ? 'How we know' : 'Why') + '</strong> ' +
        escapeHtml(result.reason) + '</p>' +
        '<p class="answer-tip">' + tipLabel + escapeHtml(result.tip) + '</p>' +
      '</div>';
    box.dataset.outcome = result.correct ? 'correct' : 'miss';
    box.setAttribute('role','region');
    box.setAttribute('aria-labelledby',box.id + 'Complete ' + heading);
    box.setAttribute('aria-describedby',detail);
    box.hidden = false;
    const evidence = by(game + 'Check');
    const attempt = Symbol();
    showEvidence(evidence, round, (feedback, answer, source) => {
      if (refreshCalendar()) return;
      if (!answer.hint) {
        if (photo) realFollowWon = answer.right === true;
        else hallFollowWon = answer.right === true;
      }
      note(game, answer.first ? 'check' : 'retry', answer.right === true, attempt);
      badges?.check(evidence, feedback, answer);
      if (detective && !practice && !answer.hint) detective(evidence);
      const skill = skillFor(source);
      if (answer.hint && reviews?.remember(skill)) showNextRound();
      // A skill is useful after the check, but can give away a first guess.
      if (!answer.hint && !detective && skillLabel(skill)) {
        const practiceLink = document.createElement('a');
        practiceLink.className = 'practice-skill';
        practiceLink.href = '/practice/#skill=' + encodeURIComponent(skill);
        practiceLink.textContent = 'Practice · ' + skillLabel(skill);
        evidence.append(practiceLink);
      }
      feedback.focus({preventScroll:true});
      bringIntoView(feedback, false, evidence);
    });
    badges?.offer(evidence);
    const label = evidence?.querySelector('.optional-check');
    if (detective && label) label.textContent = photo ? 'Case 1 · Finish this check to continue' : 'Case 3 · Finish to earn your badge';
    if (!detective) {
      setFamilyPick(photo ? realOrAiActions : hallActionsEl, game, host?.name, dailyMode && !practice);
      const pair = pairedPracticeFor(round);
      evidence?.querySelector('.skill-pair-link')?.remove();
      if (pair && evidence) {
        const pairLink = document.createElement('a');
        pairLink.className = 'practice-skill skill-pair-link';
        pairLink.dataset.skillPair = pair.skill;
        pairLink.href = pair.href;
        pairLink.textContent = `Try the same skill (${pair.label}): ${pair.title} →`;
        evidence.append(pairLink);
      }
    }
    bumpStreak();
    showNextRound();
    updateQuestion();
    note(game, 'finish');
    focusAnswer(box);
    setBillyPose(result.correct ? 'excited' : 'curious');
    if (result.correct) {
      ping?.(4, true);
      launchConfetti(motionAllowed);
    } else ping?.(0);
  }

  function note(game, step, result, attempt) {
    if (dailyMode && !practice && !document.hidden) {
      if (step === 'view') stats?.gameView?.(game);
      stats?.noteDaily(game, step, renderedDay, result, attempt);
      // A single answer plays and finishes these one-question games.
      if (step === 'finish') {
        stats?.noteGame?.(game,'start');
        stats?.noteGame?.(game,'finish');
      }
    }
  }
  // A loaded pack contains both games. Count only playable choices that actually
  // enter the viewport. The answer handler also covers keyboard and fast taps.
  const modalSelector = window.CSS?.supports?.('selector(dialog:modal)') ? 'dialog:modal' : 'dialog[open]';
  function noteVisible() {
    if (!dailyMode || practice || document.hidden || !stats) return;
    // The daily choices can intersect the viewport while the page is inert.
    if (document.querySelector(modalSelector)) return;
    const photo = !engineReal.hidden;
    if (photo ? !activeRealChallenge || pickPhotoA.disabled : engineHall.hidden || !activeHallChallenge || hallSolved) return;
    const choices = photo ? by('challengePhotos') : hallListEl;
    const rect = choices.getBoundingClientRect();
    if (rect.width && rect.height && rect.top < innerHeight && rect.bottom > 0 &&
        rect.left < innerWidth && rect.right > 0) note(photo ? 'photo' : 'claim', 'view');
  }
  function setChallengeMode(mode, announce = false) {
    if (announce) ping?.(1);
    const isReal = mode === 'real_or_ai';
    engineReal.hidden = !isReal;
    engineHall.hidden = isReal;
    if (isReal) hydrateLazyMedia(engineReal);
    if (pageMode && !pinned && announce) {
      const path = isReal ? '/real-or-ai/' : '/hallucination-hunter/';
      if (location.pathname !== path) {
        location.assign(path + (practice ? '?practice=1' : ''));
        return;
      }
    }
    modeRealBtn?.classList.toggle('active', isReal);
    modeHallBtn?.classList.toggle('active', !isReal);
    modeRealBtn?.setAttribute('aria-pressed', String(isReal));
    modeHallBtn?.setAttribute('aria-pressed', String(!isReal));
    updateQuestion();
    noteVisible();
  }

  modeRealBtn?.addEventListener('click', () => {
    refreshCalendar();
    setChallengeMode('real_or_ai', true);
  });
  modeHallBtn?.addEventListener('click', () => {
    refreshCalendar();
    setChallengeMode('hallucination_hunter', true);
  });

  const realPromptEl = by('realOrAiPrompt');
  const pickPhotoA = by('pickPhotoA');
  const pickPhotoB = by('pickPhotoB');
  const imgPhotoA = by('imgPhotoA');
  const imgPhotoB = by('imgPhotoB');
  const badgePhotoA = by('badgePhotoA');
  const badgePhotoB = by('badgePhotoB');
  const tellsOverlayA = by('tellsOverlayA');
  const tellsOverlayB = by('tellsOverlayB');
  const realOrAiResult = by('realOrAiResult');
  const photoSource = by('photoSource');
  const realOrAiActions = by('realOrAiActions');
  const shareRealBtn = by('shareRealOrAiBtn');
  const resetRealBtn = by('resetRealOrAiBtn');

  let activeRealChallenge = null;
  let realSolved = false;
  let realWon = false;
  let realFollowWon = null;

  function enablePhotoPicks() {
    const ready = [imgPhotoA, imgPhotoB].every((img) =>
      img?.complete && img.naturalWidth > 0 && img.getAttribute('src') === img.dataset.src);
    for (const btn of [pickPhotoA, pickPhotoB]) {
      if (btn) btn.disabled = realSolved || !ready;
    }
  }

  for (const img of [imgPhotoA, imgPhotoB]) {
    img?.addEventListener('load', () => {
      enablePhotoPicks();
      noteVisible();
    });
    img?.addEventListener('error', () => {
      enablePhotoPicks();
      if (img.getAttribute('src') !== img.dataset.src || realSolved) return;
      realOrAiResult.setAttribute('role','alert');
      realOrAiResult.textContent = 'A photo didn’t load. Reload the page or switch to Hallucination Hunter.';
      realOrAiResult.hidden = false;
    });
  }

  function renderRealChallenge(ch, now = new Date()) {
    clearResult(by('photoCheck'));
    setFamilyPick(realOrAiActions, null);
    clearResult(realOrAiResult);
    photoClue.hidden = true;
    photoClue.replaceChildren();
    activeRealChallenge = ch;
    realSolved = false;
    realWon = false;
    realFollowWon = null;
    const date = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    if (realPromptEl) realPromptEl.textContent = `${pinned ? 'Shared' : date} · ${ch.title}`;
    if (photoSource) {
      photoSource.hidden = true;
      photoSource.replaceChildren();
    }
    for (const [img, photo] of [[imgPhotoA, ch.assets.photo_a], [imgPhotoB, ch.assets.photo_b]]) {
      if (!img) continue;
      if (img.dataset.src !== photo.src) img.removeAttribute('src');
      img.dataset.src = photo.src;
      img.alt = `${ch.title} — ${photo.label}`;
    }
    [badgePhotoA, badgePhotoB].forEach((b) => {
      if (!b) return;
      b.hidden = true;
      b.className = 'el-photo-verdict';
      b.textContent = '';
    });
    [pickPhotoA, pickPhotoB].forEach((btn) => btn?.classList.remove('is-real', 'is-ai'));
    enablePhotoPicks();
    [tellsOverlayA, tellsOverlayB].forEach((ov) => {
      if (!ov) return;
      ov.hidden = true;
      ov.replaceChildren();
    });
    const targetOverlay = ch.assets.photo_a.is_ai ? tellsOverlayA : tellsOverlayB;
    (ch.tells || []).forEach((tell, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'el-tell-hotspot';
      btn.style.left = `${tell.x_pct}%`;
      btn.style.top = `${tell.y_pct}%`;
      btn.textContent = String(idx + 1);
      btn.setAttribute('aria-label', `Inspect detail ${idx + 1}: ${tell.label}`);
      btn.setAttribute('aria-controls','photoClue');
      btn.setAttribute('aria-pressed','false');
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        ping?.(2);
        if (refreshCalendar() || !realSolved) return;
        targetOverlay.querySelectorAll('button').forEach(el => el.setAttribute('aria-pressed', String(el === btn)));
        const label = document.createElement('strong');
        label.textContent = `Clue ${idx + 1} · ${tell.label}`;
        photoClue.hidden = false;
        photoClue.replaceChildren(label, tell.detail);
        const source = photoSource?.querySelector('a');
        if (source) {
          const original = source.cloneNode(false);
          original.textContent = 'Original photo (new tab)';
          photoClue.append(' A detail alone can’t prove who made an image. ', original);
        }
        bringIntoView(photoClue);
      });
      targetOverlay?.append(btn);
    });
    if (realOrAiActions) realOrAiActions.hidden = true;
  }

  function resolveRealOrAi(choiceKey) {
    if (refreshCalendar() || !activeRealChallenge || realSolved) return;
    note('photo', 'view');
    realSolved = true;
    const ch = activeRealChallenge;
    const result = roundExplanation(ch, choiceKey);
    realWon = result.correct;

    const aIsAi = ch.assets.photo_a.is_ai;
    badgePhotoA.textContent = aIsAi ? 'A · AI GENERATED' : 'A · REAL PHOTO';
    badgePhotoA.className = `el-photo-verdict ${aIsAi ? 'ai' : 'real'}`;
    badgePhotoA.hidden = false;
    badgePhotoB.textContent = aIsAi ? 'B · REAL PHOTO' : 'B · AI GENERATED';
    badgePhotoB.className = `el-photo-verdict ${aIsAi ? 'real' : 'ai'}`;
    badgePhotoB.hidden = false;

    pickPhotoA.classList.add(aIsAi ? 'is-ai' : 'is-real');
    pickPhotoB.classList.add(aIsAi ? 'is-real' : 'is-ai');
    pickPhotoA.disabled = true;
    pickPhotoB.disabled = true;

    const aiOverlay = aIsAi ? tellsOverlayA : tellsOverlayB;
    if (aiOverlay) aiOverlay.hidden = false;
    if (realOrAiActions) realOrAiActions.hidden = false;
    if (photoSource) {
      const src = ch.source;
      const link = (text, href) => {
        const a = document.createElement('a');
        a.textContent = text;
        a.href = href;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        return a;
      };
      photoSource.replaceChildren(
        link(`Original photo ${aIsAi ? 'B' : 'A'} · ${src.title}`, src.source_page), ` by ${src.author} · `,
        link(src.license, src.license_url), ' · Cropped and resized.'
      );
      photoSource.hidden = false;
    }

    finishRound(ch, result);
  }

  pickPhotoA?.addEventListener('click', () => resolveRealOrAi('A'));
  pickPhotoB?.addEventListener('click', () => resolveRealOrAi('B'));
  resetRealBtn?.addEventListener('click', () => {
    if (refreshCalendar()) return;
    setBillyPose('wave');
    if (activeRealChallenge) {
      renderRealChallenge(activeRealChallenge);
      retryQuestion();
    }
  });
  shareRealBtn?.addEventListener('click', async () => {
    if (!activeRealChallenge || !realSolved) return;
    const photo = activeRealChallenge, won = realWon;
    const { showResult } = await import('./scorecard.js?v=2');
    if (realSolved && activeRealChallenge === photo) showResult({ id: 'real', won, round: roundKey(photo) });
  });

  // Engine 2: Hallucination Hunter
  const hallPromptEl = by('hallucinationPrompt');
  const hallListEl = by('hallucinationList');
  const scenario = by('claimScenario');
  const hallResultEl = by('hallucinationResult');
  const hallActionsEl = by('hallucinationActions');
  const shareHallBtn = by('shareHallucinationBtn');
  const resetHallBtn = by('resetHallucinationBtn');

  let activeHallChallenge = null;
  let hallSolved = false;
  let hallWon = false;
  let hallFollowWon = null;

  function renderHallChallenge(ch) {
    clearResult(by('claimCheck'));
    setFamilyPick(hallActionsEl, null);
    activeHallChallenge = ch;
    hallSolved = false;
    hallWon = false;
    hallFollowWon = null;
    clearResult(hallResultEl);
    hallPromptEl.textContent = ch.title;
    const { context } = roundQuestion(ch);
    scenario.hidden = !context;
    scenario.textContent = context;
    if (ch.scenario) {
      const label = document.createElement('strong');
      label.textContent = 'Fictional example';
      scenario.prepend(label);
    }
    if (hallListEl) {
      hallListEl.replaceChildren();
      (ch.statements || []).forEach((stmt, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'el-hall-btn';
        const number = document.createElement('span');
        number.className = 'claim-number';
        number.textContent = String(idx + 1);
        const text = document.createElement('span');
        text.textContent = stmt;
        btn.append(number, text);
        btn.addEventListener('click', () => resolveHallucination(idx));
        hallListEl.append(btn);
      });
    }
    if (hallActionsEl) hallActionsEl.hidden = true;
    if (shareHallBtn) shareHallBtn.hidden = !dailyMode;
  }

  function resolveHallucination(pickedIdx) {
    if (refreshCalendar() || !activeHallChallenge || hallSolved) return;
    note('claim', 'view');
    hallSolved = true;
    const ch = activeHallChallenge;
    const lieIdx = Number(ch.hallucination_index);
    const result = roundExplanation(ch, pickedIdx);
    hallWon = result.correct;

    const btns = [...hallListEl.querySelectorAll('.el-hall-btn')];
    btns.forEach((btn, idx) => {
      btn.disabled = true;
      if (idx === lieIdx) btn.classList.add('is-lie');
      else if (idx === pickedIdx) btn.classList.add('is-wrong-pick');
      else btn.classList.add('is-dim');
      if (idx === pickedIdx || idx === lieIdx) {
        const status = document.createElement('span');
        status.className = 'claim-label';
        status.textContent = idx === pickedIdx ? (hallWon ? 'Your pick · False claim' : 'Your pick · True claim') : 'False claim';
        btn.append(status);
      }
    });
    if (hallActionsEl) hallActionsEl.hidden = false;

    finishRound(ch, result);
  }

  resetHallBtn?.addEventListener('click', () => {
    if (refreshCalendar()) return;
    setBillyPose('wave');
    if (activeHallChallenge) {
      renderHallChallenge(activeHallChallenge);
      retryQuestion();
    }
  });
  shareHallBtn?.addEventListener('click', async () => {
    if (!activeHallChallenge || !hallSolved || !dailyMode) return;
    const text = challengeShareText(activeHallChallenge, hallWon, !practice, {
      followUpWon: hallFollowWon,
      streak: effectiveStreakCount(streakState),
    });
    const ok = await copyText(text);
    announceCopy(shareHallBtn, null, ok);
    notify(ok ? 'Score copied to clipboard!' : text);
  });

  function labelMode(btn, challenge) {
    if (!btn) return;
    btn.disabled = !challenge;
    if (!challenge) return;
    const label = btn.textContent.trim();
    btn.title = practice || !dailyMode ? 'Practice · No streak change' : 'Finish either game to keep your streak';
    btn.setAttribute('aria-label', `${label} · ${btn.title}`);
  }

  async function loadChallenges() {
    try {
      const res = await fetch('assets/challenges.json', { cache: 'no-cache' });
      if (res.ok) challengePack = await res.json();
    } catch {}
    challengePack ||= {};
    refreshCalendar();
    if (stats && 'IntersectionObserver' in window) {
      const observer = new IntersectionObserver(noteVisible);
      observer.observe(by('challengePhotos'));
      observer.observe(hallListEl);
    } else {
      window.addEventListener('scroll', noteVisible, { passive:true });
      window.addEventListener('resize', noteVisible);
    }
    function resume() {
      if (!document.hidden && !refreshCalendar()) noteVisible();
    }
    window.addEventListener('pageshow', resume);
    document.addEventListener('visibilitychange', resume);
    // Closing a modal can expose the same rectangle without an observer update.
    document.addEventListener('close', event => {
      if (event.target.tagName === 'DIALOG') requestAnimationFrame(noteVisible);
    }, true);
    window.addEventListener('hashchange', () => {
      if (!pageMode && location.hash === '#real-or-ai' && activeRealChallenge) setChallengeMode('real_or_ai');
    });
  }

  function refreshCalendar() {
    if (!challengePack) return false;
    const now = new Date();
    const today = localDateISO(now);
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    clearTimeout(midnightTimer);
    midnightTimer = setTimeout(refreshCalendar, midnight.getTime() - now.getTime() + 50);
    if (renderedDay === today) return false;
    const keepPhotos = location.hash === '#real-or-ai';
    renderedDay = today;
    renderStreak();
    let { realChallenge, hallChallenge, defaultMode } = pickDailyChallenges(challengePack.challenges, {
      now, additionalPhotos: challengePack.additional_photos,
    });
    practice = params.get('practice') === '1';
    if (practice && !sharedKey) {
      by('roundLabel').textContent = 'Practice round';
      by('roundHint').textContent = 'Practice keeps your streak unchanged.';
    }
    if (pageMode && sharedKey) {
      const pool = [challengePack.challenges, challengePack.additional_photos]
        .filter(Array.isArray).flat()
        .filter(c => isPlayableQuiz(c) || (c?.type === 'real_or_ai' && hasBothRealPhotos(c)));
      const match = findRound(pool, pageMode, sharedKey);
      const current = pageMode === 'real_or_ai' ? realChallenge : hallChallenge;
      pinned = Boolean(match);
      practice = practice || !pinned || !current || roundKey(current) !== sharedKey;
      if (match) {
        if (pageMode === 'real_or_ai') realChallenge = match;
        else hallChallenge = match;
      }
      by('roundLabel').textContent = practice ? 'Practice round' : 'Daily challenge';
      const hint = by('roundHint');
      hint.textContent = !pinned ? 'That round is unavailable. Try the latest as practice. ' :
        practice ? 'Practice keeps your streak unchanged. ' : 'Finish either game to keep your streak. ';
      const todayLink = document.createElement('a');
      todayLink.href = '/#daily-challenge';
      todayLink.textContent = 'Play today’s challenge';
      hint.append(todayLink);
      by('modeRealOrAiBtn').parentElement.hidden = pinned;
    }
    dailyMode = realChallenge || hallChallenge ? defaultMode : null;
    setHost(now);
    prepareNextRound(midnight);
    const quiz = dailyMode ? hallChallenge : {
      type: 'hallucination_hunter',
      id: 'fallback',
      title: 'Quick Check',
      prompt_question: 'A café sells three $4 drinks. Which claim is false?',
      statements: ['Two cost $8.', 'One costs $4.', 'Three cost $14.', 'Buying one fewer saves $4.'],
      hallucination_index: 2,
      explanation: 'Three drinks at $4 each cost $12.',
      billy_takeaway: 'Recalculate the total before trusting a summary.',
    };
    labelMode(modeRealBtn, realChallenge);
    labelMode(modeHallBtn, quiz);
    if (realChallenge) renderRealChallenge(realChallenge, now);
    if (quiz) renderHallChallenge(quiz);
    if (pageMode === 'real_or_ai' && realChallenge) setChallengeMode(pageMode);
    else if (pageMode === 'hallucination_hunter' && quiz) setChallengeMode(pageMode);
    else if (keepPhotos && realChallenge) setChallengeMode('real_or_ai');
    else setChallengeMode(dailyMode || 'hallucination_hunter');
    return true;
  }

  void loadChallenges();
}

export function initScam({detective, stats, ping, setBillyPose = () => {}, notify = () => {}} = {}) {
  const by = id => document.getElementById(id);
  // --- TAB 4: SAFETY WATCH SCAM INSPECTOR ---
  stats?.watchGame?.('scam', document.querySelector('.el-scam-email'));
  const foundScams = new Set();
  const scamFoundCount = by('scamFoundCount');
  const scamDetailBox = by('scamDetailBox');

  document.querySelectorAll('.el-scam-pin').forEach((pin) => {
    pin.addEventListener('click', () => {
      const idx = Number(pin.dataset.scam);
      if (!foundScams.size) stats?.noteGame?.('scam','start');
      if (!foundScams.has(idx)) ping?.(2);
      foundScams.add(idx);
      pin.classList.add('found');
      pin.setAttribute('aria-pressed', 'true');
      if (scamFoundCount) scamFoundCount.textContent = `${foundScams.size} / 3 Found`;
      if (scamDetailBox) {
        scamDetailBox.innerHTML = `<strong style="color:#fda4af">${escapeHtml(SCAM_EXPLANATIONS[idx] || '')}</strong>`;
      }
      if (foundScams.size === 3 && by('parcelCheck').hidden) {
        stats?.noteGame?.('scam','finish');
        by('parcelCheck').hidden = false;
        if (scamFoundCount) scamFoundCount.className = 'el-pill emerald';
        notify('Three clues found. How would you check the delivery?');
      }
    });
  });

  let parcelSafe = null, secured = false;
  const scamShareRow = by('scamShareRow');
  const shareScamBtn = by('shareScamBtn');
  const shareScamStatus = by('shareScamStatus');

  by('parcelCheck').querySelectorAll('button').forEach(button => {
    if (button.id === 'shareScamBtn') return;
    button.addEventListener('click', () => {
      const firstSafeChoice = !secured && Boolean(button.dataset.safe);
      parcelSafe = Boolean(button.dataset.safe);
      for (const option of by('parcelCheck').querySelectorAll(':scope > .el-hall-btn')) {
        option.setAttribute('aria-pressed', String(option === button));
      }
      if (firstSafeChoice) {
        secured = true;
        setBillyPose('excited');
        ping?.(4, true);
      }
      by('parcelAnswer').textContent = (parcelSafe ? 'Exactly. ' : 'That could lead to a scam. ') +
        'Open the carrier’s official app yourself, or use a known phone number. Never use the contact details in the message.';
      if (scamShareRow) scamShareRow.hidden = false;
      if (!detective) {
        if (parcelSafe && !by('deliveryPractice')) {
          const follow = document.createElement('div');
          follow.id = 'deliveryPractice';
          follow.className = 'evidence';
          by('parcelAnswer').after(follow);
          showEvidence(follow, {
            id: 'parcel-pickup',
            evidence: [
              'You open the carrier’s app yourself. Your tracking number matches. It says pickup ends today. What next?',
              'Check pickup times and location in that app.',
              'Ignore the parcel because any deadline means a scam.',
              'A real deadline is possible. Verify the details through a channel you chose independently.'
            ],
            evidence_distractor: 'Use the payment link from the original message.',
            evidence_hint: 'Which channel did you open without relying on the message?'
          }, feedback => feedback.focus({preventScroll:false}));
          follow.querySelector('.evidence-heading strong').textContent = 'One more delivery';
        }
        setFamilyPick(by('parcelCheck'), 'scam');
      }
      else if (parcelSafe && foundScams.size === 3) detective(by('parcelCheck'));
      else if (!parcelSafe) by('parcelAnswer').textContent += ' Try the safe choice to close this case.';
    });
  });

  shareScamBtn?.addEventListener('click', async () => {
    let streak = 0;
    try {
      streak = effectiveStreakCount(JSON.parse(localStorage.getItem(STREAK_KEY) || 'null'));
    } catch {}
    const text = buildDailyEmojiShare({
      game: 'spot_the_scam',
      won: foundScams.size,
      followUpWon: parcelSafe,
      streak,
      path: '/spot-the-scam/',
    });
    const ok = await copyText(text);
    announceCopy(shareScamBtn, shareScamStatus, ok);
    notify(ok ? 'Scam score copied to clipboard!' : text);
  });

  const voiceCloneWrap = by('voiceCloneChoices');
  const voiceCloneVerdict = by('voiceCloneVerdict');
  if (voiceCloneWrap && voiceCloneVerdict) {
    const verdicts = {
      glitch: 'Careful: a 3-second AI voice clone can sound smooth, and bad cell reception distorts real voices too. Use an offline Family Code Word and a saved callback number instead.',
      redial: 'Careful: Caller ID can be spoofed, and redialing an unknown number connects back to the impersonator. Hang up and dial a saved contact number you already trust.',
      protocol: 'Spot on! Pause the panic, ask for your offline Family Code Word, hang up completely, and call back on a saved phone number you already know.',
    };
    const voiceBtns = [...voiceCloneWrap.querySelectorAll('button[data-voice-choice]')];
    for (const btn of voiceBtns) {
      btn.addEventListener('click', () => {
        for (const peer of voiceBtns) {
          peer.setAttribute('aria-pressed', String(peer === btn));
        }
        const key = btn.dataset.voiceChoice;
        voiceCloneVerdict.textContent = verdicts[key] || verdicts.protocol;
      });
    }
  }
}
