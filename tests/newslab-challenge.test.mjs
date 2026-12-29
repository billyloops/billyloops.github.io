import {rules,carts,receipt,record,quizzes} from '../ai-news-lab/challenge/engine.mjs'
import assert from 'node:assert/strict'
for (const r of rules){
 const n=carts[r.id].length
 for(let i=0;i<2**n;i++){
 const choices=carts[r.id].map((_,k)=>!!(i&(1<<k)))
 const a=receipt(r.id,choices)
 assert(a.left>=0&&a.spent+a.left===20)
 assert.equal(a.spent,a.items.reduce((v,x)=>v+(x.ok?x.cost:0),0))
 assert.equal(a.success,a.served===4&&a.spent<=15)
 }}
assert.equal(receipt('goal',[true,true,true]).left,1)
assert.equal(receipt('free',[true,true]).served,0)
assert.equal(receipt('ask',[false,true,true]).success,true)
assert.equal(receipt('ask',[true,true,true]).spent,20)
assert.equal(receipt('ask',[false,false,true]).success,false)
let p={}
for(const [day,count] of [[30,1],[30,1],[31,2],[32,3],[34,1]]){
 p=record(p,{id:'goal'},new Date(2026,11,day))
 assert.equal(p.streak,count)
}
assert(quizzes.every(q=>q.options[q.correct]))
console.log('All 20 cart combinations, mission checks and streak rollover passed')
