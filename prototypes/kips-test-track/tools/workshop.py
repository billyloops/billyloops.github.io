"""Rebuild Billy's Workshop. Run with Blender 5.2 from the prototype root.

The room uses camera projection from a single approved illustration. The authored
reference camera, station IDs and coordinate system are also used in Three.js.
Dimensions for the room are metres. Small toy meshes use local design units.
"""
from pathlib import Path
import math as m
import sys
import bpy as b
from mathutils import Vector, Euler
sys.path.insert(0,str(Path(__file__).resolve().parent))
from export_room import export

root = Path(__file__).resolve().parents[1] / 'assets'
b.ops.wm.read_factory_settings(use_empty=True)
scene = b.context.scene
W, H, F = 1672, 941, 2450
K = 2464000
tilt = m.atan((H/2+530)/F)
rot = Euler((m.pi/2-tilt, 0, 0))
center = Vector((0, -18.6, K*m.cos(tilt)/F/100))
camera = b.data.cameras.new('Original framing')
camera.lens, camera.sensor_width, camera.sensor_fit = F*36/W, 36, 'HORIZONTAL'
camera.clip_start, camera.clip_end = .05, 150
ref = b.data.objects.new('ReferenceCamera',camera)
scene.collection.objects.link(ref)
ref.location, ref.rotation_euler = center, rot
scene.camera = ref
scene.render.resolution_x, scene.render.resolution_y = W,H
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'Standard'
scene.world = b.data.worlds.new('Blue hour')
scene.world.color = (.10,.11,.18)
scene.render.engine='CYCLES'
scene.cycles.samples=24
scene.cycles.use_denoising=True
scene.render.image_settings.file_format='PNG'

def xyz(u,v,d):
    return center + rot.to_matrix() @ Vector(((u-W/2)*d/F, (H/2-v)*d/F,-d)) / 100

def plane(u,v,k=K):
    return xyz(u,v,k/(v+530))

def uv(point):
    x,y,z = rot.to_matrix().inverted() @ (Vector(point)-center)
    return (.5-F*x/z/W, .5-F*y/z/H)

def srgb(color):
    def lin(x):
        v=int(x,16)/255
        return v/12.92 if v<.04045 else ((v+.055)/1.055)**2.4
    return (*(lin(color[i:i+2]) for i in (0,2,4)),1)

def material(name,color,metal=0,rough=.32,power=0):
    mat=b.data.materials.new(name)
    mat.diffuse_color=srgb(color)
    mat.roughness,mat.metallic=rough,metal
    mat.use_nodes=True
    bs=mat.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=mat.diffuse_color
    bs.inputs['Metallic'].default_value=metal
    bs.inputs['Roughness'].default_value=rough
    if power:
        bs.inputs['Emission Color'].default_value=mat.diffuse_color
        bs.inputs['Emission Strength'].default_value=power
    return mat

photo = material('Sunset','cf955d')
nodes = photo.node_tree.nodes
image = nodes.new('ShaderNodeTexImage')
image.image = b.data.images.load(str(root/'workshop.webp'))
image.image.pack()
image.image.filepath='//workshop.webp'
image.extension='EXTEND'
emit = nodes.new('ShaderNodeEmission')
photo.node_tree.links.new(image.outputs['Color'],emit.inputs['Color'])
photo.node_tree.links.new(emit.outputs[0],nodes.get('Material Output').inputs['Surface'])
image.location = (-480,320)
emit.location = (-100,320)
# UVs stay on the meshes for solid editing. Use the calibrated camera during
# the render to correct the interpolation across wide, oblique tabletops.
projector=b.data.objects.new('ProjectionOrigin',None)
projector.location, projector.rotation_euler = center, rot
projector.empty_display_size=.08
scene.collection.objects.link(projector)
space=nodes.new('ShaderNodeTexCoord')
space.location=(-1590,350)
space.object=projector
parts=nodes.new('ShaderNodeSeparateXYZ')
parts.location=(-1390,230)
depth=nodes.new('ShaderNodeCombineXYZ')
depth.location=(-1190,250)
divide=nodes.new('ShaderNodeVectorMath')
divide.operation='DIVIDE'
divide.location=(-989,400)
sensor=nodes.new('ShaderNodeVectorMath')
sensor.operation='MULTIPLY_ADD'
sensor.location=(-767,400)
sensor.inputs[1].default_value=(-F/W,-F/H,0)
sensor.inputs[2].default_value=(.5,.5,0)
link=photo.node_tree.links.new
link(space.outputs['Object'],parts.inputs[0])
link(space.outputs['Object'],divide.inputs[0])
for axis in ['X','Y','Z']:link(parts.outputs['Z'],depth.inputs[axis])
link(depth.outputs[0],divide.inputs[1])
link(divide.outputs[0],sensor.inputs[0])
link(sensor.outputs[0],image.inputs['Vector'])
# Dedicated origin for every station. No interaction IDs are inferred from mesh names.
def collection(label,station=None):
    global col
    col=b.data.collections.new(label)
    scene.collection.children.link(col)
    anchor=group(label)
    if station:
        anchor['station']=station
    return anchor

