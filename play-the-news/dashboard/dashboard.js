import {renderLaunch} from './launch-view.js?v=mount1';
import {renderPicks} from './picks.js';
import {summary} from './metrics.js';
import {checkPublishedGames} from '../../assets/game-coverage.js?v=routes1';
import {games, labs, series, compare, validGames, gamesCSV, gameFlow} from './games.js?v=newslab3';
import {labTotals,validInsights,widths,formats,unfinished,screenComparison,clicks,materials,recentReturns,funnel,rankGuides} from './insights.js?v=newslab3';

const endpoint = 'https://billyloops-counts.billy-loops.workers.dev/games-report';
const by = id => document.getElementById(id);
const number = n => n == null ? '—' : n.toLocaleString('en-US');
const pct = n => n === null ? '—' : n + '%';
const short = day => new Date(day).toLocaleDateString('en-US', {timeZone:'UTC', month:'short', day:'numeric'});
const node = (tag, text) => {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
};
let report, key, request, timer, expires = 0;
const limit = () => Number(by('period').value);
const width = () => by('width').value;
const period = () => widths(report.days.slice(0,limit()),width());
const openLabel = (plays,finishes) => {
  const {open, rate} = unfinished(plays,finishes);
  return open === null ? '—' : number(open)+(rate === null ? '' : ' · '+pct(rate));
};
const selection = () => series(period(), by('game').value);
for (const [id,name] of Object.entries(games)) by('game').add(new Option(name,id));
function chooseGame(id) {
  by('game').value = id;
  render();
  by('heading').focus({preventScroll:true});
  window.scrollTo(0,0);
}

function eventTotal(days, id) {
  return number(days.reduce((n,d)=>n+(d.events[id] ?? 0),0));
}
function comparison(days, all) {
  by('comparison').hidden = by('labs').hidden = !all;
  by('ranking').replaceChildren();
  by('labRows').replaceChildren();
  by('external').textContent = '';
  if (!all) return;
  const sum = id => eventTotal(days,id);
  const column = {views:1, startRate:2, plays:3, finishes:4, completion:5, returns:7, retention:8}[by('order').value];
  const headers = by('comparison').querySelectorAll('th');
  for (const th of headers) th.removeAttribute('aria-sort');
  headers[column].setAttribute('aria-sort','descending');
  for (const g of compare(days, by('order').value)) {
    const row = node('tr',''), cell = node('td','');
    const link = node('button',games[g.id]);
    link.onclick = () => chooseGame(g.id);
    cell.append(link);
    if (Object.hasOwn(days[0].events,g.id)) {
      const views = ['photo','claim'].includes(g.id);
      cell.append(node('small',sum(g.id)+(views ? ' daily views' : ' starts incl. repeats')));
    }
    row.append(cell);
    const returns = g.eligible ? number(g.returns)+' / '+number(g.eligible) :
      (g.plays ? 'Pending' : '—');
    for (const value of [number(g.views),pct(g.startRate),number(g.plays),number(g.finishes),pct(g.completion),openLabel(g.plays,g.finishes),returns,pct(g.retention)]) {
      row.append(node('td',value));
    }
    by('ranking').append(row);
  }
  if (days.some(d=>d.events.echo > 0)) {
    by('external').textContent = 'Earlier Echo Tide version · '+sum('echo')+
      ' external launch clicks. These are excluded from rescue game totals.';
  }
  for (const [id,name] of Object.entries(labs)) {
    const row = node('tr','');
    row.append(node('td',name),node('td',sum(id)),node('td',sum(id+'Quick')));
    by('labRows').append(row);
  }
}

