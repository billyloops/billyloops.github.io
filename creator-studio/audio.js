export function player(){
 let music=true,effects=true,ctx,source,cue,version=0,winId=0,offset=0,began=0
 try{music=localStorage.getItem('star.music')!=='off';effects=localStorage.getItem('star.effects')!=='off'}catch{}
 const cache=new Map()
 function load(name){
  if(!cache.has(name))cache.set(name,fetch('./'+name+'.mp3').then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()}).then(b=>ctx.decodeAudioData(b)).catch(()=>{cache.delete(name);return null}))
  return cache.get(name)
 }
 function init(ac){if(!ac)return;ctx=ac;if(music)load('orbit');if(effects)load('win')}
 function stop(reset=true){
  version++
  if(source){offset=(offset+ctx.currentTime-began)%source.buffer.duration;source.stop();source.disconnect();source=null}
  if(reset)offset=0
 }
 function silence(){winId++;if(cue){cue.stop();cue.disconnect();cue=null}}
 function startClip(buf,loop,volume){
  const a=ctx.createBufferSource(),g=ctx.createGain()
  a.buffer=buf;a.loop=loop;g.gain.value=volume;a.connect(g).connect(ctx.destination)
  a.start(0,loop?offset:0);return a
 }
 async function fly(){
  silence()
  if(!music||!ctx||source)return
  const id=++version,buf=await load('orbit')
  if(id!==version||!buf)return
  began=ctx.currentTime;source=startClip(buf,true,.41)
 }
 async function finish(won,fallback){
  stop();silence()
  if(!won||!effects||!ctx)return
  const id=winId,buf=await load('win')
  if(id!==winId)return
  if(!buf){fallback();return}
  cue=startClip(buf,false,.93)
 }
 function toggle(kind){
  if(kind==='music'){music=!music;if(!music)stop(false)}
  else{effects=!effects;if(!effects)silence()}
  try{localStorage.setItem('star.'+kind,(kind==='music'?music:effects)?'on':'off')}catch{}
 }
 return {init,fly,finish,toggle,stop,silence,get music(){return music},get effects(){return effects}}
}
