import { temperatureLabel } from './llm-temperature.js';
import { colors, beam, dot, halo, stroke, ship, TAU } from './loop-art.js?v=cobalt1';
import {
  courses,
  frames,
  weeklyCourse,
  parseChallenge,
  swarm,
  odds,
  temperature,
  curve,
  target,
  evolution,
  scan,
  arm,
  limit,
} from './quick-sim.js?v=cobalt1';
import { copyText } from './clipboard.js';

const labs = [
  [
    'Swarm',
    'swarm',
    46,
    'Can 52 bots fit through one gap?',
    'Set the spacing and run the swarm. Most bots through wins. Tied scores go to the wider spacing.',
    'Bot spacing',
    'Run 4 seconds',
  ],
  [
    'Next word',
    'llm',
    54,
    'Can you get “walk” below 35%?',
    '“The robot learned to …” Change the temperature to shift the odds, then pick a word. This demo uses five example scores.',
    'Temperature',
    'Pick a word',
  ],
  [
    'Evolution',
    'evolve',
    24,
    'Can a rover learn the racing line?',
    'The two closest paths pass their steering settings to the next generation. Changing mutation starts a new race.',
    'Mutation',
    'Next generation',
  ],
  [
    'Mapping',
    'slam',
    12,
    'What can a robot see from here?',
    'Slide the scanner past the doorway. Each of its 56 rays stops at the first wall. Count how many get through.',
    'Scanner position',
    'Center scanner',
  ],
  [
    'Robot arm',
    'arm',
    57,
    'How far can the claw reach?',
    'Move the cube. Two links turn to reach it. Watch what happens when the target moves beyond their combined length.',
    'Cube distance',
    'Find reach limit',
  ],
];

function base(c, id) {
  c.setTransform(2, 0, 0, 2, 0, 0);
  c.fillStyle = '#070b14';
  c.fillRect(0, 0, 640, 288);
  halo(c, 335, 120, 330, colors[id] + '17');
  c.fillStyle = colors[id] + '24';
  for (let x = 0; x < 640; x += 16) for (let y = 0; y < 288; y += 16) c.fillRect(x, y, 1.5, 1.5);
  c.lineCap = 'round';
  c.lineJoin = 'round';
}

function text(c, label, x, y, color, size = 23, align = 'left') {
  c.fillStyle = color;
  c.font = '500 ' + size + 'px Inter, system-ui';
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillText(label, x, y);
}

function drawSwarm(c, sim, counter = true, phase = 1, finished = false) {
  base(c, 0);
  const { units, gap, radius } = sim;
  const lower = gap - radius - 6,
    upper = gap + radius + 6;
  c.save();
  c.globalAlpha = phase;
  for (const [start, end] of [
    [0, lower],
    [upper, 288],
  ]) {
    beam(c, 310, start, 310, end, '#2f3947', 13);
    beam(c, 310, start, 310, end, '#a2aeba', 1.6);
  }
  for (const y of [lower, upper]) {
    dot(c, 310, y, 4, '#e9edf2');
    halo(c, 310, y, 13, '#ecfaff4d');
  }
  halo(c, 547, 144, 78, '#ff823024');
  dot(c, 547, 144, 7, '#ffbc6c');
  for (const r of [16, 32, 54]) {
    c.beginPath();
    c.arc(547, 144, r, 0, TAU);
    c.strokeStyle = '#ffb86a62';
    c.lineWidth = 1.2;
    c.stroke();
  }
  if (counter) text(c, sim.score + ' / 52', 610, 31, '#c7e9ff', 23, 'right');
  c.restore();
  units.forEach((a, i) => {
    if (phase === 1) {
      if (finished && !a.crossed && sim.score >= 47) {
        c.beginPath();
        c.arc(a.x, a.y, 11, 0, TAU);
        c.strokeStyle = '#ffd38d';
        c.lineWidth = 2;
        c.stroke();
      }
      ship(c, a.x, a.y, Math.atan2(a.vy, a.vx), 1.12, a.crossed ? '#85fbd3' : colors[0]);
    } else {
      const q = (i / 52) * TAU + 0.32 * phase;
      const k = Math.min(1, phase * (1.03 + 0.16 * Math.sin(q) ** 2));
      const x = (306 + 157 * Math.cos(q)) * (1 - k) + a.x * k;
      const y = (144 + 59 * Math.sin(2 * q) - 22 * Math.cos(q)) * (1 - k) + a.y * k;
      const angle = Math.atan2(118 * Math.cos(2 * q) + 22 * Math.sin(q), -157 * Math.sin(q));
      ship(c, x, y, angle * (1 - k), 1.12, k > 0.14 ? colors[0] : colors[i % 3]);
    }
  });
}

