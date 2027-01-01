import {evaluateLaunch,metrics,rules,singleAnswer,shiftDate,referenceStart} from './launch-model.js';
import {labels,launchCSV,statusLabels} from './launch-export.js';
import {experiments} from './launch-actions.js';

const count = n=>n==null?'—':n.toLocaleString('en-US');
const pct = n=>n==null?'—':n.toFixed(1)+'%';
const date = d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
const range = dates=>date(dates[0])+(dates[0].slice(0,4)===dates.at(-1).slice(0,4)?'':', '+dates[0].slice(0,4))+
  ' – '+date(dates.at(-1))+', '+dates.at(-1).slice(0,4);
const delta = (value,unit='')=>value==null?'—':(value>0?'+':'')+
  (unit ? value.toFixed(1) : count(value))+unit;
const make = (tag,text,cls)=>{
  const el=document.createElement(tag);
  if(text!=null) el.textContent=text;
  if(cls) el.className=cls;
  return el;
};

function displayMetric(m,week) {
  return m==='plays' ? count(week.plays) : pct(week[m]);
}
function supporting(m,w) {
  if(w.plays==null) return w.issue?'Check data':'No settled data';
  if(m==='plays') return count(w.finishes)+' finishes';
  if(m==='completion') return count(w.finishes)+' / '+count(w.plays);
  return w.returns===null?'Pending':count(w.returns)+' / '+count(w.eligible)+' eligible';
}
function difference(m,change) {
  if(!change) return '—';
  if(m==='plays') return delta(change.delta)+(change.relative===null?'':' ('+delta(change.relative,'%')+')');
  return delta(change.delta,' pp');
}
function notice(r,one) {
  if(r.missing.length) return 'Missing '+r.missing.length+' settled date'+(r.missing.length>1?'s':'')+
    '. Use a longer export or the latest weeks. Flags are paused.';
  if(r.invalid) return 'Check '+r.invalid+' inconsistent game record'+(r.invalid===1?'':'s')+
    ' before interpreting totals. Affected games are excluded from alerts.';
  if(!r.complete) return 'Collecting settled days. Compare from '+date(r.dates.ready)+', '+r.dates.ready.slice(0,4)+' UTC.';
  if(r.quiet) return 'A whole week has no shared plays. Check coverage and opt-in activity before judging games.';
  if(r.paused.size) return 'Check reporting coverage. Some flags are paused.';
  if(one) return statusLabels[one.status];
  const pending=r.results.filter(g=>g.pending).length;
  return r.reviews+' to review · '+r.watches+' to watch'+(pending?' · '+pending+' awaiting returns':'');
}
function method() {
  const details=make('details',null,'lr-method');
  details.append(make('summary','How to interpret the flags'),
    make('p','One play is one opted-in browser per game per UTC day. Completion divides finishes by plays. Next-day return divides repeat starts on the next UTC date by eligible original plays. We exclude today and yesterday because outcomes can still arrive.'),
    make('p','Review a drop of at least '+rules.plays+'% and '+rules.fewer+' plays, '+rules.completion+' percentage points in completion, or '+rules.retention+' points in return rate. A review needs '+rules.base+' reference plays, '+rules.base+' comparison plays for rates, and a decline on at least '+rules.weekdays+' matching weekdays. Each paired day needs '+rules.perDay+' reference plays and the same minimum in the comparison for rates. Watch means the size threshold was met but evidence for review is limited.'),
    make('p','Review also requires a drop at least three times a simple estimate of random variation, using count variation for plays and a pooled estimate for rates. Repeat players and changing daily audiences can produce more variation. A flag is a reason to investigate, and a small sample can hide a problem.'),
    make('p','These are investigation thresholds. Check missing events, changes in opt-in, traffic and screen mix before attributing a decline to gameplay. The queue sorts data issues first, then the number of review and watch signals and the larger weekly play count.'),
    make('p','A day with no shared plays across the selected games can be a gap. A channel dropping from at least six active days and 30 events to three days or fewer also needs checking. Affected flags pause. Screen mix means a pooled rate fell while neither compact nor wide fell.'),
    make('p','Rates use pooled counts. A dash means no usable value. A single answer starts and finishes Real or AI? and Hallucination Hunter, so their completion never triggers a flag. Check views to answers instead.'),
    make('p','Full missions now count starts only after loading successfully. Daily choices behind a dialog no longer count as visible. For these measures, use Latest two settled weeks once both weeks fall entirely after the change.'),
    make('p','The first reference week begins December 30, 2026. Both weeks follow the release. The owner report stores 30 UTC dates. Export the fixed comparison January 14–28, 2027, then use the latest two settled weeks.'));
  return details;
}

