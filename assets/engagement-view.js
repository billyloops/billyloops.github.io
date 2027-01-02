import { renderWeek, weekStyle } from './week-view.js?v=week1';
import { games, missions, labs, stages, channels, bundleTotals, loopholeTotals, comparisonTotals, dailyTotals, arcadeTotals, summarize } from './engagement-schema.js?v=newslab3';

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
#playStats {box-sizing:border-box;position:fixed;inset:0;margin:auto;height:fit-content;max-height:92vh;max-height:92dvh;letter-spacing:normal;text-align:left;user-select:text;touch-action:pan-y}
#playStats :is(h2,h3,p,select,button,span,label,summary,details,section) {text-transform:none}
#playStats .stats-head {z-index:2}
#playStats .stats-head h2 {font-size:clamp(19px,4.5vw,26px);line-height:1.25}
#playStats .privacy-card {background:#101f38;border:1px solid #314b72;margin:13px 0 20px;padding:clamp(13px,2.8vw,20px);border-radius:16px}
#playStats .privacy-card > .line {font-size:16px;margin-bottom:9px}
#playStats [data-sharing] {border:1px solid #415575;color:#dce7ff;background:#172943;padding:4px 11px;border-radius:25px;font-size:12px;font-weight:650}
#playStats [data-sharing="on"] {color:#94ffe0;border-color:#327567;background:#103331}
#playStats [data-host] {overflow-wrap:anywhere}
#playStats .privacy-card label {font-size:15px;font-weight:650;line-height:1.3;gap:11px;cursor:pointer;border-top:1px solid #304565;padding-top:8px;margin-top:10px}
#playStats .privacy-card label + p {margin-top:2px}
#playStats .privacy-card input {flex:0 0 20px;display:block;position:static;opacity:1;appearance:auto;width:20px;height:20px;padding:0;margin:0;cursor:pointer}
#playStats .privacy-card details {border:0;color:#89edff}
#playStats .privacy-card summary {min-height:38px}
#playStats .page-choice {border-top:1px solid #304565;padding-top:13px;margin:14px 0 0}
#playStats .page-choice a {color:#89edff;display:inline-block;font-size:13px;text-decoration:underline;text-underline-offset:3px}
#playStats .game-days :is(th,td) {padding:7px 2px;font-size:13px}
#playStats .game-days tr>:first-child {width:37%}
#playStats .game-days tr>:nth-child(3) {width:22%}
#playStats :focus-visible {outline:3px solid #77e6f6;outline-offset:3px}
#playStats [data-close] {min-height:42px;min-width:62px;width:auto}
@media(max-width:420px){#playStats .game-days :is(th,td){font-size:11px}#playStats .stats-head{flex-wrap:nowrap}}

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

// Reuse the same choices across every game. Local saving, play sharing and
// optional learning and score results are separate preferences. A browser signal takes priority.
export function privacyOptions({setting, collector, temporary}, learning = false, scores = false) {
  const saving = setting === 'share' || setting === 'local';
  const sharing = setting === 'share';
  const canShare = saving && collector && !temporary;
  const reason = setting === 'blocked' ? 'Your browser’s privacy settings have paused play stats. You can still play every game.'
    : temporary ? 'Browser storage is unavailable. Only this session can keep stats.'
    : !collector ? 'This version keeps play stats on this device.'
    : !saving ? 'Saving is off. Turn on local stats to make sharing available.' : '';
  const pitch = canShare ?
    `<label><input type="checkbox" data-out ${sharing ? 'checked' : ''}>Share future play activity</label>
    <p>Optional across Billy Loops. Help us improve the games by sharing counts of visits, game views, starts, finishes and returns. Play either way. Earlier activity stays on this device.</p>
    <details><summary>What gets shared?</summary>
      <p>Your first shared activity starts a visit. Come back after 30 minutes away and we count a return visit. Visit times stay on this browser.</p>
      <p>We send an activity, an action and a screen size group to <span data-host></span>. Counts include views of game controls and launch cards, featured starts, retries, replays, next-day returns and which sample prompt was copied. AI News Lab counts episode opens, resumes, simulation runs, stops, revisions and badge actions. Your prompt text, votes and Agent Lab settings stay here.</p>
      <p>Your browser keeps today and yesterday’s game activity for daily counts. For daily challenges it can also share the number of days since your first finish within a week. Loophole Bot includes the coaching version and progress through the first round.</p>
      <p>For family picks, we count when a recommendation appears, when it’s clicked and whether the suggested game starts and finishes. This tab remembers the selected card for up to 30 minutes. No player ID or tracking code is added to links.</p>
      <p>Cloudflare processes network details including your IP address. Billy Loops keeps daily totals for 30 days. Switching off sharing stops future contributions.</p>
    </details>` : `<p>${reason}</p>`;
  const extra = sharing && canShare ?
    `<label><input type="checkbox" data-learning ${learning ? 'checked' : ''}>Also share learning counts</label>
    <p>Optional. Counts correct and missed evidence checks, retries and clicks to open or print classroom resources. Answers, names and follow-up results stay private.</p>
    <label><input type="checkbox" data-agent-scores ${scores ? 'checked' : ''}>Also share future Agent Safety Scores</label>
    <p>Optional. Counts final scores from AI Agent Gone Rogue by screen width group, including retries. Your nickname, budget, choices and scorecard stay here.</p>` : '';
  const local = setting === 'blocked' ? '' :
    `<label><input type="checkbox" data-local ${saving ? 'checked' : ''}>Save play stats on this browser</label>
    <p>${temporary ? 'Session only.' : 'Keep activity totals, visit timing, daily progress and your Loophole Bot version and start day here for up to 30 days. Weekly follow-up results stay here for seven days.'}</p>`;
  return `<section class="privacy-card" aria-label="Play preferences">
    <div class="line"><b>Game activity</b><span data-sharing="${sharing ? 'on' : 'off'}">Sharing ${sharing ? 'on' : 'off'}</span></div>
    ${pitch}${extra}${local}
    <p class="page-choice">Page views have a separate setting. <a href="/page-privacy/" target="_blank" rel="noopener noreferrer" aria-label="Page privacy (opens in a new tab)">Page privacy</a></p>
  </section>`;
}

function renderGameDays(total) {
  const rows = Object.entries(games).map(([id,title]) => {
    const prefix = id === 'news' ? 'news/' : 'games/'+id+'/';
    const plays = total(prefix+'start');
    const finishes = total(prefix+'finish') + total(prefix+'late');
    const returns = total(prefix+'return');
    if (!plays && !finishes && !returns) return '';
    return `<tr><th scope="row">${title}</th><td>${plays}</td><td>${finishes}</td><td>${returns}</td></tr>`;
  }).join('');
  if (!rows) return '<p>No game days saved for this screen size yet. Most games only record days played when sharing is on.</p>';
  return `<section class="compare game-days" aria-label="Game days">
    <h3>Game days</h3>
    <table aria-label="Games recorded in this browser">
      <thead><tr><th scope="col">Game</th><th scope="col">Played</th><th scope="col">Finished</th><th scope="col">Back next day</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <p>Each game counts once per UTC day. Most of these totals only cover days when sharing was on. A next-day return means playing the same game again the following day.</p>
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
    <div class="line stats-head"><div><span class="caps">This browser</span><h2 id="playStatsTitle">Play stats &amp; privacy</h2></div>
    <button autofocus data-close>Close</button></div>
    <div data-week></div>
    <div data-controls></div>
    <div class="line"><b>My play stats</b><span class="caps">Last 30 days · UTC</span></div>
    <p>A visit starts after 30 minutes away. Return visits count this browser coming back within 30 days.</p>
    <div class="line"><span>Screen width</span><select aria-label="Screen width"><option value="all">All sizes</option>
    <option value="compact">Up to 760 px</option><option value="wide">Above 760 px</option></select></div>
    <div data-featured></div>
    <div data-games></div>
    <details data-history><summary>More activity stats</summary><div data-body></div></details>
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
    get('[data-games]').innerHTML = renderGameDays(summarize(days, get('select').value));
    get('[data-body]').innerHTML = renderStats(days, get('select').value, section);
    if (section === 'daily') get('[data-featured]').replaceChildren(get('[data-body] .daily-table'));
    if (section === 'news') get('[data-featured]').replaceChildren(get('[data-body] .news-table'));
    if (section === 'arcade') get('[data-featured]').replaceChildren(get('[data-body] .arcade-table'));
    const controls = get('[data-controls]');
    controls.innerHTML = privacyOptions({setting, collector, temporary}, counter.learningEnabled?.(), counter.scoresEnabled?.());
    if (get('[data-host]')) get('[data-host]').textContent = new URL(collector).hostname;
    get('[data-export]').disabled = !Object.keys(days).length && !Object.keys(counter.weekly()?.days || {}).length;
    get('[data-clear]').textContent = 'Clear stats';
  }
  get('[data-controls]').onchange = ({target}) => {
    if (target.hasAttribute('data-agent-scores')) {
      counter.setScores(target.checked);
      refresh();
      get('[data-agent-scores]')?.focus();
      status('Preference updated.');
      return;
    }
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
  // Prevent global game shortcuts from treating keyboard navigation as play.
  el.addEventListener('keydown', event => event.stopPropagation());
  const sync = event => {
    if (event.key && !['billyloops.activity.preference.v1','billyloops.learning.preference.v1','billyloops.agent.score.preference.v1'].includes(event.key)) return;
    const focus = document.activeElement;
    const attr = ['data-out','data-local','data-learning','data-agent-scores'].find(key => focus?.hasAttribute(key));
    refresh();
    if (attr) (get('['+attr+']') || get('[data-close]')).focus();
  };
  window.addEventListener('storage', sync);
  el.onclose = () => {
    window.removeEventListener('storage', sync);
    el.remove();
  };
  refresh();
  document.body.append(el);
  el.showModal();
}
