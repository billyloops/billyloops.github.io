import { renderWeek, weekStyle } from './week-view.js?v=week1';
import { missions, labs, stages, channels, bundleTotals, loopholeTotals, comparisonTotals, dailyTotals, arcadeTotals, summarize } from './engagement-schema.js?v=pickstats1';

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
#playStats .stats-head {position:sticky;top:calc(-1 * clamp(15px,4vw,28px));background:#0d182c;z-index:1;margin:calc(-1 * clamp(15px,4vw,28px));margin-bottom:0;padding:12px clamp(15px,4vw,28px);border-bottom:1px solid #283b58}
#playStats button:hover {border-color:#85e8ff}
#playStats .tiles {display:grid;grid-template-columns:repeat(4,1fr);margin:18px 0;gap:7px}
#playStats .tiles div {background:#121f39;border-radius:12px;padding:10px 12px;font-size:12px;color:#c5d5f7}
#playStats strong {display:block;color:#fff;font-size:24px;font-weight:580;line-height:1.35}
#playStats details {border-top:1px solid #263556;padding-block:4px}
#playStats summary::before {content:'+';color:#96deff;margin-right:10px}
#playStats details[open] summary::before {content:'−'}
#playStats p {color:#bdcde7;font-size:13px;margin-block:8px}
#playStats .bar {display:block;position:relative;background:#1a2948;margin:6px 0;height:5px;border-radius:6px}
#playStats .bar i {display:block;height:100%;border-radius:6px;background:linear-gradient(90deg,#4784ff,#54eabb)}
#playStats .right {color:#89f1cf;font-size:13px}
#playStats label {display:flex;gap:7px;align-items:center;min-height:44px;cursor:pointer}
#playStats input {width:19px;height:19px;accent-color:#3567f5}
#playStats .bottom {display:flex;flex-wrap:wrap;gap:8px;margin-top:15px}
#playStats .compare {margin:16px 0 22px;border-block:1px solid #39517d;padding:12px 0}
#playStats .compare h3 {font:680 18px/1.3 Inter,sans-serif;margin:0;color:#fff}
#playStats .compare table {width:100%;table-layout:fixed;border-collapse:collapse;font-variant-numeric:tabular-nums;font-size:14px;line-height:1.35}
#playStats .compare :is(th,td) {padding:7px 4px;text-align:center;overflow-wrap:anywhere}
#playStats .compare tr>:first-child {width:45%;text-align:left;padding-left:0}
#playStats .compare tbody th {font-weight:500}
#playStats .compare tbody tr {border-top:1px solid #29385b}
#playStats .compare thead {color:#98eaff}
#playStats .compare .key-result {background:#17334b;color:#93f6dd}
#playStats .compare .key-result th {padding-left:4px}
#playStats .daily-table tr>:first-child {width:37%}
#playStats .arcade-table tr>:first-child {width:39%}
#playStats .arcade-table thead th:last-child {color:#d3bbff}
#playStats .arcade-table table {margin-top:10px}
#playStats .daily-table td {color:#e0eaff}
#playStats .daily-table .key-result td {color:#94fadd;font-weight:700}
#playStats .daily-table .right {font-weight:600}
#playStats .daily-table th {font-size:13px}
#playStats .daily-table h3 {margin-right:4px}
#playStats .daily-table :is(th,td) {padding-block:9px}
#playStats .daily-table p {margin-block:8px 0}
@media(max-width:530px){#playStats .tiles{grid-template-columns:1fr 1fr}}
`;

function renderDaily(count) {
  const daily = dailyTotals(count);
  const values = [daily.photo, daily.claim, daily];
  const row = (label, key, highlight = false) =>
    `<tr${highlight ? ' class="key-result"' : ''}><th scope="row">${label}</th>${values.map(v =>
      `<td>${v[key] == null ? '—' : v[key] + (key.endsWith('Pct') ? '%' : '')}</td>`).join('')}</tr>`;
  return `<section class="compare daily-table" aria-labelledby="daily-title">
    <div class="line"><h3 id="daily-title">Daily challenges</h3>
    <span class="right">${daily.daysPlayed} ${daily.daysPlayed === 1 ? 'day' : 'days'} played</span></div>
    <table aria-labelledby="daily-title">
      <thead><tr><th scope="col">Activity</th><th scope="col">Photos</th><th scope="col">Claims</th><th scope="col">Total</th></tr></thead>
      <tbody>
        ${row('Viewed','views')}
        ${row('Answered','finishes',true)}
        ${row('Finish rate','completionPct')}
        ${row('Evidence checks','checks')}
      </tbody>
    </table>
    <p>Each game counts once a day when the choices appear. Your first answer reveals the explanation. Try “Before you share” for an evidence check. Practice and retries don’t add to your totals.</p>
    <p>Answer either game to earn a day played. The first finish sets the screen size for that day.</p>
  </section>`;
}

function renderComparison(count) {
  const versions = ['guided','choice'].map(variant => comparisonTotals(count, variant));
  const labels = {
    start: 'Rounds started', finish: 'Flag reached', answer: 'Challenge tried',
    correct: 'First try correct', solve: 'Challenge solved', replay: 'Replay starts',
  };
  const cell = (n, starts) => n > starts ? n+' recorded' : starts ? n+' / '+starts : '—';
  const rows = Object.entries(labels).map(([key,label]) =>
    `<tr${key==='correct'?' class="key-result"':''}><th scope="row">${label}</th>${versions.map(v =>
      `<td>${key==='start'?v.start:cell(v[key],v.start)}</td>`).join('')}</tr>`
  ).join('');
  return `<section class="compare" aria-labelledby="compare-title">
    <h3 id="compare-title">Loophole Bot comparison</h3>
    <p>Guided gives you the fix. Choice lets you pick a rule. Each fraction shows rounds out of all starts, including replays.</p>
    <table aria-labelledby="compare-title">
      <thead><tr><th scope="col">Outcome</th><th scope="col">Guided</th><th scope="col">Choice</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <p>These are your local rounds, including practice. The site comparison uses the first participating round only. First try refers to the final challenge. A replay starts after a solve. Changing screen width can split a round across filters.</p>
  </section>`;
}

function renderArcade(count) {
  const {loophole, prompt} = arcadeTotals(count);
  const rows = [
    ['Starts', loophole.start, prompt.start],
    ['From homepage', loophole.home, prompt.home],
    ['Finishes', loophole.finish, prompt.finish],
    ['Retries', loophole.retry, prompt.retry],
    ['Replay starts', loophole.replay, prompt.replay],
    ['Prompt copies', '—', prompt.copycozy + prompt.copymovie],
  ];
  return `<section class="compare arcade-table" aria-labelledby="arcade-title">
    <h3 id="arcade-title">Featured challenges</h3>
    <table aria-labelledby="arcade-title">
      <thead><tr><th scope="col">Activity</th><th scope="col">Loophole Bot</th><th scope="col">Fix the Prompt</th></tr></thead>
      <tbody>${rows.map(([label, bot, room]) =>
        `<tr${label==='Finishes'?' class="key-result"':''}><th scope="row">${label}</th><td>${bot}</td><td>${room}</td></tr>`).join('')}</tbody>
    </table>
    <p>Prompts copied · Cozy room ${prompt.copycozy} · Movie night ${prompt.copymovie}</p>
    <p>Your first answer starts a round. Solve the last puzzle to finish. A retry is another attempt after a miss. Replays count as new starts.</p>
  </section>`;
}

export function renderStats(days, layout, section) {
  const total = summarize(days, layout);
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
  const bot = loopholeTotals(total);
  const bundle = bundleTotals(total);
  const first = section === 'daily' ? renderDaily(total) + renderComparison(total)
    : renderComparison(total) + renderDaily(total);
  const news = `<section class="compare news-table" aria-label="Play the News">
    <h3>Play the News</h3>
    ${row('Days played',total('news/start'))}
    ${row('Finishes',total('news/finish') + total('news/late'))}
    ${row('Next-day returns',total('news/return'))}
    <p>Answer once to play, twice to finish. Playing again the next UTC day counts as a return. Replays count once per day.</p>
    </section>`;
  return `${first}${news}${renderArcade(total)}<section aria-label="AI Games Bundle">
    <div class="line"><b>AI Games Bundle</b><span class="right">${quantity(bundle.total,'click')}</span></div>
    ${row('From Loophole Bot',bundle.loophole)}
    ${row('From Neural Racing',bundle.racing)}
    <p>Bundle clicks in this browser only. Purchases are recorded by Classful.</p>
    </section>
    <section aria-label="Loophole Bot activity">
    <div class="line"><b>Loophole Bot</b><span class="caps">Game &amp; lesson</span></div>
    <div class="tiles">${figure(bot.plays,'Full game starts')}${figure(bot.tutorialCompletions,'Tutorial finishes')}${figure(bot.downloadRequests,'Download clicks')}${figure(bot.classfulClicks,'Classful clicks')}</div>
    ${row('Tutorial starts',bot.tutorialStarts)}
    ${row('From the featured challenge',total('launch/loophole'))}
    ${row('PDF open clicks',bot.pdfOpens)}
    <details><summary>Where Classful clicks came from</summary>
      ${row('Homepage',bot.sources.home)}${row('Inside the game',bot.sources.game)}${row('Lesson preview',bot.sources.lesson)}
    </details>
    <p>Starts include replays. Clicks don’t confirm a saved file or a purchase.</p>
    </section>
    <b>All activities</b>
    <div class="tiles">${figure(total('visit'),'Visits')}${figure(total('visit/return'),'Return visits')}${figure(total('start'),'Starts')}${figure(total('complete'),'Finishes')}</div>
    <div class="line"><b>Missions</b><span class="caps">Finished / started</span></div>
    <p>Open a mission to see tab views, unfinished exits and sharing.</p>
    ${Object.entries(missions).sort(([a],[b])=>total('start/'+b)-total('start/'+a)).map(([id,name])=>metrics(id,name)).join('')}
    <details><summary>Experiments · ${quantity(total('quick'),'quick open')} · ${quantity(total('lab'),'lab open')}</summary>
    ${Object.entries(labs).map(([id,name])=>row(name,total('quick/'+id)+' quick · '+total('lab/'+id)+' full')).join('')}</details>`;
}

export function openStats(counter, section, dailyContext) {
  if (document.getElementById('playStats')) return;
  const el = document.createElement('dialog');
  el.id = 'playStats';
  el.setAttribute('aria-labelledby', 'playStatsTitle');
  el.innerHTML = `<style>${style}${weekStyle}</style>
    <div class="line stats-head"><div><span class="caps">This browser</span><h2 id="playStatsTitle">My play stats</h2></div>
    <button autofocus data-close>Close</button></div>
    <div data-week></div>
    <div class="caps">Last 30 days · UTC</div>
    <p>A visit starts after 30 minutes away. Return visits count this browser coming back within 30 days.</p>
    <div class="line"><span>Screen width</span><select aria-label="Screen width"><option value="all">All sizes</option>
    <option value="compact">Up to 760 px</option><option value="wide">Above 760 px</option></select></div>
    <div data-featured></div>
    <div data-controls></div>
    <div data-body></div>
    <div class="bottom"><button data-export>Export JSON</button><button data-clear>Clear stats</button></div>
    <p role="status"></p>`;
  const get = selector => el.querySelector(selector);
  const status = text => {get('[role=status]').textContent = text;};
  function refresh() {
    const {days, setting, collector, temporary} = counter.snapshot();
    if (section === 'daily') {
      const context = dailyContext?.() || {};
      get('[data-week]').innerHTML = renderWeek(counter.weekly(), context);
      const link = get('[data-week] a');
      if (link) link.onclick = () => el.close();
      const jump = get('[data-follow]');
      if (jump) jump.onclick = () => {
        el.close();
        context.followUp();
      };
    }
    get('[data-body]').innerHTML = renderStats(days, get('select').value, section);
    if (section === 'daily') get('[data-featured]').replaceChildren(get('[data-body] .daily-table'));
    if (section === 'news') get('[data-featured]').replaceChildren(get('[data-body] .news-table'));
    if (section === 'arcade') get('[data-featured]').replaceChildren(get('[data-body] .arcade-table'));
    const opt = setting==='local' || setting==='share';
    const controls = get('[data-controls]');
    controls.innerHTML = setting==='blocked' ? '<p>Stats paused by your browser privacy settings.</p>' :
      `<label><input type="checkbox" data-local ${opt?'checked':''}>Count my plays and lesson actions here</label>
      <p>${temporary?'Session only. Browser storage is unavailable.':'This browser saves totals, the last active minute, daily progress and your Loophole Bot version and start day for up to 30 days.'}
      Weekly follow-up skills and results stay here for seven days. No drawings, prompts, point scores or player IDs.</p>` +
      (collector && opt && !temporary ?
        `<label><input type="checkbox" data-out ${setting==='share'?'checked':''}>Contribute future actions to site totals</label>
        <p>Sharing applies across Billy Loops. It sends the activity, action and screen width group to <span></span>. This includes featured game starts from the homepage, retries, finishes, replays and which prompt was copied. Your choices and prompt text stay here. This browser remembers the first finish date to report a return on another day within a week. Games share daily views of play controls or launch cards, starts, finishes and next-day returns per game. This includes the current Weekly Challenge. Echo Tide counts active rescue missions. Arena votes and Agent Lab settings stay on this device. Each game remembers today and yesterday on this browser to count returns. Earlier actions stay here.</p>
        <p>For family picks, we count when a recommendation appears, when it’s clicked and whether the suggested game starts and finishes. This tab remembers the selected card for up to 30 minutes. No player ID or tracking code is added to links.</p>
        ${setting==='share' && counter.learningEnabled ? `<label><input type="checkbox" data-learning ${counter.learningEnabled()?'checked':''}>Also share evidence results and classroom resource clicks</label>
        <p>Optional. Counts correct and missed first checks and retries, plus clicks to open or print classroom materials. Only the activity category, outcome and screen width group are sent. No answer text, student names or follow-up results.</p>` : ''}
        <details><summary>How site totals work</summary><p>A return sends the number of UTC days since that first finish. Loophole Bot sends the coaching version, start, flag, first try right or wrong, eventual solve and replay for your first round. No answer text is sent. Cloudflare receives your IP address as part of the request. Billy Loops keeps daily totals for 30 days. Turning sharing off stops future contributions.</p></details>` :
        '<p>These stats stay on this device.</p>');
    if (get('[data-out]')) controls.querySelector('span').textContent = new URL(collector).hostname;
    get('[data-export]').disabled = !Object.keys(days).length && !Object.keys(counter.weekly()?.days || {}).length;
    get('[data-clear]').textContent = 'Clear stats';
  }
  get('[data-controls]').onchange = ({target}) => {
    if (target.hasAttribute('data-learning')) {
      counter.setLearning(target.checked);
      refresh();
      get('[data-learning]')?.focus();
      status('Preference updated.');
      return;
    }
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
      status('Clear local counts only? Your streak and notebook saves will stay.');
      return;
    }
    counter.clear();
    refresh();
    status('Local stats cleared.');
  };
  get('[data-export]').onclick = () => {
    const data = {scope:'this browser', days:counter.snapshot().days, week:counter.weekly()};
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
