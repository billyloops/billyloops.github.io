// Use one iOS audio context. The evidence, guide and music have separate lifetimes.
export class Deck{
 constructor(on){
  this.sound=on
  this.music=true
  this.guides=true
  this.loads=new Map()
  this.room='intro'
  this.take=0
 }
 unlock(){
  try{
   if(!this.ctx){
    this.ctx=new (window.AudioContext||window.webkitAudioContext)()
    this.mix=this.ctx.createGain()
    this.mix.gain.value=this.sound?1:0
    this.mix.connect(this.ctx.destination)
    this.score=this.ctx.createGain()
    this.score.gain.value=0
    this.score.connect(this.mix)
    const tap=this.ctx.createBufferSource()
    tap.buffer=this.ctx.createBuffer(1,2,22050)
    tap.connect(this.mix)
    tap.start()
   }
   if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{})
  }catch{}
 }
 load(k){
  if(!this.ctx)return Promise.resolve(null)
  if(!this.loads.has(k)){
   const job=fetch('audio/'+k+'.mp3')
    .then(r=>{if(!r.ok)throw Error(k);return r.arrayBuffer()})
    .then(b=>this.ctx.decodeAudioData(b))
    .catch(()=>{this.loads.delete(k);return null})
   this.loads.set(k,job)
  }
  return this.loads.get(k)
 }
 setSound(on){
  this.sound=on
  if(on)this.unlock()
  if(this.mix)this.mix.gain.setTargetAtTime(on?1:0,this.ctx.currentTime,.012)
  if(!on)this.quiet()
  else if(this.room==='lab')this.ambient('lab')
 }
 async ambient(room){
  this.room=room
  const name=room==='alert'?'alert':room==='lab'?'lab':room==='solved'?'win':''
  if(this.bg?.name===name)return
  if(this.bg){this.bg.stop();this.bg=null}
  if(!name||!this.ctx||!this.sound)return
  const b=await this.load(name)
  if(!b||this.room!==room||this.bg||!this.sound||document.hidden)return
  const s=this.bg=this.ctx.createBufferSource()
  s.name=name
  s.buffer=b
  s.loop=room==='lab'||room==='alert'
  if(s.loop)s.loopEnd=Math.min(20,b.duration)
  s.connect(this.score)
  this.duck()
  s.start()
 }
 duck(){
  if(!this.ctx)return
  const loud=this.room==='solved' ? .55 : this.room==='alert' ? .27 : .23
  const gain=!this.music?0:this.sample?.buffer ? .038 : this.speaker ? (this.room==='solved' ? .18 : .066) : loud
  this.score.gain.setTargetAtTime(gain,this.ctx.currentTime,.065)
 }
 quiet(){
  this.take++
  if(this.speaker){this.speaker.stop();this.speaker=null}
  document.body.removeAttribute('data-voice')
  this.duck()
 }
 async speak(label,role,wait=0){
  this.quiet()
  if(!this.sound||!this.guides||!this.ctx||!label||this.sample)return
  const turn=this.take
  const [buf]=await Promise.all([this.load(label),new Promise(r=>setTimeout(r,wait))])
  if(!buf||turn!==this.take||!this.sound||this.sample||document.hidden)return
  const s=this.speaker=this.ctx.createBufferSource()
  s.buffer=buf;s.connect(this.mix)
  s.onended=()=>{
   if(s===this.speaker){this.speaker=null;document.body.removeAttribute('data-voice');this.duck()}
  }
  document.body.dataset.voice=role
  this.duck()
  s.start()
 }
 stop(){
  this.quiet()
  if(this.sample){this.sample.stop();this.sample=null;this.duck()}
 }
 start(b,at,end,rate){
  if(!b||!this.ctx||this.ctx.state!=='running')return null
  const s=this.sample=this.ctx.createBufferSource()
  const offset=at/rate
  if(offset>=b.duration){this.sample=null;return null}
  s.buffer=b;s.connect(this.mix);this.duck()
  const t=this.ctx.currentTime
  s.start(t,offset,Math.max(.001,(end-at)/rate))
  return t
 }
 ping(high=false){
  if(!this.ctx||!this.sound)return
  const o=this.ctx.createOscillator(),g=this.ctx.createGain(),t=this.ctx.currentTime
  o.frequency.setValueAtTime(high?700:360,t);o.frequency.exponentialRampToValueAtTime(high?1250:480,t+.085)
  g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.046,t+.007);g.gain.exponentialRampToValueAtTime(.0001,t+.23)
  o.connect(g);g.connect(this.mix);o.start(t);o.stop(t+.24)
 }
}
