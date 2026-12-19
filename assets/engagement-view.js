import { missions, labs, stages, channels, lessonTotals, summarize } from './engagement-schema.js?v=counts2';

const style = `
#playStats {color:#f0f5ff;background:radial-gradient(ellipse at 85% 0%,#162857,transparent 42%),#0a101e;
  width:min(680px,96vw);max-width:96vw;max-height:92dvh;overscroll-behavior:contain;overflow:auto;
  border:1px solid #344a70;border-radius:22px;padding:clamp(15px,4vw,28px);font:14px/1.5 Inter,sans-serif}
#playStats::backdrop {background:#020712d9;backdrop-filter:blur(7px)}
#playStats h2,#playStats p {margin:0}
#playStats h2 {font-size:clamp(24px,4vw,32px);letter-spacing:-.045em}
#playStats .caps {letter-spacing:.1em;text-transform:uppercase;color:#82e4ff;font:11px 'JetBrains Mono',monospace}
#playStats .line {display:flex;flex-wrap:wrap;align-items:center;gap:8px;justify-content:space-between}
#playStats :is(button,select,summary) {cursor:pointer;min-height:42px;display:flex;align-items:center;font:500 14px Inter,sans-serif}
#playStats :is(button,select) {color:#f0f5ff;border-radius:12px;background:#17243f;border:1px solid #415575;padding:6px 11px}
#playStats button:hover {border-color:#85e8ff}
#playStats .tiles {display:grid;grid-template-columns:repeat(4,1fr);margin:18px 0;gap:7px}
#playStats .tiles div {overflow-wrap:anywhere;background:#121f39;border-radius:12px;padding:10px 12px;font-size:12px;color:#c5d5f7}
#playStats strong {display:block;color:#fff;font-size:24px;font-weight:580;line-height:1.35}
#playStats .lesson-counts {margin:0 0 20px;border-block:1px solid #344766;padding:14px 0 5px}
#playStats .lesson-counts .line {padding:3px 0;gap:4px}
#playStats .lesson-counts .right {font:600 15px Inter,sans-serif;font-variant-numeric:tabular-nums}
#playStats .lesson-counts b {display:block;margin-bottom:6px;color:#a8ceff}
#playStats details {border-top:1px solid #263556;padding-block:4px}
#playStats summary::before {content:'+';color:#96deff;margin-right:10px}
#playStats details[open] summary::before {content:'−'}
#playStats p {color:#bdcde7;font-size:13px;margin-block:8px}
#playStats #contributionInfo {overflow-wrap:anywhere}
#playStats .bar {display:block;position:relative;background:#1a2948;margin:6px 0;height:5px;border-radius:6px}
#playStats .bar i {display:block;height:100%;border-radius:6px;background:linear-gradient(90deg,#4784ff,#54eabb)}
#playStats .right {color:#89f1cf;font-size:13px}
#playStats label {display:flex;gap:7px;align-items:center;min-height:44px;cursor:pointer}
#playStats input {width:19px;height:19px;accent-color:#3567f5}
#playStats .bottom {display:flex;flex-wrap:wrap;gap:8px;margin-top:15px}
@media(max-width:530px){#playStats .tiles{grid-template-columns:1fr 1fr}}
`;

export function renderStats(days, layout) {
  const total = summarize(days, layout);
  const lesson = lessonTotals(total);
  const quantity = (n, label) => n+' '+label+(n===1?'':'s');
  const figure = (n,label) => `<div><strong>${n}</strong>${label}</div>`;
  const row = (label, value) => `<div class="line"><span>${label}</span><span class="right">${value}</span></div>`;
  const metrics = (id, name) => {
    const n = total('start/'+id), done = total('complete/'+id);
    const pct = n && done<=n ? Math.round(done*100/n) : null;
    return `<details><summary><span style="flex:1">${name}</span><span class="right">${done} / ${n}${pct===null?'':' · '+pct+'%'}</span></summary>
      <span class="bar"><i style="width:${pct||0}%"></i></span>
      ${stages.map(s=>row(s[0].toUpperCase()+s.slice(1),quantity(total('step/'+id+'/'+s),'view')+' · '+quantity(total('exit/'+id+'/'+s),'exit'))).join('')}
      <p>${channels.map((c,i)=>['Links','Copied challenges','Downloads','Share actions'][i]+' '+total('share/'+id+'/'+c)).join(' · ')}</p></details>`;
  };
  return `<div class="tiles">${figure(lesson.visits,"Visits")}${figure(lesson.homepageViews,"Homepage views")}${figure(lesson.launches,"Game launches")}${figure(lesson.classfulClicks,"Classful clicks")}</div>
    <section class="lesson-counts" aria-label="Loophole Bot with Lumi">
      <b>Loophole Bot with Lumi</b>
      ${row("Loophole Bot launches",lesson.loopholeLaunches)}
      ${row("Loophole Bot completions",lesson.loopholeCompletions)}
      ${row("Classroom button clicks",lesson.lessonJumps)}
      ${row("Classful from lesson card",lesson.fromHomepage)}
      ${row("Classful from game",lesson.fromGame)}
      <p>Classful clicks count link activations. Only Classful can confirm a purchase.</p>
    </section>
    <div class="line"><b>Missions</b><span class="caps">Finished / started</span></div>
    <p>Launches count games that loaded. Starts include restarts. Open a mission for details.</p>
    ${Object.entries(missions).sort(([a],[b])=>total('start/'+b)-total('start/'+a)).map(([id,name])=>metrics(id,name)).join('')}
    <details><summary>Visit and play totals</summary>
    ${row("Return visits",total("visit/return"))}${row("Game Night views",lesson.gameNightViews)}
    ${row("Starts",total("start"))}${row("Finishes",total("complete"))}</details>
    <details><summary>Experiments · ${quantity(total('quick'),'quick open')} · ${quantity(total('lab'),'lab open')}</summary>
    ${Object.entries(labs).map(([id,name])=>row(name,total('quick/'+id)+' quick · '+total('lab/'+id)+' full')).join('')}</details>`;
}

