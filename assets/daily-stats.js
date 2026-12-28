// Count each step once per game and local date, across the home and standalone
// routes. Do not use the streak as an analytics history or identity.
import { dailyGames, dailySteps, layouts, returnOffsets } from './engagement-schema.js?v=arcade1';

export const DAILY_KEY = 'billyloops.daily.stats.v1';
const MS_DAY = 86400000;
const localDay = date => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_DAY;

export function dailyTracker(env, { read, write, mode, record, send, layout, canShare }) {
  let memory = {}, generation = 0;
  function load(date, utc) {
    let saved;
    try { saved = JSON.parse(read(DAILY_KEY, JSON.stringify(memory))); } catch {}
    const state = { date };
    for (const k of dailyGames) {
      const item = saved?.[k];
      if (saved?.date === date && layouts.includes(item?.width) && dailySteps.includes(item?.step)) {
        state[k] = {width:item.width, step:item.step, shared:item.shared === true};
      }
    }
    const c = saved?.cohort;
    if (Number.isInteger(c?.utc) && c.utc <= utc && utc - c.utc < 30 &&
        Number.isInteger(c.date) && Math.abs(c.date - c.utc) <= 1 && layouts.includes(c.width)) {
      state.cohort = {utc:c.utc, date:c.date, width:c.width, returned:c.returned === true};
    }
    return state;
  }
  function save(state) {
    memory = state;
    write(DAILY_KEY, JSON.stringify(state));
  }
  function note(game, step, renderedDate) {
    const pos = dailySteps.indexOf(step);
    if (!dailyGames.includes(game) || pos < 0) return;
    const now = new Date(Date.now());
    const date = localDay(now), utc = Math.floor(now.getTime()/MS_DAY);
    if (date !== Date.parse(renderedDate)/MS_DAY) return;
    const setting = mode();
    if (setting !== 'local' && setting !== 'share') return;
    const shared = canShare(), width = layout(), active = generation;
    function apply() {
      if (active !== generation || mode() !== setting) return;
      const state = load(date, utc);
      const prev = state[game];
      // Never reconstruct missing views, or upload a round started before opt-in.
      if (dailySteps.indexOf(prev?.step) !== pos-1) return;
      const firstToday = step === 'finish' && !dailyGames.some(k =>
        state[k]?.step === 'check' || state[k]?.step === 'finish');
      const slot = state[game] = {
        step, width:prev?.width || width,
        shared:shared && canShare() && (!prev || prev.shared),
      };
      const prefix = slot.width+'/daily/';
      let cohortCode;
      if (slot.shared && step === 'finish') {
        const c = state.cohort;
        if (!c) {
          state.cohort = {utc, date, width:slot.width, returned:false};
          cohortCode = prefix+'cohort/first';
        } else if (!c.returned && date > c.date && date - c.date <= 7 && returnOffsets[utc-c.utc]) {
          c.returned = true;
          cohortCode = c.width+'/daily/cohort/'+returnOffsets[utc-c.utc];
        }
      }
      save(state);
      record(prefix+game+'/'+step, slot.shared);
      if (firstToday) record(prefix+'day/played', slot.shared);
      if (cohortCode && canShare()) send(cohortCode);
    }
    // Serialize simultaneous tabs where supported. Analytics never blocks play.
    if (!env.navigator.locks?.request) return apply();
    try { return env.navigator.locks.request(DAILY_KEY, apply).catch(() => {}); } catch {}
  }
  function reset(clear) {
    generation++;
    if (clear) {
      memory = {};
      write(DAILY_KEY, null);
      return;
    }
    const now = new Date(Date.now());
    const state = load(localDay(now), Math.floor(now.getTime()/MS_DAY));
    delete state.cohort;
    for (const game of dailyGames) if (state[game]) state[game].shared = false;
    if (dailyGames.some(game => state[game])) save(state);
    else {
      memory = {};
      write(DAILY_KEY, null);
    }
  }
  return {note, reset};
}
