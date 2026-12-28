import {games, labs, layouts, missions} from '../assets/engagement-schema.js';

// Retain the original event counters separately. Repeated attempts and views
// cannot be used to reconstruct unique browser counts or same-game returns.
const activities = {echo:'echo/launch'};
for (const id of Object.keys(labs)) {
  activities[id] = 'lab/'+id;
  activities[id+'Quick'] = 'quick/'+id;
}
for (const id of Object.keys(missions)) {
  activities[id] = 'start/'+id;
  activities[id+'Done'] = 'complete/'+id;
}
Object.assign(activities, {bot:'arcade/loophole/start',prompt:'arcade/prompt/start',
  botDone:'arcade/loophole/finish',promptDone:'arcade/prompt/finish',
  photoDone:'daily/photo/finish',claimDone:'daily/claim/finish',
  photo:'daily/photo/view',claim:'daily/claim/view'});

export async function gamesReport(db) {
  const now = new Date();
  const dates = new Map();
  for (let i=0; i<30; i++) {
    const day = new Date(now.getTime()-i*86400000).toISOString().slice(0,10);
    if (day < '2026-12-28') break;
    dates.set(day, new Map());
  }
  const {results} = await db.prepare(
    "SELECT day,code,n FROM daily WHERE day BETWEEN date('now','-29 days') AND date('now')"
  ).all();
  for (const {day,code,n} of results) dates.get(day)?.set(code,n);
  const days = Array.from(dates, ([day,values],i) => {
    const count = action => layouts.reduce((n,w) => n+(values.get(w+'/'+action) ?? 0),0);
    const results = {};
    for (const id of Object.keys(games)) {
      const prefix = id === 'news' ? 'news/' : 'games/'+id+'/';
      results[id] = {players:count(prefix+'start'), finishes:count(prefix+'finish'),
        next_day_returns:i<2 ? null : count(prefix+'return')};
    }
    const events = Object.fromEntries(Object.entries(activities).map(([id,action])=>[id,count(action)]));
    return {day,games:results,events};
  });
  return {updated:now.toISOString(),days};
}
