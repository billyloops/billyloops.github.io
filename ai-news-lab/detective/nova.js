// Nova's two transmissions share the same deterministic picture track.
// Hold the cabin and eye line still. Only the lower face comes from the four
// alternate art poses, which keeps the helmet from jumping around.
const ease=x=>x<0?0:x>1?1:x*x*(3-2*x)
const mix=(a,b,t)=>a+(b-a)*t
const blinkAt=(t,start,duration)=>{
 const dt=(t-start)/duration
 return dt<0||dt>1 ? 0 : dt<.36 ? ease(dt/.36) : 1-ease((dt-.44)/.56)
}
function eyelid(ctx,right,amount){
 if(amount<.045)return
 ctx.save()
 ctx.translate(right?449:387,right?133:137)
 ctx.scale(right?1:-1,1)
 const lift=right?-8:-1
 // Lids meet just above the lower sclera. Keep each spindle's corners
 // fixed so the two edges always have the same width.
 const p=(u,f)=>{
  const r=1-u
  return lift*u+3*r*u*(r*mix(-18,-2,f)+u*mix(-35,9,f))
 }
 const y=u=>p(u,amount)
 ctx.globalAlpha=ease(amount/.33)
 const lid=ctx.createRadialGradient(33,-9,1,33,-9,37)
 lid.addColorStop(0,right?'#c88e88':'#8b5850')
 lid.addColorStop(.56,right?'#a46863':'#794941')
 lid.addColorStop(.95,right?'#794038':'#512824')
 lid.addColorStop(1,right?'#7c433c88':'#51282466')
 ctx.fillStyle=lid
 ctx.beginPath();ctx.moveTo(0,0)
 for(let n=0;n<=32;n++)ctx.lineTo(n*2,y(n/32))
 ctx.bezierCurveTo(71,lift-15,57,lift-23,48,lift-24)
 ctx.bezierCurveTo(32,-37,7,-29,0,0);ctx.fill()
 const crease=ctx.createLinearGradient(0,0,64,0)
 crease.addColorStop(0,'#2f121100');crease.addColorStop(.32,'#401817c5')
 crease.addColorStop(.79,'#2a1112bc');crease.addColorStop(1,'#3c171600')
 ctx.beginPath();ctx.moveTo(-2,2);ctx.bezierCurveTo(12,-35+amount*7,55,lift-36+amount*10,67,lift-1)
 ctx.strokeStyle=crease
 const opacity=ctx.globalAlpha
 for (const [width,a] of [[6,.1],[3.4,.15],[1.4,.36]]){
  ctx.lineWidth=width;ctx.globalAlpha=a*opacity;ctx.stroke()
 }
 ctx.globalAlpha=opacity
 if(amount>.55){
  ctx.globalAlpha=ease((amount-.55)/.35)
  ctx.fillStyle=right?'#986059':'#6e3a37'
  ctx.beginPath();ctx.moveTo(0,0)
  for(let n=0;n<=32;n++)ctx.lineTo(n*2,y(n/32))
  ctx.bezierCurveTo(54,lift+12,18,6,0,0);ctx.fill()
 }
 ctx.globalAlpha=ease(amount/.22)
 const liner=ctx.createLinearGradient(0,0,64,0)
 liner.addColorStop(0,'#4e2319');liner.addColorStop(.35,'#241313')
 liner.addColorStop(.86,'#110c0e');liner.addColorStop(1,'#261311')
 ctx.beginPath()
 for(let n=0;n<=32;n++)ctx.lineTo(n*2,y(n/32))
 ctx.lineWidth=6;ctx.strokeStyle='#270f1355';ctx.stroke()
 ctx.lineWidth=3;ctx.strokeStyle='#300b1040';ctx.stroke()
 ctx.beginPath();ctx.moveTo(0,0)
 for(let n=0;n<=32;n++)ctx.lineTo(n*2,y(n/32))
 ctx.quadraticCurveTo(66,lift,69,lift-1+amount*4)
 for(let n=32;n>0;n--)ctx.lineTo(n*2,y(n/32)+(n/32)**.58*5.6)
 ctx.closePath();ctx.fillStyle=liner;ctx.fill()
 ctx.strokeStyle='#1c0e11b0';ctx.lineWidth=1.04;ctx.lineCap='round'
 for(let j=0;j<11;j++){
  const u=.33+j*.063,py=y(u)+3.4*u,dy=amount*8-2
  ctx.beginPath();ctx.moveTo(u*64,py)
  ctx.quadraticCurveTo(u*64+u*4,py+dy,u*64+u*7,py+dy*.68+Math.sin(j*2.8)*1.5)
  ctx.stroke()
 }
 ctx.restore()
}
function jaw(image,index){
 const c=document.createElement('canvas')
 c.width=296;c.height=207
 const d=c.getContext('2d')
 d.drawImage(image,(index%2)*836+273,index>1?643:174,296,207,0,0,296,207)
 d.globalCompositeOperation='destination-in'
 d.translate(148,103);d.scale(148,103)
 const g=d.createRadialGradient(0,0,0,0,0,1)
 g.addColorStop(0,'#fff');g.addColorStop(.8,'#fff');g.addColorStop(1,'#fff0')
 d.fillStyle=g;d.fillRect(-1,-1,2,2)
 return c
}
export function makeNova(image,ctx){
 let poses
 return function render(time,visemes,reduced=false){
  if(!image.width)return
  poses??=[null,jaw(image,1),jaw(image,2),jaw(image,3)]
  let i=0
  while(i+1<visemes.length&&visemes[i+1][0]<=time)i++
  const [at,current]=visemes[i]??[0,0], [until,next]=visemes[i+1]??[Infinity,0]
  // Brief exposure overlap at syllable boundaries. A pose lands precisely
  // at its cue, and a closed mouth stays fully closed after the final word.
  const lead=Math.min(.058,(until-at)*.4)
  const f=reduced||!Number.isFinite(until)||lead<=0?0:ease((time-until+lead)/lead)
  ctx.save()
  ctx.drawImage(image,2,2,832,464,0,0,832,464)
  if(current!==0){
   ctx.globalAlpha=next===0?1-f:1
   ctx.drawImage(poses[current],271,172)
  }
  if(f>0&&next!==0){
   ctx.globalAlpha=f
   ctx.drawImage(poses[next],271,172)
  }
  ctx.globalAlpha=1
  if(!reduced){
   // Natural eye closure in the sentence pause, independent of playback rate.
   const pause=visemes.findIndex(([t,k],n)=>t>1.25&&k===0&&visemes[n+1]?.[0]-t>.22)
   const start=pause<0?1.92:visemes[pause][0]+.01
   eyelid(ctx,false,blinkAt(time,start,.223))
   eyelid(ctx,true,blinkAt(time,start-.005,.226))
  }
  ctx.restore()
 }
}
