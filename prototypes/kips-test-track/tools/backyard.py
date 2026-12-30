"""Blender miniature backyard. Arguments in game coordinates (east, south, height)."""
import bpy as b
import math as m, random as r
from mathutils import Vector, Euler
from pathlib import Path
b.ops.wm.read_factory_settings(use_empty=True)
out=Path(__file__).resolve().parents[1]/'assets'
r.seed(93)
pi=m.pi
wood='aa5026';oak='ea9c49';bark='763d26';mint='109689';navy='173555'
gold='ffaf17';lemon='ffe749';red='ec3932';ivory='fff3ca';pink='ff5682';sky='46cadd'
greens=['25934b','74b932','acd825','369c42','57bb34']
mat=b.data.materials.new('Hand painted toys')
mat.use_nodes=True
shader=mat.node_tree.nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value=.73
node=mat.node_tree.nodes.new('ShaderNodeVertexColor');node.layer_name='Paint'
mat.node_tree.links.new(node.outputs[0],shader.inputs['Base Color'])
def emit(name):
 if not verts:return
 mesh=b.data.meshes.new(name)
 mesh.from_pydata(verts,[],faces);mesh.update()
 for f in mesh.polygons:f.use_smooth=True
 colors=mesh.color_attributes.new(name='Paint',type='BYTE_COLOR',domain='POINT')
 for i,c in enumerate(paint):colors.data[i].color_srgb=c
 mesh.materials.append(mat)
 o=b.data.objects.new(name,mesh);b.context.collection.objects.link(o)
 verts.clear();faces.clear();paint.clear()
verts=[];faces=[];paint=[]
def shape(x,z,y,points,polys,c,angle=0):
 i=len(verts);rot=Euler((0,angle,0) if isinstance(angle,(int,float)) else angle).to_matrix()
 col=tuple(a/255 for a in bytes.fromhex(c))+(1,)
 for p in points:
  verts.append(rot@Vector(p)+Vector((x,-z,y)));paint.append(col)
 for f in polys:faces.append(tuple(i+j for j in f))
def box(x,z,y,w,d,h,c,a=0):
 shape(x,z,y,[(i*w/2,j*d/2,k*h/2) for k in [-1,1] for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]],[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],c,a)
