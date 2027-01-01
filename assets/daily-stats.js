// Count each step once per game and local date, across the home and standalone
// routes. Do not use the streak as an analytics history or identity.
import { dailyGames, dailySteps, layouts, returnOffsets } from './engagement-schema.js?v=arcade1';

export const DAILY_KEY = 'billyloops.daily.stats.v1';
const MS_DAY = 86400000;
const localDay = date => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_DAY;

// Only the last seven local calendar days belong to the player summary.
// Older clients stored one exact local date. Preserve its known finishes,
// but never guess local dates from UTC analytics totals or streak length.
const validSkill = skill => typeof skill === 'string' && /^[a-z]{3,16}$/.test(skill);
const outcomes = ['solo', 'guided', 'miss'];
function weekFrom(saved, today) {
  const week = {};
  for (let date = today - 6; date <= today; date++) {
    const row = saved?.week?.[date];
    const entry = {};
    for (const game of dailyGames) {
      const finished = date === saved?.date && ['finish', 'check'].includes(saved[game]?.step);
      if (row?.[game] === true || finished) entry[game] = true;
    }
    if (validSkill(row?.skill) && outcomes.includes(row.outcome)) {
      entry.skill = row.skill;
      entry.outcome = row.outcome;
    }
    if (Object.keys(entry).length) week[date] = entry;
  }
  return week;
}

export function dailyTracker(env, { read, write, mode, record, send, layout, canShare, learningEnabled = () => false }) {
  let memory = {}, generation = 0;
  function load(date, utc) {
    let saved;
    try { saved = JSON.parse(read(DAILY_KEY, JSON.stringify(memory))); } catch {}
    const state = {date, week:weekFrom(saved, date)};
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
  function locked(apply) {
    if (!env.navigator.locks?.request) return apply();
    try { return env.navigator.locks.request(DAILY_KEY, apply).catch(() => {}); } catch {}
  }
  function weekly() {
    if (!['local','share'].includes(mode())) return null;
    const now = new Date(Date.now());
    const date = localDay(now);
    return {date, days:load(date, Math.floor(now.getTime()/MS_DAY)).week};
  }
  // Review outcomes only update this browser. Never call record() or send().
  function noteReview(skill, outcome, renderedDate) {
    const active = generation;
    if (!validSkill(skill) || !outcomes.includes(outcome) || !['local','share'].includes(mode())) return;
    return locked(() => {
      const now = new Date(Date.now());
      const date = localDay(now);
      if (active !== generation || date !== Date.parse(renderedDate)/MS_DAY || !['local','share'].includes(mode())) return;
      const state = load(date, Math.floor(now.getTime()/MS_DAY));
      const row = state.week[date] ??= {};
      if (row.outcome) return;
      Object.assign(row, {skill, outcome});
      save(state);
    });
  }
  function clearReviews() {
    const active = generation;
    return locked(() => {
      if (active !== generation) return;
      const now = new Date(Date.now());
      const state = load(localDay(now), Math.floor(now.getTime()/MS_DAY));
      if (!Object.values(state.week).some(row => row.skill)) return;
      for (const row of Object.values(state.week)) {
        delete row.skill;
        delete row.outcome;
      }
      save(state);
    });
  }
  // A retry belongs only to the exact first check that showed a hint.
  // Keep that association in memory. Never store or send the question or choice.
  const retries = new Map();
  function note(game, step, renderedDate, result, attempt) {
    const pos = dailySteps.indexOf(step);
    if (!dailyGames.includes(game) || (pos < 0 && step !== 'retry')) return;
    const now = new Date(Date.now());
    const date = localDay(now), utc = Math.floor(now.getTime()/MS_DAY);
    if (date !== Date.parse(renderedDate)/MS_DAY) return;
    const setting = mode();
    if (setting !== 'local' && setting !== 'share') return;
    const measure = (step === 'check' || step === 'retry') &&
      typeof result === 'boolean' && typeof attempt === 'symbol' && learningEnabled();
    const shared = canShare(), width = layout(), active = generation;
    function apply() {
      if (active !== generation || mode() !== setting) return;
      const state = load(date, utc);
      const prev = state[game];
      if (step === 'retry') {
        if (!measure || retries.get(game) !== attempt || !prev?.shared || prev.step !== 'check') return;
        retries.delete(game);
        if (learningEnabled()) send(prev.width+'/checks/'+game+(result ? '/recovered' : '/missed'));
        return;
      }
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
      if (step === 'finish') (state.week[date] ??= {})[game] = true;
      save(state);
      record(prefix+game+'/'+step, slot.shared);
      if (measure && slot.shared && learningEnabled()) {
        send(slot.width+'/checks/'+game+(result ? '/right' : '/wrong'));
        if (!result) retries.set(game, attempt);
      }
      if (firstToday) record(prefix+'day/played', slot.shared);
      if (cohortCode && canShare()) send(cohortCode);
    }
    return locked(apply);
  }
  function cancelPending() {
    generation++;
    retries.clear();
  }
  function reset(clear) {
    cancelPending();
    if (clear) {
      memory = {};
      write(DAILY_KEY, null);
      return;
    }
    const now = new Date(Date.now());
    const state = load(localDay(now), Math.floor(now.getTime()/MS_DAY));
    delete state.cohort;
    for (const game of dailyGames) if (state[game]) state[game].shared = false;
    if (dailyGames.some(game => state[game]) || Object.keys(state.week).length) save(state);
    else {
      memory = {};
      write(DAILY_KEY, null);
    }
  }
  return {note, reset, cancelPending, weekly, noteReview, clearReviews, cancelRetries: () => retries.clear()};
}
