"""Blender source for the tabletop. One world unit per board unit in Three.js."""
import bpy as b, math
from pathlib import Path
out=Path(__file__).resolve().parents[1]/'assets'
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
def mat(name,color,metal=0,r=.4):
 m=b.data.materials.new(name); m.use_nodes=True
 p=m.node_tree.nodes.get("Principled BSDF")
 p.inputs['Base Color'].default_value=(*color,1)
 p.inputs['Metallic'].default_value=metal
 p.inputs['Roughness'].default_value=r
 return m
wood=mat("Honey maple",(.67,.29,.089))
brass=mat("Polished brass",(.93,.44,.075),.57,.24)
ivory=mat("Porcelain",(.96,.79,.5),.09)
rubber=mat("Blue enamel",(.014,.062,.235),.18)
felt=mat("Midnight teal",(.005,.061,.098),0,.91)
black=mat("Obsidian",(.004,.009,.03),.18)
mint=mat("Ice",(.05,.95,.81),.14)
orange=mat("Tangerine",(.97,.112,.03))
def put(n,x,y,z,m,parent=None):
 o=b.context.object;o.name=n
 if parent:o.parent=parent
 o.location=(x,-y,z)
 if m:o.data.materials.append(m)
 return o
def block(n,x,y,z,w,h,d,r,m,parent=None):
 b.ops.mesh.primitive_cube_add(size=1)
 o=put(n,x,y,z,m,parent);o.dimensions=(w,h,d);b.ops.object.transform_apply(location=False,rotation=False,scale=True)
 # Round the footprint independently of thickness.
 if r>d/2:
  o.scale.z=(r*2+1)/d;b.ops.object.transform_apply(location=False,rotation=False,scale=True)
 mod=o.modifiers.new("Roundover","BEVEL");mod.width=r;mod.segments=8
 b.ops.object.modifier_apply(modifier=mod.name)
 o.dimensions.z=d
 for f in o.data.polygons:f.use_smooth=True
 o.modifiers.new("Normals","WEIGHTED_NORMAL")
 return o
def disc(n,x,y,z,r,d,m,parent=None,sides=48):
 b.ops.mesh.primitive_cylinder_add(vertices=sides,radius=r,depth=d)
 o=put(n,x,y,z,m,parent)
 mod=o.modifiers.new("Chamfer","BEVEL");mod.width=min(d/3,r/8);mod.segments=3
 return o
def group(name,x,y):
 b.ops.object.empty_add();return put(name,x,y,0,None)
block("Frame",500,280,-21,994,551,37,57,wood)
block("Inlay",500,280,-9,964,524,18,49,brass)
block("Bed",500,280,-3,950,512,12,44,felt)
for side in [-1,1]:
 y=280+side*250
 block("Rail",500,y,9,800,46,22,19,rubber)
 block("Thread",500,y+side*13,20,748,3,2,1,brass)
 for j in range(-17,18):
  block("Scale",500+j*21,y-side*5,21,2,12 if j%4==0 else 6,2,1,ivory)
 for x in [60,940]:
  disc("Corner",x,y-side*17,11,18,18,brass)
  disc("Bolt",x,y-side*17,21,10,4,black)
  block("Slot",x,y-side*17,24,11,2,2,1,brass)
for x in [36,964]:
 block("Grip",x,280,8,44,342,28,21,rubber)
 for i in range(-3,4):block("Groove",x,280+i*24,23,18,4,3,1,black)
for x in [120]:
 disc("Socket",x,280,4,44,2,rubber)
 disc("Glass",x,280,6,41,2,felt)
gem=group("Prism",865,280)
# Sliding carriage and twin brass jaws follow the draggable target.
block("Linear guide",928,280,10,13,416,11,6,black)
block("Rod",928,280,18,6,407,7,3,brass)
for y in [80,480]:
 disc("End stop",928,y,19,10,12,brass)
 disc("Bolt",928,y,27,5,6,black)
block("Carriage",63,0,25,27,60,14,9,rubber,gem)
block("Strut",45,0,24,40,16,11,5,ivory,gem)
for sign in [-1,1]:
 arm=block("Jaw",30,sign*17,27,36,9,9,4,brass,gem)
 arm.rotation_euler.z=sign*.66
 disc("Hinge",63,sign*18,35,6,7,brass,gem)
disc("Spindle",44,0,34,8,8,black,gem)
disc("Spindle light",44,0,39,5,4,mint,gem)
disc("Bezel",0,0,10,29,10,brass,gem)
disc("Gasket",0,0,15,24,5,black,gem)
b.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=22)
put("Crystal",0,0,22,mint,gem)
bumper=group("Gate",610,134)
disc("Rubber",0,0,14,40,20,black,bumper)
disc("Bumper",0,0,23,34,15,orange,bumper)
disc("Cap",0,0,30,24,8,ivory,bumper)
for j in [-1,0,1]:block("Grip",j*9,0,35,4,20,3,1,wood,bumper)
bot=group("Pilot",120,280)
disc("Base",0,0,14,30,17,rubber,bot)
disc("Shell",0,0,23,28,13,ivory,bot)
block("Face",4,0,32,42,32,11,13,black,bot)
for j in [-1,1]:
 disc("Ear",0,j*27,24,7,10,brass,bot)
 block("Eye",7,7*j,39,10,5,3,2,mint,bot)
b.ops.object.camera_add(location=(500,-280,1450));s.camera=b.context.object;s.camera.data.type='ORTHO';s.camera.data.ortho_scale=1010
s.render.resolution_x=1500;s.render.resolution_y=840
for x,y,e in [(180,-80,9000000),(900,-500,4700000)]:
 b.ops.object.light_add(type='AREA',location=(x,y,680));l=b.context.object.data;l.energy=e;l.size=620
for a in b.context.screen.areas:
 if a.type=='VIEW_3D':
  a.spaces.active.region_3d.view_perspective='CAMERA';a.spaces.active.overlay.show_overlays=False;a.spaces.active.shading.color_type='MATERIAL'
b.context.preferences.filepaths.save_version=0
b.ops.wm.save_as_mainfile(filepath=str(out/'Experiment.blend'),compress=True)
b.ops.export_scene.gltf(filepath=str(out/'Experiment.glb'),export_format='GLB',export_yup=True,export_apply=True,export_animations=False,export_cameras=False,export_lights=False)