def cyl(x,z,y,r,h,c,top=None,a=0,n=12):
 pts=[(v*m.cos(2*pi*i/n),v*m.sin(2*pi*i/n),u) for u,v in [(-h/2,r),(h/2,r if top is None else top)] for i in range(n)]
 shape(x,z,y,pts,[list(reversed(range(n))),list(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],c,a)
def bulb(x,z,y,w,d,h,c,a=0,n=9):
 pts=[];fs=[]
 for j in range(6):
  lat=pi*(j/5-.5)
  for i in range(n):
   lon=2*pi*i/n;u=j*n+i;v=j*n+(i+1)%n
   pts.append((w*m.cos(lat)*m.cos(lon),d*m.cos(lat)*m.sin(lon),h*m.sin(lat)))
   if j:fs.append((u-n,v-n,v,u))
 shape(x,z,y,pts,fs,c,a)
def flower(x,z,y,h,color=gold):
 cyl(x,z,y+h*.5,h*.028,h,'398332',n=7)
 for side in [-1,1]:bulb(x+side*h*.13,z,y+h*(.43+side*.06),h*.175,h*.072,h*.046,greens[1],-side*.52,7)
 for i in range(12):
  a=i*pi/6
  bulb(x+h*.21*m.cos(a),z,y+h+h*.21*m.sin(a),h*.126,h*.043,h*.076,color if i%2 or color!=gold else lemon,-a,6)
 bulb(x,z+h*.047,y+h,h*.154,h*.076,h*.154,'6e3623')
 for i in range(7):bulb(x+h*.102*m.cos(i*2*pi/7),z+h*.103,y+h+h*.102*m.sin(i*2*pi/7),h*.015,h*.013,h*.015,oak,n=5)
for j,(x,z,q) in enumerate([(-11,24,2),(5,17,2.25),(-2,9,2),(14,8,1.6),(-12,-9,2.1),(4,-15,2.1),(-4,-20,1.9),(18,-23,2),(23,18,2),(-20,11,2.1),(-21,-19,2.3)]):
 cyl(x,z,.55*q,.65*q,1.23*q,'d65d32',q,n=20)
 cyl(x,z,1.08*q,1.06*q,.3*q,'ff8545',n=20)
 cyl(x,z,1.23*q,.91*q,.05,bark,n=20)
 cyl(x,z,.77*q,.89*q,.08*q,ivory,.926*q,n=20)
 flower(x,z,1.22*q,2.45*q,[gold,gold,pink,ivory][j%4])
 for s in [-1,1]:flower(x+s*.57*q,z+.18*q,1.22*q,q*.94,ivory)
 emit('Flowerpot %02d'%j)
def tree(x,z,q,j):
 cyl(x,z,4.8,q,10,bark,q*.6,n=10)
 for i in range(9):
  a=i*pi/4;d=3 if i<8 else 0
  bulb(x+d*m.sin(a),z+d*m.cos(a),10+(i%3)+2*(i==8),3.6,3.5,3.2,r.choice(greens))
 emit('Orchard %02d'%j)
for j,p in enumerate([(-24,26,2.2),(19,25,2),(24,-9,1.7),(-22,-27,2),(-10,-32,2.8),(10,-31,1.7)]):tree(*p,j)
for x,z,w in [(-16,19,4.4),(10,-18,3.8),(0,-25,4.3)]:
 cyl(x,z,.48,.68,w*2,wood,a=pi/2)
 for side in [-1,1]:
  for s in range(3):cyl(x+side*(w+s*.013),z,.48,.55-s*.158,.03,[oak,wood,oak][s],a=pi/2)
 for i in range(5):cyl(x+w*(i-2)*.37,z,.48,.71,.16,bark,a=pi/2)
emit('Timber trail')
for i in range(17):
 z=(i-8)*.5;y=.34*m.cos(z*.37)
 box(6,z,y-.12,6.7,.46,.25,[oak,'c37738','e28a37'][i%3])
 for x in [3.1,8.9]:cyl(x,z,y+.02,.06,.05,navy,n=6)
for x in [2.48,9.52]:
 for z in [-3.75,3.75]:
  cyl(x,z,.62,.22,1.8,wood);cyl(x,z,1.45,.26,.16,gold);bulb(x,z,1.76,.26,.26,.28,ivory)
emit('Pebble bridge')
for x in (-1,1):
 for i in range(-18,19):
  box(x*30.6,i*2,2.26,.5,1.87,4.8+r.random()*.52,[wood,oak,'ce7842'][i%3])
  if abs(i)<16:box(i*2,x*37.5,2.33,1.9,.52,4.87+r.random()*.47,[oak,'d08244'][i%2])
 for h in [1,3.55]:
  box(x*30.24,0,h,.26,74,.36,bark);box(0,x*37.18,h,62,.26,.36,bark)
 for i in range(-13,14):
  bulb(x*33,i*3,4+r.random()*2,3,3.7,4,r.choice(greens))
  bulb(i*3,x*40,4+r.random()*1.7,3.5,3,4,r.choice(greens))
emit('Honey picket fence')
# Planked cabin, dormer, lanterns, ladder and a tiny weather flag
box(-10,-32,5.25,11,8,.53,wood)
for i in range(10):box(-10,-32,5.72+i*.398,8.5,5.5,.36,[mint,'168277'][i%2])
for side in [-1,1]:
 box(-10+side*2.4,-32,10.48,6.07,7.3,.58,red,side*.6)
 for i in range(6):box(-10+side*(.55+i*.88),-32,11.85-i*.6,1.07,7.3,.21,'ff6635',side*.6)
 box(-10+side*2.65,-29.16,7.72,1.98,.19,2,ivory)
 box(-10+side*2.65,-29.01,7.72,1.66,.16,1.67,'ffaf28')
 box(-10+side*2.65,-28.88,7.72,.15,.14,1.8,ivory)
 box(-10+side*2.65,-28.88,7.72,1.8,.14,.15,ivory)
box(-10,-29,7,2.08,.28,3,oak);bulb(-9.38,-28.8,6.88,.15,.15,.15,gold)
for x in [-10.85,-9.15]:box(x,-28,2.88,.23,.27,5.77,oak)
for i in range(9):box(-10,-28.03,.5+i*.6,1.8,.3,.2,ivory)
cyl(-10,-32,13,.088,4,oak);box(-8.91,-32,14.32,2.2,.09,1.2,pink)
emit('Firefly treehouse')
for i in range(170):
 x=r.uniform(-28,28);z=r.choice([-1,1])*(3.65+r.random()*.79)
 if abs(x-6)<3.6:continue
 q=r.uniform(.18,.67);bulb(x,z,-.04,q,q*.75,q*.59,r.choice(['9b8581','eed591','b5c2ba','949aae']),n=7)
emit('River stones')
for i in range(77):
 x=r.choice([-1,1])*r.uniform(26,29);z=r.uniform(-32,33)
 if abs(z)>4.8:flower(x,z,0,r.uniform(.85,3.45),r.choice([ivory,gold,pink]))
emit('Perimeter garden')
for i in range(260):
 x=r.uniform(-28.4,28.4);z=r.uniform(-34,34)
 if abs(z)<4.5 or abs(x)<4 or abs(x+.5*z-7)<3:continue
 for k in range(4):cyl(x+.22*k,z+.13*k,.18,.09,.57,greens[k],.016,(k-2)*.25,4)
 if i%4==0:bulb(x,z,.39,.18,.18,.14,r.choice([ivory,pink,gold]),n=6)
emit('Meadow')
b.context.preferences.filepaths.save_version=0
b.ops.wm.save_as_mainfile(filepath=str(out/'Backyard.blend'),compress=True)
b.ops.export_scene.gltf(filepath=str(out/'Backyard.glb'),export_format='GLB',export_normals=False,export_apply=True,export_yup=True)
