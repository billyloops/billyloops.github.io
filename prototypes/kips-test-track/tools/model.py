"""Build the editable toy components in Blender, flat XY tabletop, Z toward camera."""
import bpy as b, math as m
from pathlib import Path
root=Path(__file__).resolve().parents[1]
b.ops.wm.read_factory_settings(use_empty=True)
def material(name,color,metal=0,rough=.32):
    mat=b.data.materials.new(name)
    def lin(v):
        x=int(v,16)/255
        return x/12.92 if x<.04045 else ((x+.055)/1.055)**2.4
    mat.diffuse_color=(*(lin(color[i:i+2]) for i in (0,2,4)),1)
    mat.roughness=rough
    mat.metallic=metal
    mat.use_nodes=True
    bs=mat.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value=mat.diffuse_color
    bs.inputs["Metallic"].default_value=metal
    bs.inputs["Roughness"].default_value=rough
    return mat
ivory=material('Ivory','ffdda8',.09)
white=material('Porcelain','fdf2f0',.08,.23)
blue=material('Cobalt','123888',.16)
gold=material('Brass','f49925',.65,.23)
shine=material('GoldEdge','ffd684',.6,.18)
dark=material('Bronze','944110',.45)
visor=material('Visor','06101c',.23,.19)
rubber=material('Gasket','332732',.16)
eyes=material('LED','14efff')
blush=material('Coral','ff7463')
orange=material('Orange','ff940e',.3)
cyan=material('Ocean','067afa')
rose=material('Rose','f12673')
gem=[material('Amber'+str(i),v,.19) for i,v in enumerate(['ff9b00','ff6200','ffde50','ffb600','ffffab'])]
def group(name,x):
    global parent
    parent=b.data.objects.new(name,None)
    b.context.collection.objects.link(parent)
    parent.location.x=x
def mesh(name,v,f,mat,smooth=True):
    data=b.data.meshes.new(name)
    data.from_pydata(v,[],f)
    data.update()
    ob=b.data.objects.new(name,data)
    b.context.collection.objects.link(ob)
    ob.parent=parent
    ob.data.materials.append(mat)
    for poly in data.polygons: poly.use_smooth=smooth
    return ob
