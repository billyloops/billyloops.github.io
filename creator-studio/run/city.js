import {wardrobe} from './showroom.js?v=19'
import {atlas} from './atlas.js?v=19'
import * as T from '../vendor/three.module.js'
import {roofs,height,drone} from './route.js?v=17'
const pi=Math.PI, tau=2*pi
const group=(parent,x=0,y=0,z=0)=>{let o=new T.Group();parent.add(o);o.position.set(x,y,z);return o}
const mesh=(parent,shape,material,x=0,y=0,z=0)=>{
 const m=new T.Mesh(shape,material);m.position.set(x,y,z);parent.add(m);return m
}
const lit=(color,params={})=>new T.MeshPhongMaterial({color,map:params.map||null,
 emissive:params.emissive||0,emissiveIntensity:params.emissiveIntensity??1,
 shininess:Math.max(6,100-147*(params.roughness??.4)),specular:params.metalness>.3?0x7187a1:0x45415b})
const flat=(color,params={})=>new T.MeshBasicMaterial({color,...params})
function graphic(w,h,paint){
 const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h)
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex
}
const glow=graphic(128,128,c=>{
 const g=c.createRadialGradient(64,64,0,64,64,64)
 for(let [t,col] of [[0,'#fff'],[.16,'#ffffffc0'],[.46,'#ffffff4a'],[1,'#ffffff00']])g.addColorStop(t,col)
 c.fillStyle=g;c.fillRect(0,0,128,128)
})
const glowMat=(color,opacity=.78)=>new T.SpriteMaterial({map:glow,color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false})
function flare(p,mat,x,y,z,w,h=w){
 const s=new T.Sprite(mat);s.position.set(x,y,z);s.scale.set(w,h,1);p.add(s);return s
}
function parts(parent,chunks,materials){
 for(let [key,[hex,metal,rough,emit],p,n,i] of chunks){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(n,3));geo.setIndex(i)
  const material=materials[key]??=lit('#'+hex,{metalness:metal*.56,roughness:rough,emissive:'#'+hex,emissiveIntensity:emit||.065})
  mesh(parent,geo,material)
 }
}
const get=async url=>{let r=await fetch(url);if(!r.ok)throw Error(url);return r.json()}
const colors=[0xffa014,0x22e7cc,0xaa78ff,0xff538d]
function texture(url,x=1,y=1){
 const m=new T.TextureLoader().load(url);m.colorSpace=T.SRGBColorSpace;m.wrapS=m.wrapT=T.RepeatWrapping;m.repeat.set(x,y);m.anisotropy=4;return m
}
export async function city(canvas,d){
 const gl=new T.WebGLRenderer({canvas,alpha:true,antialias:devicePixelRatio<1.25,powerPreference:'default'})
 gl.setClearColor(0,0)
 const [robot,droneData]=await Promise.all([get('pilot.json?v=19'),get('../models/drone.json')])
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(50,1,.15,100)
 const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
 const lamp=(color,p,x,y,z)=>{let light=new T.DirectionalLight(color,p);light.position.set(x,y,z);scene.add(light);return light}
 scene.add(new T.HemisphereLight(0xffedf9,0x88b2ed,1.58))
 const sun=lamp(0xffe1bc,2.36,-5,7,4),rim=lamp(0xff6594,4.2,2,4,-6),bounce=lamp(0x68eaff,2.15,4,1,2)
 const cube=new T.BoxGeometry(),iron=lit(0x41465a,{metalness:.65,roughness:.29}),dark=lit(0x151d36),cyan=flat(0x35f9ff),hot=flat(0xffae37)
 function box(p,m,x,y,z,l,h,b){
  let o=mesh(p,cube,m,x,y,z);o.scale.set(l,h,b);return o
 }
 const cyanGlow=glowMat(0x16ebff),amberGlow=glowMat(0xff771e),redGlow=glowMat(0xff3150)
 const rig=group(scene),joints={},mats={}
 for(const [key,origin,pieces] of robot){
  let g=joints[key]=group(rig,...origin);parts(g,pieces,mats)
 }
 const jets=[]
 for(const k of [-1,1]){
  const leg=joints['leg'+k],jet=group(leg,0,-.62,.06)
  jets.push(jet)
  flare(jet,cyanGlow,0,-.22,0,.5,1.1)
  let core=mesh(jet,new T.ConeGeometry(.105,.64,9),flat(0xa1fbff,{transparent:true,opacity:.85}),0,-.31,0);core.rotation.z=pi
  for(let i=0;i<5;i++)box(jet,cyan,(i-2)*.045,-.44,0,.009,.52+i*.092,.012)
  flare(joints.head,glowMat(0x1feaff,.35),k*.293,.55,.80,.3,.55)
 }
 const drones=[]
 const fanMat=flat(0xd7faff,{side:T.DoubleSide,transparent:true,opacity:.34,depthWrite:false})
 for(let i=0;i<2;i++){
  const parent=group(scene),body=group(parent);parts(body,droneData[2],mats);body.rotation.x=-pi/2
  const fans=[]
  for(const k of [-1,1]){
   const fan=group(parent,k*1.13,.55,0);fans.push(fan)
   mesh(fan,new T.CircleGeometry(.48,24),fanMat).rotation.x=-pi/2
   box(fan,iron,0,.01,0,.85,.032,.09)
   flare(fan,cyanGlow,0,.035,0,1.3,.16)
   flare(parent,redGlow,k*.72,0,.35,.45)
  }
  parent.scale.setScalar(.55);drones.push({parent,fans})
 }
 const sign=graphic(256,256,c=>{
  c.strokeStyle='#ff7300';c.lineWidth=16;c.lineJoin='round';c.shadowColor='#ff4c00';c.shadowBlur=22;c.fillStyle='#ffbd22'
  c.beginPath();c.moveTo(41,61);c.quadraticCurveTo(145,14,218,89);c.lineTo(74,217);c.closePath();c.fill();c.stroke();c.shadowBlur=0
  c.strokeStyle='#fff29b';c.lineWidth=7;c.stroke()
  c.beginPath();c.moveTo(47,87);c.quadraticCurveTo(141,42,196,108);c.stroke()
  c.fillStyle='#ed3c17'
  for(const [x,y] of [[90,112],[143,105],[99,151]]){c.beginPath();c.arc(x,y,13,0,tau);c.fill()}
 })
 const padTex=graphic(256,190,c=>{
  c.fillStyle='#32fcff';c.shadowColor='#39ffff';c.shadowBlur=10
  for(let i of [10,117]){c.beginPath();for(let [x,y] of [[0,18],[47,18],[118,95],[47,172],[0,172],[67,95]])c.lineTo(i+x,y);c.closePath();c.fill()}
 })
 const ledge=graphic(512,128,c=>{
  c.fillStyle='#111620';c.fillRect(0,0,512,128);c.fillStyle='#ef962d'
  for(let i=-100;i<512;i+=128){c.beginPath();c.moveTo(i,0);c.lineTo(i+64,0);c.lineTo(i+145,128);c.lineTo(i+81,128);c.fill()}
 })
 const hazard=flat('white',{map:ledge}),decal=flat('white',{map:padTex,transparent:true,depthWrite:false})
 const facing=flat(0xccd0ea,{map:texture('../pizza/facade.webp',1,2)}),paving=lit(0x989bb9,{map:texture('tile.webp'),roughness:.56,metalness:.32})
 const floorMat=lit(0x242b44,{roughness:.42,metalness:.4})
 const platforms=[],targets=[]
 const unitPlane=new T.PlaneGeometry()
 function floor(p,mat,x,y,z,s,b){
  const a=mesh(p,unitPlane,mat,x,y,z);a.rotation.x=-pi/2;a.scale.set(s,b,1);return a
 }
 const shadow=floor(scene,flat(0x000517,{map:glow,transparent:true,opacity:.96,depthWrite:false}),0,0,0,1.85,1.05)
 const disk=new T.RingGeometry(.37,.425,36)
 for(let i=0;i<4;i++){
  let {l,r}=roofs[i],L=r-l,p=group(scene,(r+l)/2)
  platforms.push(p)
  box(p,facing,0,-9.28,0,L-.13,18,3.82)
  box(p,dark,0,-.26,0,L+.03,.34,4)
  floor(p,paving,0,0,0,L,4.04)
  box(p,iron,0,-.064,2,L+.06,.12,.114)
  box(p,dark,0,-.16,2,L,.074,.08)
  for(const k of [-1,1]){
   const x=k*(L/2-.042),z=1.88
   box(p,iron,x,-.087,0,.12,.17,4.01)
   box(p,k<0?cyan:hazard,x+k*.053,-.084,0,.022,.095,3.94)
   if(k<0){flare(p,cyanGlow,x-.067,-.07,0,.39,1.65);box(p,cyan,x+.045,.007,0,.05,.014,3.88)}
   box(p,iron,x*.94,-3.86,z+.12,.104,7.45,.13)
   box(p,iron,x*1.01,-2.68,z-.22,.182,5.2,.14)
   box(p,iron,x*.8,-.41,2.04,.44,.13,.18)
   box(p,hot,x*.8,-.41,2.14,.36,.074,.04)
   flare(p,amberGlow,x*.8,-.4,2.18,1.07,.65)
  }
  // Rear safety railing and rooftop equipment, outside the playable lane.
  for(let n=0;n<=5;n++)box(p,iron,(n/5-.5)*(L-.12),.37,-1.83,.05,.74,.06)
  for(let y of [.18,.46,.74])box(p,iron,0,y,-1.83,L,.048,.055)
  box(p,floorMat,.28,.31,-1.45,1,.62,.61)
  for(let u=0;u<5;u++)box(p,iron,.28,.14+.086*u,-1.13,.9,.032,.034)
  box(p,iron,.28,.64,-1.45,1.04,.065,.68)
  box(p,hot,.55,.67,-1.32,.112,.11,.13);flare(p,amberGlow,.55,.74,-1.25,.72)
  if(i){
   floor(p,decal,-L/2+.84,.009,.66,1.12,1.14)
   let x=-L/2+1.16
   const marker=group(p,x,1.2,0)
   const sprite=new T.Sprite(new T.SpriteMaterial({map:sign,depthWrite:false}))
   marker.add(sprite);sprite.scale.setScalar(1.12)
   flare(marker,amberGlow,0,0,-.08,1.6)
   let ring=mesh(p,disk,hot,x,.035,0);ring.rotation.x=-pi/2
   floor(p,flat(0xff9d27,{map:glow,transparent:true,blending:T.AdditiveBlending,depthWrite:false}),x,.028,0,1.8,1.4)
   targets.push(marker)
  }
 }
 // Railing, trim and hardware share one draw per material on each moving roof.
 for(const p of platforms){
  const batches=new Map()
  for(const obj of p.children)if(obj.geometry===cube){
   if(!batches.has(obj.material))batches.set(obj.material,[])
   batches.get(obj.material).push(obj)
  }
  for(const [mat,list] of batches){
   if(list.length<2)continue
   const batch=new T.InstancedMesh(cube,mat,list.length)
   list.forEach((obj,n)=>{obj.updateMatrix();batch.setMatrixAt(n,obj.matrix);p.remove(obj)})
   p.add(batch)
  }
 }
 // Surface spray, a single dynamic draw. Keep droplets in world space as the runner moves.
 const sprayGeo=new T.BufferGeometry(),sprayPos=new Float32Array(16*6)
 sprayGeo.setAttribute('position',new T.BufferAttribute(sprayPos,3))
 const spray=new T.LineSegments(sprayGeo,new T.LineBasicMaterial({color:0xa4ecff,transparent:true,depthWrite:false}))
 spray.frustumCulled=false;scene.add(spray)
 const guide=group(scene)
 const circle=new T.SphereGeometry(.061,8,6),danger=flat(0xff5c52)
 const trail=new T.InstancedMesh(circle,cyan,23),matrix=new T.Matrix4()
 trail.frustumCulled=false;guide.add(trail)
 const landing=mesh(guide,disk,cyan);landing.rotation.x=-pi/2;landing.scale.setScalar(.74)
 const rainGeo=new T.BufferGeometry(),rainPos=new Float32Array(6*470),seed=Array.from({length:470},()=>[Math.random()*22-11,Math.random()*29,Math.random()*9-6,Math.random()*.3+.12])
 rainGeo.setAttribute('position',new T.BufferAttribute(rainPos,3))
 const rain=new T.LineSegments(rainGeo,new T.LineBasicMaterial({color:0xcfe4ff,transparent:true,opacity:.31,depthWrite:false}));rain.frustumCulled=false;scene.add(rain)
 let W=0,H=0,ratio=1,lastPixel=0
 const toScreen=(x,y,z=0)=>{const v=new T.Vector3(x,y,z).project(cam);return [(v.x+1)*W/2,(1-v.y)*H/2]}
 const wardrobeView=wardrobe(gl,canvas,rig,joints,mats,reduced)
 let drawMap
 function draw(state,t){
  const custom=!state.garage&&!state.map&&d.district==null&&d.paint?colors[d.paint]:null
  wardrobeView.dress(state.outfit,custom)
  if(state.garage){W=0;return wardrobeView.show(state,t)}
  if(state.map){W=0;drawMap??=atlas(gl,canvas,rig,joints,mats,reduced);return drawMap(state,t)}
  const tint=[[0xffce88,0xff7731,0xffcc85,0xffcf94],[0xc9eeff,0x716aff,0x39fdff,0x81c9ff],[0xffcdf3,0xff357e,0x768dff,0xee95cb],[0xd6f5ff,0x2798ff,0x53eeff,0x57c4fa],[0xffedca,0xffac44,0xb0baff,0xffca96]][d.district]||[0xffe1bc,0xff6594,0x68eaff,0xccd0ea]
  sun.color.setHex(tint[0]);rim.color.setHex(tint[1]);bounce.color.setHex(tint[2]);facing.color.setHex(tint[3])
  const {i,x,y,air,speed,playing,expanded,facing:face,tab,spin,jumpAge}=state
  const w=canvas.clientWidth,h=canvas.clientHeight
  const {zoom,squash,wave,tilt,peak}=state.shot
  const pixel=Math.min(devicePixelRatio,state.quality,Math.sqrt(800000/w/h))
  if(!w||!h)return
  if(w!==W||h!==H||lastPixel!==pixel){
   W=w;H=h;ratio=W/H;lastPixel=pixel
   gl.setPixelRatio(pixel)
   gl.setSize(w,h,false);cam.aspect=ratio
  }
  const portrait=ratio<.75,play=playing||expanded
  const width=Math.max(play?8.4:9.37,ratio*(play?9.55:10.5))/zoom
  const dist=Math.max(11.7,width*1.12),angle=play?.273-tilt:.347
  cam.fov=2*Math.atan(width/(ratio*dist)/2)*180/pi;cam.updateProjectionMatrix()
  let focus=playing?state.cam:1.48
  const rise=playing?state.camY:0,cy=(play?1.35:1.82)+rise
  cam.position.set(focus-.8-tilt*7,cy+Math.sin(angle)*dist,Math.cos(angle)*dist);cam.lookAt(focus,cy,0);cam.updateMatrixWorld()
  const z=play&&portrait?.88:.665
  const pace=playing&&speed!==0&&!air?Math.sin(t*16):0
  rig.scale.set(z*(1+squash*.07),z*(1-squash*.15),z)
  rig.position.set(x,y+rig.scale.y*1.49+.043*Math.abs(pace)+wave*.24,0)
  rig.rotation.y=face*(.96+peak*.17-wave*.81)
  rig.rotation.x=air?-.09*peak:Math.abs(pace)*.08+squash*.18
  joints.head.rotation.x=-.112+.028*Math.sin(3*t)
  joints.head.rotation.y=-face*.21
  const swing=air?Math.min(1,jumpAge*7,Math.max(0,(state.flight-jumpAge)*5)):0
  for(const k of [-1,1]){
   joints['leg'+k].rotation.x=k*(air?1.04*swing:pace*.73)
   joints['arm'+k].rotation.x=-k*(air?1.33*swing:pace*.69)-.19
   joints['arm'+k].rotation.z=k*(air?.46:.08*Math.sin(t*2)+wave*1.94)
   const jet=jets[k>0?1:0];jet.visible=air&&jumpAge<.83;jet.scale.y=.63+.22*Math.cos(38*t)
  }
  platforms.forEach((p,n)=>{p.position.y=height(d,n,t);p.visible=Math.abs(p.position.x-focus)<width*.7+3})
  targets.forEach((m,n)=>{m.visible=n===i&&!state.landed;m.position.y=1.08+Math.sin(t*3)*.13;m.scale.setScalar(play?1:.87)})
  const ground=roofs.findIndex(({l,r})=>x>=l&&x<=r)
  shadow.visible=ground>=0
  if(ground>=0)shadow.position.set(x,height(d,ground,t)+.021,0)
  const sel=document.getElementById('select')
  sel.hidden=playing||tab!=='obstacles'||!d.count

  drones.forEach(({parent:p,fans},j)=>{
   p.visible=j<d.count
   if(!p.visible)return
   let [dx,dy]=drone(d,i,j,t)
   p.position.set(dx,dy,.15);p.rotation.set(.095,.37*Math.sin(t*1.5),.056*Math.sin(t*3));fans.forEach(f=>f.rotation.y=t*32)
   if(!sel.hidden&&!j){
    const [sx,sy]=toScreen(dx,dy,.15),pp=toScreen(dx,dy-1,.15)[1]-sy
    Object.assign(sel.style,{left:sx+'px',top:sy+'px',height:Math.max(pp*1.05,42)+'px',width:pp*2.12+'px'})
    sel.dataset.scale=pp
   }
  })
  guide.visible=!state.landed
  if(guide.visible){
   const {points,blocked,end,safe}=state.path
   trail.count=points.length
   for(let j=0;j<points.length;j++)trail.setMatrixAt(j,matrix.makeTranslation(points[j][0],points[j][1],.07))
   trail.instanceMatrix.needsUpdate=true;trail.material=blocked||!safe?danger:cyan
   landing.position.set(end,height(d,i+1,t)+.03,0)
   landing.visible=safe
  }
  spray.visible=state.landed&&state.age<.38&&!reduced&&d.weather!==1
  if(spray.visible){
   const a=state.age
   for(let n=0;n<16;n++){
    const k=n*6,dir=n%2?1:-1,v=1.45+n%6*.43
    const x0=state.touchX+dir*(.2+a*(1.6+n%5*.5))
    const y0=y+Math.max(.05,a*(v-a*9))
    sprayPos.set([x0,y0,.17+n%3*.13,x0+dir*.065,y0+.036*(v-18*a),.17+n%3*.13],k)
   }
   spray.material.opacity=.9*(1-a/.38)
   sprayGeo.attributes.position.needsUpdate=true
  }
  rain.visible=d.weather!==1&&!reduced
  if(rain.visible){
   const breeze=state.wind??d.wind
   const drops=Math.round((d.weather===2?420:212)*Math.min(1,pixel))
   rainGeo.setDrawRange(0,2*drops)
   for(let j=0;j<drops;j++){
    let [rx,ry,rz,rl]=seed[j],v=15-((ry+t*16)%29),u=focus+rx-.12*breeze*v/10,k=6*j
    rainPos[k]=u;rainPos[k+1]=v;rainPos[k+2]=rz;rainPos[k+3]=u-breeze*rl*.016;rainPos[k+4]=v+rl;rainPos[k+5]=rz
   }
   rainGeo.attributes.position.needsUpdate=true
  }
  gl.render(scene,cam)

 }
 return draw
}
