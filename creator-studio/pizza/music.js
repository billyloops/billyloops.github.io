// Unlock the audio context during a tap, including on mobile Safari.
export function setupMusic(button,announce){
 const key='star.music';
 let auto=true,ctx,current,playing=false,effects=false,version=0;
 const clips=new Map();
 try{auto=localStorage.getItem(key)!=='off';}catch{}
 function reflect(){
   button.setAttribute('aria-pressed',String(playing));
   button.title=playing?'Stop music':'Play music';
 }
 function load(name){
   if(!clips.has(name)){
     const work=fetch('./'+name+'.mp3').then(r=>{
       if(!r.ok)throw Error();
       return r.arrayBuffer();
     }).then(b=>ctx.decodeAudioData(b)).catch(()=>{
       clips.delete(name);
       return null;
     });
     clips.set(name,work);
   }
   return clips.get(name);
 }
 function prepare(){
   try{
     ctx??=new (window.AudioContext||window.webkitAudioContext)();
     if(ctx.state!=='running')ctx.resume().catch(()=>{});
     // Decode the small celebration first, while the player is still on the start roof.
     load('delivery-cheer');
     return true;
   }catch{return false;}
 }
 function stop(){
   version++;
   if(current){
     current.stop();
     current.disconnect();
     current=null;
   }
   playing=false;
   reflect();
 }
 async function play(loop){
   const request=version;
   const clip=await load(loop?'night-shift':'delivery-cheer');
   // A late fetch must never restart a finished run or cheer over a replay.
   if(request!==version)return;
   if(!clip){
     playing=false;reflect();
     announce(loop?'Music unavailable. Tap the note to retry.':'Celebration sound unavailable.');
     return;
   }
   const source=ctx.createBufferSource();
   source.buffer=clip;
   source.loop=loop;
   source.connect(ctx.destination);
   current=source;
   source.onended=()=>{
     source.disconnect();
     if(current===source)current=null;
   };
   source.start();
 }
 function start(){
   if(!prepare()){announce('Music unavailable in this browser.');return;}
   playing=true;reflect();
   play(true);
 }
 button.onclick=()=>{
   auto=!playing;
   stop();
   if(auto)start();
   try{localStorage.setItem(key,auto?'on':'off');}catch{}
 };
 const hide=()=>{
   if(!playing)stop();
   ctx?.suspend().catch(()=>{});
 };
 const show=()=>{if(playing||effects)ctx?.resume().catch(()=>{});};
 document.addEventListener('visibilitychange',()=>document.hidden?hide():show());
 window.addEventListener('pagehide',hide);
 window.addEventListener('pageshow',show);
 reflect();
 return {
   begin(){
     if(!playing){
       stop();
       if(auto)start();
       else if(effects)prepare();
     }
   },
   effects(on){
     effects=on;
     if(on)prepare();
     else if(!playing)stop();
   },
   finish(delivered){
     const celebrate=delivered&&effects;
     // Stop the loop without changing the player's preference for the next run.
     stop();
     if(celebrate&&ctx)play(false);
   },
   stop
 };
}