function drawWords(c, v, picks = null) {
  const names = ['walk', 'turn', 'dance', 'wave', 'whistle'];
  const p = odds(v);
  let n = Math.random();
  const selected = picks ? p.findIndex((x) => (n -= x) < 0) : -1;
  if (selected >= 0) {
    picks.total++;
    if (selected === 0) picks.walk++;
  }
  const pct = (i) => (p[i] * 100).toFixed(1) + '%';
  const oddsBar = c.createLinearGradient(164, 0, 505, 0);
  oddsBar.addColorStop(0, '#4c75ff');
  oddsBar.addColorStop(1, colors[0]);
  for (let i = 0; i < p.length; i++) {
    const y = 41 + i * 51;
    const highlight = selected === i ? colors[3] : '#dce5fa';
    text(c, names[i], 34, y, highlight, 25);
    beam(c, 164, y, 505, y, '#202c42', 14);
    beam(c, 164, y, 164 + 341 * p[i], y, selected === i ? highlight : oddsBar, 14);
    text(c, pct(i), 604, y, highlight, 24, 'right');
    if (selected === i) dot(c, 16, y, 5, highlight);
  }
  const goal = Number((p[0] * 100).toFixed(1)) < 35;
  if (goal && !picks) return 'You did it! “Walk” is still the favorite at ' + pct(0) + ', but the other words now have a better chance.';
  return selected >= 0
    ? 'Sampled “' + names[selected] + '” at ' + pct(selected) + ' odds. “Walk” came up ' +
      picks.walk + ' of ' + picks.total + ' times at this temperature.'
    : '“Walk” leads at ' + pct(0) + '.';
}

function drawRace(c, sim, previous = null) {
  const path = (pair) => Array.from({ length: 81 }, (_, k) => [32 + k * 7.2, curve(k / 80, ...pair)]);
  const mid = path(target);
  stroke(c, mid, '#534774', 65);
  stroke(c, mid, '#1c1b35', 61);
  c.setLineDash([8, 8]);
  stroke(c, mid, '#d4cdff88', 2);
  c.setLineDash([]);
  for (const d of sim.drivers.slice(1)) stroke(c, path(d), colors[1] + '46', 1.6);
  const lead = sim.drivers[0];
  if (previous && previous !== lead) {
    c.setLineDash([5, 6]);
    stroke(c, path(previous), '#ffd991', 2.5);
    c.setLineDash([]);
  }
  stroke(c, path(lead), colors[2] + '33', 10);
  stroke(c, path(lead), colors[2], 4);
  dot(c, 32, 144, 8, 'white');
  dot(c, 608, 144, 8, colors[2]);
  text(c, 'Gen ' + sim.generation, 25, 28, colors[2]);
  text(c, '16 drivers', 613, 28, '#c7d2eb', 22, 'right');
  const score = 'Gen ' + sim.generation + ' · Best average miss across 24 checkpoints was ' + lead.error.toFixed(1) + ' units.';
  if (!previous) return score;
  return score + (previous === lead ? ' The champion held the lead.' :
    ' Gold dashes show the previous best at ' + previous.error.toFixed(1) + ' units.');
}

function drawScan(c, v) {
  const { x, y, wall, rays, count } = scan(v);
  c.fillStyle = '#101d1b';
  c.fillRect(18, 16, 604, 256);
  for (const ray of rays) {
    beam(c, x, y, ray.x, ray.y, ray.through ? colors[0] + 'ab' : colors[3] + '54', 1);
    dot(c, ray.x, ray.y, 2.25, ray.through ? '#beffeb' : colors[3]);
  }
  c.strokeStyle = '#83ffd590';
  c.lineWidth = 2;
  c.strokeRect(18, 16, 604, 256);
  for (const [a, b] of [
    [16, 114],
    [174, 272],
  ])
    beam(c, wall, a, wall, b, '#88c9b8', 6);
  halo(c, x, y, 30, '#6affcec2');
  dot(c, x, y, 9, '#ebfffb');
  text(c, count + ' rays', 590, 48, '#b2f8dc', 24, 'right');
  return count + ' of 56 rays pass through the doorway.';
}

