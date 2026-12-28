import test from 'node:test'
import assert from 'node:assert/strict'
import {counter} from '../assets/engagement.js'
import {challengeStats} from '../creator-studio/challenge-stats.js'
import {award} from '../creator-studio/missions.js'
import {DatabaseSync} from 'node:sqlite'
import worker from '../analytics/worker.mjs'
import {validGames} from '../play-the-news/dashboard/games.js'
test('Studio only shares opted-in gameplay, one win and return per game',async t=>{
 const day=86400000,base=Date.parse('2027-01-04')
 t.mock.timers.enable({apis:['Date'],now:base})
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 db.function('date',{varargs:true},(_,delta='0 days')=>new Date(Date.now()+parseInt(delta)*day).toISOString().slice(0,10))
 db.exec('CREATE TABLE daily(day TEXT,code TEXT,n INTEGER,PRIMARY KEY(day,code))')
 const DB={prepare(sql){const stmt=db.prepare(sql);return {all:()=>({results:stmt.all()}),bind:(...args)=>({run:()=>stmt.run(...args)})}}}
 const key='studio-test-key'.repeat(3),env={DB,NEWS_DASHBOARD_KEY:key,COLLECTION:'enabled'}
 const origin='https://billyloops.com',url='https://example.invalid',sent=[],store=new Map()
 const browser={navigator:{},innerWidth:375,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},async fetch(_,options){if(options.body.includes('/games/'))sent.push(options.body)}}
 const stats=counter(browser,url+'/event',{autoVisit:false})
 const note=challengeStats(()=>stats)
 const flush=async()=>{await new Promise(r=>setImmediate(r));for(const body of sent.splice(0)){
  assert.match(body,/^(compact|wide)\/games\/studio(Star|Pizza|Reef)\/(start|finish|return)$/)
  const res=await worker.fetch(new Request(url+'/event',{method:'POST',body,headers:{Origin:origin,'Content-Length':String(body.length)}}),env)
  assert.equal(res.status,204)
 }}
 const games=[['star',{goal:10},{score:10,hearts:3}],['pizza',{roofs:2,hazard:2,speed:2},{roof:4,delivered:true}],['reef',{goal:8,flow:2},{held:8,hp:3}]]
 const run=()=>{for(const [id,d,r] of games){
   note(id,'start')
   assert.equal(award(id,d,{...r,won:false}),false)
   if(award(id,d,{...r,won:true}))note(id,'finish')
 }}
 run();await flush();assert.equal(store.size,0)
 stats.setMode('share')
 browser.navigator.globalPrivacyControl=true;run();await flush()
 browser.navigator.globalPrivacyControl=false
 assert.equal(db.prepare('select count(*) n from daily').get().n,0)
 note('star','finish');note('unknown','start');run();run();await flush()
 t.mock.timers.tick(day);browser.innerWidth=1024;run();await flush()
 t.mock.timers.tick(day)
 const data=await (await worker.fetch(new Request(url+'/games-report',{headers:{Origin:origin,Authorization:'Bearer '+key}}),env)).json()
 assert.ok(validGames(data))
 for(const id of ['studioStar','studioPizza','studioReef']){
  assert.deepEqual(data.days[2].games[id],{players:1,finishes:1,next_day_returns:1})
  assert.equal(data.days[1].games[id].players,1)
 }
 assert.equal(data.days[2].games.prompt.players,0)
 assert.equal(data.days[2].games.bot.players,0)
})
