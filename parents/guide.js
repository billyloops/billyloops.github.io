// The activities are readable as a single page without scripts. Hash links
// let a family return to a particular conversation without saving any answers.
const topics = [...document.querySelectorAll('.topics a')];
const cards = topics.map(link => document.getElementById(link.hash.slice(1)));
const menu = document.querySelector('.topics');

function show(index) {
  for (const [i, card] of cards.entries()) {
    card.hidden = i !== index;
    if (i === index) topics[i].setAttribute('aria-current', 'location');
    else topics[i].removeAttribute('aria-current');
  }
}

function navigate() {
  const index = topics.findIndex(link => link.hash === location.hash);
  if (index < 0) return;
  show(index);
  topics[index].focus({preventScroll:true});
  menu.scrollIntoView({block:'start'});
}

for (const [index, card] of cards.entries()) {
  const choices = [...card.querySelectorAll('details')];
  for (const choice of choices) {
    choice.addEventListener('toggle', () => {
      if (!choice.open) return;
      for (const other of choices) if (other !== choice) other.open = false;
      const bounds = choice.getBoundingClientRect();
      if (bounds.top < 0 || bounds.bottom > innerHeight) {
        choice.scrollIntoView({block:'nearest'});
      }
    });
  }
  const next = document.createElement('a');
  next.className = 'next';
  next.href = topics[index+1]?.hash || '#voice-drill';
  next.textContent = topics[index+1] ? 'Next activity →' : 'Voice-clone drill ↓';
  card.querySelector('.decision').append(next);
}
show(0);
navigate();
window.addEventListener('hashchange', navigate);

const printButton = document.getElementById('print');
if (printButton) {
  printButton.hidden = false;
  printButton.addEventListener('click', () => window.print());
}

// 60-Second Voice-Clone Protocol Drill (Zero-PII, zero storage, progressive enhancement)
const DRILL_COPY = [
  {
    yes: 'Right move. A three-second voice clone can sound smooth, and poor cell reception distorts real calls. Pause and ask for your offline Family Code Word.',
    no: 'Careful: listening for audio glitches isn’t reliable—modern voice clones sound smooth and real calls break up too. Ask for your offline Family Code Word instead.',
  },
  {
    yes: 'Exactly. Hang up completely and call Uncle Leo’s saved number yourself (or check with a backup family contact). Real emergencies survive a 60-second callback.',
    no: 'Careful: Caller ID can be spoofed, and redialing puts you right back with the same impersonator. Hang up and dial a saved number you already know.',
  },
  {
    yes: 'Locked in! Gift cards, wire transfers, crypto ATMs, and “keep this secret” requests are automatic red flags—no matter how familiar the voice sounds.',
    no: 'In-person everyday moments aren’t the trap—urgent gift cards, crypto ATMs, wire transfers, and secrecy requests are the automatic stop signs.',
  },
];

const CODE_THEMES = [
  'Prompt idea: Combine a weird pizza topping with the name of a childhood pet or stuffed animal.',
  'Prompt idea: Pick a funny moment from a family vacation plus your favorite board game.',
  'Prompt idea: Pair an unexpected ice-cream flavor with a street or park your family visited years ago.',
  'Prompt idea: Combine a dinosaur or animal with a silly kitchen object only your household would guess.',
  'Prompt idea: Use an inside joke from Grandma’s kitchen plus a favorite color.',
];

const drillSection = document.getElementById('voice-drill');
if (drillSection) {
  const solved = new Map();
  const statusEl = document.getElementById('drillScoreStatus');

  for (const fb of drillSection.querySelectorAll('.drill-feedback')) {
    fb.hidden = true;
  }

  for (const btn of drillSection.querySelectorAll('.drill-choice')) {
    btn.addEventListener('click', () => {
      const step = Number(btn.dataset.step);
      const safe = btn.dataset.safe === 'yes';
      const group = btn.closest('.drill-card');
      if (group) {
        for (const peer of group.querySelectorAll('.drill-choice')) {
          peer.setAttribute('aria-pressed', String(peer === btn));
        }
      }
      solved.set(step, safe);

      const fb = document.getElementById('drillFeedback' + step);
      if (fb && DRILL_COPY[step]) {
        fb.textContent = safe ? DRILL_COPY[step].yes : DRILL_COPY[step].no;
        fb.classList.toggle('warn', !safe);
        fb.hidden = false;
      }

      const safeCount = [...solved.values()].filter(Boolean).length;
      if (statusEl) {
        statusEl.textContent = safeCount === 3
          ? '3 of 3 steps ready · Pick your out-loud Family Code Word below and print the Fridge Card!'
          : `${safeCount} of 3 safe habits locked in · Keep checking each step together.`;
      }
    });
  }

  const themeBtn = document.getElementById('codeThemeBtn');
  const themePrompt = document.getElementById('codeThemePrompt');
  if (themeBtn && themePrompt) {
    let themeIdx = 0;
    themeBtn.hidden = false;
    themeBtn.addEventListener('click', () => {
      themeIdx = (themeIdx + 1) % CODE_THEMES.length;
      themePrompt.textContent = CODE_THEMES[themeIdx];
    });
  }
}