export function openStats(counter) {
  if (document.getElementById('playStats')) return;
  const el = document.createElement('dialog');
  el.id = 'playStats';
  el.setAttribute('aria-labelledby', 'playStatsTitle');
  el.innerHTML = `<style>${style}</style>
    <div class="line"><div><span class="caps">This browser · 30 days</span><h2 id="playStatsTitle">My play stats</h2></div>
    <button autofocus data-close>Close</button></div>
    <p>Counts are for this browser only. A new visit starts after 30 minutes away. Reloading adds a view.</p>
    <div class="line"><span>Screen width</span><select aria-label="Screen width"><option value="all">All sizes</option>
    <option value="compact">Up to 760 px</option><option value="wide">Above 760 px</option></select></div>
    <div data-body></div>
    <div data-controls></div>
    <div class="bottom"><button data-export>Export JSON</button><button data-clear>Clear stats</button></div>
    <p role="status"></p>`;
  const get = selector => el.querySelector(selector);
  const status = text => {get('[role=status]').textContent = text;};
  function refresh() {
    const {days, setting, collector, temporary} = counter.snapshot();
    get('[data-body]').innerHTML = renderStats(days, get('select').value);
    const opt = setting==='local' || setting==='share';
    const controls = get('[data-controls]');
    controls.innerHTML = setting==='blocked' ? '<p>Stats paused by your browser privacy settings.</p>' :
      `<label><input type="checkbox" data-local ${opt?'checked':''}>Count my activity here</label>
      <p>${temporary?'Session only. Browser storage is unavailable.':'This browser saves daily totals, the last active minute, your choice and whether the visit was shared.'}
      Includes page views, games and lesson clicks. No drawings, prompts, scores or player IDs.</p>` +
      (collector && opt && !temporary ?
        `<label><input type="checkbox" data-out aria-describedby="contributionInfo" ${setting==='share'?'checked':''}>Grown-ups can share future counts with Billy Loops</label>
        <p id="contributionInfo">Optional. Games work either way. From the next action, we send the action type, game or button, tab or share method and screen width group to <span></span>. Cloudflare processes your IP address to receive the request. We store only daily counts for 30 UTC dates. Cloudflare recovery copies can last 7 more days. Uncheck to stop. Earlier local activity stays here.</p>` :
        '<p>These stats stay on this device.</p>');
    if (get('[data-out]')) controls.querySelector('span').textContent = new URL(collector).hostname;
    get('[data-export]').disabled = !Object.keys(days).length;
    get('[data-clear]').textContent = 'Clear stats';
  }
  get('[data-controls]').onchange = ({target}) => {
    const local = target.hasAttribute('data-local');
    counter.setMode(local ? (target.checked?'local':'off') : (target.checked?'share':'local'));
    refresh();
    get(local?'[data-local]':'[data-out]')?.focus();
    status('Preference updated.');
  };
  get('select').onchange = refresh;
  get('[data-close]').onclick = () => el.close();
  get('[data-clear]').onclick = e => {
    if (e.currentTarget.textContent==='Clear stats') {
      e.currentTarget.textContent = 'Confirm clear';
      status('Clear local counts only? Your saved results will stay in My notebook.');
      return;
    }
    counter.clear();
    refresh();
    status('Local stats cleared.');
  };
  get('[data-export]').onclick = () => {
    const data = {scope:'this browser', days:counter.snapshot().days};
    const file = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)], {type:'application/json'}));
    const link = document.createElement('a');
    link.href = file;
    link.download = 'billyloops-local-stats.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(file), 5000);
    status('Export includes all screen widths.');
  };
  el.onclose = () => el.remove();
  refresh();
  document.body.append(el);
  el.showModal();
}
