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
        // Older buckets always represent a start. A view alone never earns a return.
        buckets[d] = {width:item.width, shared:item.shared === true, finished:item.finished === true,
          viewed:item.viewed === true, started:item.started !== false};
      }
    }
    return buckets;
  }
  function save(state) {
    memory = state;
    write(key, Object.keys(state).length ? JSON.stringify(state) : null);
  }
  function cancelPending() { generation++; }
  function reset(clear) {
    cancelPending();
    const state = clear ? {} : load(today());
    for (const item of Object.values(state)) item.shared = false;
    save(state);
  }
  function note(step, started) {
    const day = today(), setting = mode(), current = generation;
    if (!['local','share'].includes(setting) || (step === 'view' && setting !== 'share')) return;
    const apply = () => {
      if (current !== generation || mode() !== setting || today() !== day) return;
      const state = load(day);
      const shared = setting === 'share';
      // A fast tap, keyboard start or deep link can beat IntersectionObserver.
      // Only a visible, opted-in interaction can supply the missing view.
      if (!state[day] && shared && (step === 'view' || step === 'start') &&
          env.document?.visibilityState === 'visible' && !env.document.prerendering) {
        const width = layout();
        state[day] = {width, shared, viewed:true, started:false, finished:false};
        save(state);
        record(width+'/'+prefix+'/view');
      }
      if (step === 'start' && !state[day]?.started) {
        const previous = state[day-1];
        const viewed = shared && state[day]?.shared && state[day].viewed;
        const width = viewed ? state[day].width : layout();
        state[day] = {width, shared, viewed:!!viewed, started:true, finished:false};
        save(state);
        record(width+'/'+prefix+'/'+(viewed ? 'seenstart' : 'start'), shared);
        if (previous?.started) record(previous.width+'/'+prefix+'/return', shared && previous.shared);
      } else if (step === 'finish' && (started === day || started === day-1)) {
        const item = state[started];
        if (!item?.started || item.finished) return;
        item.finished = true;
        save(state);
        const action = started === day ? 'finish' : 'late';
        record(item.width+'/'+prefix+'/'+(item.viewed && item.shared ? 'seen' : '')+action, item.shared);
      }
    };
    try {
      if (env.navigator.locks?.request) env.navigator.locks.request(key, apply).catch(() => {});
      else apply();
    } catch { /* Counter failures must never prevent an answer. */ }
    return day;
  }
  return {note, reset, cancelPending};
}