def group(name,parent=None,position=(0,0,0),scale=1):
    ob=b.data.objects.new(name,None)
    col.objects.link(ob)
    ob.empty_display_size=.15 if not parent else .04
    ob.parent,ob.location,ob.scale=parent,position,(scale,)*3
    return ob

def mesh(parent,name,verts,faces,mat=photo,smooth=False):
    data=b.data.meshes.new(name)
    data.from_pydata(verts,[],faces)
    data.update()
    ob=b.data.objects.new(name,data)
    col.objects.link(ob)
    ob.parent=parent
    data.materials.append(mat)
    if smooth:
        for p in data.polygons:p.use_smooth=True
    if mat==photo:
        coords=data.uv_layers.new(name='Camera projection')
        for loop in data.loops:coords.data[loop.index].uv=uv(verts[loop.vertex_index])
    return ob

def prism(parent,name,verts,delta):
    n=len(verts)
    pts=verts+[Vector(v)+Vector(delta) for v in verts]
    faces=[tuple(range(n)),tuple(reversed(range(n,2*n)))]
    for j in range(n):
        i=(j+1)%n
        faces.append((j,j+n,i+n,i))
    return mesh(parent,name,pts,faces)

def horizontal(parent,name,points,k,depth):
    return prism(parent,name,[plane(x,y,k) for x,y in points],(0,0,-depth))

def oval(parent,name,x,y,rx,ry,k,height,n=48):
    return horizontal(parent,name,[(x+rx*m.cos(i*m.tau/n),y-ry*m.sin(i*m.tau/n)) for i in range(n)],k,height)

def facade(parent,name,points,d,thick=.12):
    # Rectified front with constant world Y.
    verts=[xyz(x,y,d/(1-(H/2-y)*m.tan(tilt)/F)) for x,y in points]
    return prism(parent,name,verts,(0,thick,0))

def box(parent,name,rect,d,thick=.12):
    x,y,u,v=rect
    return facade(parent,name,[(x,v),(u,v),(u,y),(x,y)],d,thick)

def frustum(parent,name,contour,thickness=.04):
    return prism(parent,name,[xyz(x,y,d) for x,y,d in contour],(0,thickness,0))

room=collection('01 • Woodwork')
# The framing edge sits behind all scenery to protect against visible seams.
box(room,'Beyond cutaway',(-280,-230,1952,1220),3500)
horizontal(room,'White oak floor',[(-50,958),(1722,958),(1722,369),(-50,369)],K,.38)
box(room,'Navy back wall',(370,28,1318,475),2650)
for s in (0,1):
    side='East' if s else 'West'
    mirror=lambda a: W-a if s else a
    outline=[(5,552,2260),(408,429,2610),(414,17,2812),(8,161,2450)]
    frustum(room,side+' wall',[(mirror(x),y,d) for x,y,d in outline],.23)
    box(room,side+' post',(mirror(7),160,mirror(54),551),2195,.33)
    facade(room,side+' roof',[(mirror(u),v) for u,v in
           [(2,228),(53,224),(62,168),(83,152),(415,45),(415,6),(68,115),(22,148)]],2175,.44)
    frustum(room,side+' shelf',[(mirror(x),y,d) for x,y,d in
             [(188,157,2400),(445,104,2525),(445,116,2520),(192,176,2395)]],.59)
    box(room,side+' plant',(mirror(315),58,mirror(457),187),2380,.53)
    box(room,side+' books',(mirror(201),85,mirror(313),156),2430,.53)
    facade(room,side+' floor trim',[(mirror(x),y) for x,y in
      [(4,551),(24,541),(27,737),(49,798),(101,842),(185,881),(295,893),(294,938),(141,919),(31,855),(2,795)]],1420,.15)
box(room,'Front moulding',(212,890,1465,944),1490,.18)
box(room,'Ridge',(412,25,1254,71),2480,.53)
box(room,'Sunset window',(743,84,1049,329),2570)
for x in [778,828,890,954,1016]:
    box(room,'Window sash',(x,111,x+10,292),2553)
for y in [111,167,227,287]:
    box(room,'Cross rail',(777,y,1022,y+10),2548)
box(room,'Pegboard',(510,150,661,325),2540,.1)
box(room,'Pendant',(626,116,717,202),2330,.42)
horizontal(room,'Window sill',[(555,351),(1146,351),(1110,320),(567,320)],2060000,.11)
box(room,'Cupboard below the window',(595,337,1074,427),2488,.56)
for x in [629,934]:
    for y in [352,379]:
        box(room,'Hardware drawer',(x,y,x+71,y+31),2470,.44)
