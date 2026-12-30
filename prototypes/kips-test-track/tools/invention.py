"""Manufacture the little rover in Blender. X forward, Z up. GLB converts to Y up."""
import bpy as b, math as m
from pathlib import Path
b.ops.wm.read_factory_settings(use_empty=True)
out=Path(__file__).resolve().parents[1]/'assets'
def mat(n,c,metal=0):
 a=b.data.materials.new(n);a.use_nodes=True
 p=a.node_tree.nodes['Principled BSDF'].inputs
 p['Base Color'].default_value=(*c,1);p['Metallic'].default_value=metal;p['Roughness'].default_value=.3
 return a
pearl=mat('Porcelain',(.99,.88,.64),.12)
blue=mat('Cobalt',(.014,.093,.48),.28)
teal=mat('Turquoise',(.006,.55,.52),.27)
black=mat('Tyre',(.009,.018,.043))
ink=mat('Glass',(.001,.006,.015),.23)
orange=mat('Clementine',(.99,.155,.009),.2)
red=mat('Cherry',(.88,.012,.032),.25)
gold=mat('Brass',(.98,.49,.068),.67)
ice=mat('Light',(.012,1,.97))
def group(n,pos=(0,0,0),p=None):
 a=b.data.objects.new(n,None);b.context.collection.objects.link(a);a.parent=p;a.location=pos;return a
def shape(p,loc,d,c,r=0,axis='',n='Detail',ang=0):
 if axis:b.ops.mesh.primitive_cylinder_add(vertices=32,radius=d[0],depth=d[1])
 else:b.ops.mesh.primitive_cube_add(size=1)
 a=b.context.object;a.name=n;a.parent=p;a.location=loc;a.data.materials.append(c)
 if not axis:
  a.dimensions=d;b.ops.object.transform_apply(location=False,rotation=False,scale=True)
 a.rotation_euler=(m.pi/2 if axis=='y' else 0,m.pi/2 if axis=='x' else ang,0)
 if r:
  v=a.modifiers.new('Rolled edge','BEVEL');v.width=r;v.segments=5
  a.modifiers.new('Polish','WEIGHTED_NORMAL')
  for f in a.data.polygons:f.use_smooth=True
 return a
base=group('Rover')
shape(base,(0,0,.54),(3.42,1.69,.63),blue,.26)
shape(base,(0,0,.81),(3.51,1.78,.33),gold,.15)
shape(base,(0,0,.98),(3.45,1.77,.43),pearl,.2)
shape(base,(0,0,1.165),(2.98,1.53,.13),orange,.063)
shape(base,(1.685,0,.82),(.14,1.26,.31),ink,.067)
for side in [-1,1]:
 shape(base,(1.76,side*.41,.84),(.046,.29,.1),ice,.021)
 for i in range(3):shape(base,((i-1)*.155,side*.897,.79),(.072,.035,.19),ink,.015,ang=-.35)
 for x in [-1.09,1.09]:
  wh=group('Wheel'+str(x)+str(side),(x,side*.921,.456),base)
  for rad,h,y,c in [(.456,.42,0,black),(.332,.44,0,gold),(.268,.465,0,blue),(.124,.49,0,pearl)]:
   shape(wh,(0,y,0),(rad,h),c,.035,'y')
  for i in range(6):
   t=i*m.pi/3;shape(wh,(.2*m.cos(t),side*.235,.2*m.sin(t)),(.034,.026),gold,.007,'y')
  tr=group('Tread',(0,0,0),wh)
  for i in range(12):
   t=i*m.pi/6;shape(tr,(.45*m.sin(t),0,.45*m.cos(t)),(.131,.45,.101),teal,.024,ang=t)
head=group('Pilot',(.04,0,1.23),base)
shape(head,(0,0,.11),(.68,.2),blue,.07,'z')
shape(head,(0,0,.63),(1.33,1.46,1.15),pearl,.48)
shape(head,(.451,0,.643),(.57,1.37,.84),ink,.275)
for k in [-1,1]:
 shape(head,(.739,k*.261,.686),(.052,.129,.243),ice,.026,n='Eye')
 shape(head,(-.108,k*.717,.62),(.256,.135),gold,.035,'y')
 shape(head,(-.108,k*.796,.62),(.179,.061),blue,.025,'y')
shape(head,(.741,0,.495),(.035,.122,.05),ice,.016)
shape(head,(-.22,0,1.282),(.041,.32),gold,.012,'z')
shape(head,(-.22,0,1.464),(.11,.178),orange,.051,'z')
for k in [-1,1]:
 shape(base,(k*1.217,0,1.24),(.307,.111),ink,.03,'z')
 shape(base,(k*1.217,0,1.30),(.203,.02),gold,.008,'z')
mag=group('magnet',(1.23,0,1.28),base)
shape(mag,(.06,0,.174),(.381,1.17,.38),red,.09)
for k in [-1,1]:
 shape(mag,(.429,k*.401,.174),(.919,.37,.38),red,.063)
 shape(mag,(.87,k*.401,.174),(.222,.382,.392),pearl,.045)
jet=group('boost',(-1.16,0,1.54),base)
for x,r,h,c in [(0,.39,.75,orange),(-.38,.327,.18,black),(-.55,.412,.19,gold),(-.649,.31,.03,ink),(-.676,.214,.045,ice),(.38,.349,.082,gold)]:
 shape(jet,(x,0,0),(r,h),c,.014,'x')
cell=group('battery',(0,0,.62),base)
for k in [-1,1]:
 shape(cell,(0,k*.979,0),(1.063,.265,.53),ink,.085)
 for j in range(4):shape(cell,((j-1.5)*.228,k*1.116,0),(.18,.044,.284),ice,.02)
wing=group('wing',(-.54,0,1.41),base)
for k in [-1,1]:
 shape(wing,(0,k*1.318,.321),(.672,1.894,.143),teal,.067)
 shape(wing,(0,k*2.23,.373),(.699,.157,.31),gold,.06)
 shape(wing,(0,k*.80,.14),(.125,.118,.416),gold,.035)
eye=group('eye',(.23,0,2.34),base)
for x,r,h,c in [(0,.224,.41,blue),(.21,.195,.092,gold),(.264,.148,.04,ice)]:shape(eye,(x,0,.15),(r,h),c,.014,'x')
b.ops.wm.save_as_mainfile(filepath=str(out/'Invention.blend'),compress=True)
b.ops.export_scene.gltf(filepath=str(out/'Invention.glb'),export_format='GLB',export_apply=True)
