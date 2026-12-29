import {games, labs} from '../../assets/engagement-schema.js?v=pickstats1';
import {percent, summary, validReport} from './metrics.js';
export {games, labs};
export const ids = Object.keys(games);

export function series(days, game) {
  const selected = game === 'all' ? ids : [game];
  return days.map(({day,games})=>{
    const sum = field => selected.reduce((n,id)=>n+games[id][field],0);
    const players = sum('players'), finishes = sum('finishes');
    const returns = games[selected[0]].next_day_returns === null ? null : sum('next_day_returns');
    return {day, players, finishes, next_day_returns:returns,
      completion_pct:percent(finishes,players),
      next_day_return_pct:returns === null ? null : percent(returns,players)};
  });
}

// Only compare steps recorded after the same opted-in game view. Older
// player-days still contribute to the original rankings and return rates.
export function gameFlow(days, game) {
  const measured = days.filter(d => d.exposure);
  if (!measured.length) return null;
  const selected = game === 'all' ? ids : [game];
  let views = 0, starts = 0, finishes = 0, consistent = true;
  for (const day of measured) for (const id of selected) {
    const row = day.exposure[id];
    views += row.views;
    starts += row.starts;
    finishes += row.finishes;
    if (row.starts > row.views || row.finishes > row.starts) consistent = false;
  }
  return {views, starts, finishes, consistent, since:measured.at(-1).day,
    startRate:consistent ? percent(starts,views) : null,
    finishRate:consistent ? percent(finishes,starts) : null};
}

export function validGames(data) {
  const valid = n => Number.isSafeInteger(n) && n >= 0;
  if (!Array.isArray(data?.days) || !data.days.length || data.days.length > 30) return false;
  if (!data.days.every((d,i)=>d?.events && valid(d.events.echo) &&
    Object.values(d.events).every(valid) && ids.every(id=>{
      const g = d.games?.[id];
      if (d.exposure !== undefined) {
        const r = d.exposure?.[id];
        if (!r || ![r.views,r.starts,r.finishes].every(valid)) return false;
      }
      return g && valid(g.players) && valid(g.finishes) &&
        (i<2 ? g.next_day_returns === null : valid(g.next_day_returns));
    }))) return false;
  return validReport({updated:data.updated, days:series(data.days,'all')});
}

export function compare(days, order='plays') {
  const field = ['views','startRate','plays','finishes','completion','returns','retention'].includes(order) ? order : 'plays';
  return ids.map(id=>{
    const flow = gameFlow(days,id);
    return {id,...summary(series(days,id)), views:flow?.views ?? null, startRate:flow?.startRate ?? null};
  }).sort((a,b)=>
    // Missing rates sort below measured zeroes. Break ties by sample size.
    ((b[field] ?? -1) - (a[field] ?? -1)) ||
    (field === 'retention' ? b.eligible-a.eligible : 0) ||
    (field === 'startRate' ? b.views-a.views : 0) ||
    b.plays-a.plays || b.finishes-a.finishes || games[a.id].localeCompare(games[b.id]));
}

export function gamesCSV(days, game) {
  const rows = ['game,day,players,finishes,completion_pct,next_day_returns,next_day_return_pct,starts_or_views,finish_events,unfinished,unfinished_pct,game_views,starts_from_views,finishes_from_views,view_to_start_pct,start_to_finish_pct'];
  for (const id of game === 'all' ? ids : [game]) {
    for (const [i,d] of series(days,id).entries()) {
      const flow = gameFlow([days[i]],id);
      rows.push([games[id],d.day,d.players,d.finishes,d.completion_pct,d.next_day_returns,
        d.next_day_return_pct,days[i].events[id],days[i].events[id+'Done'],
        d.players>=d.finishes ? d.players-d.finishes : null,
        d.players>=d.finishes ? percent(d.players-d.finishes,d.players) : null,
        flow?.views,flow?.starts,flow?.finishes,flow?.startRate,flow?.finishRate].join(','));
    }
  }
  return rows.join('\r\n')+'\r\n';
}
