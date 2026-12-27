// Zero-dependency spoiler-free Wordle-style emoji telemetry, Billy's Par targets,
// and child-safe Teacher Preset URL helpers.

const SITE_ORIGIN = 'https://billyloops.com';

// Mathematically verified widest 52/52 bot spacings for all 4 weekly Swarm courses:
// 0: The gap (42%), 1: High pass (50%), 2: Low bridge (29%), 3: Needle eye (23%).
export const SWARM_PAR_SPACINGS = Object.freeze([42, 50, 29, 23]);
const COURSE_NAMES = Object.freeze(['The gap', 'High pass', 'Low bridge', 'Needle eye']);

export function swarmParInfo(layout) {
  const idx = Number.isInteger(layout) && layout >= 0 && layout < SWARM_PAR_SPACINGS.length ? layout : 0;
  const parSpacing = SWARM_PAR_SPACINGS[idx];
  return {
    layout: idx,
    courseName: COURSE_NAMES[idx],
    parScore: 52,
    parSpacing,
    badge: `Billy’s Par 52/52 · ${parSpacing}%`,
  };
}

export function evaluateSwarmPar(score, spacing, layout) {
  const { parScore, parSpacing, courseName } = swarmParInfo(layout);
  const safeScore = Math.max(0, Math.min(52, Number(score) || 0));
  const safeSpacing = Math.max(0, Math.min(100, Number(spacing) || 0));
  const allCrossed = safeScore === parScore;
  const beatOrMatchedPar = allCrossed && safeSpacing >= parSpacing;
  return {
    courseName,
    parScore,
    parSpacing,
    score: safeScore,
    spacing: safeSpacing,
    allCrossed,
    beatOrMatchedPar,
  };
}

// 10-cell Wordle-style emoji telemetry bar.
// Spoiler-free rule: when a player achieves Billy's Par, omit the exact winning % spacing
// from the public text grid so friends & classmates must discover the spacing themselves.
export function formatSwarmEmojiGrid({ score, spacing, layout, includeChallengeUrl = false }) {
  const res = evaluateSwarmPar(score, spacing, layout);
  const filled = Math.max(0, Math.min(10, Math.round((res.score / 52) * 10)));
  const cells = Array.from({ length: 10 }, (_, i) => {
    if (i >= filled) return '⬛';
    if (res.beatOrMatchedPar && i >= 8) return '🟦';
    return '🟩';
  }).join('');

  const rankTag = res.beatOrMatchedPar
    ? '★ BILLY’S PAR'
    : res.allCrossed
      ? '✓ 52/52 CLEAR'
      : `${res.score}/52 BOTS`;
  const detail = res.beatOrMatchedPar
    ? '52/52 bots in 4.0s (Par spacing unlocked · no spoilers)'
    : `${res.score}/52 bots in 4.0s`;
  const url =
    includeChallengeUrl && !res.beatOrMatchedPar
      ? `${SITE_ORIGIN}/#challenge=swarm-v1.${swarmParInfo(layout).layout}.${res.spacing}`
      : `${SITE_ORIGIN}/#labs`;

  return [
    `🤖 Billy Loops · Swarm (${res.courseName}) ${rankTag}`,
    `${cells} ${detail}`,
    'Can you beat Billy’s Par without jamming the gap?',
    url,
  ].join('\n');
}

export function formatMissionEmojiGrid({ id, title, number, question }) {
  if (typeof id !== 'string' || !/^[a-z]+$/.test(id) || typeof title !== 'string') return null;
  const num = typeof number === 'string' && number ? number : '01';
  const hook = typeof question === 'string' && question ? question : 'Can you solve this AI mission?';
  return [
    `🎯 Billy Loops · Mission ${num} (${title})`,
    '🟩🟦🟪 Play → Discover → Engineer',
    hook,
    `${SITE_ORIGIN}/#mission=${id}`,
  ].join('\n');
}

