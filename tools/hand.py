# Делает руку для сцены «на запястье»: человек из MPFB (CC0) -> поза -> предплечье и кисть ->
# лепка костяшек, жил, вен и складок -> запекание кожи и рельефа в картинки -> GLB
# Запуск: blender -b --python tools/hand.py -- src/hand.glb public
import bpy, sys, math, os
import numpy as np
from mathutils import Matrix, Vector
from bl_ext.blender_org.mpfb.services.humanservice import HumanService
from bl_ext.blender_org.mpfb.services.targetservice import TargetService
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
m = TargetService.get_default_macro_info_dict()
m.update(gender=1.0, age=0.5, muscle=0.72, weight=0.5, height=0.6, proportions=0.8)
h = HumanService.create_human(macro_detail_dict=m, mask_helpers=True, detailed_helpers=False, extra_vertex_groups=True, feet_on_ground=True, scale=0.1)
from bl_ext.blender_org.mpfb.services.targetservice import TargetService as TS
for n, v in {'l-hand-fingers-length-incr': 0.3, 'l-hand-fingers-diameter-decr': 0.2, 'l-lowerarm-fat-decr': 0.5}.items():
    TS.load_target(h, TS.target_full_path(n), weight=v)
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
for f, a in {2: (2, 9, 6), 3: (9, 15, 9), 4: (13, 19, 11), 5: (12, 17, 11)}.items():
    bend([f'metacarpal{f-1}.L', f'finger{f}-1.L', f'finger{f}-2.L', f'finger{f}-3.L'], 'X', [SGN * k for k in a])
for f, d in {2: 7, 4: -5, 5: -13}.items(): bend([f'metacarpal{f-1}.L', f'finger{f}-1.L', f'finger{f}-2.L', f'finger{f}-3.L'], 'Z', [d, 0, 0])
bend(['wrist.L', 'finger1-1.L', 'finger1-2.L', 'finger1-3.L'], 'Z', [16, 4, 4])
F = {f: [joint(p, c)[:] for p, c in zip(ch, ch[1:])] for f in range(1, 6) for ch in [['wrist.L' if f == 1 else f'metacarpal{f-1}.L', f'finger{f}-1.L', f'finger{f}-2.L', f'finger{f}-3.L']]}
o = bpy.data.objects.new('hand', me)
for g in h.vertex_groups: o.vertex_groups.new(name=g.name)
bpy.context.collection.objects.link(o)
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
me.materials.clear(); o.modifiers.clear()
for p in me.polygons: p.use_smooth = True
w = [v.co for v in me.vertices if abs(v.co.y + 0.02) < 0.014]
print('SIZE', o.dimensions[:], len(me.vertices), 'WRIST', [(round(min(c[k] for c in w), 4), round(max(c[k] for c in w), 4)) for k in (0, 2)])

# --- развёртка: берём родную от MakeHuman и плотно укладываем заново ---
old = me.uv_layers[0].name; me.uv_layers.new(name='bake'); me.uv_layers.active = me.uv_layers['bake']
bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
A, B0 = me.uv_layers['bake'].data, me.uv_layers[old].data
for i in range(len(A)):
    if B0[i].uv[1] > 0.4: A[i].uv = A[i].uv * 0.66        # предплечью хватит меньшей чёткости, чем кисти
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=0.012, rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
q = np.array([u.uv[:] for u in me.uv_layers['bake'].data]); q0 = q.min(0); k = 0.98 / (q.max(0) - q0).max(); print('UV', q0, q.max(0), 'HAND %.3f' % np.ptp(q, 0).max())
for i, u in enumerate((q - q0) * k + 0.01): me.uv_layers['bake'].data[i].uv = u

# --- лепка: всё в метрах, сдвиг вдоль нормали ---
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise(P, f, seed):
    r = np.random.default_rng(seed); n = 0
    for _ in range(7): d = r.normal(size=3); n = n + np.sin(P @ (d / np.linalg.norm(d) * f * r.uniform(0.6, 1.5)) + r.uniform(0, 6.3))
    return n / 3.5
