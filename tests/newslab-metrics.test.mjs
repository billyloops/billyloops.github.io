// Offline test. No network, persistent storage, account or Worker binding needed.
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import worker from '../analytics/worker.mjs'
import {gamesReport} from '../analytics/games-report.mjs'
import {paths, countPage} from '../assets/page-counts.js'
import {games, newsLabActions, encode} from '../assets/engagement-schema.js'

const iso='2027-01-04', dayMillis=86400000
const NativeDate=Date
let now=NativeDate.parse(iso+'T14:00:00Z')
const today=Math.floor(now/dayMillis)
const db=new DatabaseSync(':memory:')
const sql=s=>s.replaceAll("'now'", "'"+iso+"'")
db.exec(sql(read(new URL('../analytics/schema.sql',import.meta.url),'utf8')))
const adapter={prepare(s){
  const stmt=db.prepare(sql(s))
  return {bind:(...p)=>({run:()=>stmt.run(...p)}),all:()=>({results:stmt.all()})}
}}
const endpoint='https://billyloops-counts.billy-loops.workers.dev/event'
const pref='billyloops.activity.preference.v1'
const origin='https://billyloops.com'
const saved=new Map(), sent=[], pages=[], seen=[]
const env={
  navigator:{}, innerWidth:390, location:{origin,pathname:'/ai-news-lab/',search:''},
  document:{visibilityState:'visible',addEventListener(){}},
  localStorage:{getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)},
  IntersectionObserver:class {
    constructor(fn){this.fn=fn}
    observe(el){seen.push(el);this.fn([{isIntersecting:true,intersectionRatio:1, target:el}])}
  },
  async fetch(url,options) {
    const {body,credentials,referrerPolicy}=options
    if(url.endsWith('/view'))pages.push(body)
    else sent.push({url,body,credentials,referrerPolicy})
  },
}
env.top=env
const old={window:globalThis.window,location:globalThis.location}
const fresh=s=>import('../assets/news-lab-metrics.js?test='+s)
const codes=()=>sent.map(m=>m.body)
const n=code=>codes().filter(x=>x===code).length
async function collect(body,headers={}) {
  const req=new Request('https://example.invalid/event',{method:'POST',body,headers:{
    'Origin':'https://billyloops-preview.invalid','Content-Type':'text/plain','Content-Length':String(body.length),...headers}})
  return (await worker.fetch(req,{STAGING_DB:adapter})).status
}
try {
  globalThis.Date=class extends NativeDate {
    constructor(...args){super(...(args.length?args:[now]))}
    static now(){return now}
  }
  globalThis.window=env
  globalThis.location=env.location
  // Even a copied production preference cannot send from a private preview.
  saved.set(pref,endpoint)
  for (const [host,search] of [['https://private.example',''],[origin,'?test'],[origin,'?preview=1']]){
    Object.assign(env.location,{origin:host,search})
    const p=await fresh(host+search)
    await p.watch(1,{})
    await p.fire(1,'start')
    await countPage(env)
  }
  assert.deepEqual([sent.length,pages.length,seen.length],[0,0,0])
  Object.assign(env.location,{origin,search:''})
  const a=await fresh('initial')
  for(const value of [null,'','off','invalid']) {
    if(value===null)saved.delete(pref)
    else saved.set(pref,value)
    await a.fire(0,'open'); await a.fire(1,'start'); await a.fire(1,'finish')
  }
  saved.set(pref,endpoint)
  for(const signal of [{doNotTrack:'1'},{globalPrivacyControl:true}]){
    env.navigator=signal
    await a.fire(2,'start');await a.fire(1,'share');await countPage(env)
  }
  env.navigator={}
  for(const pair of [[0,'start'],[1,'unknown'],[3,'open'],['1','start'],[2,'download/extra']])await a.fire(...pair)
  assert.equal(sent.length,0)
  assert.equal(pages.length,0)
  assert.equal(encode('compact','newslab','hub','start'),null)
  assert.equal(encode('compact','newslab','labmoney','free text'),null)
  assert.match(games.labmoney,/Challenge/)
  assert.match(games.labdetective,/Detective/)
  for(const [slug,id] of [['','newslab'],['challenge/','labmoney'],['detective/','labdetective']]) {
    env.location.pathname='/ai-news-lab/'+slug
    assert.equal(paths.get(env.location.pathname),id)
    await countPage(env)
  }
  assert.deepEqual(pages,['newslab/direct','labmoney/direct','labdetective/direct'])
  await a.fire(0,'home');await a.fire(0,'open')
  await a.watch(1,{card:'money'});await a.watch(1,{card:'money again'})
  await a.fire(1,'start')
  const b=await fresh('reload')
  await b.fire(1,'resume');await b.fire(1,'finish',today)
  await b.fire(1,'start');await b.fire(1,'replay');await b.fire(1,'finish',today)
  for(const action of ['home','open','card','download','share'])await b.fire(1,action)
  assert.equal(n('compact/games/labmoney/view'),1)
  assert.equal(n('compact/games/labmoney/seenstart'),1)
  assert.equal(n('compact/games/labmoney/seenfinish'),1)
  assert.equal(n('compact/newslab/labmoney/start'),2)
  assert.equal(n('compact/newslab/labmoney/finish'),2)
  assert.equal(n('compact/newslab/labmoney/resume'),1)
  assert.equal(n('compact/newslab/labmoney/replay'),1)
  // Requests are fed to the staging Worker as they would arrive on each day.
  const run=async(index,utcDate)=>{
    const isolated={prepare:s=>adapter.prepare(s.replaceAll("'now'", "'"+utcDate+"'"))}
    for(const item of sent.slice(index)){
      const {url,body,credentials,referrerPolicy}=item
      assert.equal(url,endpoint)
      assert.equal(credentials,'omit')
      assert.equal(referrerPolicy,'no-referrer')
      const r=new Request('https://example.invalid/event',{method:'POST',body,headers:{
        origin:'https://billyloops-preview.invalid','content-type':'text/plain','content-length':String(body.length)}})
      assert.equal((await worker.fetch(r,{STAGING_DB:isolated})).status,204,body)
    }
    return sent.length
  }
  let index=await run(0,iso)
  now-=dayMillis
  env.innerWidth=1240
  await a.watch(2,{card:'detective'});await a.fire(2,'start')
  index=await run(index,'2027-01-03')
  now+=dayMillis
  const c=await fresh('midnight')
  await c.fire(2,'resume')
  await c.fire(2,'finish',today-1)
  assert.equal(n('wide/games/labdetective/seenlate'),1)
  await c.fire(2,'start')
  assert.equal(n('wide/games/labdetective/return'),1)
  await run(index,iso)
  assert.equal(await collect('compact/newslab/labdetective/arbitrary'),400)
  assert.equal(await collect('compact/newslab/hub/open',{'Sec-GPC':'1'}),403)
  assert.equal(await collect('compact/newslab/hub/open',{Origin:'https://private.example'}),403)
  const {days}=await gamesReport(adapter)
  const [d,y]=days
  assert.equal(d.day,iso)
  assert.equal(d.games.labmoney.players,1)
  assert.equal(d.games.labmoney.finishes,1)
  assert.equal(d.newslab.labmoney.start,2)
  assert.equal(d.newslab.labmoney.finish,2)
  assert.equal(d.newslab.labmoney.replay,1)
  for(const action of newsLabActions.labmoney)assert.ok(d.widths.compact.newslab.labmoney[action]>0,action)
  assert.deepEqual(d.newslab.hub,{home:1,open:1})
  assert.equal(d.widths.wide.newslab.labdetective.resume,1)
  assert.equal(d.games.labdetective.finishes,0)
  assert.equal(d.newslab.labdetective.finish,1)
  assert.equal(y.games.labdetective.finishes,1)
  assert.equal(y.exposure.labdetective.finishes,1)
  assert.equal(y.games.labdetective.next_day_returns,null)
  assert.equal(db.prepare("SELECT n FROM daily WHERE code='wide/games/labdetective/return' AND day='2027-01-03'").get().n,1)
  assert.equal(d.games.news.players,0)
  assert.equal(d.games.rooftop.players,0)
  console.log('News Lab privacy, offline Worker, checkpoint reloads, UTC attribution, returns and report passed.')
} finally {
  db.close()
  globalThis.Date=NativeDate
  for(const [key,value] of Object.entries(old))if(value===undefined)delete globalThis[key];else globalThis[key]=value
}
