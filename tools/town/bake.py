"""Bake a town scene for js/town.js. Every step is its own short Blender run:
  blender -b --factory-startup -P tools/town/bake.py -- <module> prep   [atlasPx=4096]
  blender -b --factory-startup -P tools/town/bake.py -- <module> albedo [px=4096] [samples=24]
  blender -b --factory-startup -P tools/town/bake.py -- <module> <layer> [atlasPx=2048] [roadPx=1024] [samples=320] (px 0 skips that target)
Output goes to work/bake/<module>/, which tools/town/pack.mjs turns into assets/town/."""
import bpy, bmesh, sys, os, math, json, re, time, importlib
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path[:0] = [HERE, os.path.join(ROOT, 'work')]
import layout as LAY
ARG = sys.argv[sys.argv.index('--') + 1:]; MOD, STEP = ARG[0], ARG[1]; NUM = [int(a) for a in ARG[2:]]
OUT = os.path.join(ROOT, 'work', 'bake', MOD); os.makedirs(OUT, exist_ok=True)
num = lambda i, d: NUM[i] if len(NUM) > i else d
T0 = time.time()
def log(*a): print('[bake %5.1fs]' % (time.time() - T0), *a, flush=True)
mod = importlib.import_module(MOD); mod.build()
S = bpy.context.scene
C = lambda n: bpy.data.collections.get(n)

# ---------------------------------------------------------------- cameras (same spline as the engine)
def cam_at(p, wide):
    """wide = 1 for the wide framing, 0 for the tall one, anything between is a blend."""
    keys = []
    for k in range(5):
        a, b = LAY.CAMS['k%d' % k]['tall'], LAY.CAMS['k%d' % k]['wide']
        keys.append(np.array([*a[0], *a[1], a[2]]) * (1 - wide) + np.array([*b[0], *b[1], b[2]]) * wide)
    i = min(3, int(p)); t = p - i; q = [keys[max(0, min(4, i + d))] for d in (-1, 0, 1, 2)]
    return .5 * (2 * q[1] + (q[2] - q[0]) * t + (2 * q[0] - 5 * q[1] + 4 * q[2] - q[3]) * t * t + (3 * q[1] - q[0] - 3 * q[2] + q[3]) * t ** 3)

# ---------------------------------------------------------------- prep: join, cull, unwrap, pack, export
def rewire(mat):
    """Joining changes object space, so object based inputs read attributes that were stored per object before the join."""
    if not mat or not mat.use_nodes: return
    nt = mat.node_tree
    def attr(name):
        n = nt.nodes.new('ShaderNodeAttribute'); n.attribute_name = name; return n
    for n in list(nt.nodes):
        if n.type == 'TEX_COORD':
            for sock, name in (('Object', 'b_obj'), ('Generated', 'b_gen')):
                if n.outputs[sock].is_linked and not (sock == 'Object' and n.object):
                    a = attr(name)
                    for l in list(n.outputs[sock].links): nt.links.new(a.outputs['Vector'], l.to_socket)
        elif n.type == 'OBJECT_INFO':
            for sock, name, o in (('Random', 'b_rnd', 'Fac'), ('Location', 'b_loc', 'Vector')):
                if n.outputs[sock].is_linked:
                    a = attr(name)
                    for l in list(n.outputs[sock].links): nt.links.new(a.outputs[o], l.to_socket)
        elif n.type.startswith('TEX_') and n.type != 'TEX_IMAGE' and 'Vector' in n.inputs and not n.inputs['Vector'].is_linked:
            nt.links.new(attr('b_gen').outputs['Vector'], n.inputs['Vector'])

def sway_of(ob, co):
    """Metres of sway per vertex. Property sway = 'wire' | 'hang', or guessed from the object's name."""
    kind = ob.get('sway') or ('wire' if re.search('wire|cable', ob.name, re.I) else '')
    if kind == 'wire':
        ax = int(np.ptp(co[:, 1]) > np.ptp(co[:, 0])); t = (co[:, ax] - co[:, ax].min()) / max(1e-6, np.ptp(co[:, ax])); return .07 * 4 * t * (1 - t)
    if kind == 'hang': return np.clip(.045 * (float(ob.get('pivot', co[:, 2].max() + (.35 if ob.get('emit') else 0))) - co[:, 2]), 0, .2)
    return np.zeros(len(co))

