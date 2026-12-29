// Each lesson is ordinary HTML with its own anchor. Without JavaScript the same
// links jump down the complete list, and print and projector links still work.
const menu = document.querySelector('.choices');
const choices = [...menu.querySelectorAll('a')];
const panels = choices.map(link => document.getElementById(link.hash.slice(1)));

function showLesson(scroll) {
  const active = choices.find(link => link.hash === location.hash) || choices[0];
  choices.forEach((link, i) => {
    const current = link === active;
    if (current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
    panels[i].hidden = !current;
  });
  if (scroll && active.hash === location.hash) {
    const lesson = document.getElementById(active.hash.slice(1));
    lesson.focus({preventScroll:true});
    document.getElementById('choose').scrollIntoView({block:'start'});
  }
}

showLesson(false);
window.addEventListener('hashchange', () => showLesson(true));
