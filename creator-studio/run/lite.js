import {sprite} from './rewards.js?v=19'
import {roofs,height,drone} from './route.js?v=17'
export function lite(canvas,d){
 let c=canvas.getContext('2d',{alpha:true}),imgs={},cache=[]
 function load(){for(let name of ['stand','stride','leap','tile','../pizza/facade','../models/drone']){
  const pic=new Image();pic.src=name+'.webp';imgs[name.split('/').at(-1)]=pic
 }
 }
 const rain=Array.from({length:100},()=>[Math.random(),Math.random()]),aqua='#43fbff'
 function line(color,w,...points){
  c.beginPath();for(let j=0;j<points.length;j+=2)c.lineTo(points[j],points[j+1])
  c.strokeStyle=color;c.lineWidth=w;c.stroke()
 }
 function dot(x,y,r,color){c.beginPath();c.arc(x,y,r,0,6.2832);c.fillStyle=color;c.fill()}
 function paint(name,x,y,w,h){if(imgs[name].naturalWidth)c.drawImage(imgs[name],x,y,w,h)}
 let sheet,look
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 return (s,t)=>{
  if(!imgs.tile)load()
  const w=canvas.clientWidth,h=canvas.clientHeight,res=Math.min(1.15,devicePixelRatio,s.quality,Math.sqrt(360000/(w*h)))
  if(canvas.width!==Math.round(w*res)||canvas.height!==Math.round(h*res)){canvas.width=Math.round(w*res);canvas.height=Math.round(h*res)}
  const {zoom,wave,squash}=s.shot
  const full=s.playing||s.expanded,r=zoom*Math.min(w/(full?8.25:9.2),h/10.3),x0=w/2-r*(s.playing?s.cam:1.49),y0=h*.5+r*((full?1.5:1.95)+s.camY)
  c.setTransform(res,0,0,res,0,0);c.clearRect(0,0,w,h);c.translate(x0,y0);c.scale(r,r)
  for(let [n,p] of roofs.entries()){
   const l=p.l,b=p.r,L=b-l,y=-height(d,n,t)
   if(l*r+x0>w+30||b*r+x0<-30)continue
   c.save();c.translate(l,y)
   if(!cache[n]&&imgs.facade.naturalWidth&&imgs.tile.naturalWidth){
    const roof=document.createElement('canvas')
    const px=76
    roof.width=Math.ceil((L+.24)*px);roof.height=16*px
    const active=c;c=roof.getContext('2d');c.scale(px,px);c.translate(.12,1.4)
   paint('facade',0,.47,L,L*1.6);paint('facade',0,.46+L*1.6,L,L*1.6)
   c.fillStyle='#0a153598';c.fillRect(0,.45,L,13)
   c.fillStyle='#202137';c.fillRect(0,-.55,L,1.18)
   paint('tile',0,-.55,L,1)
   for(let x=.09;x<L;x+=.71)line('#161527',.056,x,-.52,x,-1.23)
   for(let v of [-.8,-1.23])line('#242133',.064,0,v,L,v)
   line('#6f6374',.04,0,.46,L,.46)
   line('#f8a95c',.045,L-.24,.48,L-.24,.61)
   for(let x of [.18,L-.18]){
    line('#2d273e',.112,x,.62,x,9);line('#817182',.023,x-.05,.62,x-.05,9)
    c.shadowBlur=9;c.shadowColor='#ff8500';line('#ffb652',.088,x-.1,.78,x+.1,.78);c.shadowBlur=0
   }
   if(n){
    c.shadowBlur=9;c.shadowColor='#10f5ff'
    line(aqua,.062,.024,-.52,.024,.5)
    for(let x of [.33,.7])line(aqua,.114,x,-.09,x+.23,.11,x,.31)
    c.shadowBlur=0
   }
    cache[n]=roof;c=active
   }
   if(cache[n])c.drawImage(cache[n],-.12,-1.4,L+.24,16)
   else{c.fillStyle='#122344';c.fillRect(0,-.5,L,14)}
   if(n===s.i+1&&!s.landed){
    c.translate(1.16,-1.46+.09*Math.sin(t*3));c.shadowColor='#ff7a00';c.shadowBlur=12
    c.beginPath();c.moveTo(-.34,-.35);c.quadraticCurveTo(.09,-.52,.39,-.13);c.lineTo(-.21,.42);c.closePath()
    c.fillStyle='#ffae19';c.fill();c.strokeStyle='#fff195';c.lineWidth=.044;c.stroke()
    line('#fff195',.054,-.3,-.21,.01,-.22,.26,-.056)
    for(let [x,y] of [[-.15,-.084],[.062,-.041],[-.1,.1]])dot(x,y,.06,'#f23713')
   }
   c.restore()
  }
  const sel=document.getElementById('select')
  sel.hidden=s.playing||s.tab!=='obstacles'||!d.count

  for(let j=0;j<d.count;j++){
   let [x,y]=drone(d,s.i,j,t)
   paint('drone',x-.96,-y-.96,1.92,1.92)
   for(let k of [-1,1]){
    const u=x+k*.635
    line('#ddfaff99',.066,u-.25,-y-.28,u+.25,-y-.28)
    dot(u,-y-.29,.05,aqua);c.shadowBlur=0
   }
   if(!sel.hidden&&!j){
    Object.assign(sel.style,{left:(x*r+x0)+'px',top:(y0-y*r)+'px',height:Math.max(r*1.1,40)+'px',width:2.2*r+'px'})
    sel.dataset.scale=r
   }
  }
  if(!s.landed){
   const {points,safe,blocked}=s.path
   for(let [x,y] of points)dot(x,-y,.061,!safe||blocked?'#ff5c52':aqua)
  }else if(!reduced&&s.age<.36&&d.weather!==1){
   for(let n=0;n<14;n++){
    const a=s.age
    dot(s.touchX+(n%2?1:-1)*(.2+a*(1.5+n%6*.4)),-s.y-Math.max(0,a*(1.9+n%4*.6-9*a)),.042*(1-a/.36),aqua)
   }
  }
  const size=full?2.64:2.05
  c.save();c.translate(s.x,-s.y);c.scale(s.facing*(1+.05*squash),1-.14*squash)
  if(!s.air){c.fillStyle='#040817ad';c.beginPath();c.ellipse(0,.02,.74,.135,0,0,6.29);c.fill()}
  else if(s.jumpAge<.83){
   c.shadowBlur=10;c.shadowColor=aqua
   line(aqua,.12,-size*.15,-.45,-size*.29,.25);line('#edffff',.047,-size*.15,-.45,-size*.29,.25);c.shadowBlur=0
  }
  if(wave){c.translate(0,-.3*wave);c.rotate(-wave*.09)}
  const key=sprite(s.outfit)
  if(key!==look){sheet=new Image();sheet.src=key;look=key}
  if(d.paint)c.filter='hue-rotate('+[0,126,228,303][d.paint]+'deg)'
  const frame=s.air?1:s.speed&&Math.sin(t*16)>.1?2:0
  if(d.district!=null&&sheet.naturalWidth)c.drawImage(sheet,220*frame,0,220,220,-size*.5,-size*.95,size,size)
  else if(imgs.stand.naturalWidth)paint(s.air&&imgs.leap.naturalWidth?'leap':s.speed&&imgs.stride.naturalWidth&&Math.sin(t*16)>.1?'stride':'stand',-size*.5,-size*.95,size,size)
  else{
   // Keep the courier visible even if the first frame beats image decoding.
   for(const x of [-.4,.4]){dot(x,-.19,.22,'#0a1731');dot(x,-.19,.12,aqua)}
   c.fillStyle='#ff9928';c.fillRect(-.59,-1.75,1.18,1.36)
   c.fillStyle='#071531';c.fillRect(-.52,-1.62,1.05,.58)
   for(const x of [-.19,.19])dot(x,-1.32,.09,aqua)
   c.fillStyle='#fff2ce';c.fillRect(-.72,-1.95,1.44,.2)
  }
  c.restore()
  if(!reduced&&d.weather!==1){
   c.beginPath();c.strokeStyle='#cdebff59';c.lineWidth=.015
   for(let j=0;j<(d.weather===2?100:52);j++){
   const [a,b]=rain[j],x=(a*w-x0)/r,y=(((b+t*1.4)%1)*h-y0)/r
   c.moveTo(x,y);c.lineTo(x-(s.wind??d.wind)*.018,y-.38)
   }
   c.stroke()
  }
 }
}