function chart(days) {
  const target = by('chart');
  target.replaceChildren();
  const peak = Math.max(...days.flatMap(d => [d.players,d.finishes,d.next_day_returns ?? 0]));
  if (!peak) {
    const empty = node('div','');
    empty.className = 'empty';
    empty.append(node('strong','No shared plays yet'),
      node('p','Activity will appear here when someone who has opted in plays.'));
    target.append(empty);
    return;
  }
  const w = Math.max(240, target.clientWidth), h = 190;
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 '+w+' '+(h+40));
  const add = (tag, attrs, text) => {
    const el = document.createElementNS(svg.namespaceURI,tag);
    for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
    if (text !== undefined) el.textContent = text;
    svg.append(el);
  };
  const ticks = Math.min(4,peak), top = Math.ceil(peak/ticks)*ticks;
  const left = 12 + number(top).length*8;
  const slot = (w-left)/days.length, bar = Math.min(24,slot/4);
  for (let i=0; i<=ticks; i++) {
    const y = 10+h*(1-i/ticks);
    add('line',{x1:left,x2:w,y1:y,y2:y});
    add('text',{x:left-9,y:y+4,'text-anchor':'end'},number(top*i/ticks));
  }
  const labels = Math.max(2,Math.floor((w-left)/84));
  const every = Math.ceil(days.length/labels);
  days.slice().reverse().forEach((d,i)=>{
    const x = left+slot*(i+.5);
    [d.players,d.finishes,d.next_day_returns].forEach((count,j)=>{
      if (!count) return;
      const height = Math.max(1,h*count/top);
      add('rect',{x:x+(j-1)*bar*1.13-bar/2,y:h+10-height,width:bar,height,
        rx:Math.min(3,bar/3),fill:['var(--blue)','var(--green)','var(--purple)'][j]});
    });
    if ((days.length-1-i)%every === 0) {
      add('text',{x:Math.min(w-23,Math.max(left+20,x)),y:h+32,'text-anchor':'middle'},short(d.day));
    }
  });
  target.append(svg);
}

