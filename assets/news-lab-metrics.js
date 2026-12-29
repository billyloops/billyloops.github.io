// Previews never load the production collector. Share only the site's fixed
// aggregate codes under its existing preference. Never pass any save data.
const ids = ['hub','labmoney','labdetective','labagent']
const env = globalThis.window
function live() {
  try {
    if (env?.location.origin !== 'https://billyloops.com' || env.top !== env || env.navigator.webdriver) return false
    const params = new URLSearchParams(env.location.search)
    return !['preview','mode','print','edition','test'].some(k=>params.has(k))
  } catch { return false }
}
const ready = live() ? import('./engagement.js?v=newslab3')
  .then(({counter,bindPlayStats}) => {
    const stats=counter(env, undefined, {autoVisit:false})
    if (env.document?.querySelector?.('button[data-play-stats=""]')) bindPlayStats(stats,env.document)
    return stats
  }).catch(()=>null) : null

// A replay is also a start. The caller sends both for a new post-win attempt.
// A resume is neither. startDay is the original integer UTC day, never sent.
export async function fire(n, action, startDay) {
  if (!Number.isInteger(n) || !ids[n] || typeof action !== 'string') return
  if (preview()) { logPreview(n, action); return }
  if (!ready || !live()) return
  try {
    const stats = await ready
    if (!stats || !live() || env.document.prerendering) return
    const id = ids[n]
    if (n && (action==='start' || action==='finish')) stats.noteGame(id, action, startDay)
    stats.track('newslab', id, action)
  } catch { /* Measurement must not block navigation or gameplay. */ }
}

export async function watch(n, element) {
  if (!ready || (n!==1 && n!==2 && n!==3) || !element || !live()) return
  try {
    const stats = await ready
    if (stats && live()) stats.watchGame(ids[n], element)
  } catch { /* Leave the card usable with no measurement. */ }
}

// Keep the score out of routine event totals, browser exports and saved stats.
export async function score(n, points) {
  if (n !== 3 || !Number.isInteger(points) || points < 0 || points > 100 || points % 5) return
  if (preview()) { logPreview(n,'scores', points); return }
  if (!ready || !live()) return
  try {
    const stats=await ready
    if (stats && live() && !env.document.prerendering) stats.agentScore(points)
  } catch { /* Play is independent of stats and optional sharing. */ }
}

// Private preview: per-tab fixed counters only. Never enable this on public
// hosts, send test events or replay these values to a production collector.
function preview() {
  try {
    const host=new URL(env.location.origin).hostname
    if (!['localhost','127.0.0.1'].includes(host)) return false
    return env.navigator.globalPrivacyControl!==true &&
      ![env.doNotTrack,env.navigator.doNotTrack].some(v=>/^(1|yes)$/i.test(v)) &&
      env.localStorage.getItem('billyloops.activity.preference.v1')!=='off' && !!env.sessionStorage
  } catch { return false }
}
const previewKey = 'billy.newslab.preview.counts.v3'
const previewFields = ['start','finish','replay','resume','run','retry','scores','card','download','share']
const numeric = n=> Number.isSafeInteger(n) && n>=0 ? n : 0
function previewData(){
  try { return JSON.parse(env.sessionStorage.getItem(previewKey)) || {} } catch { return {} }
}
function logPreview(n,action,points){
  if(!n || !previewFields.includes(action) || (action==='scores' && points===undefined))return
  try {
    const totals=previewData(), row=totals[n]??={}
    row[action]=numeric(row[action])+1
    if (action==='scores') row.total=numeric(row.total)+points
    env.sessionStorage.setItem(previewKey,JSON.stringify(totals))
  } catch { /* Browsers can deny storage. */ }
}
function showPreview() {
  const panel=env?.document?.getElementById?.('news-preview-stats')
  if(!panel)return
  panel.hidden=!preview()
  if(panel.hidden)return
  const totals=previewData(), content=panel.querySelector('div')
  function line(text){
    const p=env.document.createElement('p')
    p.textContent=text
    content.append(p)
  }
  content.replaceChildren()
  for(const n of [1,2,3]){
    const t=totals[n]||{}
    line('0'+n+' · Starts '+numeric(t.start)+' · Wins '+numeric(t.finish)+' · Replays '+numeric(t.replay))
  }
  const t=totals[3]||{}
  line('Agent runs '+numeric(t.run)+' · Retries '+numeric(t.retry)+' · Mean score '+(numeric(t.scores)?Math.round(numeric(t.total)/t.scores)+'/100':'—'))
  line('Only in this tab. Nothing sent to live analytics.')
}
if(preview()){
  showPreview()
  env.addEventListener?.('pageshow',showPreview)
}
