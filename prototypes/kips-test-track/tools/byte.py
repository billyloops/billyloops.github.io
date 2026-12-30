"""Byte the garden robot. Front is -Y, Z up."""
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
mint=mat('Spearmint',(.038,.73,.43),.14)
yellow=mat('Daffodil',(1,.59,.015),.21)
glow=mat('Sunlight',(1,.91,.12))
cheek=mat('Cheek',(1,.19,.14))
base=group('Byte')
shape(base,(0,.05,.55),(2.34,1.72,.72),teal,.27)
shape(base,(0,0,.82),(2.43,1.82,.25),yellow,.11)
for side in [-1,1]:
 t=group('Track',(1.03*side,0,.411),base)
 shape(t,(0,0,0),(.54,2.08,.81),black,.253)
 for k in [-1,0,1]:
  shape(t,(side*.27,.59*k,0),(.272,.086),gold,.026,'x')
  shape(t,(side*.32,.59*k,0),(.168,.06),teal,.018,'x')
 for y in range(-3,4):
  for z in [-.36,.36]:shape(t,(0,y*.223,z),(.594,.15,.102),ink,.034)
 for s in [-1,1]:
  for z in [-.169,.082]:shape(t,(0,.987*s,z),(.538,.117,.156),ink,.031)
forks=group('Forks',(0,-.80,.42),base)
for side in [-1,1]:
 shape(forks,(side*.639,-.23,.19),(.217,.32,.741),yellow,.082)
 shape(forks,(side*.639,-.624,-.097),(.241,1.09,.157),yellow,.067)
 shape(forks,(side*.639,-1.103,-.093),(.242,.16,.153),pearl,.043)
shape(base,(0,-.929,.606),(.731,.174,.415),ink,.083)
for k in [-1,0,1]:shape(base,(k*.19,-1.026,.614),(.122,.074,.213),glow,.028,n='Charge')
head=group('Shy',(0,.032,.94),base)
shape(head,(0,0,.685),(2.42,1.885,1.52),mint,.539)
shape(head,(0,-.673,.694),(2.218,.847,1.29),pearl,.408)
shape(head,(0,-.77,.695),(2.088,.793,1.16),ink,.381)
for side in [-1,1]:
 shape(head,(side*.458,-1.164,.756),(.217,.121,.417),glow,.06,n='Blink')
 shape(head,(side*.675,-1.147,.477),(.256,.094,.112),cheek,.04,n='Blush')
 shape(head,(side*1.165,.025,.669),(.413,.245),yellow,.046,'x')
 shape(head,(side*1.296,.024,.669),(.247,.065),teal,.027,'x')
 shape(head,(side*1.331,.025,.667),(.104,.07),pearl,.012,'x')
shape(head,(0,-1.163,.529),(.212,.091,.087),glow,.039,n='Mouth')
shape(head,(0,.03,1.434),(.284,.135),yellow,.035,'z')
stem=group('Sprout',(0,.03,1.49),head)
shape(stem,(0,0,.176),(.056,.412),teal,.015,'z')
for side in [-1,1]:
 shape(stem,(side*.211,0,.432),(.56,.262,.168),yellow if side==1 else mint,.083,ang=-.46*side)
b.context.preferences.filepaths.save_version=0
b.ops.wm.save_as_mainfile(filepath=str(out/'Byte.blend'),compress=True)
b.ops.export_scene.gltf(filepath=str(out/'Byte.glb'),export_format='GLB',export_apply=True)
