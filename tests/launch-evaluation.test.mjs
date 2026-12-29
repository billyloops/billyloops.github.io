import test from 'node:test';
import assert from 'node:assert/strict';
import {games} from '../assets/engagement-schema.js';
import {evaluateLaunch, referenceStart, shiftDate, windows} from '../play-the-news/dashboard/launch-model.js';

const ids=Object.keys(games);
function report(today='2027-01-14',fn=()=>[10,6,2],count=30) {
  const updated=today+'T01:23:45Z';
  const days=Array.from({length:count},(_,i)=>{
    const day=shiftDate(today,-i);
    const rows=Object.fromEntries(ids.map(id=>{
      const [players,finishes,returns]=fn(id,day,i);
      return [id,{players,finishes,next_day_returns:i<2 ? null : returns}];
    }));
    return {day,games:rows};
  });
  return {days,updated};
}
const item=(r,id='wingman')=>r.results.find(g=>g.id===id);
const starts=(id,day)=>day<'2027-01-06' ? [20,16,6] : [10,4,1];

test('The launch day and following-day observations are excluded from the first cohort',()=>{
  assert.equal(referenceStart,'2026-12-30');
  const timing=windows('2026-12-29T22:00:00Z');
  assert.deepEqual([timing.before[0],timing.before.at(-1),timing.after[0],timing.after.at(-1),timing.ready],
    ['2026-12-30','2027-01-05','2027-01-06','2027-01-12','2027-01-14']);
  for (const [today,b,a] of [['2026-12-29',0,0],['2026-12-31',0,0],['2027-01-01',1,0],
                            ['2027-01-06',6,0],['2027-01-07',7,0],['2027-01-13',7,6]]) {
    const result=evaluateLaunch(report(today,starts),ids);
    assert.deepEqual([result.before.days.length,result.after.days.length],[b,a]);
    assert.equal(result.before.totals.plays,b?b*ids.length*20:null);
    assert.equal(result.reviews,0);
    assert.equal(result.watches,0);
    assert.ok(result.results.every(g=>g.status==='waiting' && !Object.keys(g.changes).length));
  }
});

test('Complete windows compare raw plays and percentage points with weekday persistence',()=>{
  const r=evaluateLaunch(report(undefined,starts),ids);
  const game=item(r);
  assert.equal(r.complete,true);
  assert.equal(r.before.totals.plays,140*ids.length);
  assert.deepEqual(game.review,['plays','completion','retention']);
  assert.deepEqual(game.changes.plays,{delta:-70,relative:-50,lower:7,level:'review'});
  assert.equal(game.changes.completion.delta,-40);
  assert.equal(game.changes.retention.delta,-20);
  assert.equal(r.reviews,ids.length);
  for(const single of ['photo','claim']) {
    assert.deepEqual(item(r,single).review,['plays','retention']);
  }
});

test('Rates pool player-days, keep a real zero and do not treat a pending return as zero',()=>{
  const data=report(undefined,(id,day)=>day==='2027-01-06'?[94,47,0]:[1,1,0]);
  const r=evaluateLaunch(data,ids);
  assert.equal(r.after.totals.plays,ids.length*100);
  assert.equal(item(r).after.completion,53);
  assert.equal(item(r).after.retention,0);
  assert.equal(item(r).after.eligible,100);
  assert.equal(item(r).changes.retention.relative,null);
  assert.equal(item(r).changes.completion.level,'watch');
  data.days.find(d=>d.day==='2027-01-06').games.wingman.next_day_returns=null;
  const next=item(evaluateLaunch(data,ids));
  assert.equal(next.after.eligible,6);
  assert.equal(next.pending,true);
  assert.equal(next.changes.retention,undefined);
});

test('One-day shocks and thin rates stay on watch, not in the sustained regression queue',()=>{
  const r=evaluateLaunch(report(undefined,(id,day)=>{
    if(id==='arena') return day==='2027-01-02' ? [400,200,100] : [20,10,5];
    return day<'2027-01-06' ? [4,4,2] : [3,2,0];
  }),ids);
  assert.equal(item(r,'arena').changes.plays.lower,1);
  assert.equal(item(r,'arena').status,'watch');
  assert.equal(item(r).status,'watch');
  assert.equal(r.reviews,0);
});