function drawArm(c, v) {
  const { x, y, base, elbow, end, reach, margin } = arm(v);
  c.strokeStyle = colors[4] + '7f';
  c.setLineDash([5, 8]);
  c.lineWidth = 2;
  c.beginPath();
  c.arc(...base, reach, -1, 0);
  c.stroke();
  c.setLineDash([]);
  beam(c, 38, 254, 608, 254, '#44444b', 2);
  beam(c, 58, 251, 144, 251, '#b7b5b2', 9);
  const color = margin >= 0 ? '#71ffbf' : colors[4];
  for (const segment of [
    [base, elbow],
    [elbow, end],
  ]) {
    for (const [w, k] of [
      [27, '#aaa6a1'],
      [24, '#2c292b'],
      [12, '#17171a'],
      [2, colors[4]],
    ])
      stroke(c, segment, k, w);
  }
  for (const p of [base, elbow, end]) {
    dot(c, ...p, 17, '#ccc9c6');
    dot(c, ...p, 15, '#111114');
    dot(c, ...p, 9, color);
    dot(c, ...p, 6, '#242427');
  }
  for (const side of [-1, 1])
    stroke(c, [end, [end[0] + side * 21, end[1] + 14], [end[0] + side * 19, end[1] + 41]], '#c4c4c6', 5);
  halo(c, x, y + 33, 48, color + '66');
  c.fillStyle = color;
  c.fillRect(x - 14, y + 19, 28, 28);
  text(c, margin >= 0 ? 'In reach' : 'Too far', 602, 33, color, 23, 'right');
  return margin >= 0
    ? 'In reach · ' + margin.toFixed(1) + ' units to spare.'
    : 'Out of reach by ' + (-margin).toFixed(1) + ' units.';
}

// A local-only portrait graphic. It includes the simulation settings, never notebook text.
function portrait(card, v, total, layout) {
  const c = card.getContext('2d'),
    bg = '#070910',
    fg = '#f4f6fc',
    cool = colors[0];
  c.fillStyle = bg;
  c.fillRect(0, 0, 1080, 1920);
  function label(s, x, y, px, cl = fg, weight = 'normal', ls = -0.04) {
    c.save();
    c.fillStyle = cl;
    c.font = weight + ' ' + px + 'px Inter';
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.letterSpacing = px * ls + 'px';
    c.fillText(s, x, y, 940);
    c.restore();
  }
  c.save();
  c.translate(69, 105);
  c.scale(2.25, 2.25);
  const mark = c.createLinearGradient(3, 0, 47, 0);
  mark.addColorStop(0, cool);
  mark.addColorStop(0.5, '#4675ff');
  mark.addColorStop(1, colors[2]);
  c.strokeStyle = mark;
  c.lineWidth = 4.8;
  c.lineCap = 'round';
  c.stroke(
    new Path2D('M25 16C19 7 16 4 11.7 5 1 6 1 26 12 27 22 28 27 3 38 5 49 7 49 25 38 27 33 27 30 23 25 16Z')
  );
  c.restore();
  label('Billy Loops', 195, 158, 55, fg, 'bold', -0.056);
  label('SWARM LAB', 751, 153, 34, cool, 'normal', 0.07);
  beam(c, 76, 228, 1004, 228, '#363942', 2);
  label(total === 52 ? 'Can you match' : 'Can you beat', 72, 405, 120, fg, 'bold', -0.065);
  label('my run?', 72, 535, 127, fg, 'bold', -0.065);
  const temp = document.createElement('canvas');
  temp.width = 1280;
  temp.height = 576;
  const d = temp.getContext('2d'),
    w = swarm(v, layout);
  w.advance(126);
  drawSwarm(d, w, false, 1, true);
  c.drawImage(temp, 0, 614, 1080, 486);
  label('MY RESULT', 76, 1235, 34, colors[1], 'normal', 0.09);
  label(total + ' / 52', 62, 1455, 229, cool, 'bold', -0.072);
  label(v + '% spacing   ·   4 seconds', 76, 1550, 58, '#dddde2', 'normal', -0.04);
  beam(c, 76, 1660, 1004, 1660, '#363942', 2);
  label('BillyLoops.com', 76, 1770, 56, fg, 'bold', -0.058);
  label(courses[layout].name.toUpperCase(), 714, 1766, 31, '#b7b7bf', 'normal', 0.04);
}

