import {games, labs} from '../../assets/engagement-schema.js?v=studio1228';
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

export function validGames(data) {
  const valid = n => Number.isSafeInteger(n) && n >= 0;
  if (!Array.isArray(data?.days) || !data.days.length || data.days.length > 30) return false;
  if (!data.days.every((d,i)=>d?.events && valid(d.events.echo) &&
    Object.values(d.events).every(valid) && ids.every(id=>{
      const g = d.games?.[id];
      return g && valid(g.players) && valid(g.finishes) &&
        (i<2 ? g.next_day_returns === null : valid(g.next_day_returns));
    }))) return false;
  return validReport({updated:data.updated, days:series(data.days,'all')});
}

export function compare(days, order='plays') {
  const field = ['plays','finishes','completion','returns','retention'].includes(order) ? order : 'plays';
  return ids.map(id=>({id,...summary(series(days,id))})).sort((a,b)=>
    // Missing rates sort below measured zeroes. Break ties by sample size.
    ((b[field] ?? -1) - (a[field] ?? -1)) ||
    (field === 'retention' ? b.eligible-a.eligible : 0) ||
    b.plays-a.plays || b.finishes-a.finishes || games[a.id].localeCompare(games[b.id]));
}

export function gamesCSV(days, game) {
  const rows = ['game,day,players,finishes,completion_pct,next_day_returns,next_day_return_pct,starts_or_views,finish_events,unfinished,unfinished_pct'];
  for (const id of game === 'all' ? ids : [game]) {
    for (const [i,d] of series(days,id).entries()) {
      rows.push([games[id],d.day,d.players,d.finishes,d.completion_pct,d.next_day_returns,
        d.next_day_return_pct,days[i].events[id],days[i].events[id+'Done'],
        d.players>=d.finishes ? d.players-d.finishes : null,
        d.players>=d.finishes ? percent(d.players-d.finishes,d.players) : null].join(','));
    }
  }
  return rows.join('\r\n')+'\r\n';
}
