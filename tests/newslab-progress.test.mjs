import assert from 'node:assert/strict'
import {readFileSync as load,existsSync} from 'node:fs'
const fake=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}}
globalThis.localStorage=fake()
const store=await import('../ai-news-lab/progress.mjs')
assert.equal(store.mode,'localStorage')
assert.equal(store.read(1).done,false)
assert.equal(store.finish(1).finishes,0)
assert.equal(store.visit(1000).visits,1)
assert.equal(store.visit(1200).visits,1)
assert.equal(store.visit(1801200).visits,2)
assert.equal(store.visitCount(),2)
const partial={id:'ask',screen:'ask',choices:[false],quiz:-1,selected:-1}
const caseFile={tab:1,clues:[true,true,false],step:'lab'}
store.begin(1);store.save(1,partial,'Purchase 2 of 3')
store.begin(2);store.save(2,caseFile,'2/3 clues · Audio')
const back=await import('../ai-news-lab/progress.mjs?returned')
assert.deepEqual(back.read(1).checkpoint,partial)
assert.deepEqual(back.read(2).checkpoint,caseFile)
assert.equal(back.read(2).starts,1)
back.finish(1)
const firstWin=back.read(1)
assert.equal(firstWin.finishes,1)
assert.equal(firstWin.done,true)
assert.equal(firstWin.active,false)
assert.equal(firstWin.label,'')
assert.equal(firstWin.checkpoint,null)
assert.deepEqual(store.finish(1),firstWin)
assert.deepEqual(store.read(2).checkpoint,caseFile)
store.begin(1)
assert.equal(store.read(1).replays,1)
store.save(1,partial,'stale',1)
assert.equal(store.read(1).checkpoint,null)
assert.equal(store.finish(1,1).active,true)
assert.equal(store.finish(1,2).earnedAt,firstWin.earnedAt)
assert.equal(store.read(1).finishes,2)
assert.equal(store.finish(2).done,true)
localStorage.setItem('billy.newslab.v1.2','{')
assert.equal(store.read(2).starts,0)
globalThis.localStorage={setItem(){throw Error('blocked')}}
globalThis.sessionStorage=fake()
const tab=await import('../ai-news-lab/progress.mjs?tab')
assert.equal(tab.mode,'sessionStorage')
tab.begin(1);tab.save(1,partial,'purchase')
const tab2=await import('../ai-news-lab/progress.mjs?tabagain')
assert.deepEqual(tab2.read(1).checkpoint,partial)
delete globalThis.sessionStorage
const memory=await import('../ai-news-lab/progress.mjs?memory')
assert.equal(memory.mode,'memory')
memory.begin(2);assert.equal(memory.finish(2).finishes,1)
for(const path of ['ai-news-lab/','ai-news-lab/challenge/','ai-news-lab/detective/']){
 const html=load(path+'index.html','utf8')
 assert.match(html,/rel="canonical"/)
 for(const [,url] of html.matchAll(/(?:src|srcset|href)="([^"#]+)"/g)){
  if(url.startsWith('https://')) continue
  const route=new URL(url,'https://preview.invalid/'+path).pathname.slice(1)
  assert.ok(existsSync(route+(route.endsWith('/')?'index.html':'')),url)
 }
 if(path!=='ai-news-lab/')assert.ok(html.includes('href="../"'))
}
assert.ok(load('ai-news-lab/challenge/play.js','utf8').includes('../detective/'))
assert.ok(load('ai-news-lab/detective/game.js','utf8').includes('../challenge/'))
console.log('Checkpoint recovery, two badges, stale attempts, replay, return visits, storage fallbacks and internal links passed.')
