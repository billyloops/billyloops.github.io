// The full list stays available without JavaScript.
const picker = document.getElementById('duration');
const timeButtons = picker.querySelectorAll('button[data-time]');
const subjectButtons = picker.querySelectorAll('button[data-subject]');
const cards = document.querySelectorAll('#activities article');

let activeMinutes = '';
let activeSubject = '';

function applyFilters() {
  let count = 0;
  for (const card of cards) {
    const cardSubject = card.querySelector('[data-card-subject]')?.dataset.cardSubject || '';
    const timeOk = activeMinutes === '' || card.dataset.minutes === activeMinutes;
    const subjOk = activeSubject === '' || cardSubject === activeSubject;
    card.hidden = !(timeOk && subjOk);
    if (!card.hidden) count++;
  }
  for (const button of timeButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.time === activeMinutes));
  }
  for (const button of subjectButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.subject === activeSubject));
  }
  document.getElementById('visible-count').textContent = count + (count === 1 ? ' activity' : ' activities');
}

for (const button of timeButtons) {
  button.addEventListener('click', () => {
    activeMinutes = button.dataset.time;
    applyFilters();
  });
}

for (const button of subjectButtons) {
  button.addEventListener('click', () => {
    activeSubject = button.dataset.subject;
    applyFilters();
  });
}

picker.hidden = false;

// A link back from the projector should always reveal its activity.
window.addEventListener('hashchange', () => {
  const card = document.getElementById(location.hash.slice(1));
  if (card?.matches('#activities article[hidden]')) {
    activeMinutes = '';
    activeSubject = '';
    applyFilters();
    card.scrollIntoView();
  }
});