def gather(name):
    """Evaluated meshes (modifiers, curves, text and instances included) as (source object, mesh, world matrix)."""
    want = {o.name for o in C(name).all_objects} if C(name) else set(); dg = bpy.context.evaluated_depsgraph_get(); out = []
    for inst in dg.object_instances:
        base = inst.parent if inst.is_instance else inst.object
        if base.original.name not in want or base.original.hide_render or inst.object.type not in ('MESH', 'CURVE', 'FONT', 'SURFACE'): continue
        src = base.original if 'imp' in base.original or not inst.is_instance else inst.object.original
        me = bpy.data.meshes.new_from_object(inst.object, preserve_all_data_layers=True, depsgraph=dg)
        if me and len(me.polygons): out.append((src, me, inst.matrix_world.copy(), base.original.name))
    return out

def coords(me): a = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', a); return a.reshape(-1, 3)

def join_static():
    obs = []
    for k, (src, me, mw, base) in enumerate(gather('STATIC')):
        co = coords(me); lo, ext = co.min(0), np.maximum(np.ptp(co, 0), 1e-6); me.transform(mw)
        if mw.determinant() < 0: me.flip_normals()
        w = coords(me); n = len(w)
        def put(name, kind, data, dom='POINT', key='vector'):
            if name in me.attributes: me.attributes.remove(me.attributes[name])
            me.attributes.new(name, kind, dom).data.foreach_set(key, np.asarray(data).ravel())
        put('b_obj', 'FLOAT_VECTOR', co); put('b_gen', 'FLOAT_VECTOR', (co - lo) / ext); put('b_loc', 'FLOAT_VECTOR', np.tile(np.array(mw.translation, 'f4'), (n, 1)))
        put('b_rnd', 'FLOAT', np.full(n, (k * .61803) % 1, 'f4'), key='value'); put('b_sway', 'FLOAT', sway_of(src, w).astype('f4'), key='value')
        put('b_imp', 'FLOAT', np.full(len(me.polygons), float(src.get('imp', .4)), 'f4'), 'FACE', 'value'); put('b_id', 'INT', np.full(len(me.polygons), k, 'i4'), 'FACE', 'value')
        o = bpy.data.objects.new('j%d' % k, me); S.collection.objects.link(o); obs.append(o)
    for m in {m for o in obs for m in o.data.materials if m}: rewire(m)
    bpy.context.view_layer.update()
    with bpy.context.temp_override(active_object=obs[0], object=obs[0], selected_objects=obs, selected_editable_objects=obs): bpy.ops.object.join()
    o = obs[0]; o.name = 'ATLAS'; return o

def cut_big(bm):
    """Grid-cut large faces so their hidden parts can be dropped. Neighbours receive the new vertices, so no cracks."""
    big = bm.faces.layers.int.new('b_big')
    F = [f for f in bm.faces if f.calc_area() > 14 and max(max(v.co[a] for v in f.verts) - min(v.co[a] for v in f.verts) for a in range(3)) > 7]
    for f in F: f[big] = 1
    for ax, step in ((0, 5), (1, 5), (2, 5)):
        if not F: break
        lo = min(v.co[ax] for f in F for v in f.verts); hi = max(v.co[ax] for f in F for v in f.verts)
        for k in range(math.floor(lo / step) + 1, math.ceil(hi / step)):
            fs = [f for f in bm.faces if f[big] and min(v.co[ax] for v in f.verts) < k * step - .01 and max(v.co[ax] for v in f.verts) > k * step + .01]
            if not fs: continue
            geom = list({v for f in fs for v in f.verts}) + list({e for f in fs for e in f.edges}) + fs
            co, no = [0, 0, 0], [0, 0, 0]; co[ax] = k * step; no[ax] = 1; bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-4, plane_co=co, plane_no=no)

