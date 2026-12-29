import {pickCards, pickSteps} from './pick-catalog.js';

// The browser also stores a small set of local-only lesson counters.
export const missions = {
  hand: 'Fool the Hand', racing: 'Neural Racing', sketch: 'Sketch Sense',
  walk: 'Teach Billy to Walk', playground: 'AI Playground', duel: 'Human vs. AI',
  loophole: 'Loophole Bot', sculptor: 'Static Sculptor', pixel: 'Pixel Sabotage',
  mountain: 'Blind Mountain',
  compass: 'Vector Compass',
  forger: 'Forger vs. Detective',
};
export const labs = {
  llm: 'Next word', swarm: 'Swarm', evolve: 'Evolution', slam: 'Mapping', arm: 'Robot arm',
};
export const stages = ['play', 'discover', 'engineer'];
export const channels = ['link', 'copy', 'download', 'share'];
export const layouts = ['compact', 'wide'];
const lessonActions = ['begin','finish','open','download','home','game','lesson'];
const comparisonActions = ['start','finish','answer','correct','solve','replay'];
const comparisonCodes = new Set();
for (const layout of layouts) {
  for (const variant of ['guided', 'choice']) {
    for (const action of comparisonActions) {
      comparisonCodes.add(layout + '/lesson/loophole/' + variant + action);
    }
  }
}
export function comparisonTotals(count, variant) {
  return Object.fromEntries(comparisonActions.map(action => [
    action, count('lesson/loophole/' + variant + action),
  ]));
}
export function loopholeTotals(count) {
  const n = key => count('lesson/loophole/'+key);
  const sources = {home:n('home')+count('classful/home'), game:n('game')+count('classful/game'), lesson:n('lesson')};
  return {
    plays:count('start/loophole'), tutorialStarts:n('begin'), tutorialCompletions:n('finish'),
    pdfOpens:n('open'), downloadRequests:n('download'),
    classfulClicks:sources.home+sources.game+sources.lesson, sources,
  };
}
export function bundleTotals(count) {
  const loophole = count('bundle/loophole'), racing = count('bundle/racing');
  return {loophole, racing, total:loophole+racing};
}
// The one-round visitor trial is separate from the all-round device stats.
export const trialArms = ['choice','guided'];
export const trialOutcomes = ['start','flag','correct','miss','solve','replay'];
// Public requests have a small fixed vocabulary. In D1 the UTC offset is
// immediately collapsed into the first day's bucket. No device key crosses the wire.
export const dailyGames = ['photo', 'claim'];
export const dailySteps = ['view', 'finish', 'check'];
export const returnOffsets = ['zero','one','two','three','four','five','six','seven','eight'];
export function dailyTotals(count) {
  const percent = (n, d) => d > 0 && n <= d ? Math.round(1000 * n / d) / 10 : null;
  const group = games => {
    const [views, finishes, checks] = dailySteps.map(step =>
      games.reduce((sum, game) => sum + count('daily/' + game + '/' + step), 0));
    return { views, finishes, checks, completionPct: percent(finishes, views), checkPct: percent(checks, finishes) };
  };
  return {...group(dailyGames), photo:group(['photo']), claim:group(['claim']), daysPlayed:count('daily/day/played')};
}
const roundActions = ['start','finish','retry','replay','home'];
export const rooftopActions = ['start','finish','retry','restart','timeout','daily','delivered','dayone','daythree','dayfive','dayseven','tutorial','guided','skip','equipped','card','download','share'];
// Detail events count every attempt. The separate games buckets deduplicate
// daily starts and wins, including an attempt resumed on another page.
const episodeActions = ['home','open','start','finish','resume','replay','card','share','download'];
// Agent Safety Scores have 21 possible five-point values. The score
// opt-in is separate from general gameplay. Never accept free-form text.
export const agentScores = Array.from({length:21}, (_,i) => 'score'+String.fromCharCode(97+i));
export const newsLabActions = {
  hub:['home','open'], labmoney:episodeActions, labdetective:episodeActions,
  labagent:[...episodeActions,'run','retry','stop','revise',...agentScores],
};
const arcadeActions = {
  loophole:roundActions,
  prompt:[...roundActions,'copycozy','copymovie'],
};
export function arcadeTotals(count) {
  return Object.fromEntries(Object.entries(arcadeActions).map(([game, actions]) => [
    game, Object.fromEntries(actions.map(action => [action, count('arcade/'+game+'/'+action)])),
  ]));
}
// The two guided versions and full missions have independent finish lines.
export const games = {
  latent:'Latent Odyssey 3D', redTeam:'AI Safety Red-Team Gauntlet',
  labmoney:'AI News Lab · The $20 AI Challenge', labdetective:'AI News Lab · The Deepfake Detective',
  labagent:'AI News Lab · AI Agent Gone Rogue',
  echoTide:'Echo Tide: Abyssal Swarm 3D', agentLab:'Glass-Box AI Agent Lab',
  arena:'Blind Frontier Model Arena',
  alignment:'Alignment Protocol', xray:'Prompt X-Ray',
  rooftop:'Rooftop Pizza Run 3D',
  studioStar:'Creator Studio · Star Collector', studioPizza:'Creator Studio · Rooftop Pizza Run', studioReef:'Creator Studio · Coral Quest',
  news:'Play the News', photo:'Real or AI?', claim:'Hallucination Hunter',
  scam:'Spot the Scam', weekly:'Weekly Challenge', trail:'Trust Trail',
  bounce:'Hidden Bounce', prompt:'Fix the Prompt', bot:'Loophole Bot · Guided',
  guide:'Neural Racing · Guided', wingman:'Wingman AI',
  ...missions, racing:'Neural Racing · Full', loophole:'Loophole Bot · Full',
};
export const resources = ['project','sheet','key','preview','printsheet','printkey'];
export const checks = ['right','wrong','recovered','missed'];
const allowed = new Set();
for (const width of layouts) {
  for (const key of Object.keys(pickCards)) for (const step of pickSteps) {
    allowed.add(width+'/pick/'+key+'/'+step);
    if (step !== 'shown') allowed.add(width+'/pick/'+key+'/late'+step);
  }
  allowed.add(width+'/echo/launch');
  for (const type of resources) allowed.add(width+'/resources/'+type);
  for (const game of dailyGames) for (const result of checks) allowed.add(width+'/checks/'+game+'/'+result);
  for (const id of Object.keys(games)) {
    const prefix = id === 'news' ? 'news' : 'games/'+id;
    for (const step of ['start','finish','return','late','view','seenstart','seenfinish','seenlate']) allowed.add(width+'/'+prefix+'/'+step);
  }
}
for (const layout of layouts) {
  for (const [id, actions] of Object.entries(newsLabActions)) {
    for (const action of actions) allowed.add([layout,'newslab',id,action].join('/'));
  }
  // Preserve the two-game arcade_daily SQL view. Rooftop has separate report totals.
  for (const action of rooftopActions) allowed.add([layout,'arcade','rooftop',action].join('/'));
  for (const [game, actions] of Object.entries(arcadeActions)) {
    for (const action of actions) allowed.add([layout,'arcade',game,action].join('/'));
  }
  for (const game of dailyGames) for (const action of dailySteps) {
    allowed.add([layout,'daily',game,action].join('/'));
  }
  allowed.add(layout+'/daily/day/played');
  for (const key of ['first', ...returnOffsets]) allowed.add(layout+'/daily/cohort/'+key);
  for (const arm of trialArms) for (const outcome of trialOutcomes) {
    allowed.add([layout,'bottrial',arm,outcome].join('/'));
  }
}
for (const layout of layouts) {
  for (const action of lessonActions) allowed.add([layout,"lesson","loophole",action].join("/"));
  for (const action of ['bundle/loophole','bundle/racing','page/home','page/night','lesson/hero','classful/home','classful/game']) {
    allowed.add(layout + '/' + action);
  }
  for (const kind of ['first', 'return']) allowed.add([layout, 'visit', kind].join('/'));
  for (const id of Object.keys(labs)) {
    for (const kind of ['lab', 'quick']) allowed.add([layout, kind, id].join('/'));
  }
  for (const id of Object.keys(missions)) {
    for (const kind of ['start', 'complete', 'launch']) allowed.add([layout, kind, id].join('/'));
    for (const kind of ['step', 'exit']) {
      for (const stage of stages) allowed.add([layout, kind, id, stage].join('/'));
    }
    for (const channel of channels) allowed.add([layout, 'share', id, channel].join('/'));
  }
}
export const shareableCode = code => allowed.has(code);
// Only the collector can create a returned count in a past cohort.
const returnCodes = new Set(layouts.map(layout => layout+'/daily/cohort/returned'));
export const reportableCode = code => shareableCode(code) || returnCodes.has(code);
export const validCode = code => reportableCode(code) || comparisonCodes.has(code);
export function encode(layout, event, id, detail) {
  const parts = [layout, event, id];
  if (detail !== undefined) parts.push(detail);
  if (!parts.every(p => typeof p === 'string' && /^[a-z]+$/.test(p))) return null;
  const code = parts.join('/');
  return validCode(code) ? code : null;
}

