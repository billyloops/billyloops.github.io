// Run with a disposable, patched checkout of the Billy Loops public-site source.
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
import {recorder,labels} from '../creator-studio/run/metrics.js'
const root=process.cwd()

const load=p=>import(pathToFileURL(root+'/'+p))
const {counter}=await load('assets/engagement.js')
const {default:worker}=await load('analytics/worker.mjs')
const {gamesReport}=await load('analytics/games-report.mjs')
const db=new DatabaseSync(':memory:')
db.exec(readFileSync(root+'/analytics/schema.sql','utf8'))
const adapter={prepare(sql){
 const q=db.prepare(sql)
 return {bind:(...p)=>({run:()=>q.run(...p)}),all:()=>({results:q.all()})}
}}
const endpoint='https://example.invalid/event',bin=new Map(),sent=[]
const env={innerWidth:390,location:{pathname:'/creator-studio/run/'},navigator:{},document:{visibilityState:'visible'},localStorage:{getItem:k=>bin.get(k)??null,setItem:(k,v)=>bin.set(k,v),removeItem:k=>bin.delete(k)},fetch:async(url,{body})=>{assert.equal(url,endpoint);sent.push(body)}}
const stats=counter(env,endpoint,{autoVisit:false})
const play=recorder({privateMode:false,load:async()=>stats})
const before=Date.now
const day=86400000
const now=before()
try{
 Date.now=()=>now-day
 play.start('campaign');play.end(true);await play.settled();assert.equal(sent.length,0)
 stats.setMode('share')
 play.start('campaign',true);play.retry();play.end(true);play.end(true)
 play.start('daily');play.end(true);await play.settled()
 assert.equal(sent.filter(x=>x.endsWith('/rooftop/seenstart')).length,1)
 assert.equal(sent.filter(x=>x.endsWith('/rooftop/seenfinish')).length,1)
 const n=sent.length
 env.navigator.globalPrivacyControl=true;play.start('campaign');play.end(true);await play.settled()
 assert.equal(sent.length,n)
 env.navigator.globalPrivacyControl=false
 Date.now=()=>now
 play.start('daily');play.end(true)
 for(const code of Object.keys(labels).filter(k=>!['return','start','finish','retry','delivered','daily','tutorial','guided'].includes(k)))play.note(code)
 await play.settled()
 assert.equal(sent.filter(x=>x.endsWith('/rooftop/return')).length,1)
}finally{Date.now=before}
for(const body of sent){
 const req=new Request(endpoint,{method:'POST',headers:{origin:'https://billyloops-preview.invalid','content-length':String(body.length),'content-type':'text/plain'},body})
 const res=await worker.fetch(req,{STAGING_DB:adapter})
 assert.equal(res.status,204,body)
}
const {days}=await gamesReport(adapter)
const today=days[0]
assert.equal(today.games.rooftop.players,2)
assert.equal(today.games.rooftop.finishes,2)
assert.equal(today.rooftop.start,3)
assert.equal(today.rooftop.finish,3)
assert.equal(today.rooftop.delivered,2)
assert.equal(today.rooftop.retry,1)
assert.equal(today.games.studioPizza.players,0)
assert.equal(db.prepare("SELECT SUM(n) n FROM daily WHERE code='compact/games/rooftop/return' AND day=date('now','-1 day')").get().n,1)
console.log('Passed simulated UTC return, consent, aggregate report, all event codes and separate rankings in memory')

import {read,save} from '../creator-studio/games-library.js'
import {initial,pack,unpack} from '../creator-studio/run/route.js'
import {shareableCode} from '../assets/engagement-schema.js'
import {defaultGame} from '../creator-studio/pizza/maker.mjs'
let raw=JSON.stringify([{name:'Orbit',rules:'10-1-1',id:'legacy'}])
globalThis.localStorage={getItem:()=>raw,setItem:(k,v)=>raw=v}
const rules=pack(initial)
raw=JSON.stringify([{type:'run',name:'3D course',id:'roof',rules},...JSON.parse(raw)])
assert.deepEqual(unpack(read()[0].rules),initial)
save('Classic',defaultGame,null,'pizza')
assert.deepEqual(read().map(x=>x.name),['Classic','3D course','Orbit'])
for (const code of ['wide/arcade/rooftop/myname','wide/arcade/rooftop/start?name=a','compact/arcade/rooftop/return'])assert.equal(shareableCode(code),false)
console.log('Mixed game library and fixed event vocabulary passed')
