import {gamesReport} from './games-report.mjs';
import {bundleTotals, loopholeTotals, dailyTotals, returnOffsets, reportableCode, shareableCode,
  summarize, lessonTotals, missions, stages, labs, channels, arcadeTotals, layouts} from '../assets/engagement-schema.js';

const headers = {
  'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff',
  'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",
  'Referrer-Policy':'no-referrer', 'X-Robots-Tag':'noindex, nofollow',
};
const empty = status => new Response(null, {status, headers});
const since = "date('now','-29 days')";

// The test Worker has no binding to the real counters. Never allow both.
function database(env) {
  if (env.STAGING_DB && env.DB) return null;
  return env.STAGING_DB || env.DB;
}

// These are counts of events received, not linked visitor records. Missing
// events or a UTC boundary can put a numerator above its denominator.
function trialTotals(count) {
  const pct = (n, d) => d > 0 && n <= d ? Math.round(1000 * n / d) / 10 : null;
  function variant(arm) {
    const n = action => count('bottrial/' + arm + '/' + action);
    const starts = n('start'), flags = n('flag'), correct = n('correct'), misses = n('miss');
    const answers = correct + misses, solves = n('solve'), replays = n('replay');
    return {
      starts, flags, correct, misses, answers, solves, replays,
      learningPct:pct(correct, starts), accuracyPct:pct(correct, answers),
      flagPct:pct(flags, starts), solvePct:pct(solves, starts), replayPct:pct(replays, starts),
    };
  }
  return {guided:variant('guided'), choice:variant('choice')};
}

function totals(days, width, returnStats) {
  const count = summarize(days, width);
  const map = (keys, f) => Object.fromEntries(keys.map(k=>[k,f(k)]));
  return {
    dailyChallenge:{...dailyTotals(count), ...returnStats[width]},
    arcade:arcadeTotals(count),
    loopholeTrial:trialTotals(count),
    bundle:bundleTotals(count), lesson:lessonTotals(count), loophole:loopholeTotals(count),
    visits:count('visit'), returns:count('visit/return'),
    missions:map(Object.keys(missions), id => ({
      launches:count('launch/'+id), starts:count('start/'+id), finishes:count('complete/'+id),
      views:map(stages, stage => count('step/'+id+'/'+stage)),
      exits:map(stages, stage => count('exit/'+id+'/'+stage)),
      shares:map(channels, channel => count('share/'+id+'/'+channel)),
    })),
    labs:map(Object.keys(labs), id => ({quick:count('quick/'+id), full:count('lab/'+id)})),
  };
}

async function authorized(request, secret) {
  // Both operands are fixed-length digests. Never place a token in a URL.
  if (typeof secret !== 'string' || secret.length < 32) return false;
  const digest = async text => new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)));
  const a = await digest('Bearer ' + secret);
  const b = await digest(request.headers.get('Authorization') || '');
  let mismatch = 0;
  for (let i=0; i<a.length; i++) mismatch |= a[i] ^ b[i];
  return mismatch === 0;
}

export default {
  async fetch(request, env) {
    try {
      return await handle(request, env);
    } catch {
      // No request details or SQL errors in the response or application logs.
      return empty(503);
    }
  },
  async scheduled(_event, env) {
    const db = database(env);
    if (!db) throw new Error('Expected exactly one counter database');
    await db.prepare('DELETE FROM daily WHERE day < ' + since).run();
  },
};