const bests = new Map();
const bestKey = (layout) => 'bl.quick.swarm.v1.' + layout;
function readBest(layout) {
  try {
    const best = JSON.parse(localStorage.getItem(bestKey(layout)));
    if (
      Number.isInteger(best?.score) &&
      best.score >= 0 &&
      best.score <= 52 &&
      Number.isInteger(best.spacing) &&
      best.spacing >= 0 &&
      best.spacing <= 100
    )
      return best;
  } catch {
    /* Private browsing can disable local storage. */
  }
  return bests.get(layout);
}
function compare(a, b) {
  return a.score - b.score || a.spacing - b.spacing;
}

export function initQuickLabs({ onQuick, openFull, save, motion, ping, notify, observations = [] }) {
  const quick = document.createElement('dialog');
  quick.id = 'blQuick';
  quick.setAttribute('aria-labelledby', 'blQTitle');
  quick.innerHTML = `
    <div class="q-top"><span id="blQTag"></span><button class="q-close" type="button" aria-label="Close quick experiment" autofocus>×</button></div>
    <h2 id="blQTitle"></h2><p id="blQHelp"></p>
    <div class="q-course"><select aria-label="Swarm course"></select><span id="blQBest"></span></div>
    <canvas width="1280" height="576" role="img"></canvas>
    <label for="blQRange"><span id="blQControl"></span><span id="blQValue"></span></label>
    <input id="blQRange" type="range" min="0" max="100" aria-describedby="blQHelp">
    <p id="blQResult" role="status"></p>
    <div class="q-actions">
      <button type="button" class="q-primary" id="blQRun"></button>
      <button type="button" id="blQSave">Save result</button>
      <button type="button" id="blQCard" hidden>Result card</button>
      <button type="button" id="blQTighter" hidden></button>
      <button type="button" id="blQWider" hidden></button>
      <button type="button" id="blQFull">Open full lab</button>
    </div>
    <p class="quick-note"><strong>Billy’s note</strong> <span></span></p>`;
  const card = document.createElement('dialog');
  card.id = 'blQuickCard';
  card.setAttribute('aria-labelledby', 'blCardTitle');
  card.innerHTML = `
    <div class="q-top"><h2 id="blCardTitle">Result card</h2><button type="button" class="q-close" aria-label="Close result card" autofocus>×</button></div>
    <img alt="">
    <div class="q-actions">
      <a download="BillyLoops-Swarm.png">Download PNG</a>
      <button type="button" class="q-primary">Copy challenge link</button>
    </div>
    <p role="status"></p>
    <input readonly hidden aria-label="Challenge link">`;
  document.body.append(quick, card);
  const find = (selector) => quick.querySelector(selector);
  const canvas = find('canvas'),
    ctx = canvas.getContext('2d');
  const knob = find('#blQRange'),
    value = find('#blQValue'),
    status = find('#blQResult');
  const layoutSelect = find('select'),
    bestLabel = find('#blQBest');
  const run = find('#blQRun'),
    store = find('#blQSave'),
    showCard = find('#blQCard');
  let id,
    sim,
    anim = 0,
    layout = 0,
    challenge = null,
    done = false,
    cardEpoch = 0;
  const halt = () => {
    cancelAnimationFrame(anim);
    anim = 0;
  };
  const close = () => {
    halt();
    if (card.open) card.close();
    quick.close();
  };
  find('.q-close').onclick = close;
  quick.onclose = () => {
    if (!quick.open) halt();
  };
  card.querySelector('.q-close').onclick = () => card.close();
  find('#blQFull').onclick = () => {
    close();
    const options = id === 1
      ? {prompt: 'The robot learned to', t: temperature(Number(knob.value)), p: 1, fork: false}
      : undefined;
    openFull(labs[id][1], document.activeElement, options);
  };

  let picks = null;
  const neighbors = [find('#blQTighter'), find('#blQWider')];
  let comparison = null;
  neighbors.forEach((button, i) => {
    button.onclick = () => {
      if (!done || id !== 0) return;
      const prior = {score: sim.score, spacing: Number(knob.value)};
      knob.value = String(prior.spacing + (i ? 5 : -5));
      run.focus({preventScroll:true});
      runSwarm(prior);
    };
  });

  function paintBest() {
    const best = readBest(layout);
    bestLabel.textContent = best ? 'Best ' + best.score + '/52 · ' + best.spacing + '%' : 'No runs yet';
  }
  function report(message) {
    status.textContent = message;
    canvas.setAttribute('aria-label', labs[id][0] + '. ' + message);
    store.textContent = 'Save result';
    store.disabled = false;
  }
  function reset() {
    halt();
    done = false;
    comparison = null;
    for (const button of neighbors) button.hidden = true;
    showCard.hidden = true;
    const v = Number(knob.value);
    run.textContent = labs[id][6];
    run.disabled = false;
    value.textContent = id === 1 ? temperatureLabel(temperature(v)) : v + '%';
    knob.setAttribute('aria-valuetext', value.textContent);
    base(ctx, id);
    if (id === 0) {
      sim = swarm(v, layout);
      drawSwarm(ctx, sim);
      paintBest();
      report(
        challenge
          ? 'Challenge · ' + challenge.target + '/52 at ' + challenge.spacing + '% spacing. Match it or beat it.'
          : 'How many will make it through?'
      );
      store.disabled = true;
    }
    if (id === 1) {
      picks = {walk: 0, total: 0};
      report(drawWords(ctx, v));
    }
    if (id === 2) {
      sim = evolution(v);
      report(drawRace(ctx, sim));
    }
    if (id === 3) report(drawScan(ctx, v));
    if (id === 4) report(drawArm(ctx, v));
  }
  function finish() {
    done = true;
    const current = { score: sim.score, spacing: Number(knob.value) };
    const best = readBest(layout);
    const improved = !best || compare(current, best) > 0;
    if (improved) {
      bests.set(layout, current);
      try {
        localStorage.setItem(bestKey(layout), JSON.stringify(current));
      } catch {
        /* Session-only best. */
      }
    }
    paintBest();
    let message = current.score + ' of 52 crossed in four seconds. ';
    if (challenge) {
      const rank = compare(current, { score: challenge.target, spacing: challenge.spacing });
      message +=
        rank > 0
          ? 'You beat the challenge!'
          : rank === 0
            ? 'You matched the challenge.'
            : 'Target to beat · ' + challenge.target + '/52 at ' + challenge.spacing + '%.';
    } else {
      if (best && improved) message += 'New best! ';
      message += current.score === 52 ? 'Try wider spacing.' : 'Try tighter spacing.';
    }
    if (comparison) {
      const delta = current.score - comparison.score;
      message += ' ' + (delta ? (delta > 0 ? '+' : '') + delta + ' crossed' :
        current.spacing > comparison.spacing ? 'Tie · wider wins' : 'Tie · previous was wider') +
        ' vs ' + comparison.spacing + '%.';
    }
    if (current.score >= 47 && current.score < 52) message += ' Gold rings mark the bots left behind.';
    neighbors.forEach((button, i) => {
      const spacing = current.spacing + (i ? 5 : -5);
      button.hidden = spacing < 0 || spacing > 100;
      button.textContent = 'Run at ' + spacing + '%';
    });
    if (motion() && typeof canvas.animate === 'function' && (current.score === 52 || (best && improved))) {
      canvas.animate(
        [
          { boxShadow: '0 0 0 1px #86ffd4b0, 0 0 0 0 #86ffd455' },
          { boxShadow: '0 0 0 1px transparent, 0 0 0 12px #86ffd400' },
        ],
        { duration: 720, easing: 'ease-out' }
      );
    }
    report(message);
    showCard.hidden = false;
    run.textContent = 'Run again';
    run.disabled = false;
    ping(0, true);
  }
  function runSwarm(prior = null) {
    reset();
    comparison = prior;
    run.disabled = true;
    status.textContent = 'Watch the opening…';
    const startTime = performance.now();
    function frame(time) {
      if (!quick.open) return;
      const tick = motion() ? Math.floor((time - startTime) * 0.06) : frames;
      sim.advance(tick);
      drawSwarm(ctx, sim, true, 1, tick >= frames);
      if (tick < frames) anim = requestAnimationFrame(frame);
      else finish();
    }
    anim = requestAnimationFrame(frame);
  }
  run.onclick = () => {
    ping(id);
    if (id === 0) return runSwarm();
    base(ctx, id);
    if (id === 1) report(drawWords(ctx, Number(knob.value), picks));
    if (id === 2) {
      const champion = sim.drivers[0];
      sim.next();
      report(drawRace(ctx, sim, champion));
    }
    if (id === 3 || id === 4) {
      const before = Number(knob.value);
      knob.value = id === 3 ? 50 : limit;
      reset();
      if (Number(knob.value) === before) return;
      // Leave a small outline where the player put the scanner or the cube.
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = '#ffd991';
      ctx.lineWidth = 2;
      if (id === 3) {
        const {x, y, count} = scan(before);
        ctx.beginPath();
        ctx.arc(x, y, 12, 0, TAU);
        ctx.stroke();
        report(status.textContent + ' At the gold ring, ' + count + ' rays got through.');
      } else {
        const {x, y, margin} = arm(before);
        ctx.strokeRect(x - 14, y + 19, 28, 28);
        report(status.textContent + ' At the gold outline, the cube was ' +
          Math.abs(margin).toFixed(1) + ' units ' + (margin < 0 ? 'beyond' : 'inside') + ' the limit.');
      }
      ctx.restore();
    }
  };
  store.onclick = () => {
    const label = (id === 0 ? courses[layout].name + ' · ' : '') + value.textContent;
    const result = save({ id, v: Number(knob.value), label, result: status.textContent, layout });
    store.textContent = result === false ? 'Session only' : 'Saved ✓';
    store.disabled = true;
    ping(id, true);
  };
  layoutSelect.onchange = () => {
    layout = Number(layoutSelect.value);
    challenge = null;
    reset();
    ping(0);
  };
  knob.oninput = reset;
  knob.onchange = () => ping(id);

  const image = card.querySelector('img'),
    download = card.querySelector('a');
  const copy = card.querySelector('.q-primary'),
    link = card.querySelector('input'),
    feedback = card.querySelector('p');
  showCard.onclick = () => {
    if (!done || id !== 0) return;
    const out = document.createElement('canvas');
    out.width = 1080;
    out.height = 1920;
    portrait(out, Number(knob.value), sim.score, layout);
    image.alt =
      courses[layout].name + ' · ' + sim.score + ' of 52 at ' + knob.value + '% spacing in four seconds.';
    image.src = out.toDataURL('image/png');
    download.href = image.src;
    download.download = 'BillyLoops-Swarm-' + sim.score + '-of-52.png';
    link.value = 'https://billyloops.com/#challenge=swarm-v1.' + layout + '.' + knob.value;
    link.hidden = true;
    cardEpoch++;
    feedback.textContent =
      'Press and hold the image to save it on a phone. The challenge link includes only the course and spacing.';
    card.showModal();
    card.scrollTop = 0;
  };
  copy.onclick = async () => {
    const epoch = cardEpoch;
    const copied = await copyText(link.value, card);
    if (!card.open || epoch !== cardEpoch) return;
    feedback.textContent = copied
      ? 'Challenge copied. Anyone with the link can try your course.'
      : 'Select and copy the challenge below.';
    link.hidden = copied;
    if (!copied) {
      link.focus();
      link.select();
    }
  };
  function start(index, v, course, match = null) {
    if (!Number.isInteger(index) || !labs[index]) return false;
    if (card.open) card.close();
    const [name, mode, initial, title, help, control] = labs[index];
    id = index;
    onQuick?.(mode);
    const weekly = weeklyCourse();
    layout = Number.isInteger(course) && courses[course] ? course : weekly;
    challenge = match;
    layoutSelect.replaceChildren(
      ...courses.map((item, i) => new Option(item.name + (weekly === i ? ' · This week' : ''), String(i)))
    );
    layoutSelect.value = String(layout);
    find('.q-course').hidden = id !== 0;
    find('#blQTag').textContent = name + ' / Quick experiment';
    find('#blQTitle').textContent = title;
    find('#blQHelp').textContent = help;
    find('.quick-note span').textContent = observations[id] || '';
    find('.quick-note').hidden = !observations[id];
    find('#blQControl').textContent = control;
    quick.dataset.mode = mode;
    quick.style.setProperty('--quick-tone', colors[id]);
    knob.step = id === 4 ? '0.1' : '1';
    knob.value = Number.isFinite(v) ? v : initial;
    reset();
    if (!quick.open) quick.showModal();
    quick.scrollTop = 0;
    ping(id);
    if (id === 0 && motion()) {
      const startTime = performance.now();
      function launch(now) {
        if (!quick.open || id !== 0) return;
        const u = motion() ? Math.min(1, Math.max(0, (now - startTime) / 825)) : 1;
        drawSwarm(ctx, sim, true, u * u * (3 - 2 * u));
        if (u < 1) anim = requestAnimationFrame(launch);
      }
      anim = requestAnimationFrame(launch);
    }
    return true;
  }
  function openChallenge(hash) {
    const match = parseChallenge(hash);
    if (!match) {
      if (hash.startsWith('#challenge=')) notify('That challenge link is incomplete. Try this week’s swarm.');
      return false;
    }
    return start(0, match.spacing, match.layout, match);
  }
  return { start, openChallenge, close };
}
