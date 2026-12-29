import {newsLabActions, rooftopActions, games, labs, layouts, missions, dailyGames, checks, resources} from '../assets/engagement-schema.js';
import {pickCards, pickSteps} from '../assets/pick-catalog.js';
import {guides} from '../assets/page-counts.js';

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
  // Leave earlier dates blank. The first observed game view marks partial
  // coverage, independently of page counts and legacy plays.
  let firstView = now.toISOString().slice(0,10);
  for (const {day,code} of results) {
    if (day < firstView && /^(compact|wide)\/(news|games\/\w+)\/view$/.test(code)) firstView = day;
  }
  const days = Array.from(dates, ([day,values],i) => {
    function aggregate(widths) {
      const count = action => widths.reduce((n,w) => n+(values.get(w+'/'+action) ?? 0),0);
      const entries = (keys, value) => Object.fromEntries(keys.map(k => [k,value(k)]));
      const results = entries(Object.keys(games), id => {
        const prefix = id === 'news' ? 'news/' : 'games/'+id+'/';
        return {players:count(prefix+'start'), finishes:count(prefix+'finish'),
          next_day_returns:i<2 ? null : count(prefix+'return')};
      });
      const events = entries(Object.keys(activities), id => count(activities[id]));
      // Return only named aggregates. Nine UTC dates remain open for seven local days.
      const insights = {
        first:count('daily/cohort/first'),
        back:i < 9 ? null : count('daily/cohort/returned'),
        resources:entries(resources, type => count('resources/'+type)),
        checks:entries(dailyGames, id => ({
          attempts:count('daily/'+id+'/check'),
          ...entries(checks, result => count('checks/'+id+'/'+result)),
        })),
      };
      const newslab = entries(Object.keys(newsLabActions), id =>
        entries(newsLabActions[id], action => count('newslab/'+id+'/'+action)));
      const summary = {games:results,events,insights,newslab};
      // Missing means no coverage, an empty object means no shared displays.
      if (day >= '2026-12-29') {
        summary.picks = {};
        for (const key of Object.keys(pickCards)) {
          const row = entries(pickSteps, step => count('pick/'+key+'/'+step));
          if (Object.values(row).some(Boolean)) summary.picks[key] = row;
        }
      }
      if (day < firstView) return summary;
      const exposure = entries(Object.keys(games), id => {
        const prefix = id === 'news' ? 'news/' : 'games/'+id+'/';
        return {views:count(prefix+'view'), starts:count(prefix+'seenstart'), finishes:count(prefix+'seenfinish')};
      });
      return {...summary,exposure,rooftop:entries(rooftopActions, k=>count('arcade/rooftop/'+k))};
    }
    // Page loads are independent of opt-in events and have no width or visitor ID.
    const guideViews = Object.fromEntries(guides.map(([,code]) =>
      [code, values.get('pv/page/'+code) ?? 0]));
    return {day, guideViews, ...aggregate(layouts), widths:Object.fromEntries(layouts.map(w=>[w,aggregate([w])]))};
  });
  return {updated:now.toISOString(),days};
}
