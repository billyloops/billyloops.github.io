import {pickCards, pickSteps} from '../../assets/pick-catalog.js';
import {percent} from './metrics.js';

const blank = () => ({shown:0, clicked:0, started:0, completed:0, consistent:true});
const labels = ['Shown','Clicked','Started','Completed'];
const family = [...new Set(Object.values(pickCards).map(pick => pick.name))];
const byVolume = (a,b) => b.completed-a.completed || b.shown-a.shown || a.name.localeCompare(b.name);

// Missing days predate measurement. Keep zero days in the range. One dropped
// request can leave a partial sequence, so avoid reporting misleading rates.
export function summarizePicks(days) {
  const measured = days.filter(d => d.picks !== undefined);
  if (!measured.length) return null;
  const total = blank(), rows = new Map(), daily = [];
  const hosts = new Map(family.map(name => [name, {name, ...blank()}]));
  for (const {day,picks} of measured) {
    if (!picks || typeof picks !== 'object' || Array.isArray(picks)) return null;
    for (const [key, values] of Object.entries(picks)) {
      const card = pickCards[key];
      if (!card || !pickSteps.every(step => Number.isSafeInteger(values?.[step]) && values[step]>=0)) return null;
      const consistent = pickSteps.every((step,i) => !i || values[step]<=values[pickSteps[i-1]]);
      if (!rows.has(key)) rows.set(key,{...card,...blank()});
      for (const target of [rows.get(key),hosts.get(card.name),total]) {
        for (const step of pickSteps) {
          target[step] += values[step];
          if (!Number.isSafeInteger(target[step])) return null;
        }
        if (!consistent) target.consistent = false;
      }
      daily.push({day,card,values});
    }
  }
  return {total, hosts:[...hosts.values()].sort(byVolume), cards:[...rows.values()].sort(byVolume),
    daily, since:measured.at(-1).day, through:measured[0].day};
}

export function picksCSV(summary, width) {
  const quote = s => '"' + s.replaceAll('"','""') + '"';
  const rows = ['day_utc,screen,character,from,recommendation,' + pickSteps.join(',')];
  for (const {day,card,values} of summary.daily) {
    rows.push([day,width,quote(card.name),quote(card.from),quote(card.title),
      ...pickSteps.map(step => values[step])].join(','));
  }
  return rows.join('\r\n')+'\r\n';
}

export function renderPicks(root, days, width, {node,number,pct,short,download}) {
  root.replaceChildren();
  root.hidden = !days;
  if (!days) return;
  const report = summarizePicks(days);
  const header = node('div','');
  header.className = 'line';
  const heading = node('h2','Family picks');
  heading.id = 'picksHeading';
  header.append(heading);
  root.append(header);
  if (!report) {
    root.append(node('p','Recommendation data is unavailable for these dates.'));
    return;
  }
  const {total,hosts,cards,since,through} = report;
  const dates = since === through ? short(since) : short(since)+' – '+short(through);
  root.append(node('p',dates+' UTC · Opted-in recommendations after a round. Each new card can count once.'));
  const figures = node('div','');
  figures.className = 'figures';
  pickSteps.forEach((step,i) => {
    const figure = node('div','');
    const rate = i && total.consistent ? percent(total[step],total[pickSteps[i-1]]) : null;
    const caption = ['Visible cards','of displays','of clicks','of starts'][i];
    figure.append(node('span',labels[i]),node('strong',number(total[step])),
      node('small',i ? pct(rate)+' '+caption : caption));
    figures.append(figure);
  });
  root.append(figures);
  if (!cards.length) {
    root.append(node('p','No shared picks yet for this period and screen size. Character and game comparisons will appear here after the first display.'));
  } else {
    const button = node('button','Download picks CSV');
    button.onclick = () => download(picksCSV(report,width),'family-picks',since,through);
    header.append(button);
    if (!total.consistent) root.append(node('p','Some steps are missing. Rates are hidden for affected rows and totals.'));
    table(root,hosts,false);
    const detail = node('details','');
    detail.append(node('summary','By recommendation ('+cards.length+')'));
    table(detail,cards,true);
    root.append(detail);
  }
  const how = node('details','');
  how.append(node('summary','How we count picks'),
    node('p','Shown means at least half a card came into view in a visible tab or someone activated it first. Clicked includes keyboard and new-tab opens. A click can lead to one start and one finish in the same tab within 30 minutes. For arcade missions, launching into play counts as a start.'),
    node('p','The original display sets the screen size and UTC day. The game’s usual play and finish rules apply. These are card counts, so one player can appear more than once. Daily practice, archived rounds and weekly family voting are excluded. Compare rates alongside the number of displays.'));
  root.append(how);

  function table(parent, items, detail) {
    const wrap = node('div','');
    wrap.className = 'scroll';
    wrap.tabIndex = 0;
    wrap.setAttribute('role','region');
    const title = detail ? 'Recommendation' : 'Character';
    wrap.setAttribute('aria-label','Family picks by '+title.toLowerCase());
    const table = node('table',''), head = table.createTHead().insertRow(), body = table.createTBody();
    const headings = [title,...labels,'Clicks / shown','Completed / shown'];
    for (const label of headings) {
      const th = node('th',label);
      th.scope = 'col';
      head.append(th);
    }
    for (const item of items) {
      const row = body.insertRow();
      row.setAttribute('role','row');
      const name = node('th',detail ? item.title : item.name);
      name.scope = 'row';
      if (detail) name.append(node('small',item.name+' · From '+item.from));
      row.append(name);
      const values = pickSteps.map(step => number(item[step]));
      for (const step of ['clicked','completed']) {
        values.push(pct(item.consistent ? percent(item[step],item.shown) : null));
      }
      values.forEach((value,i) => {
        const cell = row.insertCell();
        const label = node('small',headings[i+1]);
        label.setAttribute('aria-hidden','true');
        cell.append(label,value);
      });
    }
    wrap.append(table);
    parent.append(wrap);
  }
}
