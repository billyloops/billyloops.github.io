// Optional introductions. Game controls remain usable even without this module.
const games = {
  scam: ['Kaia', '1 min', 'This delivery message feels rushed. Spot three warning signs, then help me check my parcel safely.', '.el-scam-card', '[data-scam]'],
  weekly: ['Lumi', '2 min', 'I’ve got two mystery cases for you. Find one clue in each story that helps you pick the right answer.', '#game', '#game .choices button'],
  news: ['Billy', '1 min', 'Let’s play reporter! Read the evidence, then make two calls about what the headline really tells us.', '.evidence', '#choices button, #restart'],
  racing: ['Kip', '2 min', 'My AI driver learned on an oval. Can it survive 19 seconds of S-curves? Make a prediction, then race the next generation.', '#tutorial', '#choices button'],
  room: ['Vega', '2 min', 'Billy asked for a cozy room. I think the AI went too far! Slide between the pictures, spot the extra change and fix the prompt.', '#compare-panel', '#challenge button, #slide'],
};

function install(guide) {
  const id = guide.dataset.welcome;
  const [name, time, words, target, controls] = games[id];
  const host = name.toLowerCase();
  const key = 'billyloops.skipIntro.v1.' + id;
  const box = document.createElement('div');
  box.className = 'welcome-panel';
  box.dataset.guide = host;
  box.innerHTML = `
    <button type="button" class="welcome-show" aria-controls="welcomeCard">Show ${name}’s intro</button>
    <section class="welcome-card" id="welcomeCard" aria-label="Introduction from ${name}">
      <span aria-hidden="true" class="guide-face"></span>
      <div class="welcome-text">
        <div class="welcome-line"><a href="/family/#${host}" aria-label="Meet ${name}">${name}</a><span>About ${time}</span></div>
        <p>${words}</p>
      </div>
      <div class="welcome-actions">
        <button type="button" class="welcome-start"><span aria-hidden="true"></span> Start Playing</button>
        <label><input type="checkbox"> Skip next time</label>
      </div>
    </section>`;
  const show = box.querySelector('.welcome-show');
  const card = box.querySelector('section');
  const start = box.querySelector('.welcome-start');
  const skip = box.querySelector('input');
  const raceLink = id === 'racing' && document.querySelector('.actions a[href="#tutorial"]');
  guide.before(box);
  function toggle(open) {
    card.hidden = !open;
    show.hidden = open;
    guide.classList.toggle('welcome-replaced', open || id !== 'room');
    if (raceLink) raceLink.classList.toggle('welcome-replaced', open);
    guide.dataset.reading = String(open);
    guide.dispatchEvent(new Event('welcomechange'));
  }
  try { skip.checked = localStorage.getItem(key) === 'yes'; }
  catch { skip.parentElement.hidden = true; }
  skip.onchange = () => {
    try {
      if (skip.checked) localStorage.setItem(key, 'yes');
      else localStorage.removeItem(key);
    } catch {
      skip.parentElement.textContent = 'Preference unavailable';
    }
  };
  toggle(!skip.checked && !(id === 'racing' && location.hash === '#tutorial'));
  show.onclick = () => {
    toggle(true);
    start.focus({preventScroll:true});
    box.scrollIntoView({block:'nearest'});
  };
  start.onclick = () => {
    const area = document.querySelector(target);
    if (!area) return;
    toggle(false);
    area.tabIndex = -1;
    area.focus({preventScroll:true});
    area.scrollIntoView({block:'start'});
  };
  // Jumping directly into the game works too. Never synthesize a game event.
  function playing(event) {
    if (!card.hidden && event.target.closest(controls)) toggle(false);
  }
  document.addEventListener('click', playing, true);
  if (id === 'room') document.addEventListener('input', playing, true);
}

const guide = document.querySelector('[data-welcome]');
if (guide && Object.hasOwn(games, guide.dataset.welcome)) install(guide);
