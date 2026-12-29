import {metrics, singleAnswer} from './launch-model.js';
import {experiments} from './launch-actions.js';

export const labels = {plays:'Plays',completion:'Completion',retention:'Next-day return'};
export const statusLabels = {
  invalid:'Check data',review:'Review',watch:'Watch',steady:'No flag',waiting:'Waiting',
  mix:'Screen mix',quiet:'Check coverage',empty:'No starts',new:'No prior starts',pending:'Returns pending',small:'Small sample',
};

export function launchCSV(report,names,game='all') {
  const rows = [[
    'game_id','game','screen','as_of_utc','reference_start','reference_end','comparison_start','comparison_end',
    'settled_reference_days','settled_comparison_days','status','issue','review','watch',
    ...['reference','comparison'].flatMap(period=>
      ['plays','finishes','completion_pct','returns','eligible_plays','return_pct'].map(key=>period+'_'+key)),
    'change_plays','change_plays_pct','change_completion_pp','change_return_pp',
    'weekdays_down_plays','weekdays_down_completion','weekdays_down_return',
    'next_test','guardrail','paused_metrics','coverage_notes','screen_mix','view_check',
    ...['reference','comparison'].flatMap(period=>['views','starts_from_views','finishes_from_views'].map(key=>period+'_'+key)),
  ]];
  const values = w=>[w.plays,w.finishes,w.completion,w.returns,w.eligible,w.retention];
  const cell = v => {
    if(v==null) return '';
    if(typeof v==='number') return String(Math.round(v*100)/100);
    const text = /^[\s]*[=+@-]/.test(v) ? "'"+v : v;
    return '"'+text.replaceAll('"','""')+'"';
  };
  const {dates,before,after}=report;
  for(const row of report.results) {
    const {id,changes,review,watch}=row;
    if(game!=='all' && id!==game) continue;
    const plan=experiments[id];
    const issue=row.issue || (report.missing.length ? 'Missing dates' :
      singleAnswer.has(id) ? 'One answer starts and finishes' : row.pending ? 'Returns pending' : '');
    const ideas = [...review,...watch].map(k=>plan?.[k]).filter(Boolean);
    rows.push([id,names[id],report.width,report.updated,dates.before[0],dates.before[6],dates.after[0],dates.after[6],
      before.days.length,after.days.length,statusLabels[row.status],issue,review.join(' / '),watch.join(' / '),
      ...values(row.before),...values(row.after),changes.plays?.delta,changes.plays?.relative,
      changes.completion?.delta,changes.retention?.delta,...metrics.map(k=>changes[k]?.lower),
      ideas.join(' '),plan?.guardrail,[...report.paused].join(' / '),report.warnings.join(' '),row.mix.join(' / '),
      row.before.brokenFlow||row.after.brokenFlow?'Inconsistent view counts':'',
      ...[row.before,row.after].flatMap(w=>[w.flow?.views,w.flow?.starts,w.flow?.finishes])]);
  }
  return rows.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}
