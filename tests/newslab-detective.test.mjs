import assert from 'node:assert/strict'
import {readFileSync as read, existsSync} from 'node:fs'
import {solve,nextTool} from '../ai-news-lab/detective/case.mjs'
import {timing} from '../ai-news-lab/detective/timing.js'
for(let bits=0;bits<32;bits++){
 const flags=Array.from({length:5},(_,i)=>Boolean(bits&(1<<i)))
 for(let i=0;i<3;i++)assert.equal(solve(flags.slice(0,3),flags.slice(3),i),bits===31&&i===1)
 assert.equal(nextTool(flags.slice(0,3)),flags.slice(0,3).indexOf(false))
}
for(const track of Object.values(timing)){
 assert.equal(track.peaks.length,91)
 assert.ok(track.words.every(([a,b],i)=>a>=0&&a<b&&b<track.duration&&(!i||track.words[i-1][1]<=a)))
}
assert.ok(timing.original.visemes.at(-1)[0]<timing.viral.word)
assert.equal(timing.original.visemes.at(-1)[1],0)
const html=read('ai-news-lab/detective/index.html','utf8'),js=read('ai-news-lab/detective/game.js','utf8')
const ids=[...html.matchAll(/ id="([^"]+)"/g)].map(m=>m[1])
assert.equal(new Set(ids).size,ids.length)
for(const [,id] of js.matchAll(/\$\('([^']+)'\)/g))assert.ok(ids.includes(id)||js.includes('id="'+id+'"'),id)
for(const [,url] of html.matchAll(/(?:src|href)="([^"#]+)"/g))if(!url.startsWith('https://'))assert.ok(existsSync(new URL(url,'https://preview.invalid/ai-news-lab/detective/').pathname.slice(1)),url)
for(const [,url] of read('ai-news-lab/detective/style.css','utf8').matchAll(/url\(([^)]+)\)/g))if(!url.startsWith('https://'))assert.ok(existsSync(new URL(url,'https://preview.invalid/ai-news-lab/detective/').pathname.slice(1)),url)
console.log('96 verdict combinations, clue order, transmission timing, IDs, markup and CSS assets passed.')
import {execFileSync} from 'node:child_process'
for(const track of ['hello','watch','catch','share','verdict','solved','wave','delay','slow','file','compare','lab','win','viral','viral-slow','original','original-slow']){
 const f='ai-news-lab/detective/audio/'+track+'.mp3'
 assert.ok(existsSync(f),track)
 if(process.env.CHECK_LAB_AUDIO!=='1')continue
 const decoded=execFileSync('ffmpeg',['-v','error','-i',f,'-ac','1','-ar','8000','-f','s16le','-'])
 const samples=new Int16Array(decoded.buffer,decoded.byteOffset,decoded.byteLength/2)
 const duration=samples.length/8000
 const peak=(from,to)=>samples.slice(Math.floor(from*8000),Math.floor(to*8000)).reduce((p,v)=>Math.max(Math.abs(v),p),0)
 assert.ok(peak(0,duration)>1000,track)
 if(/^(viral|original)/.test(track)){
   const speed=track.endsWith('-slow')?2:1
   assert.ok(Math.abs(duration-5*speed)<.035,track)
   const t=timing[track.split('-')[0]]
   assert.ok(peak(t.word*speed,t.end*speed)>8000)
   if(track.startsWith('viral'))assert.ok(peak(2.52*speed,2.94*speed)<650)
   else assert.ok(peak(2.45*speed,2.59*speed)>7000)
 }
}
if(process.env.CHECK_LAB_AUDIO==='1')console.log('All 17 audio assets decode. Both speeds and launch cues match the investigation.')
