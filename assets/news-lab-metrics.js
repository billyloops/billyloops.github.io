// Previews never load the production collector. Share only the site's fixed
// aggregate codes under its existing preference. Never pass any save data.
const ids = ['hub','labmoney','labdetective']
const env = globalThis.window
function live() {
  try {
    if (env?.location.origin !== 'https://billyloops.com' || env.top !== env || env.navigator.webdriver) return false
    const params = new URLSearchParams(env.location.search)
    return !['preview','mode','print','edition','test'].some(k=>params.has(k))
  } catch { return false }
}
const ready = live() ? import('./engagement.js?v=newslab1')
  .then(({counter,bindPlayStats}) => {
    const stats=counter(env, undefined, {autoVisit:false})
    if (env.document?.querySelector?.('button[data-play-stats=""]')) bindPlayStats(stats,env.document)
    return stats
  }).catch(()=>null) : null

// A replay is also a start. The caller sends both for a new post-win attempt.
// A resume is neither. startDay is the original integer UTC day, never sent.
export async function fire(n, action, startDay) {
  if (!ready || !Number.isInteger(n) || !ids[n] || typeof action !== 'string' || !live()) return
  try {
    const stats = await ready
    if (!stats || !live() || env.document.prerendering) return
    const id = ids[n]
    if (n && (action==='start' || action==='finish')) stats.noteGame(id, action, startDay)
    stats.track('newslab', id, action)
  } catch { /* Measurement must not block navigation or gameplay. */ }
}

export async function watch(n, element) {
  if (!ready || (n!==1 && n!==2) || !element || !live()) return
  try {
    const stats = await ready
    if (stats && live()) stats.watchGame(ids[n], element)
  } catch { /* Leave the card usable with no measurement. */ }
}
