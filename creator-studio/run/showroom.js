import * as T from '../vendor/three.module.js'
import {paints,boxes} from './rewards.js?v=19'

// Emulate the overhead strips and the city windows in a small shared reflection map.
function reflections(){
 const images=[]
 for(let i=0;i<6;i++){
  const c=document.createElement('canvas');c.width=c.height=128
  const g=c.getContext('2d'),fade=g.createLinearGradient(0,0,0,128)
  fade.addColorStop(0,'#0e1f41');fade.addColorStop(.46,'#385379');fade.addColorStop(.5,'#031127');fade.addColorStop(1,'#263f60')
  g.fillStyle=fade;g.fillRect(0,0,128,128)
  g.fillStyle='#d8faff';g.fillRect(0,17,128,5);g.fillRect(0,101,128,2)
  for(let j=0;j<5;j++){
   g.fillStyle=j%2?'#1abfff':'#4977ad';g.fillRect(7+24*j,45,13,13)
  }
  g.fillStyle=i===0?'#ffd4a2':'#f6fbff';g.fillRect(16,5,12,69)
  if(i===2)g.fillRect(6,30,116,26)
  images.push(c)
 }
 const env=new T.CubeTexture(images);env.colorSpace=T.SRGBColorSpace;env.needsUpdate=true
 return env
}
function decal(i){
 const c=document.createElement('canvas');c.width=c.height=256
 const g=c.getContext('2d'),color=boxes[i][3]
 g.fillStyle=g.strokeStyle=g.shadowColor=color;g.shadowBlur=10;g.lineWidth=11;g.lineJoin='round'
 function disc(x,y,r,fill){g.beginPath();g.arc(x,y,r,0,2*Math.PI);fill?g.fill():g.stroke()}
 if(i===0){
  disc(128,128,109);g.fill(new Path2D('M61 82Q128 49 195 82L128 208Z'))
  g.strokeStyle=g.fillStyle='#d4241a';g.lineWidth=6;g.stroke(new Path2D('M71 103Q128 77 185 103'))
  for(const p of [[105,119],[150,115],[126,149]])disc(...p,8,true)
 }else if(i===1){
  const sun=g.createLinearGradient(0,28,0,150)
  sun.addColorStop(0,'#ff18d8');sun.addColorStop(1,'#ffbe56')
  g.fillStyle=sun;disc(128,103,74,true)
  g.shadowBlur=0;g.clearRect(0,143,256,120)
  for(let n=0;n<4;n++)g.clearRect(0,100+11*n,256,4)
  g.strokeStyle='#46d5ff';g.lineWidth=3
  for(let n=-3;n<4;n++){g.beginPath();g.moveTo(128+n*26,149);g.lineTo(128+n*65,224);g.stroke()}
  for(const v of [149,162,185,224])g.strokeRect(0,v,256,1)
 }else if(i===2){
  const bolt=new Path2D('M158 8L46 145H116L89 248L212 105H139Z')
  g.lineWidth=13;g.stroke(bolt);g.fillStyle='#f2ffff';g.fill(bolt)
 }else if(i===4){
  g.translate(128,128)
  for(let j=0;j<6;j++){
   g.rotate(Math.PI/3)
   g.stroke(new Path2D('M0 0V106M-26 58L0 82L26 58'))
  }
 }else if(i===5){
  disc(128,128,68)
  g.stroke(new Path2D('M84 77C-57 176 24 218 167 140S262 46 201 75'))
 }else{
  g.fill(new Path2D('M128 31L152 84L207 90L166 131L178 186L128 158L78 186L90 131L49 90L104 84Z'))
  for(const k of [-1,1])for(let n=0;n<8;n++){
   const a=.12+n*.22;g.beginPath()
   g.ellipse(128+k*107*Math.cos(a),112+106*Math.sin(a),7,18,k*(a-.48),0,Math.PI*2);g.fill()
  }
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex
}
export function wardrobe(gl,canvas,rig,joints,mats,reduce){
 const env=reflections()
 for(const k of ['paint','case','brim','carbon','titanium','visor','edge','ceramic']){
  const mat=mats[k];mat.envMap=env;mat.combine=T.MixOperation;mat.reflectivity=k==='visor'?.16:k==='paint'?.25:.19
  mat.shininess=105;mat.specular.setHex(k==='visor'?0x294664:0x8794ad)
 }
 mats.visor.color.setHex(0x020a18);mats.ion.emissiveIntensity=2.6
 const logos=boxes.map((_,i)=>decal(i))
 const sticker=new T.MeshBasicMaterial({map:logos[0],transparent:true,depthWrite:false})
 const label=new T.PlaneGeometry(1,1)
 for(const k of [-1,0,1]){
  const patch=new T.Mesh(label,sticker)
  patch.rotation.y=k?k*Math.PI/2:Math.PI
  patch.position.set(k*.76,-.588,k?-.835:-1.294)
  patch.scale.setScalar(k?.57:.83)
  joints.torso.add(patch)
 }
 let previous=''
 function dress(pair,custom){
  const [p,b]=pair,key=[p,b,custom].join('/')
  if(key===previous)return
  previous=key
  const paint=mats.paint
  paint.color.set(custom??paints[p][2]);paint.emissive.copy(paint.color)
  paint.reflectivity=custom?.25:[.19,.32,.24,.23,.54,.23,.22,.28][p]
  paint.specular.set(p===5&&!custom?0xffc75a:0x8695b2)
  for(const [name,hex] of [['case',boxes[b][2]],['edge',boxes[b][3]],['brim',p===5&&!custom?'#ffaf14':p>=6?paints[p][2]:'#e32817']]){
   mats[name].color.set(hex);mats[name].emissive.copy(mats[name].color)
  }
  mats.edge.emissiveIntensity=b===1||b===2||b>=4?.85:.1
  sticker.map=logos[b]
 }
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-2,2,2,-2,.1,40)
 const model=rig.clone(true)
 const joint=k=>model.children[rig.children.indexOf(joints[k])]
 scene.add(model,new T.HemisphereLight(0xfff6f0,0x679de4,1.04))
 for(const [x,y,z,col,power] of [[-4,6,4,0xffedd7,2.35],[3,1,3,0x8dbbff,1.07],[2,4,-5,0x22caff,3.3],[-4,1,-3,0xff9c45,2.35]]){
  const light=new T.DirectionalLight(col,power);light.position.set(x,y,z);scene.add(light)
 }
 let prevW,prevH
 function show(s,t){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  if(prevW!==w||prevH!==h||canvas.width!==s.garageWidth||canvas.height!==s.garageHeight){
   prevW=w;prevH=h;gl.setPixelRatio(Math.min(2,devicePixelRatio,Math.sqrt(930000/w/h)));gl.setSize(w,h,false);s.garageWidth=canvas.width;s.garageHeight=canvas.height
  }
  const r=s.reveal,spin=s.angle,ratio=w/h
  const scale=Math.max(r?5.62:4.64,3.2/ratio)
  camera.left=-scale*ratio/2;camera.right=-camera.left
  camera.top=scale*.5;camera.bottom=-camera.top;camera.updateProjectionMatrix()
  const y=scale*.26-1.48+(r?.33:0)
  camera.position.set(0,1.55+y,9);camera.lookAt(0,y,0)
  const bob=reduce?0:Math.sin(t*2.6)
  model.rotation.set(0,spin,r?-.07:0)
  model.position.set(.12*Math.sin(spin),r?.33+.064*bob:0,.12*Math.cos(spin))
  joint('head').rotation.set(-.045+.018*bob,-.085,0)
  for(const k of [1,-1]){
   const arm=joint('arm'+k),leg=joint('leg'+k)
   arm.rotation.set(r?-k*.64:-.12,0,k*(r?(k===1?2.43:1.04):.15+.037*bob))
   leg.rotation.x=r?k*.46:0
   leg.children.at(-1).visible=r
  }
  gl.render(scene,camera)
 }
 return {dress,show}
}