export function summarize(days, filter = 'all') {
  const counts = {};
  for (const values of Object.values(days)) {
    for (const [code, n] of Object.entries(values)) {
      if (!validCode(code) || !Number.isSafeInteger(n) || n <= 0) continue;
      const [layout, ...parts] = code.split('/');
      if (filter !== 'all' && layout !== filter) continue;
      // Opening a mission always shows Play. Later tab changes have their own events.
      if (parts[0] === 'start') {
        const key = 'step/'+parts[1]+'/play';
        counts[key] = (counts[key] || 0) + n;
      }
      for (let len = 1; len <= parts.length; len++) {
        const k = parts.slice(0, len).join('/');
        counts[k] = (counts[k] || 0) + n;
      }
    }
  }
  return k => counts[k] || 0;
}

export function lessonTotals(count) {
  return {
    visits: count('visit'), homepageViews: count('page/home'), gameNightViews: count('page/night'),
    launches: count('launch'), completions: count('complete'),
    loopholeLaunches: count('launch/loophole'), loopholeCompletions: count('complete/loophole'),
    lessonJumps: count('lesson/hero'), classfulClicks: loopholeTotals(count).classfulClicks,
    fromHomepage: loopholeTotals(count).sources.home, fromGame: loopholeTotals(count).sources.game, fromLesson: loopholeTotals(count).sources.lesson,
  };
}