async function handle(request, env) {
  const {pathname, search, protocol} = new URL(request.url);
  const db = database(env);
  if (search) return empty(400);
  if (pathname === '/news-report' || pathname === '/games-report') {
    // Never expose the site-wide /report token or payload to a browser.
    const origin = env.STAGING_DB ? 'https://billyloops-preview.invalid' : 'https://billyloops.com';
    if (protocol !== 'https:' || request.headers.get('Origin') !== origin) return empty(403);
    const cors = {...headers, 'Access-Control-Allow-Origin':origin, Vary:'Origin'};
    const deny = status => new Response(null, {status, headers:cors});
    if (request.method === 'OPTIONS') {
      return new Response(null, {status:204, headers:{...cors,
        'Access-Control-Allow-Methods':'GET', 'Access-Control-Allow-Headers':'Authorization'}});
    }
    if (request.method !== 'GET') return deny(405);
    if (!env.NEWS_DASHBOARD_KEY || env.NEWS_DASHBOARD_KEY === env.REPORT_TOKEN ||
        !await authorized(request, env.NEWS_DASHBOARD_KEY)) return deny(401);
    if (!db) return deny(503);
    if (pathname === '/games-report') return Response.json(await gamesReport(db), {headers:cors});
    // Start on the actual launch date. Never show days before tracking as zero traffic.
    const rows = await db.prepare(
      "SELECT day,players,finishes,completion_pct,next_day_returns,next_day_return_pct " +
      "FROM play_the_news_days WHERE day >= '2026-12-28' ORDER BY day DESC LIMIT 30"
    ).all();
    return Response.json({days:rows.results, updated:new Date().toISOString()}, {headers:cors});
  }
  if (pathname === '/report' && request.method === 'GET') {
    // Studio uses the account login. The optional JSON interface is off
    // without a separate secret, and never has browser CORS access.
    if (!await authorized(request, env.REPORT_TOKEN)) return empty(401);
    if (protocol !== 'https:' || !db) return empty(503);
    const daily = await db.prepare(
      "SELECT day, code, n FROM daily WHERE day BETWEEN " + since + " AND date('now') ORDER BY day"
    ).all();
    const days = Object.create(null);
    for (const {day, code, n} of daily.results) {
      if (reportableCode(code)) (days[day] ??= {})[code] = n;
    }
    const cohorts = await db.prepare(
      'SELECT audience, eligible_first_finishes, seven_day_returns, seven_day_return_pct, pending_first_finishes FROM daily_challenge_summary'
    ).all();
    const returnStats = Object.fromEntries(cohorts.results.map(row => [row.audience, {
      eligibleFirstFinishes:row.eligible_first_finishes, sevenDayReturns:row.seven_day_returns,
      sevenDayReturnPct:row.seven_day_return_pct, pendingFirstFinishes:row.pending_first_finishes,
    }]));
    const news = await db.prepare('SELECT * FROM play_the_news_days ORDER BY day DESC').all();
    const newsSummary = await db.prepare('SELECT * FROM play_the_news_summary').all();
    return Response.json({
      playTheNews:{summary:newsSummary.results[0], days:news.results},
      scope:env.STAGING_DB?'Synthetic test actions only':'Opted-in actions during the last 30 UTC days',
      dailyChallengeByDayUTC:Object.fromEntries(Object.entries(days).map(([day,counts]) =>
        [day,dailyTotals(summarize({counts}))])),
      arcadeByDayUTC:Object.fromEntries(Object.entries(days).map(([day,counts]) => [
        day, Object.fromEntries(['all', ...layouts].map(width => [width, arcadeTotals(summarize({counts},width))])),
      ])),
      loopholeTrialByDayUTC:Object.fromEntries(Object.entries(days).map(([day,counts])=>[day,{
        all:trialTotals(summarize({counts})),
        compact:trialTotals(summarize({counts},'compact')),
        wide:trialTotals(summarize({counts},'wide')),
      }])),
      loopholeByDayUTC:Object.fromEntries(Object.entries(days).map(([day,counts])=>[day,loopholeTotals(summarize({counts}))])),
      daily:Object.entries(days).map(([day,counts])=>({day,...lessonTotals(summarize({counts}))})),
      all:totals(days,'all',returnStats), compact:totals(days,'compact',returnStats), wide:totals(days,'wide',returnStats),
    }, {headers});
  }
  if (pathname !== '/event' || request.method !== 'POST') return empty(404);
  if (!db || protocol !== 'https:') return empty(503);
  if (!env.STAGING_DB && env.COLLECTION !== 'enabled') return empty(503);
  const origin = env.STAGING_DB ? 'https://billyloops-preview.invalid' : 'https://billyloops.com';
  const h = request.headers;
  if (h.get('Origin') !== origin || /^(1|yes)$/i.test(h.get('DNT')) || h.get('Sec-GPC')==='1') return empty(403);
  if (h.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'text/plain') return empty(415);
  if (!/^[1-9]\d?$/.test(h.get('Content-Length')) || h.has('Content-Encoding')) return empty(413);
  const code = await request.text();
  if (!shareableCode(code) || code.length !== Number(h.get('Content-Length'))) return empty(400);
  // Only fixed delay codes can increment an earlier date. Store
  // just the original day's total, without a link between individual visits.
  const [width, category, group, delay] = code.split('/');
  const offset = category === 'daily' && group === 'cohort' ? returnOffsets.indexOf(delay) : -1;
  const step = category === 'games' ? delay : category === 'news' ? group : null;
  if (['seenstart','seenfinish','seenlate'].includes(step)) {
    // One request, one atomic write. Keep the original counters for the weekly
    // report while isolating starts and finishes with a same-day shared view.
    const prefix = code.slice(0,-step.length);
    const action = step === 'seenstart' ? 'start' : 'finish';
    const offset = step === 'seenlate' ? '-1 day' : '0 days';
    await db.prepare("INSERT INTO daily(day,code,n) VALUES(date('now',?),?,1),(date('now',?),?,1) ON CONFLICT(day,code) DO UPDATE SET n=n+1")
      .bind(offset, prefix+action, offset, prefix+'seen'+action).run();
  } else if (step === 'return' || step === 'late' || (category === 'pick' && delay.startsWith('late'))) {
    // Credit returns and finishes to their start day, picks to their display day.
    const credited = category === 'pick' ? code.slice(0,-delay.length)+delay.slice(4) :
      step === 'late' ? code.slice(0,-4)+'finish' : code;
    await db.prepare("INSERT INTO daily(day,code,n) VALUES(date('now','-1 day'),?,1) ON CONFLICT(day,code) DO UPDATE SET n=n+1")
      .bind(credited).run();
  } else if (offset >= 0) {
    await db.prepare("INSERT INTO daily(day,code,n) VALUES(date('now',?),?,1) ON CONFLICT(day,code) DO UPDATE SET n=n+1")
      .bind('-'+offset+' days', width+'/daily/cohort/returned').run();
  } else {
    await db.prepare("INSERT INTO daily(day,code,n) VALUES(date('now'),?,1) ON CONFLICT(day,code) DO UPDATE SET n=n+1")
      .bind(code).run();
  }
  return new Response(null,{status:204, headers:{...headers, 'Access-Control-Allow-Origin':origin}});
}
