import { skillLabel } from './follow-ups.js?v=week1';

const stamp = day => new Date(day * 86400000);
const label = (day, options) => stamp(day).toLocaleDateString('en-US', {timeZone:'UTC', ...options});
const short = day => label(day, {month:'short',day:'numeric'});

// Follow-ups are assigned only after a previous miss. An unaided solution
// on a new case is evidence of progress. Count a repeated skill just once.
export function summarizeWeek({date, days}) {
  const calendar = [];
  const improved = new Set();
  const practice = new Map();
  let played = 0, rounds = 0, solo = 0, both = false;
  for (let day = date - 6; day <= date; day++) {
    const row = days[day] || {};
    const count = Number(row.photo === true) + Number(row.claim === true);
    if (count) played++;
    if (count === 2) both = true;
    rounds += count;
    calendar.push({day, count});
    if (!skillLabel(row.skill)) continue;
    if (row.outcome === 'solo') {
      solo++;
      improved.add(row.skill);
      practice.delete(row.skill);
    } else if (row.outcome === 'guided' || row.outcome === 'miss') {
      practice.delete(row.skill);
      practice.set(row.skill, row.outcome);
    }
  }
  const latest = [...practice.keys()].at(-1);
  return {calendar, played, rounds, both, solo, improved:[...improved], practice:latest, guided:practice.get(latest)==='guided'};
}

const tick = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><path d="m3 8 3.3 3.4L13 4.6" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function calendarDay({day, count}, today) {
  const weekday = label(day, {weekday:'short'});
  const description = count ? count === 2 ? 'Both games completed' : 'One game completed' : 'No recorded game';
  const full = label(day, {weekday:'long', month:'long', day:'numeric'}) + ' · ' + description;
  return `<li aria-label="${full}" title="${full}" ${today?'aria-current="date"':''}>
    <span>${weekday}</span><b class="${count?'played':''}">${count ? tick : stamp(day).getUTCDate()}</b>
  </li>`;
}

function suggestion(week, today, context) {
  if (context.followUp) return '<button type="button" data-follow>Try your follow-up →</button>';
  if (week.practice) {
    const target = context.practiceLink?.(week.practice) || '/practice/';
    const tip = week.guided ? 'You got it with a hint. Try this skill on your own.' : 'Give this skill another try at your own pace.';
    return `<p>${tip}</p><a href="${target}">Practice · ${skillLabel(week.practice)} →</a>`;
  }
  if (today.photo && today.claim) return 'You finished both games today. Come back tomorrow for a new pair.';
  if (today.photo) return '<a href="/hallucination-hunter/">Try today’s claim challenge →</a>';
  if (today.claim) return '<a href="/real-or-ai/">Try today’s photo challenge →</a>';
  return '<a href="/#daily-challenge">Play today’s challenge →</a>';
}

