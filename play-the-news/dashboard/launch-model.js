// Use only the existing, consented game-day counts. A finish just after midnight
// and a return are both attributed to the original UTC start date.
export const referenceStart = '2026-12-30';
export const metrics = ['plays','completion','retention'];
export const singleAnswer = new Set(['photo','claim']);
export const rules = {base:30, plays:25, fewer:10, completion:10, retention:5, weekdays:4, perDay:3, noise:3};
const integer = value => Number.isSafeInteger(value) && value >= 0;
export const shiftDate = (iso, days) =>
  new Date(Date.parse(iso+'T00:00:00Z') + days*86400000).toISOString().slice(0,10);
export function isDay(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && shiftDate(value,0) === value;
}
export function windows(updated, mode='reference') {
  const today = new Date(updated).toISOString().slice(0,10);
  const through = shiftDate(today,-2);
  // Even when "latest" is selected, never include launch day or earlier.
  const first = mode === 'latest' && shiftDate(through,-13)>referenceStart
    ? shiftDate(through,-13) : referenceStart;
  const week = offset => Array.from({length:7},(_,i)=>shiftDate(first,offset+i));
  return {today,through, before:week(0),after:week(7), ready:shiftDate(first,15)};
}

function counters(record) {
  return record && integer(record.players) && integer(record.finishes) &&
    (record.next_day_returns===null || integer(record.next_day_returns));
}

function readRow(date,id,width) {
  const row = date.games?.[id];
  const screens = ['compact','wide'].map(key=>date.widths?.[key]?.games?.[id]);
  if (!counters(row) || row.finishes>row.players || row.next_day_returns>row.players)
    return {issue:'Missing or inconsistent counts'};
  if (date.widths || width!=='all') {
    if (!screens.every(g=>counters(g) && g.finishes<=g.players && g.next_day_returns<=g.players &&
        (g.next_day_returns===null)===(row.next_day_returns===null)) ||
        ['players','finishes','next_day_returns'].some(k=>row[k]!==null && screens[0][k]+screens[1][k]!==row[k]))
      return {issue:'Screen totals do not reconcile'};
  }
  const scope = width==='all' ? date : date.widths[width];
  const selected = scope.games[id];
  const flow = scope.exposure?.[id];
  const brokenFlow = flow!=null && (![flow.views,flow.starts,flow.finishes].every(integer) ||
    flow.starts>flow.views || flow.finishes>flow.starts);
  return {plays:selected.players, finishes:selected.finishes, returns:selected.next_day_returns,
    flow:brokenFlow?null:flow,brokenFlow};
}

function aggregate(rows) {
  const issue = rows.find(row=>row.issue)?.issue;
  if (!rows.length || issue) return {issue,plays:null,finishes:null,returns:null,eligible:null,completion:null,retention:null};
  const sum = key => rows.reduce((total,r)=>total+r[key],0);
  const plays = sum('plays'), finishes = sum('finishes');
  const mature = rows.filter(r=>r.returns!==null);
  const eligible = mature.reduce((n,r)=>n+r.plays,0);
  const returns = mature.length ? mature.reduce((n,r)=>n+r.returns,0) : null;
  const flow = rows.every(r=>r.flow) ? Object.fromEntries(['views','starts','finishes'].map(
    k=>[k,rows.reduce((total,row)=>total+row.flow[k],0)])) : null;
  return {plays,finishes,returns,eligible,flow,brokenFlow:rows.some(r=>r.brokenFlow),
    completion:plays ? 100*finishes/plays : null,
    retention:eligible ? 100*returns/eligible : null};
}

function period(dates,byDate,through,ids,width) {
  const days = dates.filter(day=>day<=through && byDate.has(day));
  const missing = dates.filter(day=>day<=through && !byDate.has(day));
  const games = new Map(ids.map(id=>{
    const rows = days.map(day=>readRow(byDate.get(day),id,width));
    return [id,{rows,...aggregate(rows)}];
  }));
  // Aggregate daily cells directly, never average game percentages.
  const values = [...games.values()];
  const totals = aggregate(values.flatMap(g=>g.rows));
  return {dates,days,missing,games,totals,complete:days.length===7};
}

function rate(cell,metric) {
  if (metric==='plays') return cell.plays;
  const n = metric==='completion' ? cell.finishes : cell.returns;
  return cell.plays && n!==null ? 100*n/cell.plays : null;
}

// A deliberately cautious triage heuristic. Browser-days can cluster, so the
// simple Poisson / pooled binomial noise scales are not calibrated p-values.
function noiseScale(a,b,metric) {
  const n=a.plays, m=b.plays;
  if (metric==='plays') return Math.sqrt(n+m);
  const key=metric==='completion'?'finishes':'returns';
  const p=(a[key]+b[key])/(n+m);
  return 100*Math.sqrt(p*(1-p)*(1/n+1/m));
}

function screen(before,after,metric) {
  const x = before[metric], y = after[metric];
  if (x===null || y===null) return null;
  const delta = y-x;
  const relative = x ? 100*delta/x : null;
  const volume = metric==='plays';
  const lower = before.rows.reduce((count,row,i)=>{
    const other = after.rows[i];
    if (row.plays<rules.perDay || (!volume && other.plays<rules.perDay)) return count;
    const a = rate(row,metric), b = rate(other,metric);
    return count + Number(a!==null && b!==null && b<a);
  },0);
  const material = volume
    ? relative!==null && -relative>=rules.plays && -delta>=rules.fewer
    : -delta+1e-9>=rules[metric];
  const base = volume ? before.plays : Math.min(before.plays,after.plays);
  const strong = base>=rules.base && lower>=rules.weekdays &&
    -delta+1e-9>=rules.noise*noiseScale(before,after,metric);
  const level = !material ? '' : strong ? 'review' : 'watch';
  return {delta,relative,lower,level};
}