def seg(P, pts):                       # расстояние до ломаной и доля пути по ней
    best = np.full(len(P), 9.0); u = np.zeros(len(P)); pts = [np.array(q) for q in pts]
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        t = np.clip((P - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1); d = np.linalg.norm(P - a - t[:, None] * (b - a), axis=1)
        k = d < best; best[k] = d[k]; u[k] = (i + t[k]) / (len(pts) - 1)
    return best, u
def sculpt(P, Nn):
    G = lambda d, w: np.exp(-(d / w) ** 2)
    top = ss(0.05, 0.6, Nn[:, 2]); h = np.zeros(len(P)); red = np.zeros(len(P)); vein = np.zeros(len(P)); crease = np.zeros(len(P))
    surf = lambda q, up: np.array(q) + np.array((0, 0, up))
    mcp = {f: np.array(F[f][0]) for f in F}
    for f in (2, 3, 4, 5):
        k = {2: 1.0, 3: 1.1, 4: 0.85, 5: 0.8}[f]; c = surf(mcp[f], 0.0125)
        g = G(np.linalg.norm((P - c) * (1, 0.8, 1), axis=1), 0.0085) * top; h += 0.0019 * k * g; red += 0.8 * g
        # сухожилие от запястья к костяшке
        a = np.array((0.004 - 0.0035 * (f - 2.5), 0.012, mcp[f][2] + 0.0155)); d, u = seg(P * (1, 1, 0.35), [a * (1, 1, 0.35), surf(mcp[f], 0.0135) * (1, 1, 0.35)])
        h += 0.0016 * k * G(d, 0.0026) * top * ss(0.02, 0.35, u) * (1 - 0.6 * ss(0.8, 1, u))
        h -= 0.0006 * G(d, 0.0075) * top * ss(0.3, 0.6, u)
        # складки кожи на суставах пальца сверху и снизу
        for j, (rows, wide) in ((1, (5, 0.0062)), (2, (4, 0.0042))):
            q = np.array(F[f][j]); nxt = np.array(F[f][j + 1] if j == 1 else 2 * q - np.array(F[f][1])); ax = nxt - np.array(F[f][j - 1]); ax /= np.linalg.norm(ax)
            v = P - q; t = v @ ax; near = ss(0.017, 0.012, np.linalg.norm(v, axis=1)); up = (Nn - np.outer(Nn @ ax, ax)) @ (np.array((0, 0, 1)) - ax * ax[2])
            back = ss(0.0, 0.7, up) * near; front = ss(0.1, -0.6, up) * near
            w = t + 0.0007 * noise(P, 420, f * 10 + j); ph = w / wide * rows
            line = np.exp(-((ph - np.round(ph)) / 0.17) ** 2) * G(t, wide * 0.75) * back
            h += 0.0008 * G(t, 0.007) * back; h -= 0.00034 * line; red += 0.55 * G(t, 0.0075) * back; crease += line * 0.7
            pl = (np.exp(-(w / 0.0009) ** 2) + 0.5 * np.exp(-((w - 0.0026) / 0.0007) ** 2)) * front; h -= 0.00032 * pl; crease += 0.6 * pl
        if f < 5:                      # ямки между костяшками
            m = (mcp[f] + mcp[f + 1]) / 2 + np.array((0, 0.001, 0.010)); h -= 0.0016 * G(np.linalg.norm(P - m, axis=1), 0.0062) * top
    d, u = seg(P, [(0.021, -0.004, 0.006), np.array(F[1][0]) + (0, 0, 0.009), np.array(F[1][1]) + (0, 0, 0.007)]); h += 0.0012 * G(d, 0.0032) * ss(-0.2, 0.4, Nn[:, 2]) * ss(0, 0.2, u) * ss(1, 0.8, u)
    # локтевая косточка
    g = G(np.linalg.norm(P - np.array((-0.019, -0.022, 0.014)), axis=1), 0.0105) * ss(-0.1, 0.5, Nn[:, 2]); h += 0.0028 * g; red += 0.25 * g
    # вены: ломаные, слегка изогнутые шумом
    Q = P + 0.0022 * np.stack([noise(P, 120, 71), noise(P, 120, 72), 0 * h], 1); z = 0.3
    J = lambda i, j, k, y: tuple((mcp[i] * (1 - k) + mcp[j] * k + np.array((0, y, 0.0135))) * (1, 1, z))
    pts = [[J(4, 5, 0.5, 0.002), J(4, 5, 0.3, -0.022), J(3, 4, 0.7, -0.042), (-0.006, 0.010, 0.018 * z), (-0.010, -0.03, 0.016 * z), (-0.004, -0.09, 0.02 * z), (-0.010, -0.2, 0.025 * z)],
           [J(3, 4, 0.5, 0.0), J(3, 4, 0.6, -0.022), J(3, 4, 0.7, -0.042)], [J(2, 3, 0.5, 0.0), J(2, 3, 0.7, -0.026), J(2, 3, 0.35, -0.048), (0.014, 0.004, 0.017 * z), (0.013, -0.05, 0.018 * z), (0.004, -0.11, 0.02 * z), (0.010, -0.2, 0.025 * z)],
           [(0.013, -0.05, 0.018 * z), (-0.004, -0.09, 0.02 * z)]]
    for i, p in enumerate(pts):
        d, u = seg(Q * (1, 1, z), p); g = G(d, 0.0017) * top * ss(0, 0.12, u); h += (0.0010 if i < 3 else 0.0007) * g * ss(-0.16, 0.0, P[:, 1]); vein = np.maximum(vein, G(d, 0.0026) * top * ss(0, 0.12, u))
    h += 0.00025 * noise(P, 210, 5)
    # кончики пальцев розовее
    for f in F:
        tip = 2 * np.array(F[f][2]) - np.array(F[f][1]); red += 0.7 * G(np.linalg.norm(P - tip, axis=1), 0.013)
    return h, np.clip(red, 0, 1), vein, np.clip(crease, 0, 1)
def level(n):
    q = o.copy(); q.data = me.copy(); bpy.context.collection.objects.link(q); s = q.modifiers.new('s', 'SUBSURF'); s.levels = n; s.uv_smooth = 'NONE'
    m = bpy.data.meshes.new_from_object(q.evaluated_get(bpy.context.evaluated_depsgraph_get())); q.modifiers.clear(); q.data = m
    P = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', P); P = P.reshape(-1, 3); Nn = np.empty(len(P) * 3); m.vertices.foreach_get('normal', Nn); Nn = Nn.reshape(-1, 3)
    g = q.vertex_groups['fingernails'].index; nail = np.array([max((w.weight for w in v.groups if w.group == g), default=0) for v in m.vertices])
    h, red, vein, crease = sculpt(P, Nn); h *= 1 - nail
    m.vertices.foreach_set('co', (P + Nn * h[:, None]).ravel()); m.update()
    for nm, c in (('mask', np.stack([red * (1 - nail), vein * (1 - nail), crease * (1 - nail), nail], 1)), ('nail', np.stack([nail, nail, nail, nail * 0 + 1], 1))):
        m.color_attributes.new(nm, 'FLOAT_COLOR', 'POINT').data.foreach_set('color', c.astype('f').ravel())
    return q
out, pub = sys.argv[-2:]
hi, lo = level(4), level(2); print('HI', len(hi.data.vertices), 'LO', len(lo.data.vertices))

# --- запекание ---
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1; sc.render.bake.margin = 24
SIZE = int(os.environ.get('SIZE', 2048))
mt = bpy.data.materials.new('skin'); mt.use_nodes = True; hi.data.materials.clear(); hi.data.materials.append(mt); T = mt.node_tree; T.nodes.clear()
def nd(t, **k):
    n = T.nodes.new(t)
    for a, v in k.items(): setattr(n, a, v)
    return n
L = T.links.new
def mix(fac, a, b, mode='MIX'):
    n = nd('ShaderNodeMix', data_type='RGBA', blend_type=mode); c = [s for s in n.inputs if s.type == 'RGBA']; f = n.inputs[0]
    for s, v in ((f, fac), (c[0], a), (c[1], b)):
        if hasattr(v, 'links'): L(v, s)
        else: s.default_value = v if s is f else (*v, 1)
    return next(s for s in n.outputs if s.type == 'RGBA')
def math_(op, a, b=0.0, c=0.0):
    n = nd('ShaderNodeMath', operation=op)
    for s, v in zip(n.inputs, (a, b, c)):
        if hasattr(v, 'links'): L(v, s)
        else: s.default_value = v
    return n.outputs[0]
co = nd('ShaderNodeTexCoord').outputs['Object']
def tex(kind, scale, **k):
    n = nd(kind); L(co, n.inputs['Vector']); n.inputs['Scale'].default_value = scale
    for a, v in k.items(): setattr(n, a, v)
    return n
mask = nd('ShaderNodeVertexColor', layer_name='mask'); sep = nd('ShaderNodeSeparateColor'); L(mask.outputs['Color'], sep.inputs[0]); red, vein, crease = sep.outputs; nail = mask.outputs['Alpha']
import glob
skin = [p for p in glob.glob(os.path.join(os.environ['APPDATA'], 'Blender Foundation/Blender/5.3/extensions/.user/blender_org/mpfb/data/skins/young_caucasian_male/*diffuse.png'))][0]
im = nd('ShaderNodeTexImage', image=bpy.data.images.load(skin)); uv = nd('ShaderNodeUVMap', uv_map=old); L(uv.outputs[0], im.inputs[0])
big = tex('ShaderNodeTexNoise', 55).outputs[0]; mid = tex('ShaderNodeTexNoise', 260).outputs[0]; fine = tex('ShaderNodeTexNoise', 1500).outputs[0]
c = mix(0.45, im.outputs[0], (0.50, 0.275, 0.17))                     # ровный тон кожи поверх родной текстуры
c = mix(math_('MULTIPLY_ADD', big, 0.9, -0.2), c, (1.0, 0.80, 0.74), 'MULTIPLY')
c = mix(math_('MULTIPLY_ADD', mid, 0.7, -0.15), c, (1.0, 0.90, 0.84), 'MULTIPLY')
c = mix(math_('MULTIPLY', fine, 0.16), c, (0.82, 0.72, 0.66), 'MULTIPLY')
c = mix(math_('MULTIPLY', red, 0.75), c, (1.0, 0.66, 0.58), 'MULTIPLY')
c = mix(math_('MULTIPLY', vein, 0.42), c, (0.74, 0.86, 0.90), 'MULTIPLY')
c = mix(math_('MULTIPLY', crease, 0.6), c, (0.66, 0.42, 0.36), 'MULTIPLY')
fr = tex('ShaderNodeTexVoronoi', 120); spot = math_('MULTIPLY', math_('LESS_THAN', fr.outputs['Distance'], 0.085), math_('GREATER_THAN', big, 0.52)); c = mix(math_('MULTIPLY', spot, 0.35), c, (0.66, 0.46, 0.34), 'MULTIPLY')
c = mix(nail, c, (0.62, 0.36, 0.28))
em = nd('ShaderNodeEmission'); L(c, em.inputs[0]); mo = nd('ShaderNodeOutputMaterial'); L(em.outputs[0], mo.inputs[0])
# мелкий рисунок кожи: ячейки со складочками между ними, на тыльной стороне вытянуты поперёк
cell = tex('ShaderNodeTexVoronoi', 1050, feature='DISTANCE_TO_EDGE').outputs[0]; cell2 = tex('ShaderNodeTexVoronoi', 480, feature='DISTANCE_TO_EDGE').outputs[0]
ht = math_('ADD', math_('MULTIPLY', math_('MINIMUM', cell, 0.16), 2.2), math_('ADD', math_('MULTIPLY', math_('MINIMUM', cell2, 0.14), 2.6), math_('MULTIPLY', fine, 0.15)))
bump = nd('ShaderNodeBump'); bump.inputs['Distance'].default_value = 0.00016; L(math_('MULTIPLY', ht, math_('SUBTRACT', 1.0, nail)), bump.inputs['Height']); bump.inputs['Strength'].default_value = 1
bs = nd('ShaderNodeBsdfDiffuse'); L(bump.outputs[0], bs.inputs['Normal'])
hi.data.uv_layers.active = hi.data.uv_layers['bake']; hi.data.uv_layers['bake'].active_render = True
bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); bpy.context.view_layer.objects.active = hi
def bake(kind, shader, spp, srgb, **k):
    i = bpy.data.images.new(kind, SIZE, SIZE, float_buffer=False); i.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'
    n = nd('ShaderNodeTexImage', image=i); T.nodes.active = n; L(shader.outputs[0], mo.inputs[0]); sc.cycles.samples = spp
    bpy.ops.object.bake(type=kind, **k); a = np.empty(SIZE * SIZE * 4, 'f'); i.pixels.foreach_get(a); return i, a.reshape(-1, 4)