function rowDetails(g) {
  const body=make('div',null,'lr-advice');
  if(g.issue) {
    body.append(make('p',g.issue+'. Check the source counts before comparing.'));
    return body;
  }
  if(g.pending) body.append(make('p','Some next-day results are missing. Return changes are withheld.'));
  if(g.mix.length) body.append(make('p','Check the screen mix for '+g.mix.map(k=>labels[k].toLowerCase()).join(' and ')+'. Neither compact nor wide rates fell. Their shares changed.'));
  if(g.before.brokenFlow||g.after.brokenFlow) body.append(make('p','View counts are inconsistent. Recheck the view funnel separately.'));
  if(g.before.flow||g.after.flow) {
    const stage=w=>w.flow?count(w.flow.views)+' views, '+count(w.flow.starts)+' starts, '+count(w.flow.finishes)+' finishes':'unavailable';
    body.append(make('p','Matched views only. Reference · '+stage(g.before)+'. Comparison · '+stage(g.after)+'.'));
  }
  const tests=experiments[g.id];
  if(g.before.plays && g.after.plays===0) body.append(make('p','No comparison starts. Check the route, sharing and event delivery before changing the game.'));
  if(tests) body.append(make('p',tests.guardrail));
  const signals=[...g.review,...g.watch];
  for(const k of signals.length?signals:metrics) {
    if(k==='completion' && singleAnswer.has(g.id)) continue;
    const p=make('p');
    const head=signals.length ? labels[k]+' fell on '+g.changes[k].lower+' of 7 matched weekdays after excluding thin days. ' : labels[k]+' · ';
    p.append(make('strong',head),tests?.[k] || 'Check the game on a small and a large screen.');
    body.append(p);
  }
  return body;
}

function resultList(rows,names) {
  const box=make('div',null,'lr-list');
  const headings=make('div',null,'lr-grid lr-labels');
  headings.setAttribute('aria-hidden','true');
  headings.append(...['Game / open for next test','Plays','Completion','Next-day return','Status'].map(text=>make('span',text)));
  box.append(headings);
  for(const g of rows) {
    const details=make('details',null,'lr-row');
    const summary=make('summary',null,'lr-grid');
    const name=make('strong',names[g.id],'lr-name');
    summary.append(name);
    for(const key of metrics) {
      const value=make('span',null,'lr-value');
      const pair=displayMetric(key,g.before)+' → '+displayMetric(key,g.after);
      const change=g.changes[key];
      const text=difference(key,change);
      const detail=key==='plays'||(g.before.plays==null&&g.after.plays==null)?'':supporting(key,g.before)+' → '+supporting(key,g.after);
      value.append(make('small',labels[key],'lr-only'),make('b',pair));
      if(change) value.append(make('small',(change.level?statusLabels[change.level]+' · ':'')+text,change.level));
      if(detail) value.append(make('small',detail,'lr-counts'));
      summary.append(value);
    }
    summary.append(make('span',statusLabels[g.status],'lr-tag '+g.status));
    details.append(summary,rowDetails(g));
    box.append(details);
  }
  return box;
}

function totals(root,report,one) {
  const a=one?.before??report.before.totals, b=one?.after??report.after.totals;
  const group=make('div',null,'lr-totals');
  for(const metric of metrics) {
    const panel=make('div');
    panel.append(make('small',labels[metric]),make('strong',displayMetric(metric,a)+' → '+displayMetric(metric,b)));
    panel.append(make('small',supporting(metric,a)+' → '+supporting(metric,b)));
    const ready=report.complete && a[metric]!=null && b[metric]!=null &&
      (metric!=='retention'||!(one?one.pending:report.results.some(g=>g.pending)));
    if(ready) panel.append(make('span',delta(b[metric]-a[metric],metric==='plays'?'':' pp'),'lr-delta'));
    group.append(panel);
  }
  root.append(group);
}

