import {pickCards} from './pick-catalog.js';

const PENDING = 'billyloops.pick.v1';
const WINDOW = 30 * 60000;
const utcDay = () => Math.floor(Date.now() / 86400000);

// Each rendered recommendation has one opportunity to progress through the
// four stages. Only a selected card needs to survive a same-tab navigation.
export function pickTracker(env, {mode, layout, send}) {
  const cards = new WeakMap();
  const background = new Set();
  const active = () => env.document?.visibilityState === 'visible' && !env.document.prerendering;
  let observer, timer;
  function expire(entry) {
    if (!entry || !env.setTimeout) return;
    env.clearTimeout?.(timer);
    timer = env.setTimeout(() => pending(), Math.max(0, entry.until - Date.now()) + 1);
  }
  function reset() {
    env.clearTimeout?.(timer);
    try { env.sessionStorage.removeItem(PENDING); } catch { /* No tab storage. */ }
  }
  function save(entry) {
    try {
      env.sessionStorage.setItem(PENDING, JSON.stringify(entry));
      expire(entry);
    } catch { reset(); }
  }
  function pending() {
    try {
      const entry = JSON.parse(env.sessionStorage.getItem(PENDING));
      if (!entry) return;
      const {key, width, day, until, game} = entry;
      if (typeof key === 'string' && Object.hasOwn(pickCards, key) &&
          ['wide','compact'].includes(width) && [0,1].includes(utcDay()-day) &&
          Number.isSafeInteger(day) && Number.isSafeInteger(until) && until > Date.now() &&
          until <= Date.now() + WINDOW && (!game || pickCards[key].targets.includes(game))) return entry;
    } catch { /* The link still works when tab storage is denied. */ }
    reset();
  }
  // The old document's timer ends when navigating to the chosen game.
  if (env.setTimeout && mode() === 'share') expire(pending());
  function emit({key,width,day}, step) {
    const age = utcDay() - day;
    if (age !== 0 && age !== 1) return false;
    send(width + '/pick/' + key + '/' + (age ? 'late' : '') + step);
    return true;
  }
  function shown(card) {
    const item = cards.get(card);
    if (!item || item.seen || card.isConnected === false || !active()) return;
    observer?.unobserve(card);
    background.delete(card);
    item.seen = true;
    if (mode() !== 'share') return;
    item.entry = {key:item.key, width:layout(), day:utcDay()};
    emit(item.entry, 'shown');
  }
  function watch(card, key) {
    if (!card || typeof key !== 'string' || !Object.hasOwn(pickCards, key) ||
        cards.has(card) || mode() !== 'share') return;
    const item = {key};
    cards.set(card, item);
    function click(event) {
      if (event.isTrusted === false || event.button !== (event.type === 'click' ? 0 : 1) ||
          item.clicked || !active() || mode() !== 'share') return;
      // Keyboard and very quick activations can precede the observer callback.
      shown(card);
      if (!item.entry || !emit(item.entry, 'clicked')) return;
      item.clicked = true;
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
          card.target === '_blank') return;
      save({...item.entry, until:Date.now()+WINDOW});
    }
    // Some arcade links launch synchronously in their own click handler.
    card.addEventListener('click', click, true);
    card.addEventListener('auxclick', click, true);
    try {
      if (!observer) {
        observer = new env.IntersectionObserver(entries => {
          for (const {target,isIntersecting,intersectionRatio} of entries) {
            if (target.isConnected === false) {
              observer.unobserve(target);
              background.delete(target);
            } else if (!isIntersecting || intersectionRatio < 0.5) background.delete(target);
            else if (active()) shown(target);
            else background.add(target);
          }
        }, {threshold:0.5});
        env.document.addEventListener('visibilitychange', () => {
          if (!active()) return;
          for (const target of background) {
            observer.unobserve(target);
            if (target.isConnected) observer.observe(target);
          }
          background.clear();
        });
      }
      observer.observe(card);
    } catch { /* A direct activation still establishes a view. */ }
  }

  function play(id, step) {
    if (step !== 'start' && step !== 'finish') return;
    if (mode() !== 'share') return;
    const entry = pending();
    if (!entry) return;
    if (step === 'start') {
      if (!pickCards[entry.key].targets.includes(id) || (entry.game && entry.game !== id)) return reset();
      if (entry.game) return; // Retries cannot earn extra starts.
      save({...entry, game:id});
      emit(entry, 'started');
    } else if (entry.game === id) {
      reset();
      emit(entry, 'completed');
    }
  }
  return {watch, play, reset};
}
