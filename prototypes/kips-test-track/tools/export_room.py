"""Export an edited Workshop.blend without saving over it. Use in Blender background mode."""
from pathlib import Path
import bpy as b

def export(path):
    scene = b.context.scene
    names = {o.name for o in scene.objects}
    required = {'ReferenceCamera', 'Racer', 'Pip', 'IrisL', 'IrisR', 'ScopeTrace'}
    required |= {'Neck', 'Grin', 'BlushL', 'BlushR', 'LaughL', 'LaughR',
                 'ReceiverL', 'ReceiverR', 'Trophy', 'Medallion'}
    required |= {'Gem'+str(i) for i in range(4)}
    required |= {'Port'+str(i) for i in range(4)}
    required |= {'LampRail'} | {'SoloLamp'+str(i) for i in range(3)} | {'LampSocket'+str(i) for i in range(3)}
    required |= {'RelayPin', 'QuestionDial', 'QuestionDot', 'QuestionStroke',
                 'BrowL', 'BrowR', 'StopLamp', 'Wonder', 'Worry'}
    if not required <= names:
        raise RuntimeError("Missing runtime parts " + str(required-names))
    stations = {o.get("station") for o in scene.objects}
    if not {"kip", "vega", "lumi", "kaia", "dock"} <= stations:
        raise RuntimeError("Restore the station properties before exporting")
    # Texture projection and studio lighting run in Three.js. Only the baked
    # surfaces are swapped, and the document is restored after export.
    photo = b.data.materials['Sunset']
    replacement = b.data.materials.new('Projection')
    if replacement.name != "Projection":
        raise RuntimeError("Reserve the material name Projection for the exporter")
    assigned=[]
    try:
        for ob in scene.objects:
            if ob.type=='MESH' and ob.data.materials and ob.data.materials[0]==photo:
                assigned.append(ob.data)
                ob.data.materials[0]=replacement
        b.ops.export_scene.gltf(filepath=str(path),export_format='GLB',
            export_yup=False,export_texcoords=False,export_extras=True,export_cameras=True,
            export_animations=False,export_lights=False)
    finally:
        for item in assigned:
            item.materials[0]=photo
        b.data.materials.remove(replacement)

if __name__ == '__main__':
    export(Path(__file__).resolve().parents[1]/'assets'/'Workshop.glb')
