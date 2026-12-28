// Each profile is a regular fragment destination when scripts are unavailable.
const section = document.getElementById('players');
const links = [...section.querySelectorAll('.players a')];
const profiles = links.map(link => document.getElementById(link.hash.slice(1)));
const shuffle = document.getElementById('shuffle');
let current = 0;

function show(index, focus) {
  current = index;
  for (const [i, link] of links.entries()) {
    profiles[i].hidden = i !== current;
    if (i === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
  if (focus) {
    links[current].focus({preventScroll:true});
    section.scrollIntoView({block:'start'});
  }
}

function choose(index) {
  if (location.hash !== links[index].hash) history.pushState(null, '', links[index].hash);
  show(index, true);
}

function readLocation() {
  const index = links.findIndex(link => link.hash === location.hash);
  show(index === -1 ? 0 : index, index !== -1);
}

for (const [i, link] of links.entries()) {
  link.addEventListener('click', e => {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    choose(i);
  });
  link.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    choose((i + (e.key === 'ArrowRight' ? 1 : -1) + links.length) % links.length);
  });
}
shuffle.addEventListener('click', () => {
  const offset = 1 + Math.floor(Math.random() * (links.length - 1));
  choose((current + offset) % links.length);
});
shuffle.hidden = false;
readLocation();
window.addEventListener('hashchange', readLocation);
