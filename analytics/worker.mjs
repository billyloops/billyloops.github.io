import {validCode, summarize, missions, stages, labs, channels} from '../assets/engagement-schema.js';

const origin = 'https://billyloops.com';
const headers = {'Cache-Control':'no-store'};
const empty = status => new Response(null, {status, headers});
const since = "date('now','-29 days')";

function totals(rows, width) {
  const count = summarize({period: Object.fromEntries(rows.map(r=>[r.code, r.n]))}, width);
  const map = (keys, f) => Object.fromEntries(keys.map(k=>[k,f(k)]));
  return {
    visits:count('visit'), returns:count('visit/return'),
    missions:map(Object.keys(missions), id => ({
      starts:count('start/'+id), finishes:count('complete/'+id),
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
    const {pathname, search} = new URL(request.url);
    if (search) return empty(400);
    if (pathname === '/report' && request.method === 'GET') {
      if (!await authorized(request, env.REPORT_TOKEN)) return empty(401);
      const {results} = await env.DB.prepare(
        'SELECT code, sum(n) n FROM daily WHERE day >= ' + since + ' GROUP BY code'
      ).all();
      return Response.json({
        scope:'Opted-in actions during the last 30 UTC days',
        all:totals(results,'all'), compact:totals(results,'compact'), wide:totals(results,'wide'),
      }, {headers});
    }
    if (pathname !== '/event' || request.method !== 'POST') return empty(404);
    const h = request.headers;
    if (h.get('Origin') !== origin || h.get('DNT')==='1' || h.get('Sec-GPC')==='1') return empty(403);
    if (h.get('Content-Type')?.split(';')[0] !== 'text/plain') return empty(415);
    if (!/^[1-9]\d?$/.test(h.get('Content-Length')) || h.has('Content-Encoding')) return empty(413);
    const code = await request.text();
    if (!validCode(code)) return empty(400);
    await env.DB.prepare("INSERT INTO daily(day,code,n) VALUES(date('now'),?,1) ON CONFLICT(day,code) DO UPDATE SET n=n+1")
      .bind(code).run();
    return new Response(null,{status:204, headers:{...headers, 'Access-Control-Allow-Origin':origin}});
  },
  async scheduled(_event, env) {
    await env.DB.prepare('DELETE FROM daily WHERE day < ' + since).run();
  },
};
