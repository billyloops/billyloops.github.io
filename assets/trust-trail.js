import { pickMarkup } from './family-picks.js?v=pickstats1';
// This short practice trail has its own in-memory progress. It never updates the daily streak.
const stops = [
  {
    name: 'The café',
    evidence: `<div class="trail-photos">
      <img src="assets/challenges/day1-cafe-real.webp" width="576" height="432" alt="Iced coffee in dappled shade, croissant on a white plate">
      <img src="assets/challenges/day1-cafe-ai.webp" width="576" height="432" alt="Swirling iced coffee and a glossy croissant on an orange plate">
    </div>`,
    question: 'A blogger says they took both photos this morning. What would you check first?',
    choices: ['Compare the sunlight in both photos', 'Trace each photo to its original source'],
    correct: 1,
    lesson: 'Trace the source.',
    why: 'Even matching sunlight can fool you. If a reverse image search turns up one of these photos in last year’s café review, the story falls apart.',
  },
  {
    name: 'The receipt',
    evidence: `<div class="trail-receipt">
      <strong>Café receipt</strong>
      <span>Coffee + croissant</span>
      <dl><dt>Last week</dt><dd>$8.00</dd><dt>Today</dt><dd>$12.00</dd></dl>
    </div>`,
    question: 'An AI says your breakfast got 33% more expensive. Does that add up?',
    choices: ['No, the price rose by 50%', 'Yes, the price rose by a third'],
    correct: 0,
    lesson: 'Check the starting number.',
    why: 'The extra $4 is half of the original $8. Dividing by today’s $12 gives a third, but that answers a different question.',
  },
  {
    name: 'Echo Tide',
    evidence: `<div class="trail-flight">
      <img src="assets/echo-tide/whiteout.webp" width="640" height="360" alt="A rescue plane in a snowy canyon">
      <dl><dt>Echo’s prediction</dt><dd>East · 96%</dd><dt>Beacon signal</dt><dd>West</dd></dl>
    </div>`,
    question: 'Your AI copilot and a beacon disagree. What’s your next move in Whiteout Rescue?',
    choices: ['Head east on Echo’s prediction', 'Head west on the first signal', 'Check the beacon ID and look for the crew’s flare'],
    correct: 2,
    lesson: 'Get a second signal.',
    why: 'Echo can be confident and wrong. The beacon might belong to another team. A matching ID and a visible flare give you two ways to check.',
  },
];

const intro = `<div class="trail-intro">
  <div>
    <p class="trail-tag">AI Challenge Trail <span>· 2 min</span></p>
    <h2>Can I trust this?</h2>
    <p>Check a photo, read a receipt and make a rescue call.</p>
  </div>
  <svg class="trail-route" viewBox="0 0 242 56" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
    <path d="M47 28C62 0 84 0 99 28S165 56 194 28" stroke-dasharray="3 6" opacity=".7"/>
    <g fill="#101e32"><circle cx="26" cy="28" r="22"/><circle cx="121" cy="28" r="22"/><circle cx="216" cy="28" r="22"/></g>
    <rect x="15" y="19" width="22" height="18" rx="3"/>
    <circle cx="22" cy="25" r="2"/>
    <path d="M17 36l7-6 4 3 4-6 5 5M113 16h16v24l-4-3-4 3-4-3-4 3zM117 22h8m-8 5h8m-8 5h4M216 16l3 9 9 5v3l-10-2v5l3 4h-10l3-4v-5l-10 2v-3l9-5z"/>
  </svg>
  <button type="button" class="trail-primary" data-trail="start">Start trail</button>
</div>`;

export function initTrustTrail(root = document.getElementById('trust-trail'), stats) {
  if (!root || root.dataset.ready) return;
  root.dataset.ready = 'true';
  root.innerHTML = intro;
  stats?.watchGame?.('trail', root);
  let step = 0;
  let score = 0;
  let answered = false;
  const missed = [];

  function showStep() {
    answered = false;
    const stop = stops[step];
    root.innerHTML = `
      <div class="trail-head">
        <p id="trail-progress" class="trail-tag">Stop ${step + 1} of ${stops.length} · ${stop.name}</p>
        <button type="button" class="trail-quiet" data-trail="close">Close trail</button>
      </div>
      <div class="trail-stage">
        <div id="trail-evidence">${stop.evidence}</div>
        <div class="trail-prompt">
          <h2 tabindex="-1" aria-describedby="trail-progress trail-evidence">${stop.question}</h2>
          ${stop.choices.map((label, index) =>
            `<button type="button" class="trail-choice" data-trail="pick" data-pick="${index}">${label}</button>`
          ).join('')}
        </div>
      </div>`;
    root.querySelector('h2').focus();
  }

  function answer(index) {
    const stop = stops[step];
    if (answered || !Number.isInteger(index) || !stop.choices[index]) return;
    answered = true;
    const hit = index === stop.correct;
    if (hit) score++;
    else missed.push(stop.lesson);
    const end = step === stops.length - 1;
    if (end) stats?.noteGame('trail','finish');
    root.querySelector('.trail-prompt').innerHTML = `
      <div tabindex="-1" class="trail-feedback">
        <p class="trail-tag" data-correct="${hit}">${hit ? 'Correct' : 'Missed this one'}</p>
        <h2>${stop.lesson}</h2>
        ${hit ? '' : `<p>You chose “${stop.choices[index]}”. A better check is “${stop.choices[stop.correct]}”.</p>`}
        <p>${stop.why}</p>
        ${end ? `<strong>Trail complete · ${score} of ${stops.length} correct</strong>` : ''}
        ${end && missed.length ? `<p>On your next try, remember these checks. ${missed.join(' ')}</p>` : ''}
      </div>
      <div class="trail-actions">
        ${end ? `<button type="button" class="trail-quiet" data-trail="start">Play again</button>`
          : `<button type="button" class="trail-primary" data-trail="next">Next stop</button>`}
      </div>
      ${end ? pickMarkup('trail') : ''}`;
    if (end) stats?.watchPick?.(root.querySelector('.family-pick'), 'trail');
    root.querySelector('.trail-feedback').focus();
  }

  root.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-trail]');
    if (!button || !root.contains(button)) return;
    switch (button.dataset.trail) {
      case 'start':
        stats?.noteGame('trail','start');
        step = score = 0;
        missed.length = 0;
        showStep();
        break;
      case 'pick':
        answer(Number(button.dataset.pick));
        break;
      case 'next':
        if (answered && step < stops.length - 1) {
          step++;
          showStep();
        }
        break;
      case 'close':
        root.innerHTML = intro;
        root.querySelector('button').focus();
        break;
    }
  });
}
