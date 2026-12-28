// One start and finish per UTC day. Only these two buckets are needed for returns.
const today = () => Math.floor(Date.now() / 86400000);

export function newsTracker(env, {read, write, mode, layout, record}, prefix = 'news') {
  const key = 'billyloops.'+prefix.replace('/', '.')+'.stats.v1';
  let memory = {}, generation = 0;
  function load(day) {
    let raw;
    try { raw = JSON.parse(read(key, JSON.stringify(memory))); } catch {}
    const buckets = {};
    for (const d of [day-1, day]) {
      const item = raw?.[d];
      if (['compact','wide'].includes(item?.width)) {
        buckets[d] = {width:item.width, shared:item.shared === true, finished:item.finished === true};
      }
    }
    return buckets;
  }
  function save(state) {
    memory = state;
    write(key, Object.keys(state).length ? JSON.stringify(state) : null);
  }
  function reset(clear) {
    generation++;
    const state = clear ? {} : load(today());
    for (const item of Object.values(state)) item.shared = false;
    save(state);
  }
  function note(step, started) {
    const day = today(), setting = mode(), current = generation;
    if (!['local','share'].includes(setting)) return;
    const apply = () => {
      if (current !== generation || mode() !== setting || today() !== day) return;
      const state = load(day);
      if (step === 'start' && !state[day]) {
        const previous = state[day-1];
        const width = layout(), shared = setting === 'share';
        state[day] = {width, shared, finished:false};
        save(state);
        record(width+'/'+prefix+'/start', shared);
        if (previous) record(previous.width+'/'+prefix+'/return', shared && previous.shared);
      } else if (step === 'finish' && (started === day || started === day-1)) {
        const item = state[started];
        if (!item || item.finished) return;
        item.finished = true;
        save(state);
        record(item.width+'/'+prefix+'/'+(started === day ? 'finish' : 'late'), item.shared);
      }
    };
    try {
      if (env.navigator.locks?.request) env.navigator.locks.request(key, apply).catch(() => {});
      else apply();
    } catch { /* Counter failures must never prevent an answer. */ }
    return day;
  }
  return {note, reset};
}