for x,y,w,h in [(649,238,72,85),(723,217,84,111),(1022,157,116,113),(1018,258,58,73)]:
    box(room,'Shelf objects',(x,y,x+w,y+h),2400,.38)

kip=collection('02 • Test Track','kip')
horizontal(kip,'Test Track worktop',[(76,453),(209,477),(316,463),(559,412),(579,389),(545,350),(330,344),(81,403)],2095000,.19)
frustum(kip,'Track drawers',[(93,526,2122),(255,555,2035),(555,470,2198),(551,405,2251),(248,463,2114),(94,443,2157)],.73)
for x,y,d in [(249,481,2048),(386,454,2115),(486,429,2175)]:
    box(kip,'Race bay',(x,y,x+82,y+51),d,.48)
oval(kip,'Track surface',326,382,231,59,2035000,.19)
# A banked road with an actual open loop and a centre cutout.
def band(parent,name,outline):
    verts=[]
    for outer,inner in outline:verts.extend([outer,inner])
    n=len(verts)
    return mesh(parent,name,verts,[(i,(i+2)%n,(i+3)%n,i+1) for i in range(0,n,2)])
road=[]
for i in range(64):
    t=i*m.tau/64
    ring=[]
    for rx,ry in [(216,62),(145,29)]:
        x=330+rx*m.cos(t)
        ring.append(plane(x,373+ry*m.sin(t)-.09*(x-330),2010000))
    road.append(ring)
band(kip,'Slot circuit',road)
edge=[]
for i in range(72):
    t=i*m.tau/72
    pair=[]
    for r in [91,68]:
        pair.append(xyz(337+.98*r*m.cos(t)+.11*r*m.sin(t),322+r*m.sin(t),2200+40*m.cos(t)))
    edge.append(pair)
band(kip,'Vertical loop',edge)
for x,y in [(98,327),(179,295),(472,262)]:
    box(kip,'Flagstaff',(x-2,y,x+2,y+59),2160,.03)
    facade(kip,'Race pennant',[(x,y+1),(x+39,y+7),(x+45,y+24),(x,y+26)],2160,.05)
facade(kip,'Small rubber plant',[(60,463),(74,430),(123,408),(165,426),
       (176,460),(159,496),(159,558),(96,558),(85,493)],1990,.08)

vega=collection('03 • Design Lab','vega')
horizontal(vega,'Drafting table',[(1075,396),(1480,473),(1567,441),(1531,362),(1186,334)],2060000,.16)
frustum(vega,'Drafting drawers',[(1084,476,2239),(1496,564,2040),(1548,515,2145),(1557,427,2219),(1084,388,2257)],.76)
for x,y,d in [(1112,419,2185),(1214,442,2138),(1304,458,2101),(1397,478,2054)]:
    box(vega,'Supply drawer',(x,y,x+84,y+60),d,.48)
horizontal(vega,'Diorama base',[(1103,374),(1255,400),(1340,369),(1175,342)],1980000,.16)
facade(vega,'Model castle',[(1155,363),(1319,378),(1305,280),(1177,283)],2220,.36)
frustum(vega,'Sketch easel',[(1294,387,2091),(1490,427,2053),(1541,302,2180),(1352,260,2210)],.1)
facade(vega,'Swing lamp',[(1450,291),(1518,296),(1552,306),(1497,442),(1548,444),(1575,289),(1483,238)],1960,.17)
box(vega,'Paper rolls',(1547,350,1604,559),2016,.4)
box(vega,'Desk lamp pool',(1433,271,1507,314),2020)

lumi=collection('04 • Puzzle table','lumi')
for x,y in [(109,785),(400,864),(538,780)]:
    oval(lumi,'Table leg',x,y-96,29,18,K-189000,1.02,24)
    oval(lumi,'Brass shoe',x,y-6,32,19,K-15000,.15,24)
horizontal(lumi,'Puzzle table',
    [(62,678),(100,702),(349,757),(417,766),(471,751),(561,684),(578,655),
     (568,630),(540,614),(308,546),(277,544),(111,588),(79,606),(64,633)],2185000,.32)
horizontal(lumi,'Puzzle felt',[(90,654),(107,672),(367,737),(456,734),(557,656),
    (529,628),(301,560),(278,561),(133,602)],2180000,.06)
for pts in [[(180,673),(265,691),(271,666),(198,648)],[(225,617),(303,594),(299,572),(225,594)]]:
    horizontal(lumi,'Porcelain bumper',pts,2145000,.13)

kaia=collection('05 • Test bench','kaia')
frustum(kaia,'Tool cabinet',[(1102,789,1620),(1484,889,1491),(1610,773,1583),
                           (1606,671,1715),(1105,690,1720)],.87)
horizontal(kaia,'Coral worktop',[(1086,695),(1495,787),(1541,783),(1628,680),
    (1627,645),(1317,590),(1199,592),(1087,652)],2165000,.31)