# Profiles run from bottom to top. The straight center section creates capsule-shaped rails.
def shell(name,mat,profile,span=0,at=(0,0),ys=1,n=64):
    v=[];f=[]
    for j,(r,z) in enumerate(profile):
        for i in range(n):
            a=(i/(n//2-1) if i<n//2 else 1+(i-n//2)/(n//2-1))*m.pi-m.pi/2 if span else i*m.tau/n
            v.append((at[0]+r*m.cos(a)+(span if i<n//2 else -span),at[1]+ys*r*m.sin(a),z))
            k=j*n+i;h=j*n+(i+1)%n
            if j:f.append((k-n,h-n,h,k))
    f.append(tuple(reversed(range(n))))
    f.append(tuple(range(len(v)-n,len(v))))
    return mesh(name,v,f,mat)
def pill(name,mat,r,z,span=0,at=(0,0),ys=1):
    return shell(name,mat,[(r*.92,z),(r,z+2),(r,z+5),(.93*r,z+7),(.8*r,z+7.6)],span,at,ys)
group('Puck',0)
shell('Drive',blue,[(58,0),(65,4),(69,10),(70,18),(68,24),(62,26)],at=(0,-4),ys=.95)
shell('Seal',rubber,[(62,22),(65,25),(64,28)],at=(0,-1))
shell('Helmet',white,[(56,22),(62,25),(65,33),(65,45),(62,54),(57,62),(49,70),(41,76),(28,81),(12,84),(3,85)],at=(0,5),ys=.91)
for s in (-1,1):
    shell('Ear',orange,[(6,22),(8,26),(8,42),(6,49),(3,50)],at=(s*65,-1),ys=2.95,n=32)
    shell('EarRim',gold,[(3,42),(4,46),(3,48)],at=(s*69,-2),ys=4,n=24)
shell('Rim',rubber,[(22,64),(27,72),(29,77),(27,80),(25,82)],22,(0,-9),ys=1)
shell('Glass',visor,[(24,78),(26,82),(24,85),(18,88),(6,89)],22,(0,-9))
# Independent LED parts use local origins so gaze, blinking and smiles can move on the visor.
def arc(name,w,h,r,x,y):
    vertices=[];faces=[]
    for i in range(19):
        t=i/9-1
        for v in [-1,1]:
            vertices.append((t*w,h*(1-t*t)+v*r,0))
        j=i*2
        if i:faces.append((j-2,j,j+1,j-1))
    o=mesh(name,vertices,faces,eyes)
    o.location=(x,y,93)
for s,suffix in [(-1,'L'),(1,'R')]:
    shell('Eye'+suffix,eyes,[(5,0),(5.7,1),(5.3,2),(3,3)],ys=1.67,n=24).location=(s*19,-7,90)
    shell('Cheek'+suffix,blush,[(4,0),(5,1),(4,2)],ys=.52,n=16).location=(s*31,-16,91)
    arc('Joy'+suffix,9,7,2.2,s*18,-10)
arc('Smile',7,-4,1.7,0,-16)
arc('Pout',6,3,1.5,0,-21)
b.data.objects['Pout'].hide_set(True)
for side in ['L','R']:b.data.objects['Joy'+side].hide_set(True)
for s,mat in [(-1,cyan),(1,rose)]:
    v=[];f=[]
    for i in range(41):
        t=m.tau*i/40
        for r in (8.4,15):
            x=s*(14+r*m.cos(t));y=31+r*.72*m.sin(t)
            v.append((x,y,88-.008*(x*x+(y-5)**2)))
        if i:
            k=i*2
            face=(k-2,k-1,k+1,k)
            f.append(face if s>0 else face[::-1])
    mesh('Loop',v,f,mat)
mesh('Spark',[(-6,31,84),(0,25,86),(6,31,84),(0,37,83)],[(0,1,2,3)],shine)
group('Bumper',225)
shell('Cushion',blue,[(27,0),(32,3),(35,9),(35,14),(33,18),(27,20)],72,(0,-5))
shell('Edge',dark,[(27,18),(30,19),(30,23),(26,25)],72)
shell('Enamel',ivory,[(26,21),(30,24),(30,32),(29,36),(26,39),(22,40)],72,(0,5))
for x in [-72,72]:
    pill('RivetTrim',shine,13,38,at=(x,5))
    pill('Rivet',gold,11,43,at=(x,5))
    for s in [1,-1]:
        slot=pill('Slot',dark,1.5,44,6)
        slot.location=(x,5,0)
        slot.rotation_euler.z=s*.68
group('Beacon',420)
shell('Socket',dark,[(35,0),(42,6),(43,11),(41,18)],at=(0,-3))
shell('Rim',gold,[(40,10),(43,14),(43,19),(41,23),(37,25),(33,25),(29,21),(28,18)])
shell('Lip',shine,[(32,22),(34,25),(33,27),(31,26),(30,24)])
shell('Inset',dark,[(28,21),(31,23),(29,24)])
v=[];f=[]
for j,(r,z) in enumerate([(28,25),(24,33),(14,40)]):
    for i in range(10):
        t=m.tau*(i+.5*(j%2))/10
        v.append((r*m.cos(t),r*m.sin(t),z))
for j in (0,1):
    for i in range(10):
        a=j*10+i;d=j*10+(i+1)%10
        f.extend([(a,d,a+10),(d,d+10,a+10)] if not j else [(a,d,d+10),(a,d+10,a+10)])
f.append(tuple(range(20,30)))
ob=mesh('Crystal',v,f,gem[0],False)
for mat in gem[1:]:ob.data.materials.append(mat)
for i,poly in enumerate(ob.data.polygons):
    poly.material_index=0 if i==40 else ([1,0,1,3,1,0,3,1,3,0,1,3,2,0,4,2,3,2,1,3][i%20] if i<20 else [0,1,3,0,2,3,0,3,0,1,3,2,3,4,2,3,4,2,3,0][i%20])
b.context.scene.unit_settings.system='NONE'
for area in b.context.screen.areas:
    if area.type=='VIEW_3D':
        a=area.spaces.active
        a.region_3d.view_distance=530
        a.region_3d.view_location=(190,0,30)
        a.region_3d.view_rotation=(1,0,0,0)
        a.region_3d.view_perspective='ORTHO'
        a.shading.color_type='MATERIAL'
b.context.preferences.filepaths.save_version=0
b.ops.wm.save_as_mainfile(filepath=str(root/'assets'/'Track.blend'),compress=True)
for name in ['JoyL','JoyR','Pout']:b.data.objects[name].hide_set(False)
b.ops.export_scene.gltf(filepath=str(root/'assets'/'Track.glb'),export_format='GLB',export_yup=False,export_texcoords=False,export_animations=False)
