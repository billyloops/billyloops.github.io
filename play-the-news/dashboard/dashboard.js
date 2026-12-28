import {summary} from './metrics.js';
import {games, labs, series, compare, validGames, gamesCSV} from './games.js';

const endpoint = 'https://billyloops-counts.billy-loops.workers.dev/games-report';
const by = id => document.getElementById(id);
const number = n => n.toLocaleString('en-US');
const pct = n => n === null ? '—' : n + '%';
const short = day => new Date(day).toLocaleDateString('en-US', {timeZone:'UTC', month:'short', day:'numeric'});
const node = (tag, text) => {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
};
let report, key, request, timer, expires = 0;
const period = () => report.days.slice(0, Number(by('period').value));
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
  for (const g of compare(days)) {
    const row = node('tr',''), cell = node('td','');
    const link = node('button',games[g.id]);
    link.onclick = () => chooseGame(g.id);
    cell.append(link);
    if (Object.hasOwn(days[0].events,g.id)) {
      const views = ['photo','claim'].includes(g.id);
      cell.append(node('small',sum(g.id)+(views ? ' daily views' : ' starts incl. repeats')));
    }
    row.append(cell);
    const returns = days.length < 3 ? 'Pending' : number(g.returns);
    for (const value of [number(g.plays),number(g.finishes),pct(g.completion),returns,pct(g.retention)]) {
      row.append(node('td',value));
    }
    by('ranking').append(row);
  }
  by('external').textContent = 'Echo Tide · '+sum('echo')+' launch clicks. Gameplay takes place on another site.';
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

function render() {
  const game = by('game').value, all = game === 'all';
  const days = selection(), totals = summary(days);
  by('heading').textContent = all ? 'All games' : games[game];
  by('dailyUnit').textContent = by('units').textContent = all ? 'Player-days' : 'Players';
  comparison(period(), all);
  const first = days.at(-1).day, last = days[0].day;
  by('range').textContent = (first === last ? short(last) : short(first)+' – '+short(last)) +
    ', '+last.slice(0,4)+' · UTC · Opted-in browsers';
  const card = (title,value,detail) => {
    const el = node('article','');
    el.append(node('h2',title),node('strong',value),node('p',detail));
    return el;
  };
  by('cards').replaceChildren(
    card('Player-days',number(totals.plays), number(days[0].players)+' today'+(all ? ' across games' : '')),
    card('Finishes',number(totals.finishes),totals.completion === null ? 'No completion rate yet' : pct(totals.completion)+' completion'),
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
    const pending = d.next_day_returns === null;
    for (const value of [short(d.day)+(i===0?' · Today':''),number(d.players),number(d.finishes),
      pct(d.completion_pct),pending?'Pending':number(d.next_day_returns),pct(d.next_day_return_pct)]) {
      const td = node('td',value);
      if (value === 'Pending') td.className = 'pending';
      tr.append(td);
    }
    return tr;
  }));
  by('status').textContent = 'Updated '+new Date(report.updated).toISOString().slice(11,16)+' UTC · '+
    days.length+(days.length===1?' day':' days')+' available in this period';
}

function lock(message='') {
  clearTimeout(timer);
  request?.abort();
  request = key = report = null;
  by('key').value = '';
  by('report').hidden = by('lock').hidden = true;
  by('gate').hidden = false;
  for (const id of ['cards','rows','status','chart','note','range','ranking','external','labRows','heading']) by(id).replaceChildren();
  by('game').value = 'all';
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
    if (!validGames(data)) throw Error();
    key = candidate;
    report = data;
    expires = Date.now()+900000;
    activity();
    by('gate').hidden = true;
    by('report').hidden = by('lock').hidden = false;
    render();
    by('heading').focus();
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
by('lock').onclick = () => lock();
by('refresh').onclick = () => load(key);
by('period').onchange = render;
by('game').onchange = () => chooseGame(by('game').value);
by('downloadAll').onclick = by('export').onclick = () => {
  const days = period(), game = by('game').value;
  const url = URL.createObjectURL(new Blob([gamesCSV(days,game)],{type:'text/csv;charset=utf-8'}));
  const a = document.createElement('a');
  a.download = 'billyloops-'+game+'-'+days.at(-1).day+'-to-'+days[0].day+'.csv';
  a.href = url;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
new ResizeObserver(()=>{ if (report) chart(selection()); }).observe(by('chart'));
for (const event of ['pointerdown','keydown','wheel','touchstart']) {
  document.addEventListener(event,activity,{passive:true});
}
document.addEventListener('visibilitychange',()=>{
  if (key && !document.hidden && Date.now() >= expires) lock('Dashboard locked. Sign in again.');
});
window.addEventListener('pagehide',()=>lock());