for x,y,d in [(1136,735,1623),(1300,780,1550)]:
    facade(kaia,'Tool drawer',[(x,y+60),(x+141,y+90),(x+141,y+8),(x,y-24)],d,.57)
frustum(kaia,'Scope case',[(1334,629,1763),(1502,659,1751),(1530,534,1806),(1346,505,1831)],.38)
facade(kaia,'Scope glass',[(1346,612),(1457,631),(1471,548),(1359,528)],1709)
facade(kaia,'Helping hand',[(1123,669),(1178,670),(1167,610),(1220,554),(1288,603),
                          (1319,573),(1290,532),(1198,529),(1134,593)],1610,.13)
facade(kaia,'Iron',[(1504,682),(1580,698),(1608,583),(1578,566),(1538,623)],1620,.22)

dock=collection('06 • Pip’s dock','dock')
oval(dock,'Indigo rug',831,584,290,127,K-5800,.025,72)
oval(dock,'Dock body',833,533,177,60,2301000,.717,72)
oval(dock,'Dock rim',833,517,190,59,2275000,.24,72)
oval(dock,'Induction pad',833,517,106,36,2271000,.03,56)
for x,y in [(657,552),(743,582),(889,585),(981,550)]:
    box(dock,'Dock rib',(x,y,x+30,y+70),2024,.27)
box(dock,'Loops badge',(766,574,900,639),2010,.11)

# Toy construction, independent of the projected environment.
pearl=material('Pearl','f9e9e0',.08,.22)
satin=material('Milk glass','fff9e7',.1,.26)
gold=material('Honey','ffad12',.42,.19)
trim=material('Electrum','ffe28c',.52,.16)
rust=material('Anodised','9d410c',.52,.25)
blue=material('Sapphire','124aba',.43,.23)
seal=material('Rubber','17172a',.05,.42)
glass=material('Smoked glass','031224',.18,.22)
arctic=material('Diode','00f4ff',.03,.24,1.28)
orange=material('Saffron','ff8200',.24,.22)
pink=material('Loop red','ed1561',.19,.24)
ocean=material('Loop blue','066aff',.24,.29)
amber=[material('Facet'+str(i),c,.13,.24,.48) for i,c in enumerate(
    ['ff7400','ff9e00','ffda02','fff28c','ff4505','ffbc10'])]

def lathe(parent,name,mat,profile,ys=1,n=48,smooth=True):
    pts=[];faces=[]
    for j,(r,z) in enumerate(profile):
        for i in range(n):
            t=i*m.tau/n
            pts.append((r*m.cos(t),r*m.sin(t)*ys,z))
            k=j*n+i;l=j*n+(i+1)%n
            if j:faces.append((k-n,l-n,l,k))
    faces += [tuple(reversed(range(n))),tuple(range(len(pts)-n,len(pts)))]
    return mesh(parent,name,pts,faces,mat,smooth)

def orb(parent,name,mat,loc,rad,n=28):
    obj=lathe(parent,name,mat,[(m.cos(t*m.pi/20),m.sin(t*m.pi/20)) for t in range(-10,11)],n=n)
    obj.location, obj.scale=loc,rad
    return obj

def toy(parent,name,x,y,d):
    return group(name,parent,xyz(x,y,d),d/F/100)

# Pip faces -Y. Bezel, shell and decals follow the same curved profile.
pip=toy(dock,'Pip',833,510,2162)
pip.rotation_euler.z=.267
pip.scale.z*=.953
lathe(pip,'Foot',seal,[(62,-2),(66,2),(62,6)],.84)
lathe(pip,'Drive',blue,[(61,2),(69,6),(73,13),(73,19),(70,25),(63,29)],.88,n=72)
lathe(pip,'Skirt',ocean,[(72,10),(73.3,12),(73,14)],.88,n=72)
lathe(pip,'Piping',seal,[(68,22),(73,25),(73,29),(68,32)],.89,n=72)
profile=[(63,26),(71,28),(75,33),(77.5,41),(78.5,53),(78.4,62),(77,72),
         (74,82),(69,92),(61.5,101),(52,109),(40,115),(28,119.5),(12,122),(3,122.5)]
lathe(pip,'Helmet',pearl,profile,.926,n=96)
for s in (-1,1):
    ear=group('Receiver'+('L' if s<0 else 'R'),pip,(s*72,-3,52))
    ear.rotation_euler.y=s*m.pi/2
    ear.rotation_euler.z=-s*.19
    lathe(ear,'Foam',seal,[(23,-5),(26,0),(25,6)],.86)
    lathe(ear,'Earcup',gold,[(24,3),(26,6),(26,10),(24,13),(20,15),(10,16)],.88)
    lathe(ear,'Ear button',orange,[(21,13),(20,15),(18,18),(12,19),(4,20)],.9)
    lathe(ear,'Ear trim',trim,[(25,8),(26.4,9),(26.2,11),(25,12)],.88)
