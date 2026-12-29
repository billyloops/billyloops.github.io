// One teacher's checklist in this browser. No dates, student data or game credit.
const key = 'billyloops.classroom.week.v1';
const byId = id => document.getElementById(id);
const links = [...document.querySelectorAll('.rail a')];
const panels = links.map(link => byId(link.hash.slice(1)));
const reset = byId('reset');
const status = byId('summary');
let temporary = false;
let done = 0;

function unavailable() {
  temporary = true;
  byId('storage').textContent = 'Storage is unavailable. Checkmarks last only on this page. Use the paper log to keep your place.';
}
function restore() {
  if (temporary) return;
  try {
    const raw = localStorage.getItem(key);
    done = /^\d{1,2}$/.test(raw) && Number(raw) < 2 ** links.length ? Number(raw) : 0;
  } catch { unavailable(); }
}
function save() {
  if (temporary) return;
  try {
    if (done) localStorage.setItem(key, String(done));
    else localStorage.removeItem(key);
  } catch { unavailable(); }
}
const finished = i => Boolean(done & (1 << i));
const remaining = () => links.findIndex((_, i) => !finished(i));

function paint() {
  const count = links.filter((_, i) => finished(i)).length;
  const complete = count === panels.length;
  status.textContent = count + ' of ' + panels.length + ' complete';
  byId('final-link').hidden = !complete;
  byId('wrap').classList.toggle('complete', complete);
  byId('wrap-label').textContent = complete ? 'Five days complete · Final case' : 'After day 5 · Class discussion';
  reset.hidden = count === 0;
  panels.forEach((panel, i) => {
    const checked = finished(i);
    const button = panel.querySelector('.mark');
    links[i].querySelector('.check').hidden = !checked;
    button.textContent = checked ? '✓ Day ' + (i + 1) + ' done · Undo' : 'Mark day ' + (i + 1) + ' done';
    button.classList.toggle('checked', checked);
    const advance = panel.querySelector('.advance');
    let next = panels.findIndex((_, j) => j > i && !finished(j));
    if (next < 0) next = remaining();
    if (next === i) next = -1;
    advance.href = next < 0 ? '#wrap' : links[next].hash;
    advance.textContent = next < 0 ? 'Final case →' : 'Day ' + (next + 1) + ' →';
  });
}

function choose(scroll) {
  const hash = location.hash;
  let index = links.findIndex(link => link.hash === hash);
  if (index < 0) index = remaining();
  if (index < 0) index = panels.length - 1;
  panels.forEach((panel, i) => {
    panel.hidden = i !== index;
    if (i === index) links[i].setAttribute('aria-current', 'step');
    else links[i].removeAttribute('aria-current');
  });
  if (scroll && hash === links[index].hash) {
    panels[index].focus({preventScroll:true});
    byId('days').scrollIntoView({block:'start'});
  }
}

restore();
panels.forEach((panel, i) => {
  panel.querySelector('.finish').hidden = false;
  panel.querySelector('.mark').addEventListener('click', () => {
    restore();
    done ^= 1 << i;
    save();
    paint();
  });
  links[i].addEventListener('click', event => {
    if (location.hash !== links[i].hash || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    choose(true);
  });
});
reset.addEventListener('click', () => {
  if (!window.confirm('Clear all five checkmarks in this browser? Your game progress will stay the same.')) return;
  done = 0;
  save();
  paint();
  if (location.hash !== links[0].hash) location.hash = links[0].hash;
  else choose(true);
});
document.querySelector('.progress-info').hidden = false;
paint();
choose(false);
window.addEventListener('hashchange', () => {
  if (location.hash !== '#wrap' && location.hash !== '#days') choose(true);
});
window.addEventListener('storage', event => {
  if (event.key === key || event.key === null) { restore(); paint(); }
});
window.addEventListener('pageshow', event => {
  if (event.persisted) { restore(); paint(); }
  else if (links.some(link => link.hash === location.hash)) choose(true);
});
