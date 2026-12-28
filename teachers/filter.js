// The full list stays available without JavaScript.
const picker = document.getElementById('duration');
const buttons = picker.querySelectorAll('button');
const cards = document.querySelectorAll('#activities article');

function showTime(minutes) {
  let count = 0;
  for (const card of cards) {
    card.hidden = minutes !== '' && card.dataset.minutes !== minutes;
    if (!card.hidden) count++;
  }
  for (const button of buttons) {
    button.setAttribute('aria-pressed', String(button.dataset.time === minutes));
  }
  document.getElementById('visible-count').textContent = count + ' activities';
}

for (const button of buttons) {
  button.addEventListener('click', () => showTime(button.dataset.time));
}
picker.hidden = false;

// A link back from the projector should always reveal its activity.
window.addEventListener('hashchange', () => {
  const card = document.getElementById(location.hash.slice(1));
  if (card?.matches('#activities article[hidden]')) {
    showTime('');
    card.scrollIntoView();
  }
});
