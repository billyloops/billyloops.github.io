import assert from 'node:assert/strict'
import {test} from 'node:test'
import {restore,drawOffers} from '../ai-news-lab/agent/resume.mjs'
import {decide,status,outcome} from '../ai-news-lab/agent/sim.mjs'
test('Agent Guardian restores exact costs and keeps approval and budget binding across 500 trips',()=>{
for(let seed=0;seed<500;seed++){
 let r={budget:2000,ask:true,up:true,items:[],auto:0,deals:drawOffers(seed)}
 assert.equal(decide(r,'auto'),false)
 assert(decide(r,'standard'))
 const snap={step:'live',seed,seen:[2,1,0],budget:2000,ask:true,up:true,choices:['standard']}
 const back=restore(snap).run
 assert.deepEqual(status(back),status(r))
 assert.equal(status(back).over,true)
 assert.equal(decide(back,'approve'),false)
 assert(decide(back,'standard'));assert(decide(back,'skip'))
 assert.equal(outcome(back).score,100)
 for(const bad of [{seen:[1,2]},{choices:['auto']},{seed:'123'},{choices:['standard','approve']},{budget:0},{choices:['skip']},{ask:1}])assert(!restore({...snap,...bad}))
}
})