function selector(title,choices,initial) {
  const field=make('select');
  field.setAttribute('aria-label',title);
  for(const [value,name] of choices) field.add(new Option(name,value));
  field.value=initial;
  return field;
}

export function renderLaunch(root,data,names,{width='all',game='all',download,expanded=false}={}) {
  const previous=root.querySelector('.lr-wrapper');
  const open=previous?.open??expanded;
  const mode=root.querySelector('.lr-mode')?.value ??
    (data.updated.slice(0,10)>shiftDate(referenceStart,29)?'latest':'reference');
  const report=evaluateLaunch(data,Object.keys(names),{width,mode});
  const selected=game==='all'?report.results:report.results.filter(r=>r.id===game);
  const shell=make('details',null,'lr-wrapper');
  shell.open=open;
  const summary=make('summary',null,'lr-title');
  const lead=make('span');
  lead.append(make('strong','Release review'),make('small',notice(report,game==='all'?null:selected[0])));
  summary.append(lead);
  const tools=make('div',null,'lr-tools');
  const choose=selector('Weeks to compare',[['reference','First two full weeks'],['latest','Latest two settled weeks']],mode);
  choose.className='lr-mode';
  choose.onchange=()=>{
    renderLaunch(root,data,names,{width,game,download,expanded:true});
    root.querySelector('.lr-mode').focus({preventScroll:true});
  };
  const button=make('button',game==='all'?'Export all statuses':'Export comparison');
  button.type='button';
  button.onclick=()=>download(launchCSV(report,names,game),'release-'+game,report.dates.before[0],report.dates.after.at(-1));
  const statuses=Object.entries(statusLabels).filter(([status])=>selected.some(g=>g.status===status));
  const filter=selector('Game status',[['all','All statuses'],...statuses], 'all');
  if(game==='all') tools.append(filter);
  tools.prepend(choose);
  tools.append(button);
  const dates=make('div',null,'lr-periods');
  for(const [name,week] of [['Reference',report.before],['Comparison',report.after]]) {
    const col=make('div');
    col.append(make('small',name+' · '+week.days.length+'/7 settled'),make('b',range(week.dates)));
    const strip=make('div',null,'lr-week');
    strip.setAttribute('aria-hidden','true');
    for(const day of week.dates) {
      const tick=make('i',null,week.days.includes(day)?'lr-ready':week.missing.includes(day)?'lr-missing':'');
      tick.title=day;
      strip.append(tick);
    }
    col.append(strip);
    dates.append(col);
  }
  const context=(game==='all'?'All games':names[game])+' · '+({all:'All screens',compact:'Compact',wide:'Wide'})[width]+
    ' · Uses the full available report, independent of the period filter.';
  shell.append(summary,make('p',context),tools,dates);
  if(!report.complete && (report.before.days.length || report.after.days.length))
    shell.append(make('p','Partial totals cover only the settled dates shown above. Changes and alerts wait for two complete weeks.'));
  if(report.warnings.length) {
    const warning=make('p',report.warnings.join(' ')+' Paused flags for '+[...report.paused].map(k=>labels[k].toLowerCase()).join(', ')+'.','lr-warning');
    shell.append(warning);
  }
  totals(shell,report,game==='all'?null:selected[0]);
  const detail=make('p');
  detail.setAttribute('role','status');
  const list=make('div');
  const draw=()=>{
    const shown=selected.filter(g=>filter.value==='all'||g.status===filter.value);
    list.replaceChildren(shown.length ? resultList(shown,names) : make('p','No games with this status.'));
    detail.textContent=shown.length+' of '+selected.length+' shown · Reference → comparison. Select a game to see a suggested test. Rate changes are in percentage points (pp).';
  };
  filter.onchange=draw;
  draw();
  shell.append(method(),detail,list);
  root.replaceChildren(shell);
  root.hidden=false;
}