// The counter supplies zeros even when a day or an entire channel went
// unobserved. These checks stop plausible reporting breaks from filling the queue.
function coverage(before,after,splits,width) {
  const paused = new Set(), warnings = [];
  function check(a,b,label,selected) {
    const daily = (w,key)=>w.days.map((_,i)=>[...w.games.values()]
      .reduce((n,g)=>n+(g.rows[i]?.[key]??0),0));
    for (const [field,metric,word] of [['plays','plays','plays'],['finishes','completion','finishes'],
                                       ['returns','retention','next-day returns']]) {
      const series = [daily(a,field),daily(b,field)];
      const active = series.map(days=>days.filter(Boolean).length);
      const collapse = series.some((week,i)=>active[i]>=6 && week.reduce((s,n)=>s+n,0)>=rules.base &&
        active[1-i]<=3);
      const silent = selected && field==='plays' && active.some(n=>n<7);
      if (!collapse && !silent) continue;
      for (const key of field==='plays'?metrics:[metric]) paused.add(key);
      warnings.push(label+' · Check coverage for '+word+' ('+active.join(' → ')+' days with activity).');
      if (field==='plays') return;
    }
  }
  check(before,after,{all:'All screens',compact:'Compact',wide:'Wide'}[width],true);
  for (const [label,a,b] of splits) check(a,b,label,false);
  return {paused,warnings};
}

function compareGame(id,a,b,complete,quiet,paused,splits) {
  const changes = {};
  const review = [], watch = [], mix = [];
  const issue = a.issue || b.issue;
  const pending = a.rows.some(r=>r.returns===null) || b.rows.some(r=>r.returns===null);
  if (!issue && complete) for (const metric of metrics) {
    if (metric==='retention' && pending) continue;
    const change = screen(a,b,metric);
    if (!change) continue;
    changes[metric] = change;
    if (quiet || paused.has(metric) || (metric==='completion' && singleAnswer.has(id))) change.level='';
    // A pooled rate can fall solely because the audience moved between screens.
    if (change.level && metric!=='plays' && splits.length===2 && splits.every(([,u,v])=>{
      const x=u.games.get(id)[metric], y=v.games.get(id)[metric];
      return x!==null && y!==null && y>=x;
    })) {
      change.level='';
      mix.push(metric);
    }
    if (change.level==='review') review.push(metric);
    if (change.level==='watch') watch.push(metric);
  }
  const sparse = complete && a.rows.filter((row,i)=>row.plays>=rules.perDay &&
    b.rows[i].plays>=rules.perDay).length<rules.weekdays;
  const status = issue ? 'invalid' : !complete ? 'waiting' : quiet || paused.size===3 ? 'quiet' :
    review.length ? 'review' : watch.length ? 'watch' : mix.length ? 'mix' : paused.size ? 'quiet' : !a.plays ? (b.plays?'new':'empty') :
    !b.plays ? 'empty' : pending ? 'pending' : sparse || Math.min(a.plays,b.plays)<rules.base ? 'small' : 'steady';
  return {id,before:a,after:b,changes,review,watch,mix,status,issue,pending};
}

// A reporting screen, not a significance test. Flag games only on equal,
// settled weeks. Expose unmatched and invalid data rather than imputing zeros.
export function evaluateLaunch(data,ids,{width='all',mode='reference'}={}) {
  if (!Array.isArray(data?.days) || !Number.isFinite(Date.parse(data.updated)) ||
      !ids.length || new Set(ids).size!==ids.length || !['all','compact','wide'].includes(width))
    throw new Error('Invalid report or selection.');
  const dates = windows(data.updated,mode);
  const byDate = new Map();
  for (const day of data.days) {
    if (!isDay(day?.day) || day.day>dates.today || byDate.has(day.day))
      throw new Error('Dates must be unique, valid UTC dates through the update date.');
    byDate.set(day.day,day);
  }
  const before = period(dates.before,byDate,dates.through,ids,width);
  const after = period(dates.after,byDate,dates.through,ids,width);
  const complete = before.complete && after.complete;
  const quiet = complete && [before,after].some(w=>[...w.games.values()].every(game=>!game.plays));
  const splits = complete && width==='all' && [...dates.before,...dates.after].every(d=>byDate.get(d).widths)
    ? ['compact','wide'].map(w=>[w==='compact'?'Compact':'Wide',
      period(dates.before,byDate,dates.through,ids,w),period(dates.after,byDate,dates.through,ids,w)]) : [];
  const {paused,warnings} = complete ? coverage(before,after,splits,width) : {paused:new Set(),warnings:[]};
  const results = ids.map(id=>compareGame(id,before.games.get(id),after.games.get(id),complete,quiet,paused,splits));
  const priority = ['invalid','review','watch','mix','pending','small','new','steady','empty','quiet','waiting'];
  results.sort((a,b)=>priority.indexOf(a.status)-priority.indexOf(b.status) ||
    b.review.length-a.review.length || b.watch.length-a.watch.length ||
    Math.max(b.before.plays,b.after.plays)-Math.max(a.before.plays,a.after.plays) ||
    a.id.localeCompare(b.id));
  return {dates,updated:data.updated,width,before,after,complete,quiet,paused,warnings,results,
    missing:[...before.missing,...after.missing],
    invalid:results.filter(g=>g.issue).length,
    reviews:results.filter(g=>g.review.length).length,
    watches:results.filter(g=>g.status==='watch').length};
}
