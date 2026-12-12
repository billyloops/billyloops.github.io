// Ask supporting browsers for media playback only while the visitor wants audio.
// Music and the bounce test can own the session at the same time.
const owners = new Set();
let previous;
export function requestPlayback(owner) {
  if (owners.has(owner)) return;
  try {
    const session = globalThis.navigator?.audioSession;
    if (!session) return;
    if (!owners.size) {
      previous = session.type;
      session.type = 'playback';
    }
    owners.add(owner);
  } catch { /* Web Audio also works without the optional Audio Session API. */ }
}

export function releasePlayback(owner) {
  if (!owners.delete(owner) || owners.size) return;
  try {
    const session = globalThis.navigator?.audioSession;
    if (session?.type === 'playback') session.type = previous || 'auto';
  } catch { /* This browser manages its own session. */ }
}

// A blocked resume can stay pending indefinitely. Require a moving clock, too.
export async function resumePlayback(context, timeoutMs = 2000) {
  let timer;
  const initial = context.currentTime;
  try {
    const started = await Promise.race([
      context.resume().then(() => true),
      new Promise(resolve => { timer = setTimeout(() => resolve(false), timeoutMs); }),
    ]);
    if (!started) return false;
    for (let poll = 0; poll < 8 && context.currentTime === initial; poll++) {
      await new Promise(resolve => setTimeout(resolve, 40));
    }
    return context.state === 'running' && context.currentTime > initial;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
