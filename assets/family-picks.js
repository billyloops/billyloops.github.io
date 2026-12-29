import { ensureStyles } from './lazy-css.js?v=perf1';
import { pickFor, pickMarkup } from './pick-catalog.js';
import { counter } from './engagement.js?v=pickstats1';
export { pickFor, pickMarkup };

let stats;

// Leave the result, focus, and replay controls in place. A null key clears a
// reused panel (for instance when a player resets a simulator).
export function setFamilyPick(panel, source, host, eligible = true) {
  if (!panel) return;
  const current = panel.querySelector(':scope > .family-pick');
  const pick = pickFor(source, host);
  if (current && pick && current.getAttribute('href') === pick.href &&
      current.dataset.guide === pick.name.toLowerCase() &&
      current.querySelector('.pick-tip')?.textContent === pick.tip) return current;
  current?.remove();
  if (!pick) return;
  const markup = pickMarkup(source, host);
  ensureStyles(['/assets/game-guide.css?v=picks1']);
  panel.insertAdjacentHTML('beforeend', markup);
  const card = panel.lastElementChild;
  if (pick.key && eligible && typeof window !== 'undefined') {
    stats ??= counter(window, undefined, {autoVisit:false});
    stats.watchPick(card, pick.key);
  }
  return card;
}
