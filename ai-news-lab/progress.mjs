import {fire} from '../assets/news-lab-metrics.js?v=newslab3'
// Keep the original per-episode keys so previously earned badges survive
// adding episodes. The counter receives only fixed event codes.
const prefix = 'billy.newslab.v1.'
let storage
export let mode = 'memory'
for (const name of ['localStorage','sessionStorage']) {
  try {
    const box = globalThis[name]
    box.setItem(prefix+'probe','1')
    box.removeItem(prefix+'probe')
    storage=box
    mode=name
    break
  } catch {}
}
const memory = new Map()
function get(id) {
  let value
  try {value=storage?.getItem(prefix+id)} catch {}
  try {return JSON.parse(value??memory.get(id)??'null')||{}} catch {return {}}
}
function put(id,obj) {
  const text=JSON.stringify(obj)
  memory.set(id,text)
  try {storage?.setItem(prefix+id,text)} catch {
    storage=null
    mode='memory'
  }
  return obj
}
const count=v=>Number.isSafeInteger(v)&&v>0?v:0
const validScore=v=>Number.isInteger(v)&&v>=0&&v<=100?v:0
const string=v=>typeof v==='string'?v.slice(0,80):''
export function read(n) {
  const data=get(n)
  const starts=count(data.starts),finishes=Math.min(starts,count(data.finishes))
  const active=starts>finishes && data.active===true
  return {starts,finishes,active,startDay:count(data.startDay),done:finishes>0,earnedAt:count(data.earnedAt),
    ...(n===3?{bestScore:finishes?validScore(data.bestScore):0}:{}),
    replays:Math.min(starts,count(data.replays)),updatedAt:count(data.updatedAt),
    checkpoint:active&&data.checkpoint&&typeof data.checkpoint==='object'?data.checkpoint:null,
    label:active?string(data.label):''}
}
export function begin(n) {
  const d=read(n)
  fire(n,'start')
  if(d.done)fire(n,'replay')
  return put(n,{...d,startDay:Math.floor(Date.now()/86400000),active:true,starts:d.starts+1,replays:d.replays+Number(d.done),
    updatedAt:Date.now(),checkpoint:null,label:''})
}
export function save(n,checkpoint,label,attempt) {
  const d=read(n)
  if(!d.active||(attempt!=null&&attempt!==d.starts))return d
  return put(n,{...d,checkpoint,label:string(label),updatedAt:Date.now()})
}
export function finish(n,attempt,score) {
  const d=read(n)
  if(!d.active||(attempt!=null&&attempt!==d.starts))return d
  const now=Date.now()
  if(n===3)d.bestScore=Math.max(d.bestScore,validScore(score))
  fire(n,'finish',d.startDay)
  return put(n,{...d,active:false,done:true,finishes:d.finishes+1,
    checkpoint:null,label:'',earnedAt:d.earnedAt||now,updatedAt:now})
}
// Visits are separated by at least 30 minutes away, not by level transitions.
export function visit(now=Date.now()) {
  const d=get('visits')
  const last=count(d.last)
  const newVisit=!last || now-last>=30*60*1000
  return put('visits',{visits:count(d.visits)+Number(newVisit),last:now})
}
export const visitCount=()=>count(get('visits').visits)
if(typeof window!=='undefined'){
  window.addEventListener('pageshow',()=>visit())
  const leaving=()=>put('visits',{visits:count(get('visits').visits),last:Date.now()})
  window.addEventListener('pagehide',leaving)
  document.addEventListener('visibilitychange',()=>document.hidden?leaving():visit())
}