function insights(game) {
  const root = by('insights');
  by('additional').replaceChildren();
  root.replaceChildren();
  by('jump').hidden = game !== 'all' || by('width').disabled;
  if (by('width').disabled) {
    root.append(node('p','Detailed metrics are temporarily unavailable. Showing all screens.'));
    return;
  }
  const rows = period();
  function panel(id, heading, description) {
    const section = node('section','');
    section.className = 'panel';
    section.id = id;
    section.append(node('h2',heading),node('p',description));
    root.append(section);
    return section;
  }
  function metric(box, label, value, detail) {
    const item = node('div','');
    item.append(node('span',label),node('strong',value),node('small',detail));
    box.append(item);
  }
  const screens = panel('screens','Completion by screen size','Both widths for the selected game and dates. Compact means 760px or less.');
  const bars = node('div','');
  bars.className = 'split';
  for (const group of screenComparison(report.days.slice(0,limit()), game)) {
    const item = node('div','');
    const label = node('div','');
    label.className = 'line';
    label.append(node('strong',formats[group.width]),node('b',pct(group.completion)));
    item.append(label);
    if (group.completion !== null) {
      const bar = node('progress','');
      bar.max = 100;
      bar.value = group.completion;
      bar.setAttribute('aria-label',formats[group.width]+' completion');
      item.append(bar);
    }
    item.append(node('small',number(group.finishes)+' finishes / '+number(group.plays)+' player-days'));
    bars.append(item);
  }
  screens.append(bars);
  if (['all','labmoney','labdetective','labagent'].includes(game)) {
    const lab = panel('newsLab','AI News Lab','Opted-in episode actions, including repeat attempts. A replay also counts as a start. Wins can occur after the start date.');
    for (const id of (game==='all'?['labmoney','labdetective','labagent']:[game])) {
      const totals=labTotals(rows,id);
      lab.append(node('h3',games[id].split(' · ').at(-1)));
      if(!totals){lab.append(node('p','No coverage for this selection.'));continue;}
      const group=node('div','');
      group.className='figures';
      metric(group,'Starts',number(totals.start),number(totals.home)+' homepage taps');
      metric(group,'Wins',number(totals.finish),number(totals.download)+' save requests');
      metric(group,'Replays',number(totals.replay),number(totals.resume)+' resumes');
      lab.append(group);
      if(id==='labagent'){
        lab.append(node('p',number(totals.run)+' simulations · '+number(totals.retry)+' retries · '+
          (totals.samples ? 'Mean safety score '+number(totals.average)+'/100 from '+number(totals.samples)+' shared results.' : 'No shared scores.')));
        lab.append(node('small','Scores require a separate opt-in and include retries and stopped simulations. Only dates after each episode launched have coverage.'));
      }
    }
  }
  // Keep the ranking and chart near the top. Other panels follow the comparison.
  if (game !== 'all') return;
  const daily = panel('learning','Daily challenges','From a playable view to an answer and an optional evidence check. Practice is excluded.');
  const r = recentReturns(widths(report.days,width()),limit());
  const grid = node('div','');
  grid.className = 'figures';
  const dailyGames = ['photo','claim'].map(id=>funnel(rows,id));
  const total = field => dailyGames.reduce((n,g)=>n+g[field],0);
  const ratio = (n,d) => number(n)+' / '+number(d);
  metric(grid,'Daily answers',number(total('answers')),number(total('views'))+' playable views');
  metric(grid,'Evidence checks',number(total('checks')),'First attempts');
  metric(grid,'Seven-day return',pct(r.rate),r.first ? ratio(r.back,r.first)+' eligible finishes' : 'No eligible finishes yet');
  daily.append(grid);
  daily.append(node('p',(r.from ? 'Return start dates · '+short(r.from)+' – '+short(r.to)+'. ' : '')+
    number(r.pending)+' first finishes still pending. Returns count another daily finish within seven local days.'));
  const split = node('div','');
  split.className = 'split';
  for (const [i,item] of dailyGames.entries()) {
    const box = node('div','');
    box.append(node('h3',i ? games.claim : games.photo));
    const pair = (label,value) => {
      const line = node('div','');
      line.className = 'line stat';
      line.append(node('span',label),node('strong',value));
      box.append(line);
    };
    pair('Answers / views', ratio(item.answers,item.views)+' · '+pct(item.completion));
    pair('Evidence checks',number(item.checks));
    pair('First try correct', ratio(item.right,item.measured)+' · '+pct(item.accuracy));
    pair('Correct after hint', ratio(item.recovered,item.retries)+' · '+pct(item.recovery));
    split.append(box);
  }
  daily.append(split,node('p','Accuracy uses only players who also opted into learning counts. Correct after hint counts successful retries out of retries attempted. A dash means too little or inconsistent data.'));
  const classroom = panel('classroom','Classroom resources','Includes Family Adventure and 5-day challenge links in the same totals as other classroom materials. Counts opted-in clicks and weekly print requests, including repeats. Attendance and successful downloads are unknown.');
  const resources = node('div','');
  resources.className = 'figures resources';
  for (const [key,n] of Object.entries(clicks(rows)).sort((a,b)=>b[1]-a[1])) metric(resources,materials[key],number(n),'');
  classroom.append(resources);
  const ranked = rankGuides(report.days.slice(0,limit()));
  classroom.append(node('h3','Lesson guide views · All screens'));
  if (ranked) {
    const totalViews = ranked.reduce((sum,item)=>sum+item.views,0);
    classroom.append(node('p',number(totalViews)+' page loads across '+ranked.length+' guides. These counts include reloads and use the separate page privacy setting. The date filter applies to all screens. Eight guides began counting later on Dec 28.'));
    const list = node('ol','');
    list.className = 'guide-views';
    const max = ranked[0].views || 1;
    for (const {name,views} of ranked) {
      const item = node('li','');
      const bar = node('progress','');
      bar.max = max;
      bar.value = views;
      bar.setAttribute('aria-hidden','true');
      item.append(node('span',name),node('strong',number(views)),bar);
      list.append(item);
    }
    classroom.append(list);
  } else {
    classroom.append(node('p','Guide views are unavailable for this period.'));
  }
  by('additional').replaceChildren(daily,classroom);
}

function renderFlow(days, game) {
  const flow = gameFlow(days,game);
  by('flow').hidden = !flow;
  by('stages').replaceChildren();
  by('flowNote').textContent = '';
  if (!flow) return;
  const {views,starts,finishes,startRate,finishRate,consistent} = flow;
  const stages = [
    ['Game views',views,'Opted in'],
    ['Started',starts,startRate === null ? '—' : pct(startRate)+' of views'],
    ['Finished',finishes,finishRate === null ? '—' : pct(finishRate)+' of starts'],
  ];
  for (const [name,n,detail] of stages) {
    const row = node('div','');
    const bar = node('progress','');
    bar.max = Math.max(views,starts,finishes,1);
    bar.value = n;
    bar.setAttribute('aria-label',name+' out of game views');
    bar.hidden = !consistent || !views;
    row.append(node('span',name),node('strong',number(n)),bar,node('small',detail));
    by('stages').append(row);
  }
  const coverage = flow.since !== days.at(-1).day ? 'Game views available from '+short(flow.since)+'. ' : '';
  by('flowNote').textContent = coverage + (!consistent ? 'Some steps are missing. Rates are hidden for this selection.' :
    !views ? 'No opted-in game views recorded yet. Website page loads are counted separately.' :
    number(views-starts)+' viewed without starting · '+number(starts-finishes)+' started without finishing');
}