export function renderWeek(snapshot, context = {}) {
  if (!snapshot) return '<p>Weekly stats are paused. Your streak still works.</p>';
  const {date, days} = snapshot;
  const week = summarizeWeek(snapshot);
  const streak = Number.isSafeInteger(context.streak) && context.streak > 0 ? context.streak : 0;
  const remaining = 7 - streak % 7;
  const progress = streak && remaining === 7 ? 'Weekly medal earned!' :
    `${remaining} more ${remaining === 1 ? 'day' : 'days'} to your next medal`;
  const badges = [
    week.both && ['Double play','Both games in a day'],
    week.solo && ['No hints','Solved a follow-up unaided'],
    week.played === 7 && ['Full week','Played all seven days'],
  ].filter(Boolean);
  const metrics = [
    [week.played,'Days played'],[week.rounds,'Games finished'],
    [week.improved.length,'Skills improved'],[week.solo,'Follow-ups solved without hints'],
  ];
  return `<section class="week" aria-labelledby="week-title">
    <div class="line"><h3 id="week-title">Your week</h3><span class="range">${short(date-6)} – ${short(date)}</span></div>
    <ol aria-label="Daily games in the last seven days">${week.calendar.map(d=>calendarDay(d,d.day===date)).join('')}</ol>
    <div class="streak"><b>${streak}-day streak</b> <span>${progress}</span></div>
    <div class="meter" aria-hidden="true"><i style="width:${100 * (streak ? (streak%7 || 7) : 0)/7}%"></i></div>
    <dl>${metrics.map(([value,name])=>`<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl>
    ${week.improved.length ? `<p class="learned">Solved on a new example without a hint · ${week.improved.map(skillLabel).join(' · ')}</p>` : ''}
    ${badges.length ? `<ul aria-label="Badges earned this week">${badges.map(([name,why])=>`<li title="${why}" aria-label="${name} · ${why}"><span aria-hidden="true">★</span> ${name}</li>`).join('')}</ul>` : ''}
    <div class="suggestion">${suggestion(week,days[date] || {},context)}</div>
    <details><summary>How your week works</summary>
      <p>Each daily game counts once per local day on this browser. Practice and replays don’t count. The streak is separate and can include days before weekly stats started.</p>
      <p>A skill counts once when you solve a new follow-up on your first try after an earlier miss. The weekly record of skills and results stays in this browser for seven days.</p>
      <p>Earn Double play for finishing both games in one day, No hints for solving a follow-up unaided, and Full week for playing all seven days.</p>
    </details>
  </section>`;
}

export const weekStyle = `
#playStats .week {
  margin: 15px 0 22px;
  padding: clamp(12px, 3.5vw, 22px);
  background: radial-gradient(ellipse at top right,#15445666,transparent 70%),#101d32;
  border: 1px solid #345675;
  border-radius: 18px;
  font-variant-numeric: tabular-nums;
}
#playStats .week h3 {font-size:21px;letter-spacing:-.03em;margin:0;color:white}
#playStats .week .range {font-size:13px;color:#ace9f9}
#playStats .week ol, #playStats .week ul {list-style:none;padding:0;margin:14px 0}
#playStats .week ol {display:grid;grid-template-columns:repeat(7,1fr);gap:4px}
#playStats .week ol li {display:grid;justify-items:center;gap:6px;color:#bdd1e9;font-size:12px}
#playStats .week ol b {display:grid;place-items:center;width:min(100%,36px);aspect-ratio:1;border-radius:50%;background:#1b2c46;border:1px solid #3d526e;color:#c3d1e6;font-size:13px;box-sizing:border-box}
#playStats .week ol .played {color:#063d38;background:#79ebca;border-color:#79ebca}
#playStats .week li[aria-current] b {outline:2px solid #89d4ff;outline-offset:2px}
#playStats .week li[aria-current] span {color:#9de5ff;font-weight:700}
#playStats .week .streak {display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px 8px;align-items:center;color:#d8e6fc;font-size:13px}
#playStats .week .streak b {color:#ffda86;font-size:15px}
#playStats .week .meter {height:6px;border-radius:6px;background:#293d59;margin:7px 0 15px}
#playStats .week .meter i {display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,#f6ac57,#ffdc88)}
#playStats .week dl {display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:0}
#playStats .week dl div {display:flex;flex-direction:column-reverse;justify-content:flex-end;background:#0b1527;border:1px solid #243954;padding:10px;border-radius:12px;min-width:0}
#playStats .week dt {font-size:12px;line-height:1.35;color:#c8d9ef;overflow-wrap:anywhere}
#playStats .week dd {font-size:25px;font-weight:700;line-height:1.2;color:#f4faff;margin:0 0 2px}
#playStats .week .learned {color:#99efd6;margin:10px 0}
#playStats .week ul {display:flex;flex-wrap:wrap;gap:6px}
#playStats .week ul li {border:1px solid #735f42;background:#342d25;border-radius:18px;color:#ffda8d;font-weight:650;font-size:12px;padding:4px 9px}
#playStats .week .suggestion {margin-top:10px;line-height:1.45;color:#c5e8ff}
#playStats .week :is(a,button) {display:flex;align-items:center;text-align:left;min-height:44px;font:600 14px/1.4 Inter,sans-serif;color:#90f2d3;background:none;border:0;padding:0;text-decoration:underline;text-underline-offset:4px}
#playStats .week details {margin:6px 0 -6px;padding:0}
#playStats .week summary {font-size:13px;color:#c3d6f4}
#playStats .week :focus-visible {outline:2px solid #87ecfa;outline-offset:2px}
@media(max-width:560px){
  #playStats .week dl {grid-template-columns:repeat(2,1fr);gap:6px}
  #playStats .week dl div {padding:8px 9px}
  #playStats .week ol {gap:5px}
  #playStats .week ol li {font-size:11px}
  #playStats .week ol b {max-width:30px}
  #playStats .week .range {font-size:12px}
}
`;