test('No activity is different from a vanished title and no baseline is different from growth',()=>{
  const empty=evaluateLaunch(report(undefined,(id,d)=>d<'2027-01-06'?[10,9,3]:[0,0,0]),ids);
  assert.equal(empty.quiet,true);
  assert.equal(empty.after.totals.plays,0);
  assert.equal(empty.after.totals.retention,null);
  assert.equal(item(empty).status,'quiet');
  const r=evaluateLaunch(report(undefined,(id,d)=>(id==='arena')===(d<'2027-01-06')?[10,6,1]:[0,0,0]),ids);
  assert.deepEqual(item(r,'arena').review,['plays']);
  assert.equal(item(r).status,'new');
  assert.equal(item(r).changes.plays.relative,null);
  assert.equal(item(r).changes.completion,undefined);
});

test('Missing dates, duplicate days, invalid counts and incompatible screen splits cannot generate a false alert',()=>{
  const data=report(undefined,starts);
  const missing=data.days.splice(3,1)[0];
  const incomplete=evaluateLaunch(data,ids);
  assert.equal(incomplete.complete,false);
  assert.deepEqual(incomplete.missing,[missing.day]);
  assert.equal(incomplete.reviews,0);
  data.days.push(missing,missing);
  assert.throws(()=>evaluateLaunch(data,ids),/unique/);
  data.days.pop();
  missing.games.wingman.finishes=200;
  missing.games.arena.next_day_returns=1000;
  delete missing.games.hand;
  const bad=evaluateLaunch(data,ids);
  assert.equal(bad.invalid,3);
  assert.equal(bad.after.totals.plays,null);
  assert.equal(item(bad).status,'invalid');
  assert.equal(item(bad,'guide').status,'review');
  const all=report();
  for(const day of all.days) {
    const wide=Object.fromEntries(ids.map(id=>[id,{players:0,finishes:0,next_day_returns:day.games[id].next_day_returns===null?null:0}]));
    day.widths={compact:{games:structuredClone(day.games)},wide:{games:wide}};
  }
  assert.equal(evaluateLaunch(all,ids,{width:'wide'}).before.totals.plays,0);
  all.days[2].widths.wide.games.wingman.players++;
  for (const width of ['compact','wide','all']) {
    assert.equal(item(evaluateLaunch(all,ids,{width})).status,'invalid');
  }
});

test('Latest closed weeks remain usable after the original reference rolls out of the 30-day feed',()=>{
  const data=report('2027-02-21');
  assert.equal(evaluateLaunch(data,ids).missing.length,14);
  const r=evaluateLaunch(data,ids,{mode:'latest'});
  assert.deepEqual([r.dates.before[0],r.dates.after.at(-1)],['2027-02-06','2027-02-19']);
  assert.equal(item(r).status,'steady');
});

test('Zero-filled gaps or collapsed outcomes warrant a coverage check before game changes',()=>{
  const silent=report(undefined,(id,d)=>d==='2027-01-08'?[0,0,0]:starts(id,d));
  const r=evaluateLaunch(silent,ids);
  assert.equal(r.complete,true);
  assert.equal(r.quiet,false);
  assert.equal(r.paused.size,3);
  assert.equal(r.reviews+r.watches,0);
  assert.match(r.warnings[0],/7 → 6/);
  const channels=report(undefined,(id,d)=>d<'2027-01-06'?[50,30,12]:[50,0,0]);
  const lost=evaluateLaunch(channels,ids);
  assert.deepEqual([...lost.paused],['completion','retention']);
  assert.equal(lost.reviews+lost.watches,0);
  assert.equal(item(lost).after.retention,0);
  assert.equal(item(lost).status,'quiet');
});

test('A screen-specific outage pauses pooled flags without suppressing independent wide data',()=>{
  const data=report(undefined,starts);
  for (const day of data.days) {
    const silent=day.day>='2027-01-06' && day.day<='2027-01-09';
    const wide=structuredClone(day.games),compact=structuredClone(day.games);
    for (const id of ids) for (const k of Object.keys(wide[id])) {
      if(wide[id][k]===null) continue;
      if(silent) compact[id][k]=0;
      day.games[id][k]=wide[id][k]+compact[id][k];
    }
    day.widths={compact:{games:compact},wide:{games:wide}};
  }
  const r=evaluateLaunch(data,ids);
  assert.equal(r.reviews,0);
  assert.match(r.warnings[0],/Compact/);
  assert.equal(evaluateLaunch(data,ids,{width:'compact'}).reviews,0);
  assert.equal(evaluateLaunch(data,ids,{width:'wide'}).reviews,ids.length);
});