function render() {
  const game = by('game').value, all = game === 'all';
  const days = selection(), totals = summary(days);
  by('heading').textContent = all ? 'All games' : games[game];
  by('dailyUnit').textContent = by('units').textContent = all ? 'Player-days' : 'Players';
  const rows = period();
  renderFlow(rows, game);
  comparison(rows, all);
  insights(game);
  renderPicks(by('picks'), all ? rows : null, width(), {node,number,pct,short,download});
  const release = by('launch');
  try {
    renderLaunch(release,report,games,{game,width:width(),download,expanded:location.hash==='#launch'});
  } catch {
    // An inconsistent date in the release comparison must not hide the daily report.
    release.replaceChildren(node('p','Release review unavailable. Check the report dates and refresh.'));
    release.hidden = false;
  }
  const first = days.at(-1).day, last = days[0].day;
  by('range').textContent = (first === last ? short(last) : short(first)+' – '+short(last)) +
    ', '+last.slice(0,4)+' · UTC · '+formats[width()]+' · Opted-in game stats';
  const card = (title,value,detail) => {
    const el = node('article','');
    el.append(node('h2',title),node('strong',value),node('p',detail));
    return el;
  };
  by('cards').replaceChildren(
    card('Player-days',number(totals.plays), number(days[0].players)+' today'+(all ? ' across games' : '')),
    card('Finishes',number(totals.finishes),totals.completion === null ? 'No completion rate yet' : pct(totals.completion)+' completion'),
    card('Unfinished',totals.plays && totals.plays >= totals.finishes ? number(totals.plays-totals.finishes) : '—',
      unfinished(totals.plays,totals.finishes).rate === null ? 'No reliable rate yet' : pct(unfinished(totals.plays,totals.finishes).rate)+' of starts'),
    card('Next-day returns',totals.eligible ? number(totals.returns) : '—',
      totals.eligible ? pct(totals.retention)+' of '+number(totals.eligible)+' eligible player-days' : 'No eligible player-days yet')
  );
  chart(days);
  const single = ['claim','photo'].includes(game) ? 'One answer counts as both a play and a finish. ' : '';
  const raw = Object.hasOwn(report.days[0].events,game) ? eventTotal(period(),game)+
    (single ? ' daily views and ' : ' starts and ')+eventTotal(period(),game+'Done')+
    (single ? ' answers. ' : ' finishes including repeat attempts. ') : '';
  by('note').textContent = raw+single+'Returns appear on the original play date once the next UTC day ends.';
  by('rows').replaceChildren(...days.map((d,i)=>{
    const tr = node('tr','');
    const flow = gameFlow([rows[i]], game);
    const pending = d.next_day_returns === null;
    for (const value of [short(d.day)+(i===0?' · Today':''),number(flow?.views),pct(flow?.startRate ?? null),number(d.players),number(d.finishes),
      pct(d.completion_pct),openLabel(d.players,d.finishes),pending?'Pending':number(d.next_day_returns),pct(d.next_day_return_pct)]) {
      const td = node('td',value);
      if (value === 'Pending') td.className = 'pending';
      tr.append(td);
    }
    return tr;
  }));
  by('status').textContent = 'Updated '+new Date(report.updated).toISOString().slice(11,16)+' UTC · '+
    days.length+(days.length===1?' day':' days')+' available in this period';
}

// Run separately from the authenticated request. Public pages get no
// dashboard credentials, and a late result cannot reopen a locked report.
async function showCoverage(data) {
  const box = by('coverage');
  box.hidden = true;
  box.replaceChildren();
  const ids = Object.keys(data.days[0].games);
  const {review, unavailable} = await checkPublishedGames(ids);
  if (report !== data) return;
  if (review.length) {
    box.append(node('strong','Check game tracking'),
      node('p','These pages need a tracking review. '+review.join(', ')));
  }
  if (unavailable.length) {
    box.append(node('p','The tracking check could not read every listing. Refresh to try again.'));
  }
  box.hidden = !box.childElementCount;
}

