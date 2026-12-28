import {paths,sources} from '../assets/page-counts.js';
const pages = new Set(paths.values());
const reply = (status,origin) => new Response(null,{status,headers:{
  'Cache-Control':'no-store','X-Robots-Tag':'noindex','X-Content-Type-Options':'nosniff',
  ...(origin ? {'Access-Control-Allow-Origin':origin,Vary:'Origin'} : {})
}});

export default {
  async fetch(request,env) {
    try {
      const url=new URL(request.url);
      if (url.protocol!=='https:' || url.pathname!=='/view' || url.search || request.method!=='POST') return reply(404);
      if (!!env.DB===!!env.STAGING_DB || (!env.STAGING_DB && env.COLLECTION!=='enabled')) return reply(503);
      const origin=env.STAGING_DB?'https://billyloops-preview.invalid':'https://billyloops.com';
      const h=request.headers;
      if (h.get('Origin')!==origin || /^(1|yes)$/i.test(h.get('DNT')) || h.get('Sec-GPC')==='1'
          || h.has('Referer') || h.has('Cookie')) return reply(403);
      if (h.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='text/plain') return reply(415);
      if (!/^[1-9]\d?$/.test(h.get('Content-Length')) || h.has('Content-Encoding')) return reply(413);
      const body=await request.text();
      const [page,source,...extra]=body.split('/');
      if (body.length!==Number(h.get('Content-Length')) || extra.length ||
          !pages.has(page) || !sources.includes(source)) return reply(400);
      // Two independent totals, updated atomically. No page-to-source association.
      const db=env.STAGING_DB || env.DB;
      const increment=code=>db.prepare("INSERT INTO daily(day,code,n) VALUES(date('now'),?,1) ON CONFLICT(day,code) DO UPDATE SET n=n+1").bind(code);
      await db.batch([increment('pv/page/'+page),increment('pv/source/'+source)]);
      return reply(204,origin);
    } catch { return reply(503); }
  }
};