export function formatScorecardEmojiGrid(card) {
  if (!card || typeof card !== 'object' || typeof card.id !== 'string') return null;
  if (card.id === 'real') {
    const won = card.score === '1 / 1';
    return [
      `🔍 Billy Loops · Real or AI?`,
      `${won ? '🟩🟩🟩' : '🟨⬛⬛'} ${card.badge} (${card.score} · 0 spoilers)`,
      card.question,
      card.url,
    ].join('\n');
  }
  if (card.id === 'loophole') {
    const fixed = card.badge === 'Rule fixer';
    return [
      `🪙 Billy Loops · Loophole Bot`,
      `${fixed ? '🟩🟩🏁' : '🟨🪙🔁'} ${card.badge} · ${card.score} ${card.unit}`.trim(),
      card.question,
      card.url,
    ].join('\n');
  }
  if (card.id === 'racing') {
    const survived = card.badge === 'Curve master';
    return [
      `🏎️ Billy Loops · Neural Racing`,
      `${survived ? '🟩🟩🏁' : '🟪🟨💥'} ${card.badge} · ${card.score} ${card.unit}`.trim(),
      card.question,
      card.url,
    ].join('\n');
  }
  return null;
}

export function formatLabTelemetryText({ mode, title, pairs, url }) {
  const safeTitle = String(title || 'AI LAB').trim();
  const cleanPairs = Array.isArray(pairs)
    ? pairs
        .map(([k, v]) => [String(k || '').trim(), String(v || '').trim()])
        .filter(([, v]) => v && v !== '–')
    : [];
  const hudLine = cleanPairs.length
    ? '📊 ' + cleanPairs.map(([k, v]) => (k ? `${k} ${v}` : v)).join(' · ')
    : '📊 Live interactive simulation';
  const icons = { llm: '🧠', swarm: '🤖', evolve: '🧬', slam: '📡', arm: '🦾' };
  const icon = Object.hasOwn(icons, mode) ? icons[mode] : '🧪';
  const safeUrl = typeof url === 'string' && url.startsWith(SITE_ORIGIN) ? url : `${SITE_ORIGIN}/#lab=llm`;
  return [`${icon} Billy Loops · ${safeTitle}`, hudLine, safeUrl].join('\n');
}

// Curated, COPPA/FERPA-safe classroom investigation prompts (strict integer IDs 1..3 prevent URL text spoofing).
export const LAB_CLASSROOM_PROMPTS = Object.freeze({
  llm: [
    'Prompt 1 (Temperature): Compare Temp 0.20 vs. Temp 1.40 on the exact same sentence. When is high randomness helpful, and when is it risky?',
    'Prompt 2 (Attention): Switch across Head 1 (Context), Head 2 (Grammar), and RGB Prism. Which earlier words pull the strongest connection?',
    'Prompt 3 (Top-P Cutoff): Slide Top-P down from 1.00 to 0.40. Watch Shannon entropy—why does trimming the tail stop silly word choices?',
  ],
  swarm: [
    'Prompt 1 (Faster-Is-Slower): Draw a narrow funnel in front of the beacon. Why does pushing goal pull TOO high create a worse traffic jam?',
    'Prompt 2 (No Central Boss): Block half the bots behind a wall. How do the remaining bots adapt even though no leader gives orders?',
    'Prompt 3 (Billy’s Par): On The Gap course, why does 42% spacing get all 52 bots through while 46% jams at 51/52?',
  ],
  evolve: [
    'Prompt 1 (Selection & Mutation): Watch Generation 1 crash, then observe Generation 5. What information passed from winners to the next fleet?',
    'Prompt 2 (Mutation Trade-off): Predict what happens if mutation is set to zero versus pushed too high—then test your hypothesis.',
    'Prompt 3 (New Obstacle): Drop a pylon onto the champion’s favorite turn. How many generations does it take to evolve a clean detour?',
  ],
  slam: [
    'Prompt 1 (Fog of War): Why must the rover aim toward frontier edges between white floor and dark unknown tiles to finish mapping?',
    'Prompt 2 (Live A* Re-Plan): Wait for the rover to plot a path, then place a wall across its hallway. How does A* pick the next best route?',
    'Prompt 3 (Corner Clearance): Why can a path that touches wall pixels on a grid still scrape a real physical robot’s wheels?',
  ],
  arm: [
    'Prompt 1 (Reach Dome): Move the target cube until the claw cannot quite touch it. What shapes the outer boundary of a 4-joint arm?',
    'Prompt 2 (Two Postures, One Point): Reach the exact same spot from opposite sides of an obstacle. Why do extra joints help avoid collisions?',
    'Prompt 3 (Forward vs. Inverse): Why is computing joint angles from a target point harder than computing claw position from joint angles?',
  ],
});

