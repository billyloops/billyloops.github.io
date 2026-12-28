// Short filtered noise and motor transients. Music is the existing Lyria recording.
export function soundscape(ctx){
 const sample=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
 const samples=sample.getChannelData(0)
 for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
 const active=new Set()
 function sound(type,hz,to,vol,secs,mode='lowpass'){
  const now=ctx.currentTime
  const noise=type==='noise'
  const voice=noise?ctx.createBufferSource():ctx.createOscillator()
  let a=voice
  if(noise){
   voice.buffer=sample;voice.loop=true
   a=ctx.createBiquadFilter();a.type=mode;voice.connect(a)
  }else voice.type=type
  a.frequency.setValueAtTime(hz,now)
  a.frequency.exponentialRampToValueAtTime(to,now+(secs||1))
  const gain=ctx.createGain()
  gain.gain.setValueAtTime(.00001,now)
  gain.gain.exponentialRampToValueAtTime(vol,now+(secs?.018:.36))
  if(secs)gain.gain.exponentialRampToValueAtTime(.00001,now+secs)
  a.connect(gain).connect(ctx.destination)
  voice.onended=()=>{active.delete(voice);voice.disconnect();a.disconnect();gain.disconnect()}
  active.add(voice);voice.start()
  if(secs)voice.stop(now+secs)
 }
 return {
  start(d){
   sound('noise',210,260,.029,0)
   if(d.weather!==1)sound('noise',3200,2800,d.weather===2?.009:.004,0,'bandpass')
  },
  jump(d){
   sound('noise',460,3650,.096,.55,'bandpass')
   sound('triangle',110,390,.034,.32)
   if(d.count){sound('sawtooth',115,74,.007,.82);sound('triangle',232,134,.009,.74)}
  },
  land(wet){
   sound('sine',136,46,.087,.18)
   sound('noise',wet?2100:700,280,.078,wet?.32:.13,'bandpass')
  },
  thunder(){
   sound('noise',680,65,.085,.85)
   sound('noise',115,52,.15,1.48,'bandpass')
  },
  bump(){sound('triangle',188,56,.046,.27)},
  stop(){for(const v of active)v.stop();active.clear()}
 }
}
