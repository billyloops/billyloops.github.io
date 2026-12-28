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
  next.href = topics[index+1]?.hash || '#agreement';
  next.textContent = topics[index+1] ? 'Next activity →' : 'Family agreement ↓';
  card.querySelector('.decision').append(next);
}
show(0);
navigate();
window.addEventListener('hashchange', navigate);
const printButton = document.getElementById('print');
printButton.hidden = false;
printButton.addEventListener('click', () => window.print());