def radius(z):
    for (a,lo),(c,hi) in zip(profile,profile[1:]):
        if lo<=z<=hi:
            return a+(c-a)*(z-lo)/(hi-lo)
    return 60

def faceplate(name,mat,rx,rz,offset):
    pts=[(0,-.926*radius(75)-offset,75)];faces=[]
    n=64
    for j in range(1,13):
        r=j/12
        for i in range(n):
            t=i*m.tau/n
            signed=lambda x:m.copysign(abs(x)**.74,x)
            theta=r*rx*signed(m.cos(t))
            z=72+rz*r*signed(m.sin(t))-4*(r*m.cos(t))**2
            a=radius(z)+offset+1.6*(1-r*r)
            pts.append((a*m.sin(theta),-.926*a*m.cos(theta),z))
            k=(j-1)*n+1+i;l=(j-1)*n+1+(i+1)%n
            faces.append((k-n,k,l,l-n) if j>1 else (0,k,l))
    return mesh(pip,name,pts,faces,mat,True)
faceplate('Biscuit rim',satin,.857,31.2,1.1)
faceplate('Gilt edge',rust,.824,29.3,1.65)
faceplate('Bezel',seal,.803,28.1,2.1)
faceplate('Lens',glass,.759,26.0,3)
for s,label in [(-1,'L'),(1,'R')]:
    eye=orb(pip,'Iris'+label,arctic,(20*s,-73.1,72),(7.6,4,12.5))
    eye.rotation_euler.x=-.36
    eye.rotation_euler.z=s*.23

def cap(x,y):
    r=m.hypot(x,y/.926)
    for (a,lo),(c,hi) in reversed(list(zip(profile,profile[1:]))):
        if c<=r<=a:
            return (x,y,lo+(hi-lo)*(a-r)/(a-c)+.62)
    return (x,y,122.9)
for s,mat in [(-1,ocean),(1,pink)]:
    pts=[];faces=[]
    for i in range(49):
        t=m.tau*i/48
        for v in (8.5,15.6):
            x=s*(15+v*m.cos(t))
            y=-31+v*.9*m.sin(t)
            pts.append(cap(x,y))
        if i:
            k=i*2
            face=(k-2,k-1,k+1,k)
            faces.append(face if s>0 else face[::-1])
    mesh(pip,'Infinity',pts,faces,mat,True)
orb(pip,'Glint',gold,cap(0,-31),(6,4,2),12)
# Rear progress display, visible when the player turns Pip on his dock.
orb(pip,'Instrument trim',trim,(0,64,64),(52,14.2,20),44)
orb(pip,'Instrument panel',seal,(0,65.4,64),(50,14,18),44)
for i,x in enumerate([30,10,-10,-30]):
    y=65.4+14*m.sqrt(1-(x/50)**2)
    orb(pip,'Recess',rust,(x,y,64),(8.4,2.4,8.4),20)
    orb(pip,'Port'+str(i),glass,(x,y+1.6,64),(6.6,2.8,6.6),20)
for side in [-1,1]:
    orb(pip,'Panel screw',gold,(side*43,73,64),(2.4,2.3,2.4),16)
for z in [43,48]:
    orb(pip,'Vent',seal,(0,71.5,z),(20,2.3,1.3),28)

# The upper shell articulates on the bearing above the independent drive.
# Build true round LED tubes on the curved visor for a smile and happy eyes.
rose=material('Rose light','ff807c',.03,.32,.65)
def led(name,centers,w):
    pts=[]; faces=[]
    n=10
    for j,(x,z) in enumerate(centers):
        y=-.926*m.sqrt(max(0,(radius(z)+4.9)**2-x*x))-.6
        a=centers[min(j+1,len(centers)-1)]
        c=centers[max(0,j-1)]
        normal=m.atan2(a[1]-c[1],a[0]-c[0])+m.pi/2
        r=w*min(1,.34+.52*min(j,len(centers)-1-j))
        for i in range(n):
            t=m.tau*i/n
            pts.append((x+r*m.sin(t)*m.cos(normal),y+r*m.cos(t),z+r*m.sin(t)*m.sin(normal)))
            k=j*n+i;l=j*n+(i+1)%n
            if j:faces.append((k-n,l-n,l,k))
    faces+=[tuple(reversed(range(n))),tuple(range(len(pts)-n,len(pts)))]
    mesh(pip,name,pts,faces,arctic,True)
led('Grin',[(i,57.8+.07*i*i) for i in range(-9,10)],1.6)
for side,suffix in [(-1,'L'),(1,'R')]:
    orb(pip,'Blush'+suffix,rose,(side*33,-69.7,61.8),(5.3,2.1,1.85),20)
    led('Laugh'+suffix,[(side*20+i,78-.085*i*i) for i in range(-9,10)],2.9)
    # Keep the alternate display off in Blender's default portrait.
    b.data.objects['Laugh'+suffix].hide_render=True
    b.data.objects['Laugh'+suffix].hide_set(True)