def components(bm):
    """Loose parts: closed solids need no rays for faces that look away, and thin long parts are wires, which get to sway."""
    solid = bm.faces.layers.int.new('b_solid'); sway = bm.verts.layers.float['b_sway']; done = set(); wires = 0
    for f0 in bm.faces:
        if f0 in done: continue
        q = [f0]; done.add(f0); fs = []; closed = True
        while q:
            f = q.pop(); fs.append(f)
            for e in f.edges:
                if len(e.link_faces) != 2: closed = False
                for g in e.link_faces:
                    if g not in done: done.add(g); q.append(g)
        if closed: vol = sum(f.calc_center_median().dot(f.normal) * f.calc_area() for f in fs); s = 1 if vol > 0 else -1; [f.__setitem__(solid, s) for f in fs]
        if 5 < len(fs) < 400:
            vs = list({v for f in fs for v in f.verts}); ext = [max(v.co[a] for v in vs) - min(v.co[a] for v in vs) for a in (0, 1)]; ln = math.hypot(*ext)
            if ln > 5 and sum(f.calc_area() for f in fs) / ln < .13 and not any(v[sway] for v in vs):
                a = int(ext[1] > ext[0]); lo = min(v.co[a] for v in vs); wires += 1
                for v in vs: t = (v.co[a] - lo) / ext[a]; v[sway] = .07 * 4 * t * (1 - t)
    log('wires found', wires)

