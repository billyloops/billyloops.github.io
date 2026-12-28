import * as T from '../vendor/three.module.js'
// Three-dimensional route beacons and an animated courier reuse the game's
// renderer and rig. DOM buttons also work with WebGL unavailable.
export function atlas(gl,canvas,rig,joints,materials,reduce){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(0,1,1,0,.1,1750)
 camera.position.z=900
 const key=new T.DirectionalLight(0xffefca,3.25)
 key.position.set(-5,6,7)
 const fill=new T.DirectionalLight(0x82ecff,3)
 fill.position.set(4,3,-3)
 scene.add(key,fill,new T.HemisphereLight(0xfff5ff,0x657dc2,1.5))
 const skyline=landmarks(scene)
 const ship=rig.clone(true),head=ship.children[rig.children.indexOf(joints.head)]
 scene.add(ship)
 const glow=new T.TorusGeometry(1,.048,5,48)
 const halo=[0xffb742,0x48efff,0xff6db9,0x57f6ff,0xffd163].map(color=>{
  const o=new T.Group(),mat=new T.MeshBasicMaterial({color})
  for(let n=0;n<2;n++){
   const ring=new T.Mesh(glow,mat)
   ring.scale.setScalar(1+n*.23);ring.position.y=n*.19
   ring.rotation.x=1.19
   o.add(ring)
  }
  scene.add(o);return o
 })
 let last='',size,positions
 return (s,t)=>{
  const w=canvas.clientWidth,h=canvas.clientHeight
  const id=[w,h,s.mapIndex,s.layoutId].join('-')
  if(id!==last){
   last=id
   gl.setPixelRatio(Math.min(1.25,devicePixelRatio,Math.sqrt(510000/Math.max(1,w*h))));gl.setSize(w,h,false)
   camera.right=w;camera.top=h;camera.updateProjectionMatrix()
   const rect=canvas.getBoundingClientRect()
   positions=[...document.querySelectorAll('#pins button')].map(el=>{
    const box=el.getBoundingClientRect()
    return [box.left-rect.left+box.width/2,h-(box.top-rect.top)-box.height/2]
   })
   size=Math.min(1,w/390,h/780)
  }
  skyline(positions,size,reduce?0:t,s.mapIndex>=3)
  const [x,y]=positions[s.mapIndex]
  const dir=s.mapIndex===1||s.mapIndex===4?-1:1
  const bob=reduce?0:Math.sin(t*2.7)
  ship.position.set(x+dir*98*size,y+(14+bob*4)*size,8)
  ship.scale.setScalar(31*size)
  ship.rotation.set(.055,-dir*.59,.07*dir)
  head.rotation.y=dir*.08*bob
  halo.forEach((p,i)=>{
   p.visible=(s.mapIndex>=3)===(i>=3)
   if(!p.visible)return
   p.position.set(positions[i][0],positions[i][1]-9,0)
   p.scale.setScalar((s.mapIndex===i?35+2*bob:25)*size)
   p.rotation.z=.09*Math.sin(i+bob)
  })
  gl.render(scene,camera)
 }
}
// Three landmarks, lit and projected in model space over the waterfront.
// Repeated windows and rails share geometry and a single draw per landmark.
function landmarks(scene){
 function builder(){
  const parent=new T.Group()
  scene.add(parent)
  const parts=[]
  function box(color,x,y,z,w,h,d,angle=0){
   const o=new T.Object3D()
   o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.z=angle;o.updateMatrix()
   parts.push([o.matrix,new T.Color(color)])
  }
  function finish(){
   const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),parts.length)
   parts.forEach(([matrix,c],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,c)})
   parent.add(mesh)
   return parent
  }
  return {box,finish}
 }
 const coast=builder(),spokes=builder(),spire=builder(),port=builder()
 for(let k of [-1,1])coast.box(0xffc16d,k*6,-10,0,2,28,3,k*.48)
 coast.box(0x682849,0,-23,0,36,5,13)
 coast.box(0xffc973,0,-20,0,36,1,13)
 for(let i=0;i<24;i++){
  const a=i*Math.PI/12,x=22*Math.cos(a),y=22*Math.sin(a)
  for(let k of [-1,1])spokes.box(0xffde8d,x,y,4*k,1.4,6.1,1.3,a)
  if(i%2===0){
   spokes.box(0xffc77e,x/2,y/2,0,22,.75,1,a)
   spokes.box(i%4?0xff7821:0xfffdbc,x,y,0,4,4,12,a)
  }
 }
 const wheel=spokes.finish(),pier=coast.finish()
 pier.add(wheel)
 for(let i=-1;i<=1;i++){
  const h=[43,74,56][i+1],x=i*13
  spire.box(0x12316b,x,h/2,0,13,h,14)
  spire.box(0x56efff,x-6,h/2,7,1.5,h,1)
  spire.box(0x1aa5ff,x+6,h/2,7,1,h,1)
  spire.box(0x7bffff,x,h,0,13,2,14)
  for(let n=4;n<h-1;n+=4){
   spire.box(n%12?0x26659b:0x8eeaff,x,n,7.15,10,.9,.5)
   spire.box(0x31ccee,x+6.58,n,0,.5,.8,11)
  }
 }
 spire.box(0xc6ffff,0,83,0,1.25,18,1.25)
 const tower=spire.finish()
 for(let i=-1;i<=1;i++){
  const x=14*i,h=i===0?50:32
  port.box(0x2e1e54,x,h/2,0,10,h,11)
  port.box(0xfb56c3,x,h/2,6,2,h,1)
  port.box(0xbd89ff,x,h,0,11,2,12)
  port.box(0xba74b6,x,h+8,0,1.5,16,2)
  port.box(0xff3d8e,x,h+16,0,3,3,3)
 }
 const station=port.finish()
 const beacon=builder()
 for(let i=0;i<5;i++){
  const w=17-3*i
  beacon.box(0x904530,0,8*i,0,w,9,w)
  beacon.box(0xffcb68,0,8*i,0,w+2,2,w+2)
  for(let k of [-1,1])beacon.box(0xffef9f,k*w*.4,8*i,w*.52,1,8,1)
 }
 beacon.box(0xffd68e,0,45,0,1.6,22,1.6)
 const crown=beacon.finish()
 const beam=new T.Mesh(new T.OctahedronGeometry(4),new T.MeshBasicMaterial({color:0xfff5c6}))
 crown.add(beam);beam.position.y=59
 const generator=builder()
 generator.box(0x16456b,0,0,0,12,37,12)
 generator.box(0x6dfbff,0,18,0,2,31,2)
 const reactor=generator.finish()
 const neon=new T.MeshBasicMaterial({color:0x40faff})
 for(let i=0;i<3;i++){
  const ring=new T.Mesh(new T.TorusGeometry(14+i*2,.93,6,32,Math.PI*1.8),neon)
  ring.rotation.x=Math.PI/2;ring.position.y=i*9-7;reactor.add(ring)
 }
 return (positions,size,t,high)=>{
  pier.visible=tower.visible=station.visible=!high
  reactor.visible=crown.visible=high
  if(high){
   const [x,y]=positions[3],[u,v]=positions[4]
   crown.position.set(u+56*size,v+13*size,0)
   crown.rotation.set(.25,-.42,0)
   beam.scale.setScalar(.9+.24*Math.sin(t*2))
   reactor.position.set(x-58*size,y+40*size,0)
   reactor.rotation.set(.41,-.35,0)
   for(let i=1;i<4;i++)reactor.children[i].rotation.z=i+t*(i===2?-.9:.9)
   for(const obj of [crown,reactor])obj.scale.setScalar(size)
   return
  }
  const [[a,b],[c,d],[e,f]]=positions
  pier.position.set(a-61*size,b+69*size,-30)
  pier.rotation.set(.22,-.41,0);wheel.rotation.z=t*.32
  tower.position.set(c+45*size,d+38*size,-30)
  tower.rotation.set(.28,-.58,0)
  station.position.set(e-60*size,f+9*size,-30)
  station.rotation.set(.32,-.55,0)
  for(let item of [station,tower,pier])item.scale.setScalar(size)
 }
}
