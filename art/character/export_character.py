"""Export the currently open edited master without rebuilding geometry."""
import bpy
from pathlib import Path
ROOT=Path(bpy.data.filepath).resolve().parents[2]
bpy.ops.object.select_all(action='DESELECT')
for o in bpy.context.scene.objects:
    if o.type in {'MESH','ARMATURE'} or o.name=='LaptopScreenAnchor':o.select_set(True)
rig=bpy.data.objects['DeveloperRig']
for track in rig.animation_data.nla_tracks:track.mute=False
bpy.ops.export_scene.gltf(filepath=str(ROOT/'public/models/developer.glb'),export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='NLA_TRACKS',export_apply=True,export_yup=True,export_lights=False,export_cameras=False)
for track in rig.animation_data.nla_tracks:track.mute=True
