# Делает руку для сцены «на запястье»: человек из MPFB (CC0) -> поза -> только предплечье и кисть -> GLB
import bpy, sys, math, os
from mathutils import Matrix, Vector
from bl_ext.blender_org.mpfb.services.humanservice import HumanService
from bl_ext.blender_org.mpfb.services.targetservice import TargetService
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
m = TargetService.get_default_macro_info_dict()
m.update(gender=0.0, age=0.5, muscle=0.42, weight=0.42, height=0.6, proportions=0.8)
h = HumanService.create_human(macro_detail_dict=m, mask_helpers=True, detailed_helpers=False, extra_vertex_groups=True, feet_on_ground=True, scale=0.1)
rig = HumanService.add_builtin_rig(h, "default")
# Кости MPFB в Blender 5.3 встают криво, поэтому суставы находим по весам вершин и гнём пальцы сами.
bpy.context.view_layer.update()
rigmods = [k for k in h.modifiers if k.type == 'ARMATURE']
for k in rigmods: h.modifiers.remove(k)
names = {g.index: g.name for g in h.vertex_groups}
bpy.context.view_layer.update()
me = bpy.data.meshes.new_from_object(h.evaluated_get(bpy.context.evaluated_depsgraph_get()))
W = [{names[g.group]: g.weight for g in v.groups if names.get(g.group, '').endswith('.L')} for v in me.vertices]
def joint(p, c):
    q = [(min(w.get(p, 0), w.get(c, 0)), v.co) for w, v in zip(W, me.vertices)]; t = sum(k for k, _ in q)
    return sum((co * k for k, co in q), Vector()) / t
wr = joint('lowerarm02.L', 'wrist.L'); el = joint('upperarm02.L', 'lowerarm01.L')
ax = (joint('finger3-1.L', 'finger3-2.L') - el).normalized()
side = joint('finger2-1.L', 'finger2-2.L') - joint('finger5-1.L', 'finger5-2.L')
x = (side - ax * side.dot(ax)).normalized(); z = x.cross(ax)
M = Matrix((x, ax, z)).to_4x4() @ Matrix.Translation(-wr)
me.transform(M)
def bend(chain, axis, degs):
    J = [joint(p, c) for p, c in zip(chain, chain[1:])]
    T = Matrix.Identity(4); acc = {}
    for jnt, c, d in zip(J, chain[1:], degs):
        T = T @ Matrix.Translation(jnt) @ Matrix.Rotation(math.radians(d), 4, axis) @ Matrix.Translation(-jnt); acc[c] = T.copy()
    for v, w in zip(me.vertices, W):
        k = [(w[c], acc[c]) for c in acc if w.get(c, 0) > 0]
        if k:
            t = min(1, sum(a for a, _ in k)); co = v.co * (1 - t)
            for a, m4 in k: co += (m4 @ v.co) * (a * t / sum(b for b, _ in k))
            v.co = co
SGN = float(os.environ.get('SGN', '-1'))
for f, a in {2: (6, 12, 8), 3: (14, 18, 12), 4: (20, 24, 14), 5: (22, 26, 16)}.items():
    bend([f'metacarpal{f-1}.L', f'finger{f}-1.L', f'finger{f}-2.L', f'finger{f}-3.L'], 'X', [SGN * k for k in a])
for f, d in {2: 7, 4: -5, 5: -13}.items(): bend([f'metacarpal{f-1}.L', f'finger{f}-1.L', f'finger{f}-2.L', f'finger{f}-3.L'], 'Z', [d, 0, 0])
bend(['wrist.L', 'finger1-1.L', 'finger1-2.L', 'finger1-3.L'], 'Z', [16, 4, 4])
o = bpy.data.objects.new('hand', me); bpy.context.collection.objects.link(o)
import bmesh
bm = bmesh.new(); bm.from_mesh(me)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y < -0.27 or abs(v.co.x) > 0.13 or abs(v.co.z) > 0.13], context='VERTS')
# оставить самый большой цельный кусок
seen, best = set(), []
for v in bm.verts:
    if v in seen: continue
    st, isl = [v], []; seen.add(v)
    while st:
        c = st.pop(); isl.append(c)
        for e in c.link_edges:
            n = e.other_vert(c)
            if n not in seen: seen.add(n); st.append(n)
    if len(isl) > len(best): best = isl
b = set(best); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in b], context='VERTS')
bm.to_mesh(me); bm.free()
me.materials.clear(); o.modifiers.clear(); s = o.modifiers.new('s', 'SUBSURF'); s.levels = 2
for p in me.polygons: p.use_smooth = True
while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
for i in list(me.attributes):
    if i.name not in ('position','.edge_verts','.corner_vert','.corner_edge','sharp_face') and not i.is_internal and not i.is_required:
        me.attributes.remove(i)
print('SIZE', o.dimensions[:], len(me.vertices)); w=[v.co for v in me.vertices if abs(v.co.y+0.02)<0.012]
print('WRIST', [ (round(min(c[k] for c in w),4), round(max(c[k] for c in w),4)) for k in (0,2)])
bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
bpy.ops.export_scene.gltf(filepath=sys.argv[-1], use_selection=True, export_apply=True, export_yup=False, export_materials='NONE', export_attributes=False)
if os.environ.get('SHOT'):
    # быстрый взгляд с двух сторон
    sc = bpy.context.scene
    for q in bpy.data.objects: q.hide_render = q is not o
    sc.render.engine = 'BLENDER_WORKBENCH'; sc.render.resolution_x = sc.render.resolution_y = 500
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); bpy.context.collection.objects.link(c); sc.camera = c; c.data.type = 'ORTHO'; c.data.ortho_scale = 0.5
    for i, d in enumerate([(0, 0, 1), (0, 0, -1), (1, 0, 0)]):
        d = Vector(d); c.location = d * 2 + Vector((0, -0.03, 0)); c.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); sc.render.filepath = os.environ['SHOT'] + f'{i}.png'; bpy.ops.render.render(write_still=True)
