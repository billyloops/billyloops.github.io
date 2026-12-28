import {labels,clean,profile,defaultGame} from './maker.mjs';

// Freeze the order so a later change to the editor can't change existing links.
const keys=['world','color','power','speed','jump','gravity','roofs','gaps','gates','base','bonus'];
export function encode(d){
  const data=clean(d);
  const original=keys.map(k=>data[k]).join('');
  return data.hazard?'p2-'+original+data.hazard:'p1-'+original;
}
export function decode(code){
  if(typeof code!=='string'||!/^(p1-[0-9]{11}|p2-[0-9]{11}[1-4])$/.test(code))return null;
  const d={hazard:code.startsWith('p2-')?Number(code.at(-1)):0};
  for(let i=0;i<keys.length;i++){
    const v=Number(code[i+3]),key=keys[i];
    if(v>=labels[key].length)return null;
    d[key]=v;
  }
  return profile(d).blocked?null:d;
}
export function fromGuided(s){
  return {...defaultGame,world:0,color:0,power:3,speed:s.phase==='won'?2:1,
    roofs:s.count-3,base:labels.base.indexOf(String(s.points)),bonus:labels.bonus.indexOf(String(s.bonus))};
}
export function invitation(location,d){
  const url=new URL('./',location);
  if(profile(d).blocked)throw Error('The gates block this course.');
  url.searchParams.set('run',encode(d));
  return url.href;
}