export const MISSION_CLASSROOM_PROMPTS = Object.freeze({
  hand: 'Think–Pair–Share: Why did adding ONE counterexample fix the robot sorter faster than adding ten examples it already agreed with?',
  racing: 'Think–Pair–Share: The driver aced the oval track—why did it crash on the S-curves even though its sensors still worked?',
  sketch: 'Think–Pair–Share: When we switched off two hidden Star neurons in Engineer view, why did the model change its guess without our drawing changing?',
  walk: 'Think–Pair–Share: Why did a walking gait that scored great in calm air tip over when the step-seven wind gust hit?',
  playground: 'Think–Pair–Share: What happened to noisy single-point islands on the star map when we switched from 1 neighbor to 3 neighbors?',
  duel: 'Think–Pair–Share: Why did the pattern scanner catch us over-alternating when we tried to act random?',
  loophole: 'Think–Pair–Share: Billy scored MORE points by farming the coin than reaching the flag. Did the AI malfunction, or follow our exact rule?',
  sculptor: 'Think–Pair–Share: As you denoised static into art, what broke when guidance was turned up way too high?',
  pixel: 'Think–Pair–Share: Why could 12 targeted pixel edits fool the digit classifier while human eyes still read the original number cleanly?',
  mountain: 'Think–Pair–Share: In thick mountain fog, how can a probe tell whether it found the deepest valley or just a shallow crater?',
  compass: 'Think–Pair–Share: Why do words with similar everyday meanings cluster closer together in vector space than words with similar spelling?',
  forger: 'Think–Pair–Share: Why did the Forger collapse onto copying just one safe stamp design when the Detective got too strict?',
});

export function parseClassroomParams(params) {
  if (!(params instanceof URLSearchParams)) return { promptIndex: null, projector: false };
  const rawClass = params.get('class');
  const promptIndex = rawClass === '1' || rawClass === '2' || rawClass === '3' ? Number(rawClass) : null;
  const projector = params.get('proj') === '1';
  return { promptIndex, projector };
}

export function getLabClassroomPrompt(mode, promptIndex) {
  const list = Object.hasOwn(LAB_CLASSROOM_PROMPTS, mode) ? LAB_CLASSROOM_PROMPTS[mode] : null;
  if (!list || !Number.isInteger(promptIndex) || promptIndex < 1 || promptIndex > list.length) return null;
  return list[promptIndex - 1];
}

export function buildTeacherPresetUrl({ mode, baseHash = '', promptIndex = 1, projector = true }) {
  const validModes = ['llm', 'swarm', 'evolve', 'slam', 'arm'];
  const safeMode = validModes.includes(mode) ? mode : 'llm';
  const safeIdx = promptIndex === 2 || promptIndex === 3 ? promptIndex : 1;

  let raw = typeof baseHash === 'string' && baseHash.startsWith('#lab=' + safeMode)
    ? baseHash.slice(('#lab=' + safeMode).length)
    : '';
  if (raw.startsWith('&')) raw = raw.slice(1);
  const existing = new URLSearchParams(raw);
  existing.delete('class');
  existing.delete('proj');
  existing.set('class', String(safeIdx));
  if (projector) existing.set('proj', '1');
  const tail = existing.toString();
  return `${SITE_ORIGIN}/#lab=${safeMode}${tail ? '&' + tail : ''}`;
}