def visibility(bm):
    """0 = never seen, 1 = only in the wet road, 2 = seen. Also turns faces toward the viewer and returns the nearest viewing distance."""
    bm.faces.ensure_lookup_table(); tree = BVHTree.FromBMesh(bm); n = len(bm.faces); rng = np.random.default_rng(1); P, I = [], []
    for f in bm.faces:
        c = f.calc_center_median(); vs = [v.co for v in f.verts]; P.append(c); I.append(f.index); small = f.calc_area() < .004
        if small: vs = vs[::max(1, len(vs) // 2)]
        step = max(1, len(vs) // 4)
        for v in vs[::step]: P.append(v.lerp(c, .12)); I.append(f.index)
        for _ in range(min(12, int(f.calc_area() * 1.5))):
            j = rng.integers(len(vs)); r = math.sqrt(rng.random()); P.append(c.lerp(vs[j].lerp(vs[(j + 1) % len(vs)], rng.random()), r)); I.append(f.index)
    P = np.array(P, 'f8'); I = np.array(I); N = np.array([f.normal for f in bm.faces], 'f8'); vis = np.zeros(n, 'i4'); back = np.zeros(n, 'i4'); near = np.full(n, 1e9); rays = 0; solid = np.array([f[bm.faces.layers.int['b_solid']] for f in bm.faces]); ray = tree.ray_cast
    for mirror in (0, 1):
        for w, asp in ((1, 2.4), (0, .75), (.5, 1.4)):
            for p in np.arange(0, 4.01, 1 if mirror or w == .5 else .5):
                k = cam_at(p, w); pos, look = k[:3].copy(), k[3:6].copy()
                f = look - pos; f /= np.linalg.norm(f); r = np.cross(f, (0, 0, 1)); r /= np.linalg.norm(r); u = np.cross(r, f); t = math.tan(math.radians(k[6]) / 2) * 1.12
                if mirror: pos[2] *= -1; f[2] *= -1; r[2] *= -1; u[2] *= -1
                D = P - pos; z = D @ f; ok = (z > .1) & (np.abs(D @ u) < z * t) & (np.abs(D @ r) < z * t * asp); dist = np.linalg.norm(D, axis=1)
                if not mirror: np.minimum.at(near, I[ok], dist[ok])
                s = np.nonzero(ok & (vis[I] == 0))[0]; ii = I[s]; d = -D[s] / dist[s, None]; side = np.where((N[ii] * d).sum(1) > 0, 1, -1); go = side * solid[ii] >= 0; s, ii, d, side = s[go], ii[go], d[go], side[go]
                for i, o, v, l, k in zip(ii.tolist(), (P[s] + N[ii] * side[:, None] * .003 + d * .006).tolist(), d.tolist(), (dist[s] - .02).tolist(), side.tolist()):
                    if vis[i]: continue
                    rays += 1
                    if ray(o, v, l)[0] is None: vis[i] = 1 if mirror else 2; back[i] = k < 0
    for f in bm.faces:
        if back[f.index]: f.normal_flip()
    log('visibility rays', rays); return vis, near

def pack_rects(wh, size, cell=2):
    """Skyline packing, tallest first. Returns positions in px, or None when it does not fit."""
    n = size // cell; sky = np.zeros(n, 'i4'); pos = np.zeros((len(wh), 2), 'i4'); W = np.ceil(wh / cell).astype('i4')
    for i in np.lexsort((-W[:, 0], -W[:, 1])):
        w, h = W[i]
        if w > n: return None
        m = np.lib.stride_tricks.sliding_window_view(sky, w).max(1); x = int(m.argmin()); y = int(m[x])
        if y + h > n: return None
        sky[x:x + w] = y + h; pos[i] = x * cell, y * cell
    return pos

def prep(size):
    ob = join_static(); me = ob.data; log('joined', len(me.polygons), 'faces')
    bm = bmesh.new(); bm.from_mesh(me); bm.normal_update(); components(bm); cut_big(bm); bm.normal_update(); log('cut', len(bm.faces)); vis, near = visibility(bm)
    L = {k: bm.faces.layers.float.get(k) or bm.faces.layers.int.get(k) for k in ('b_imp', 'b_id', 'b_big')}; faces = list(bm.faces); log('faces', len(faces), 'seen', int((vis == 2).sum()), 'reflection only', int((vis == 1).sum()))
    N_ = [f.normal.copy() for f in faces]; ID = [f[L['b_id']] for f in faces]; IMP = [f[L['b_imp']] for f in faces]
    # islands: connected faces of one object that look the same way
    isl = np.full(len(faces), -1); groups = []; area = np.array([f.calc_area() for f in faces]); cut = math.cos(math.radians(40)); tile = lambda f: tuple(int(v // 12) for v in f.calc_center_median()) if f[L['b_big']] else 0
    for i in np.argsort(-area):
        if isl[i] >= 0 or not vis[i]: continue
        g = len(groups); seed = faces[i]; n0 = seed.normal.copy(); key = (seed[L['b_id']], tile(seed)); isl[i] = g; q = [i]; members = [i]
        while q:
            for e in faces[q.pop()].edges:
                for f in e.link_faces:
                    j = f.index
                    if isl[j] < 0 and vis[j] and f.normal.dot(n0) > cut and (f[L['b_id']], tile(f)) == key: isl[j] = g; q.append(j); members.append(j)
        groups.append(members)
    # flat projection with the smallest bounding box, longest side across
    UV, WH = [], []
    for m in groups:
        n = sum((faces[i].normal * faces[i].calc_area() for i in m), Vector()); n = n.normalized() if n.length > 1e-9 else faces[m[0]].normal
        a = n.orthogonal().normalized(); b = n.cross(a); verts = {v.index: v.co for i in m for v in faces[i].verts}; ids = list(verts); p = np.array([(verts[k].dot(a), verts[k].dot(b)) for k in ids])
        es = sorted(((e.verts[0].co - e.verts[1].co) for i in m[:40] for e in faces[i].edges), key=lambda d: -d.length)[:10]; best = None
        for d in es:
            th = math.atan2(d.dot(b), d.dot(a)); c, s = math.cos(th), math.sin(th); q = p @ np.array([[c, -s], [s, c]]); ar = np.prod(np.ptp(q, 0) + 1e-3)
            if best is None or ar < best[0] * .999: best = (ar, q)
        q = best[1]; q = q - q.min(0)
        if np.ptp(q[:, 1]) > np.ptp(q[:, 0]): q = np.stack([q[:, 1].max() - q[:, 1], q[:, 0]], 1)
        dens = max(faces[i][L['b_imp']] for i in m) * min(1, max(.35, 14 / min(near[i] for i in m))) * (1 if any(vis[i] == 2 for i in m) else .4)
        UV.append((ids, q * dens)); WH.append(q.max(0) * dens)
    WH = np.array(WH); PAD = lambda s: np.where(WH.max(1, keepdims=True) * s < 40, 2, 5) * size / 4096; hi = math.sqrt(size * size / max(1e-9, WH.prod(1).sum())); lo = 0; s = hi * .8; pos = None
    THIN = 4.4 * size / 4096  # twigs, wires and mouldings are stretched to two light texels, otherwise they show a neighbour's light
    for _ in range(11):
        r = pack_rects(np.maximum(WH * s, THIN) + 2 * PAD(s), size)
        if r is None: hi = s
        else: lo, pos, best = s, r, s
        s = (lo + hi) / 2
        if lo and hi / lo < 1.006: break
    log(len(groups), 'islands, %.1f px per metre at imp 1, fill %.0f%%' % (best, 100 * WH.prod(1).sum() * best * best / size / size))
    pads = PAD(best); uvl = bm.loops.layers.uv.new('ATLAS'); gl = bm.faces.layers.int.new('b_isl'); bm.faces.ensure_lookup_table(); faces = list(bm.faces)  # new layers invalidate old references
    grow = np.maximum(WH * best, THIN) / np.maximum(WH, 1e-6)
    for g, m in enumerate(groups):
        at = {k: (pos[g] + pads[g] + q * grow[g]) / size for k, q in zip(UV[g][0], UV[g][1])}
        for i in m:
            for l in faces[i].loops: l[uvl].uv = at[l.vert.index]
    for f in faces: f[gl] = int(isl[f.index])
    bm.to_mesh(me); rest = ob.copy(); rest.data = me.copy(); rest.name = 'REST'
    for o, keep in ((ob, True), (rest, False)):
        b2 = bmesh.new(); b2.from_mesh(o.data); k = b2.faces.layers.int['b_isl']; bmesh.ops.delete(b2, geom=[f for f in b2.faces if (f[k] >= 0) != keep], context='FACES')
        if keep: bmesh.ops.triangulate(b2, faces=b2.faces)
        b2.to_mesh(o.data); b2.free()
    export(ob, len(groups), best); bpy.data.libraries.write(os.path.join(OUT, 'atlas.blend'), {ob, rest}, fake_user=True, compress=False); log('saved')

KIND = dict(lamps=0, pend=1, goose=2, neon=3, street=4, signal=5, beacon=6, phone=7, shop=0, up=1, neigh=2)
def export(ob, islands, density):
    me = ob.data; n = len(me.loops); g = lambda arr, k, w, t='f4': (lambda a: (arr.foreach_get(k, a), a.reshape(-1, w) if w > 1 else a)[1])(np.empty(len(arr) * w, t))
    vi = g(me.loops, 'vertex_index', 1, 'i4'); co = g(me.vertices, 'co', 3); no = g(me.corner_normals, 'vector', 3); uv = g(me.uv_layers['ATLAS'].uv, 'vector', 2); sw = g(me.attributes['b_sway'].data, 'value', 1); il = g(me.attributes['b_isl'].data, 'value', 1, 'i4')
    row = np.concatenate([co[vi], sw[vi, None], no, uv[:, :1], 1 - uv[:, 1:], np.zeros((n, 2), 'f4')], 1); tri = np.arange(n).reshape(-1, 3); tri = tri[np.argsort(il, kind='stable')]
    c = row[tri][:, :, :3]; inn = ((c > (-20, -30, -1)) & (c < (20, 14, 13))).all((1, 2)); V, X, R = [], [], {}; at = 0; cnt = 0
    def add(name, rows, tris):
        nonlocal at, cnt
        flat = rows[tris.ravel()]; q = np.round(flat * np.array([2000, 2000, 2000, 500, 60, 60, 60, 65535, 65535, 1, 255])).astype('i8'); _, first, inv = np.unique(q, axis=0, return_index=True, return_inverse=True); order = np.argsort(first); rank = np.empty_like(order); rank[order] = np.arange(len(order))
        V.append(flat[first[order]]); X.append(rank[inv.ravel()] + at); R[name] = [cnt, len(flat)]; at += len(order); cnt += len(flat)
    add('near', row, tri[inn]); add('far', row, tri[~inn]); lamps = {}; rows, tris = {'EMIT': [], 'GLASS': []}, {'EMIT': [], 'GLASS': []}
    for cn in ('EMIT', 'GLASS'):
        k = 0
        for src, m, mw, base in gather(cn):
            kind = src.get('emit') if cn == 'EMIT' else src.get('pane', 'neigh')
            if kind not in KIND: log('unknown kind', src.name, kind); continue
            m.transform(mw); m.calc_loop_triangles(); w = coords(m); lo, ext = w.min(0), np.ptp(w, 0); ax = int(ext[1] > ext[0]); up = 2 if ext[2] > .05 else 1 - ax; e = np.maximum(ext, 1e-5)
            nn = g(m.corner_normals, 'vector', 3); li = g(m.loop_triangles, 'loops', 3, 'i4'); v = g(m.loops, 'vertex_index', 1, 'i4'); ord_ = float(src.get('ord', 0))
            r = np.concatenate([w[v], sway_of(src, w).astype('f4')[v, None], nn, ((w - lo) / e)[v][:, [ax, up]], np.full((len(v), 1), KIND[kind], 'f4'), np.full((len(v), 1), min(1, max(0, ord_)), 'f4')], 1).astype('f4'); rows[cn].append(r); tris[cn].append(li + k); k += len(r)
            if kind in ('lamps', 'goose', 'pend', 'signal'):
                p = lo + ext / 2; L = lamps.setdefault(kind, [])
                if all(np.hypot(*(p[:2] - q[:2])) > .45 for q in L): L.append(np.array([*p, ord_]))
        add(cn.lower(), np.concatenate(rows[cn]) if rows[cn] else np.zeros((3, 11), 'f4'), np.concatenate(tris[cn]) if tris[cn] else np.zeros((0, 3), 'i4'))
    V = np.concatenate(V).astype('f4'); X = np.concatenate(X).astype('u4'); V.tofile(os.path.join(OUT, 'verts.f32')); X.tofile(os.path.join(OUT, 'index.u32')); a = bpy.data.objects.get('A_sign'); mw = a.matrix_world.translation if a else None
    sg = dict(c=[round(v, 4) for v in a.location], w=a['w'], h=a['h']) if a else dict(c=[(LAY.SIGN['x0'] + LAY.SIGN['x1']) / 2, LAY.SIGN['y'], (LAY.SIGN['z0'] + LAY.SIGN['z1']) / 2], w=LAY.SIGN['x1'] - LAY.SIGN['x0'], h=LAY.SIGN['z1'] - LAY.SIGN['z0'])
    meta = dict(verts=len(V), indices=len(X), ranges=R, islands=islands, pxPerMetre=round(density, 2), sign=sg, lights={k: [[round(float(x), 3) for x in p] for p in v] for k, v in lamps.items()},
        cams={s: [[*map(float, LAY.CAMS['k%d' % k][s][0]), *map(float, LAY.CAMS['k%d' % k][s][1]), LAY.CAMS['k%d' % k][s][2]] for k in range(5)] for s in ('wide', 'tall')}, road=[-60, -40, 80, 60])
    json.dump(meta, open(os.path.join(OUT, 'meta.json'), 'w')); log('export', len(V), 'verts', len(X) // 3, 'tris', R)

# ---------------------------------------------------------------- baking
def setup(samples):
    S.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX', 'CUDA'):
        try: p.compute_device_type = t; p.get_devices(); [setattr(d, 'use', d.type == t) for d in p.devices]; S.cycles.device = 'GPU'; break
        except Exception: pass
    S.cycles.samples = samples; S.cycles.use_adaptive_sampling = False; S.cycles.max_bounces = 6; S.cycles.diffuse_bounces = 5; S.cycles.sample_clamp_indirect = 4; S.cycles.caustics_reflective = S.cycles.caustics_refractive = False
    for n in ('STATIC', 'EMIT', 'GLASS'):
        if C(n): C(n).hide_render = True
    with bpy.data.libraries.load(os.path.join(OUT, 'atlas.blend')) as (src, dst): dst.objects = ['ATLAS', 'REST']
    for o in dst.objects: S.collection.objects.link(o)
    return dst.objects[0]

def bake(ob, uv, px, kind, passes, is_float):
    im = bpy.data.images.new('bake', px, px, alpha=True, float_buffer=is_float); im.colorspace_settings.name = 'Non-Color' if is_float else 'sRGB'; im.generated_color = (0, 0, 0, 0)
    for m in {m for m in ob.data.materials if m}:
        m.use_nodes = True; nd = m.node_tree.nodes.new('ShaderNodeTexImage'); nd.image = im
        for x in m.node_tree.nodes: x.select = False
        nd.select = True; m.node_tree.nodes.active = nd
    ob.hide_render = False; vl = bpy.context.view_layer; [o.select_set(False) for o in vl.objects]; ob.select_set(True); vl.objects.active = ob
    bpy.ops.object.bake(type=kind, pass_filter=passes, margin=0, use_clear=True, uv_layer=uv)
    a = np.empty(px * px * 4, 'f4'); im.pixels.foreach_get(a); return a.reshape(px, px, 4)[::-1]

def fill(rgb, mask):
    """Push-pull: gaps take the colour of the nearest islands, so filtering, mips and WebP never see a black border."""
    lv = [(rgb * mask[..., None], mask.astype('f4'))]
    while lv[-1][0].shape[0] > 1:
        c, m = lv[-1]; n = c.shape[0] // 2; s = lambda a: a.reshape(n, 2, n, 2, -1).sum((1, 3)); lv.append((s(c), s(m)[..., 0])); c, m = lv[-1]; k = np.maximum(m, 1e-9); lv[-1] = (c / k[..., None] * (m > 0)[..., None], (m > 0).astype('f4'))
    out = lv[-1][0]
    for c, m in reversed(lv[:-1]): up = out.repeat(2, 0).repeat(2, 1); out = np.where(m[..., None] > 0, c, up)
    return out

def smooth(v, mask, passes=1):
    """Tiny edge-stopping blur inside islands: removes the last sampling noise, keeps shadows."""
    for _ in range(passes):
        acc = v * 2.; w = np.full(v.shape, 2., 'f4'); lv = np.sqrt(v + 1e-6)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dx or dy:
                    q = np.roll(v, (dy, dx), (0, 1)); k = np.roll(mask, (dy, dx), (0, 1)) * np.exp(-((np.sqrt(q + 1e-6) - lv) / (.12 * lv + 1e-4)) ** 2); acc += q * k; w += k
        v = acc / w
    return v

if STEP == 'prep': prep(num(0, 4096))
elif STEP == 'albedo':
    px = num(0, 4096); a = bake(setup(num(1, 24)), 'ATLAS', px, 'DIFFUSE', {'COLOR'}, False); mask = a[..., 3] > .5; log('covered %.0f%%' % (100 * mask.mean()))
    (np.clip(fill(a[..., :3], mask), 0, 1) * 255 + .5).astype('u1').tofile(os.path.join(OUT, 'albedo_%d.rgb' % px)); log('albedo done')
elif STEP in ('moon', 'lamps', 'shop', 'sign', 'street', 'dawn'):
    ob = setup(num(2, 320)); mod.set_layer(STEP); Y = np.array([.2126, .7152, .0722], 'f4'); road = C('ROAD').all_objects[0]
    for o, uv, px, tag in ((ob, 'ATLAS', num(0, 2048), 'atlas'), (road, road.data.uv_layers.active.name, num(1, 1024), 'road')):
        if not px: continue
        a = bake(o, uv, px, 'DIFFUSE', {'DIRECT', 'INDIRECT'}, True); mask = a[..., 3] > .5; v = np.maximum(a[..., :3] @ Y, 0); v = smooth(v, mask.astype('f4'), 2)
        fill(v[..., None], mask)[..., 0].astype('f4').tofile(os.path.join(OUT, '%s_%s_%d.f32' % (tag, STEP, px))); q = np.percentile(v[mask], (50, 90, 99, 99.9)); log(STEP, tag, 'covered %.0f%%' % (100 * mask.mean()), 'p50 %.4f p90 %.4f p99 %.4f p99.9 %.4f' % tuple(q))
else: sys.exit('unknown step ' + STEP)
