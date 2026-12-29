import {guides} from '../../assets/page-counts.js?v=2';
import { percent, summary } from './metrics.js';
import { series } from './games.js?v=newslab3';
import { agentScores, dailyGames, layouts, checks, resources } from '../../assets/engagement-schema.js?v=newslab3';

export const formats = {all:'All screens',compact:'Compact',wide:'Wide'};
export const materials = {
  project:'Project activity', sheet:'Student PDF', key:'Teacher PDF',
  preview:'Game preview PDF', printsheet:'Weekly sheet print', printkey:'Weekly key print',
};
export const widths = (days, width) => width === 'all' ? days :
  days.map(d => ({day:d.day,...d.widths[width]}));

const count = n => Number.isSafeInteger(n) && n >= 0;
export function validInsights(days, validateGames, updated) {
  if (!days.every(d => d.widths && d.insights)) return false;
  for (const w of ['all',...layouts]) {
    const rows = widths(days,w);
    if (!validateGames({updated,days:rows})) return false;
    if (!rows.every(({insights:s,events},i) => s && count(s.first) &&
        (i < 9 ? s.back === null : count(s.back)) && resources.every(k=>count(s.resources?.[k])) &&
        dailyGames.every(id=>count(events[id]) && count(events[id+'Done']) &&
          ['attempts',...checks].every(k=>count(s.checks?.[id]?.[k]))))) return false;
  }
  return true;
}

const sum = (rows, get) => rows.reduce((n,row)=>n+get(row),0);
// Deliberately separate event totals from deduplicated player-days.
export function labTotals(days,id) {
  if (!['labmoney','labdetective','labagent'].includes(id)) return null;
  const keys=['home','start','finish','replay','resume','download'];
  if(id==='labagent')keys.push('run','retry',...agentScores);
  if (!days.length || !days.every(d=>keys.every(k=>count(d.newslab?.[id]?.[k])))) return null;
  const totals=Object.fromEntries(keys.map(k=>[k,sum(days,d=>d.newslab[id][k])]));
  if (id==='labagent') {
    totals.samples=agentScores.reduce((n,k)=>n+totals[k],0);
    totals.average=totals.samples ? Math.round(agentScores.reduce((n,k,i)=>n+5*i*totals[k],0)/totals.samples*10)/10 : null;
  }
  return totals;
}

export function unfinished(plays, finishes) {
  const open = finishes <= plays ? plays-finishes : null;
  return {open, rate:open === null ? null : percent(open,plays)};
}

export function funnel(days, id) {
  const total = key => sum(days,d=>d.insights.checks[id][key]);
  const views = sum(days,d=>d.events[id]), answers = sum(days,d=>d.events[id+'Done']);
  const right = total('right'), wrong = total('wrong');
  const recovered = total('recovered'), retries = recovered + total('missed');
  const measured = right+wrong;
  return {views,answers,checks:total('attempts'),right,measured,recovered,retries,
    completion:percent(answers,views), accuracy:percent(right,measured),
    recovery:percent(recovered,retries)};
}

export function recentReturns(rows, limit) {
  // Use the most recent complete start dates, even with the 7-day selector.
  const eligible = rows.filter(d=>d.insights.back !== null).slice(0,limit);
  const first = sum(eligible,d=>d.insights.first), back = sum(eligible,d=>d.insights.back);
  const pending = sum(rows.filter(d=>d.insights.back === null),d=>d.insights.first);
  return {first,back,pending,rate:percent(back,first),from:eligible.at(-1)?.day,to:eligible[0]?.day};
}

export function screenComparison(days, game) {
  return layouts.map(width=>{
    const totals = summary(series(widths(days,width),game));
    return {width,...totals,...unfinished(totals.plays, totals.finishes)};
  });
}
export function clicks(days) {
  return Object.fromEntries(resources.map(k=>[k,sum(days,d=>d.insights.resources[k])]));
}

export function rankGuides(days) {
  // An older or incomplete API response must not appear as zero traffic.
  if (!days.length || !days.every(day => guides.every(([,code]) => count(day.guideViews?.[code])))) return null;
  return guides.map(([,code,name]) => ({name, views:sum(days,day=>day.guideViews[code])}))
    .sort((a,b)=>b.views-a.views || a.name.localeCompare(b.name));
}
