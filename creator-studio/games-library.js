import {encodeReef,decodeReef} from './reef.js'
import {decode as pizza,encode} from './pizza/links.mjs'
import {decode,code} from './logic.js?v=4'
function readRoof(code){
 if(typeof code!=='string'||!/^r3-\d{9}$/.test(code))return null
 const [h,c,w,v,m,p,a]=[+code.slice(3,5),+code[5],+code[6],+code.slice(7,9),+code[9],+code[10],+code[11]]
 if(h<12||h>50||c>2||w>2||v>32||m>1||p>3||a>1)return null
 return {height:h/10,count:c,weather:w,wind:v-16,moving:!!m,paint:p,assist:!!a}
}
const key='star.collector.creations.v1'
export function read(){
 const list=JSON.parse(localStorage.getItem(key)||'[]')
 if(!Array.isArray(list)||list.some(x=>!x||typeof x.name!=='string'||typeof x.id!=='string'||!(x.type==="run"?readRoof(x.rules):x.type==="reef"?decodeReef(x.rules):x.type==="pizza"?pizza(x.rules):decode(x.rules))))throw Error('unreadable')
 return list
}
export function save(name,rules,id=null,type="star"){
 const list=read()
 name=name.trim()
 if(!name||name.length>40)throw Error('name')
 if(list.some(x=>x.id!==id&&x.name.toLowerCase()===name.toLowerCase()))throw Error('duplicate')
 if(id&&!list.some(x=>x.id===id&&(x.type||'star')===type))throw Error('missing')
 const encoded=type==='reef'?encodeReef(rules):type==='pizza'?encode(rules):code(rules)
 if(type==='reef'&&!decodeReef(encoded))throw Error('invalid')
 if(type==='pizza'&&!pizza(encoded))throw Error('blocked')
 const entry={id:id||crypto.randomUUID(),name,type,rules:encoded}
 localStorage.setItem(key,JSON.stringify([entry,...list.filter(x=>x.id!==id)]))
 return entry
}