lo.hide_render = o.hide_render = True
ci, col = bake('EMIT', em, 4, True); ai, ao = bake('AO', bs, 24, False); ni, _ = bake('NORMAL', bs, 1, False, normal_space='OBJECT', normal_r='POS_X', normal_g='POS_Y', normal_b='POS_Z')
col[:, :3] *= 1 - (1 - np.clip(ao[:, :1] * 1.15, 0, 1)) * np.array((0.45, 0.62, 0.68)); ci.pixels.foreach_set(col.ravel())
sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 88
for i, n in ((ci, 'skin.jpg'), (ni, 'skin-n.jpg')): i.file_format = 'JPEG'; i.filepath_raw = os.path.abspath(os.path.join(pub, n)); i.save(quality=88)

# --- лёгкая сетка в GLB ---
m = lo.data; m.uv_layers.remove(m.uv_layers[old]); m.materials.clear(); m.color_attributes.remove(m.color_attributes['mask']); m.color_attributes.active_color = m.color_attributes['nail']; lo.vertex_groups.clear()
bpy.ops.object.select_all(action='DESELECT'); lo.select_set(True); bpy.context.view_layer.objects.active = lo; o = lo; lo.hide_render = False
bpy.ops.export_scene.gltf(filepath=os.path.abspath(out), use_selection=True, export_yup=False, export_materials='NONE', export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_attributes=False)
print('DONE')
if os.environ.get('SHOT'):
    # быстрый взгляд с двух сторон
    sc = bpy.context.scene
    for q in bpy.data.objects: q.hide_render = q is not o
    sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.show_cavity = True; sc.render.image_settings.file_format = 'PNG'; sc.render.resolution_x = sc.render.resolution_y = 900
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); bpy.context.collection.objects.link(c); sc.camera = c; c.data.type = 'ORTHO'; c.data.ortho_scale = 0.3
    for i, d in enumerate([(0, 0, 1), (0, 0, -1), (1, 0, 0)]):
        d = Vector(d); c.location = d * 2 + Vector((0, 0.06, 0)); c.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); sc.render.filepath = os.environ['SHOT'] + f'{i}.png'; bpy.ops.render.render(write_still=True)