# Relay expressions are separate, conformal LED strokes on Pip's visor.
# Local coordinates are in the helmet frame. Reparenting keeps the neck pivot.
led('Wonder',[(4.6*m.cos(i*m.pi/12),59+3.1*m.sin(i*m.pi/12)) for i in range(26)],1.35)
led('Worry',[(i,58.6-.055*i*i) for i in range(-7,8)],1.4)
for suffix,side in [('L',-1),('R',1)]:
    led('Brow'+suffix,[(side*20+i,86.6-.028*i*i+.21*i) for i in range(-8,9)],1.45)
for name in ('Wonder','Worry','BrowL','BrowR'):
    b.data.objects[name].hide_render=True
    b.data.objects[name].hide_set(True)
lathe(pip,'Relay belt',trim,[(69.5,6.8),(71.4,8.7),(72.1,10.2)],.884,n=64)
orb(pip,'Stop trim',trim,(0,-62.4,13.8),(13.6,3.6,6.1),26)
orb(pip,'Stop socket',seal,(0,-64.5,13.8),(11.8,3.9,5.1),26)
orb(pip,'StopLamp',arctic,(0,-66.4,13.8),(9.5,3.4,3.5),22)
neck=group('Neck',pip,(0,0,26))
for part in list(pip.children):
    if part.name not in {'Foot','Drive','Skirt','Piping','Neck','Relay belt','Stop trim','Stop socket','StopLamp'}:
        part.parent=neck
        part.location.z-=26

# A collectible trophy lives on the right-hand edge of the charging ring.
# Both its star and plinth are mesh assets. The game reveals the trophy when
# the locally remembered demonstrations reproduce the final shot.
prize=toy(dock,'Trophy',963,522,2042)
lathe(prize,'Velvet bottom',seal,[(31,0),(33,3),(32,6)],.78)
lathe(prize,'Gold plinth',gold,[(32,3),(34,5),(34,8),(32,10),(27,11)],.78)
lathe(prize,'Lapis base',blue,[(28,10),(28,15),(26,22),(23,24)],.79)
lathe(prize,'Engraved rim',trim,[(25,21),(26,23),(24,26),(17,27)],.8)
lathe(prize,'Baluster',gold,[(18,26),(17,28),(10,32),(8,43),(13,49),(14,51)],.8)
orb(prize,'Cabochon',arctic,(0,-21,16),(6,2,3.3),18)
medallion=group('Medallion',prize,(0,0,72))
medallion.rotation_euler.x=-.2
def starface(name,rad,depth,cy,mat):
    ring=[]
    for i in range(10):
        angle=m.pi/2+m.tau*i/10
        r=rad*(1 if i%2==0 else .54)
        ring.append((m.cos(angle)*r,cy,m.sin(angle)*r))
    pts=[(0,cy-depth,0),(0,cy+depth,0),*ring]
    faces=[]
    for i in range(10):
        j=(i+1)%10
        faces.extend([(0,2+i,2+j),(1,2+j,2+i)])
    return mesh(medallion,name,pts,faces,mat)
