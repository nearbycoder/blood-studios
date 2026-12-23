"""Optional import smoke test: blender -b -t 4 -P scripts/check-blender.py -- file.glb"""
import bpy
import os
import sys
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps = 24
result = bpy.ops.import_scene.gltf(filepath=os.path.abspath(sys.argv[-1]))
assert 'FINISHED' in result
rigs = [o for o in bpy.context.scene.objects if o.type == 'ARMATURE']
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
assert rigs and meshes
assert any(m.modifiers.get("Armature") or any(x.type=='ARMATURE' for x in m.modifiers) for m in meshes)
assert len(bpy.data.actions) > 0
armature = rigs[0]
def pose_at(frame):
    bpy.context.scene.frame_set(frame)
    return [tuple(round(v, 4) for row in bone.matrix for v in row) for bone in armature.pose.bones]
first = pose_at(1)
second = pose_at(33)
assert first != second, 'Expected animation in the first 33 frames'
print("Verified GLB import", len(first), "bones", len(bpy.data.actions), "actions", sum(len(m.data.vertices) for m in meshes), "vertices")
