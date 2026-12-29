import { SHOWCASE_ITEMS } from './showcase-items.js';
import { picks } from './picks.js';
import { catalog } from './search-catalog.js?v=mission36';

// Only loaded when someone opens search. Neither queries nor matches leave this page.
const aliases = new Map([
  ['teachers','teacher'], ['teaching','teacher'], ['activities','activity'], ['games','game'],
  ['lessons','lesson'], ['quizzes','quiz'], ['scams','scam'], ['worksheets','worksheet'],
  ['sheets','worksheet'], ['sheet','worksheet'], ['printables','printable'], ['print','printable'],
  ['pdfs','pdf'], ['slides','slide'], ['adventures','adventure'], ['kids','kid'], ['parents','parent'],
  ['photos','photo'], ['images','image'], ['prompts','prompt'], ['keys','key'], ['answers','answer'],
  ['summaries','summary'], ['minutes','min'], ['minute','min'], ['days','day'], ['five','5'],
  ['grades','grade'], ['6th','6'], ['7th','7'], ['8th','8'], ['scammers','scam'],
  ['plans','plan'], ['resources','resource'], ['students','student'], ['characters','character'],
  ['apps','app'], ['videos','video'], ['references','reference'], ['sources','source'],
  ['ringers','ringer'], ['challenges','challenge'], ['labs','lab'], ['missions','mission'],
  ['robots','robot'],
]);
const skip = new Set(['a','an','the','for','and','to','in','on','of','with','how','do','i','is','can','find']);
function tokens(value) {
  const words = value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
    .replace(/\bartificial intelligence\b/g,'ai').replace(/\bwork[ -]sheets?\b/g,'worksheet')
    .replace(/['’]s\b/g,'').replace(/\b(\d+)(day|minute|min)\b/g,'$1 $2').match(/[a-z0-9]+/g) || [];
  return words.filter(word => !skip.has(word)).map(word => aliases.get(word) || word);
}

// One insertion, deletion, substitution or adjacent transposition. Don't guess short acronyms.
function nearby(a,b) {
  if (a.length < 4 || b.length < 4 || Math.abs(a.length-b.length)>1) return false;
  if (a.length > b.length) [a,b] = [b,a];
  let i=0;
  while (i<a.length && a[i]===b[i]) i++;
  if (a.length!==b.length) return a.slice(i)===b.slice(i+1);
  return a.slice(i+1)===b.slice(i+1) ||
    (a[i]===b[i+1] && a[i+1]===b[i] && a.slice(i+2)===b.slice(i+2));
}

const featured = [
  '/#daily-challenge', '/games/', '/teachers/', '/teachers/ai-games-and-worksheets/',
  '/teachers/ai-literacy-challenge/', '/passport/#family-adventures'
];
const shortcuts = new Map([
  ['game','/games/'], ['classroom','/teachers/'], ['teacher','/teachers/'], ['lesson','/teachers/'],
  ['activity','/teachers/'], ['worksheet','/teachers/student-pack.pdf'], ['pdf','/teachers/student-pack.pdf'],
  ['printable','/teachers/student-pack.pdf'], ['answer key','/teachers/teacher-pack.pdf'],
  ['scam','/spot-the-scam/'], ['ai literacy','/teachers/ai-literacy-challenge/'],
  ['family','/family/'], ['adventure','/passport/#family-adventures'], ['daily','/#daily-challenge'],
  ['robot','/family/mission/'],
  ['character','/family/'], ['lesson plan','/teachers/'], ['ai lesson','/teachers/'],
  ['printable worksheet','/teachers/student-pack.pdf'], ['teacher resource','/teachers/'],
  ['ai','/games/'], ['play','/games/'], ['prompt','/games/fix-the-prompt/']
]);

function indexItem(item) {
  const title = tokens(item.label);
  const host = item.host || '';
  const tags = tokens([item.group, item.kind, item.terms, host,
    item.kind==='Game' ? 'play' : '', item.kind==='Lesson' ? 'activity plan' : ''].join(' '));
  return { item, title, words:[...new Set([...title,...tags])] };
}

function score({item,title,words}, query, phrase) {
  let points = 0;
  for (const word of query) {
    if (title.includes(word)) points += 12;
    else if (item.host===word) points += 10;
    else if (words.includes(word)) points += 7;
    else if (title.some(t => t.startsWith(word))) points += 5;
    else if (words.some(t => t.startsWith(word))) points += 3;
    else return 0;
  }
  if (item.href && shortcuts.get(phrase)===item.href) points += 80;
  if (title.join(' ')===phrase) points += 50;
  else if (title.join(' ').includes(phrase)) points += 6;
  if (item.kind==='Adventure') points += 10;
  if (item.host && query.includes(item.host)) {
    if (item.kind==='Adventure' && query.every(t => title.includes(t))) points += 22;
    if (['Game','Create'].includes(item.kind)) points += 18;
  }
  // Show the lesson before its ancillary files, unless a format was requested.
  if (item.kind==='Lesson' && !query.some(t => ['pdf','worksheet','printable','slide','answer','key'].includes(t))) points += 4;
  return points;
}

export function createSearch(commands=[]) {
  // Join canonical paths with existing actions so keyboard launchers still run in place.
  const actions = new Map(commands.filter(c => c.href).map(c => [c.href,c]));
  const content = catalog.map(entry => {
    const action = actions.get(entry.href);
    return action ? {...action,...entry,terms:entry.terms+' '+action.label} : entry;
  });
  const byPath = new Map(content.map(item => [item.href,item]));
  const entries = [...content, ...commands.filter(c => !byPath.has(c.href))];
  const destinations = new Map(entries.filter(c => c.href).map(c => [c.href,c]));
  const aliases = new Map();
  for (const {url,title,tags,category} of SHOWCASE_ITEMS) {
    if (!destinations.has(url)) {
      entries.push({href:url,label:title,kind:category==='glassbox-labs'?'Lab':'Activity'});
    }
    aliases.set(url,[title,...tags].join(' '));
  }
  const index = entries.map(item => {
    const extra = aliases.get(item.href);
    return indexItem(extra ? {...item,terms:[item.terms,extra].join(' ')} : item);
  });
  // Descriptions are a fallback so broad words don't displace precise title matches.
  const descriptions = Object.entries(picks).map(([href,[label,,description,,tags]]) =>
    indexItem({href,label,kind:'Activity',terms:description+' '+tags}));
  const dictionary = [...new Set(index.filter(row => row.item.href).flatMap(row => row.words))];
  const initial = [
    ...featured.map(href => ({...byPath.get(href),group:'Start here'})),
    ...content.filter(item => item.kind==='Adventure').map(item => ({...item,group:'Family adventures'})),
    ...commands.filter(c => !featured.includes(c.href)),
  ];

  function rank(query, corrected=false) {
    const phrase = query.join(' ');
    return index.filter(row => !corrected || row.item.href)
      .map(row => ({item:row.item, points:score(row,query,phrase)}))
      .filter(row => row.points>0)
      .sort((a,b) => b.points-a.points).map(row => row.item);
  }
  return value => {
    if (!value.trim()) return {items:initial};
    const query = [...new Set(tokens(value.slice(0,100)))];
    if (!query.length) return {items:[]};
    const items = rank(query);
    if (items.length) return {items};
    const described = descriptions.filter(row => score(row,query,query.join(' '))>0);
    if (described.length) return {items:described.map(row=>row.item)};
    // Only offer typo matches on known destinations. Never fuzzy-match a control or a file command.
    const fixed = query.map(word => dictionary.includes(word) ? word : dictionary.find(t => nearby(word,t)) || word);
    if (fixed.join(' ')===query.join(' ')) return {items:[]};
    const alternatives = rank(fixed,true);
    return {items:alternatives, correction:alternatives.length ? fixed.join(' ') : ''};
  };
}