function lock(message='') {
  clearTimeout(timer);
  request?.abort();
  request = key = report = null;
  by('coverage').hidden = true;
  by('coverage').replaceChildren();
  by('launch').hidden = true;
  by('launch').replaceChildren();
  by('key').value = '';
  by('report').hidden = by('lock').hidden = true;
  by('gate').hidden = false;
  for (const id of ['stages','flowNote','additional','insights','picks','cards','rows','status','chart','note','range','ranking','external','labRows','heading']) by(id).replaceChildren();
  by('game').value = by('width').value = 'all';
  by('order').value = 'plays';
  by('error').textContent = message;
  by('unlock').disabled = by('refresh').disabled = false;
  by('key').focus();
}
function activity() {
  if (!key) return;
  if (Date.now() >= expires) return lock('Dashboard locked. Sign in again.');
  clearTimeout(timer);
  expires = Date.now()+900000;
  timer = setTimeout(()=>lock('Dashboard locked after 15 minutes.'),900000);
}

async function load(candidate) {
  if (request) return;
  const controller = request = new AbortController();
  const timeout = setTimeout(()=>controller.abort(),15000);
  by('unlock').disabled = by('refresh').disabled = true;
  by('error').textContent = by('status').textContent = 'Loading report…';
  try {
    const res = await fetch(endpoint,{headers:{Authorization:'Bearer '+candidate},
      credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',signal:controller.signal});
    if (request !== controller) return;
    if (res.status === 401) return lock('That key was not accepted. Check it and try again.');
    if (!res.ok) throw Error();
    const data = await res.json();
    if (request !== controller) return;
    const missing = Object.keys(games).filter(id=>!Object.hasOwn(data?.days?.[0]?.games ?? {}, id));
    if (missing.length && data?.days?.[0]?.games) {
      return lock('The counter is missing '+missing.map(id=>games[id]).join(', ')+'. Check the analytics deployment.');
    }
    if (!validGames(data)) throw Error();
    by('width').disabled = !validInsights(data.days,validGames,data.updated);
    if (by('width').disabled) by('width').value = 'all';
    key = candidate;
    report = data;
    expires = Date.now()+900000;
    activity();
    by('gate').hidden = true;
    by('report').hidden = by('lock').hidden = false;
    render();
    void showCoverage(data);
    by('heading').focus();
    if (location.hash === '#launch') by('launch').scrollIntoView();
    if (location.hash === '#picks' && !by('picks').hidden) by('picks').scrollIntoView();
  } catch {
    if (request === controller) lock('Could not load the report. Check your connection and sign in again.');
  } finally {
    clearTimeout(timeout);
    if (request === controller) {
      request = null;
      by('unlock').disabled = by('refresh').disabled = false;
    }
  }
}

if (window.top === window.self && location.origin === 'https://billyloops.com') {
  by('key').disabled = by('unlock').disabled = false;
} else {
  by('error').textContent = 'Open this dashboard directly on https://billyloops.com.';
}
by('login').onsubmit = e => {
  e.preventDefault();
  const candidate = by('key').value.trim();
  by('key').value = '';
  if (candidate) load(candidate);
};
document.querySelector('#jump a[href="#launch"]').onclick = () => {
  const details = by('launch').querySelector('details');
  if (details) details.open = true;
};
by('lock').onclick = () => lock();
by('refresh').onclick = () => load(key);
by('width').onchange = by('period').onchange = render;
by('order').onchange = () => {
  comparison(period(),true);
  const box = by('comparison').querySelector('.scroll');
  const cell = box.querySelector('[aria-sort]');
  box.scrollTo(Math.max(0,cell.offsetLeft+cell.offsetWidth-box.clientWidth),0);
};
by('game').onchange = () => chooseGame(by('game').value);
by('downloadAll').onclick = by('export').onclick = () => {
  const days = period(), game = by('game').value;
  download(gamesCSV(days,game),game,days.at(-1).day,days[0].day);
};
function download(csv, game, since, through) {
  const url = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const a = document.createElement('a');
  a.download = 'billyloops-'+game+'-'+width()+'-'+since+'-to-'+through+'.csv';
  a.href = url;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
new ResizeObserver(()=>{ if (report) chart(selection()); }).observe(by('chart'));
for (const event of ['pointerdown','keydown','wheel','touchstart']) {
  document.addEventListener(event,activity,{passive:true});
}
document.addEventListener('visibilitychange',()=>{
  if (key && !document.hidden && Date.now() >= expires) lock('Dashboard locked. Sign in again.');
});
window.addEventListener('pagehide',()=>lock());
