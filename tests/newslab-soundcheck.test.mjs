import {Deck} from '../ai-news-lab/detective/audio.js'
import assert from 'node:assert/strict'
globalThis.document={body:{dataset:{},removeAttribute(){delete this.dataset.voice}},hidden:false}
let sources=[]
const ctx={state:'running',currentTime:1,createBufferSource(){
  const s={connect(){},start(...args){this.args=args},stop(){this.stopped=true}}
  sources.push(s)
  return s
}}
const d=new Deck(true)
d.ctx=ctx
d.score={gain:{setTargetAtTime(v){this.value=v}}}
d.mix={gain:{setTargetAtTime(){}}}
d.load=async name=>({duration:20,name})
await d.ambient('lab')
const lab=d.bg
assert.equal(lab.loop,true)
await d.speak('hello','Billy')
const intro=d.speaker
assert.equal(intro.buffer.name,'hello')
d.stop()
assert.ok(intro.stopped)
d.start({duration:10},2,5,.5)
assert.deepEqual(d.sample.args,[1,4,6])
assert.ok(d.score.gain.value<.05)
await d.speak('wave','Orbit')
assert.equal(d.speaker,null)
d.stop()
const old=d.speak('delay','Orbit',5)
d.stop()
await old
assert.ok(!d.speaker)
await d.ambient('lab')
assert.equal(lab,d.bg)
await d.ambient('solved')
assert.ok(lab.stopped)
assert.equal(d.bg.name,'win')
assert.equal(d.bg.loop,false)
await d.ambient('intro')
assert.equal(d.bg,null)
console.log('Audio handoff, offsets, volume changes, delayed voice cancellation, looping and win transition passed.')
