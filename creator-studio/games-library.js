import {encodeReef,decodeReef} from './reef.js'
import {decode as pizza,encode} from './pizza/links.mjs'
import {decode,code} from './logic.js?v=4'
const key='star.collector.creations.v1'
export function read(){
 const list=JSON.parse(localStorage.getItem(key)||'[]')
 if(!Array.isArray(list)||list.some(x=>!x||typeof x.name!=='string'||typeof x.id!=='string'||!(x.type==="reef"?decodeReef(x.rules):x.type==="pizza"?pizza(x.rules):decode(x.rules))))throw Error('unreadable')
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