starface('Star back',46,13,1,gold)
starface('Star bezel',44,12,-2.4,trim)
faceted=starface('Five star crystal',39,15,-5,amber[0])
for mat in amber[1:]:faceted.data.materials.append(mat)
for i,f in enumerate(faceted.data.polygons):
    f.material_index=[3,5,1,2,5,1,2,0,1,3][(i//2)%10]
orb(medallion,'Star heart',trim,(0,-20,0),(6,2,6),20)
for side in [-1,1]:
    for i in range(3):
        plume=orb(prize,'Crown wing',gold if i!=1 else trim,
                  (side*(22+i*6),2,41+i*6),(9+i*2,4,3.2),14)
        plume.rotation_euler.y=-side*(.38+i*.08)

# A reversible physical question pin. It hangs across the dock from the
# trick trophy and doubles as the new selectable station in the workshop.
pin=toy(dock,'RelayPin',699,514,2042)
pin['station']='relay'
lathe(pin,'Pin shadow',seal,[(30,1),(35,3),(34,6)],.84)
lathe(pin,'Question plinth',blue,[(34,5),(36,7),(34,13),(28,15),(18,16),(12,24),(9,36)],.86)
lathe(pin,'Coin trim',gold,[(34,6),(36,8),(36,10),(35,11)],.86)
orb(pin,'Power button',arctic,(0,-25,14),(7,3,3),18)
dial=group('QuestionDial',pin,(0,0,57))
dial.rotation_euler=(1.29,0,.11)
lathe(dial,'Question halo',gold,[(31,-8),(35,-5),(37,0),(36,6),(33,9)],n=64)
lathe(dial,'Question edging',trim,[(33,7),(34,8),(34,10),(32,11)],n=64)
lathe(dial,'Question face',blue,[(31,10),(31,11),(29,13),(16,14),(1,14.2)],n=64)
# Rounded enamel inlay. The lower dot and hook are independent lenses.
points=[(-12*m.cos(t*.99*m.pi),8+12*m.sin(t*.99*m.pi)) for t in [i/20 for i in range(21)]]
for i in range(1,16):
    f=i/15
    points.append((12*(1-f*f*(3-2*f)),8.4-14*f))
verts=[];faces=[]
for j,(x,y) in enumerate(points):
    a=points[min(j+1,len(points)-1)];z=points[max(j-1,0)]
    theta=m.atan2(a[1]-z[1],a[0]-z[0])+m.pi/2
    for i in range(12):
        t=i*m.tau/12
        verts.append((x+4.6*m.cos(t)*m.cos(theta),y+4.6*m.cos(t)*m.sin(theta),15+3.3*m.sin(t)))
        k=j*12+i;l=j*12+(i+1)%12
        if j:faces.append((k-12,l-12,l,k))
mesh(dial,'QuestionStroke',verts,faces,arctic,True)
for x,y in (points[0],points[-1]):
    orb(dial,'Enamel cap',arctic,(x,y,15),(4.55,4.55,3.3),16)
orb(dial,'QuestionDot',trim,(0,-18,15),(5.4,5.4,3.9),20)
for side in [-1,1]:
    orb(dial,'Rivet',gold,(side*28,0,12),(2.2,2.2,2.2),12)

# Kip's three independent jewel lamps. The mount follows the sloped wooden
# drawer front. Each numbered LED is separately addressable in Three.js.
rail=toy(kip,'LampRail',362,474,1956)
rail.rotation_euler=rot
rail.rotation_euler.rotate_axis('Z',.216)
inactive=material('Signal enamel','0f1f3d',.34,.3)
lamp_glass=material('Unlit signal glass','224663',.28,.2)

def racetrack_plate(name,mat,profile):
    n=24
    pts=[]
    faces=[]
    for r,z in profile:
        for end in range(2):
            for k in range(n):
                a=(k/(n-1)-.5+end)*m.pi
                pts.append(((62 if end==0 else -62)+r*m.cos(a),r*m.sin(a),z))
    for j in range(len(profile)-1):
        for k in range(n*2):
            a=j*n*2+k
            nxt=j*n*2+(k+1)%(n*2)
            faces.append((a,nxt,nxt+2*n,a+2*n))
    faces.append(tuple(range(2*n-1,-1,-1)))
    faces.append(tuple(range(len(pts)-2*n,len(pts))))
    return mesh(rail,name,pts,faces,mat,True)

racetrack_plate('Signal shadow',seal,[(25,-8),(27,-4),(27,-1),(25,2)])
racetrack_plate('Signal bezel',gold,[(24,0),(26,2),(26,4),(24,6)])
racetrack_plate('Signal inset',inactive,[(22.5,6),(21,7),(20,7.4)])
for j in range(3):
    unit=group('LampSocket'+str(j),rail,((j-1)*51,0,7))
    lathe(unit,'Socket rim',trim,[(16,0),(18,1),(18,3),(16.5,5),(15,5)],n=40)
    lathe(unit,'Socket liner',seal,[(15.3,4),(15.5,5.3),(14,6.5),(12,6.5)],n=40)
    lens=lathe(unit,'SoloLamp'+str(j),lamp_glass,
        [(13.2,5),(13.3,6.5),(12.5,8.4),(10.5,10.8),(7,12.8),(3,13.7),(.02,14)],n=40)
    lens['lampIndex']=j
    orb(unit,'Lens reflection',satin,(-4.5,6,12.6),(3.9,1.7,.8),16).rotation_euler.z=.34
for side in (-1,1):
    screw=group('Fastener',rail,(side*75,0,7))
    lathe(screw,'Brass stud',gold,[(3.6,0),(3.8,1),(3.1,2),(.03,2.3)],n=16)
    orb(screw,'Groove',rust,(0,0,2.2),(2.6,.66,.4),12).rotation_euler.z=.65*side

# Hand held scale racers. The wheels can spin without rotating the body.
car=toy(kip,'Racer',434,404,2100)
car.rotation_euler.z=-2.31
azure=material('Lagoon','0085ff',.39,.16)
chrome=material('Chrome','e0f2ff',.72,.18)
def body(name,mat,sections):
    pts=[];faces=[]
    n=24
    for j,(x,z,rad,height) in enumerate(sections):
        for i in range(n):
            t=m.tau*i/n
            curve=lambda v:m.copysign(abs(v)**.61,v)
            pts.append((x,rad*curve(m.cos(t)),z+height*curve(m.sin(t))))
            k=j*n+i;l=j*n+(i+1)%n
            if j:faces.append((k-n,l-n,l,k))
    faces += [tuple(reversed(range(n))),tuple(range(len(pts)-n,len(pts)))]
    return mesh(car,name,pts,faces,mat,True)
body('Front lip',seal,[(-36,5,13,2),(-31,5,17,3),(28,5,17,3),(35,5,15,3),(38,5,10,2)])
body('Coachwork',azure,[(-37,11,11,4),(-34,12,16,7),(-24,13,19,8),(-7,11,17,7),
    (7,10,17,6),(23,11,18,8),(32,10,17,6),(36,9,14,5),(37,9,10,4)])
body('Canopy',glass,[(-31,18,12,2),(-18,20,15,7),(-11,22,15,8),(-1,22,14,8),
    (4,21,14,7),(13,17,15,3),(16,16,14,1)])
body('Roof',azure,[(-22,24,9,1),(-16,28,12,2),(-9,30,12,1.3),(0,29.7,11,1.6),(3,28,10,1)])
for offset in [-3.5,3.5]:
    orb(car,'Stripe',satin,(24,offset,18.3),(10,1.6,1.4))
    orb(car,'Roof stripe',satin,(-8,offset,31),(9,1.7,.73))
orb(car,'Grille',seal,(36,0,8),(1.96,8,2.6))
for s in (-1,1):
    orb(car,'Highlight',arctic,(33,s*11,13),(4.6,3.4,2.45))
    orb(car,'Mirror',azure,(6,s*16,20),(2.6,4.1,2))
    orb(car,'Window divider',blue,(-11,s*14.8,21),(1.8,1.4,7.2))
    orb(car,'Tail',pink,(-32,s*10,12),(4,4,2.1))
    for a in [-23,22]:
        wheel=group('Wheel',car,(a,16*s,7.7))
        wheel.rotation_euler.x=-s*m.pi/2
        lathe(wheel,'Tyre',seal,[(7,-3),(8.2,-2),(8.2,3),(7,4)],n=24)
        lathe(wheel,'Hub',chrome,[(5,4),(5.4,5),(4,5.5)],n=24)
        lathe(wheel,'Hubcap',blue,[(3,5),(3.5,6),(3,6.5)],n=16)

for index,(x,y) in enumerate([(176,633),(324,650),(389,699),(456,647)]):
    token=toy(lumi,'Gem'+str(index),x,y,2125000/(530+y))
    lathe(token,'Socket',rust,[(19,-1),(23,2),(23,7),(22,10)],n=32)
    lathe(token,'Setting',gold,[(22,3),(23.5,5),(23.5,9),(22,12),(19,12)],n=32)
    lathe(token,'Filigree',trim,[(22,10),(22.5,11),(21,12),(19,12),(18,11)],n=32)
    crystal=lathe(token,'Jewel',amber[0],[(18,11),(16,16),(9,21)],n=10,smooth=False)
    for mat in amber[1:]:crystal.data.materials.append(mat)
    for i,p in enumerate(crystal.data.polygons):
        p.material_index=[1,4,0,3,1,4,0,5,4,1,5,0,5,2,0,5,2,0,3,1,4,2][i]

# A live trace replaces this sample in the runtime. Keep the scope useful in Blender too.
points=[];faces=[]
for i in range(81):
    t=i/80
    x=1360+100*t
    y=570+17*t-21*m.sin(t*4.45*m.pi-1)
    for side in [-1,1]:points.append(xyz(x,y+side*1.65,1620))
    if i:faces.append((2*i-2,2*i-1,2*i+1,2*i))
mesh(kaia,'ScopeTrace',points,faces,arctic)

# Purpose-built studio fill for the editable still frame. Three.js has its own reflection rig.
for name,loc,strength,size,color in [('Window',(-3,6,5),850,4,(1,.66,.4)),
        ('Softbox',(-4,-6,9),960,6,(1,.89,.77)),('Bounce',(6,-2,5),510,4,(.58,.82,1))]:
    data=b.data.lights.new(name,'AREA')
    data.energy,data.size,data.color=strength,size,color
    lamp=b.data.objects.new(name,data)
    scene.collection.objects.link(lamp)
    lamp.location=loc
    lamp.rotation_euler=(pip.location-lamp.location).to_track_quat('-Z','Y').to_euler()
for area in b.context.screen.areas:
    if area.type=='VIEW_3D':
        view=area.spaces.active
        view.region_3d.view_perspective='CAMERA'
        view.region_3d.view_camera_zoom=7
        view.overlay.show_overlays=False
        view.shading.color_type='TEXTURE'
        view.shading.light='FLAT'
b.context.preferences.filepaths.save_version=0
b.ops.wm.save_as_mainfile(filepath=str(root/'Workshop.blend'),compress=True)
export(root/'Workshop.glb')