test('Screen mix can lower both pooled rates while neither width worsens',()=>{
  const data=report(undefined,(id,d)=>d<'2027-01-06'?[100,83,46]:[100,27,14]);
  for(const d of data.days) {
    const compact=structuredClone(d.games),wide=structuredClone(d.games);
    for(const id of ids) {
      const players=d.day<'2027-01-06'?10:90;
      compact[id]={players,finishes:players*.2,next_day_returns:d.games[id].next_day_returns==null?null:players*.1};
      wide[id]={players:100-players,finishes:(100-players)*.9,next_day_returns:d.games[id].next_day_returns==null?null:(100-players)*.5};
    }
    d.widths={compact:{games:compact},wide:{games:wide}};
  }
  const r=evaluateLaunch(data,ids);
  assert.equal(r.reviews+r.watches,0);
  assert.equal(item(r).changes.completion.delta,-56);
  assert.deepEqual(item(r).mix,['completion','retention']);
  assert.equal(item(r).status,'mix');
});

test('Modest noisy movements and a single busy day with thin support remain on watch',()=>{
  const small=report(undefined,(id,d)=>d<'2027-01-06'?[10,6,2]:[10,5,1]);
  const s=item(evaluateLaunch(small,ids));
  assert.equal(s.changes.completion.lower,7);
  assert.deepEqual(s.watch,['completion','retention']);
  assert.deepEqual(s.review,[]);
  const thin=report(undefined,(id,d,i)=>id!=='wingman'?[10,6,3]:i%7===0 ? [150,d<'2027-01-06'?140:30,0]:[1,d<'2027-01-06'?1:0,0]);
  const g=item(evaluateLaunch(thin,ids));
  assert.equal(g.changes.completion.lower,1);
  assert.equal(g.status,'watch');
});

test('View funnels never replace game counts and invalid matched steps are called out separately',()=>{
  const data=report(undefined,starts);
  for(const d of data.days) d.exposure={wingman:{views:10,starts:3,finishes:1}};
  const before=item(evaluateLaunch(data,ids)).before;
  assert.equal(before.plays,140);
  assert.deepEqual(before.flow,{views:70,starts:21,finishes:7});
  data.days[2].exposure.wingman.views=1;
  const after=item(evaluateLaunch(data,ids)).after;
  assert.equal(after.brokenFlow,true);
  assert.equal(after.flow,null);
  assert.equal(after.plays,70);
});

test('CSV preserves source time, denominators, selected screen, labels, eligibility and planned tests',async()=>{
  const {launchCSV}=await import('../play-the-news/dashboard/launch-export.js');
  const {experiments}=await import('../play-the-news/dashboard/launch-actions.js');
  assert.deepEqual(Object.keys(experiments).sort(),[...ids].sort());
  assert.ok(ids.every(id=>['plays','completion','retention','guardrail'].every(k=>experiments[id][k])));
  const r=evaluateLaunch(report(undefined,starts),ids);
  const csv=launchCSV(r,games);
  assert.equal(csv.trim().split('\r\n').length,ids.length+1);
  const single=launchCSV(r,{...games,wingman:' =2+2, "wing"'},'wingman');
  assert.equal(single.trim().split('\r\n').length,2);
  assert.ok(single.includes('"\' =2+2, ""wing"""'));
  assert.ok(single.includes('"2027-01-14T01:23:45Z"'));
  assert.ok(single.includes('140,112,80,42,140,30,70,28,40,7,70,10,-70,-50,-40,-20,7,7,7'));
  const partial=launchCSV(evaluateLaunch(report('2026-12-29'),ids),games,'news');
  assert.ok(partial.includes('"Waiting"'));
  assert.ok(!partial.includes('NaN')&&!partial.includes('undefined'));
});
