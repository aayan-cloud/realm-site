"""One Night on Main Street: the real street, modelled and lit by code. Contract: SPEC.md, numbers: layout.py.
Everything is drawn as if it faced -Y (local x right, y inward, z up); at() places and turns the local frame."""
import bpy, sys, math, os, random
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import *
from mathutils import Vector
LAYERS = ['moon', 'lamps', 'shop', 'sign', 'street', 'dawn']
M, COL, B, STATE = {}, {}, {}, {}
R = random.Random(947)
pi, cos, sin, rad = math.pi, math.cos, math.sin, math.radians
K = KERB

# ------------------------------------------------------------------ materials
def col(n):
    if n not in COL: COL[n] = bpy.data.collections.new(n); bpy.context.scene.collection.children.link(COL[n])
    return COL[n]
class N:
    """tiny node helper"""
    def __init__(s, name, rough=.6, spec=.5):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.p = s.t.nodes['Principled BSDF']
        s.p.inputs['Roughness'].default_value = rough; s.p.inputs['Specular IOR Level'].default_value = spec; M[name] = s.m
    def n(s, kind, **kw):
        x = s.t.nodes.new('ShaderNode' + kind)
        for k, v in kw.items(): setattr(x, k, v)
        return x
    def l(s, a, b): s.t.links.new(a, b)
    def uv(s, su=1, sv=1, flat=False):
        g = s.n('NewGeometry'); a = s.n('SeparateXYZ'); s.l(g.outputs['Position'], a.inputs[0]); c = s.n('CombineXYZ')
        if flat: u, v = a.outputs[0], a.outputs[1]
        else:
            ad = s.n('Math', operation='ADD'); s.l(a.outputs[0], ad.inputs[0]); s.l(a.outputs[1], ad.inputs[1]); u, v = ad.outputs[0], a.outputs[2]
        for o, k, i in ((u, su, 0), (v, sv, 1)):
            q = s.n('Math', operation='MULTIPLY'); s.l(o, q.inputs[0]); q.inputs[1].default_value = k; s.l(q.outputs[0], c.inputs[i])
        return c.outputs[0]
    def noise(s, vec, scale, lo, hi, detail=4, a=.35, b=.68):
        t = s.n('TexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = detail; s.l(vec, t.inputs['Vector'])
        r = s.n('MapRange'); s.l(t.outputs[0], r.inputs[0])
        for i, v in enumerate((a, b, lo, hi)): r.inputs[i + 1].default_value = v
        return r.outputs[0]
    def mul(s, c, f):
        x = s.n('Mix', data_type='RGBA', blend_type='MULTIPLY'); x.inputs[0].default_value = 1
        if hasattr(c, 'links'): s.l(c, x.inputs[6])
        else: x.inputs[6].default_value = (*c, 1)
        s.l(f, x.inputs[7]); return x.outputs[2]
    def bump(s, h, d, st=.7, inv=False):
        b = s.n('Bump', invert=inv); b.inputs['Strength'].default_value = st; b.inputs['Distance'].default_value = d; s.l(h, b.inputs['Height']); s.l(b.outputs[0], s.p.inputs['Normal'])
    def out(s, c): s.l(c, s.p.inputs['Base Color'])
def plain(n, c, r=.6, var=.22, scale=1.3, streak=False):
    x = N(n, r); v = x.uv(1, .18 if streak else 1); x.out(x.mul(x.mul(c, x.noise(v, scale, 1 - var, 1 + var * .6)), x.noise(v, scale * 11, 1 - var * .5, 1 + var * .3)))
def brick(n, c1, c2, mo, w=.215, h=.075, r=.72, gap=.008, off=.5, soot=.45, flat=False, bias=-.1, bd=.006):
    x = N(n, r); v = x.uv(flat=flat); b = x.n('TexBrick', offset=off); x.l(v, b.inputs['Vector'])
    for k, val in (('Color1', (*c1, 1)), ('Color2', (*c2, 1)), ('Mortar', (*mo, 1)), ('Scale', 1), ('Mortar Size', gap), ('Mortar Smooth', .15), ('Bias', bias), ('Brick Width', w), ('Row Height', h)): b.inputs[k].default_value = val
    c = x.mul(b.outputs[0], x.noise(x.uv(1, .3, flat=flat), .8, 1 - soot, 1.18)); c = x.mul(c, x.noise(v, 7, .74, 1.2, 6)); x.out(c); x.bump(b.outputs[1], bd, .8, True)
def clap(n, c, h=.17):
    x = N(n, .6); v = x.uv(); g = x.n('NewGeometry'); p = x.n('SeparateXYZ'); x.l(g.outputs['Position'], p.inputs[0]); d = x.n('Math', operation='DIVIDE'); x.l(p.outputs[2], d.inputs[0]); d.inputs[1].default_value = h; f = x.n('Math', operation='FRACT'); x.l(d.outputs[0], f.inputs[0])
    e = x.n('MapRange'); x.l(f.outputs[0], e.inputs[0]); [setattr(e.inputs[i + 1], 'default_value', q) for i, q in enumerate((.86, .97, 1, .32))]; x.out(x.mul(x.mul(c, e.outputs[0]), x.noise(x.uv(1, .3), .8, .7, 1.12))); x.bump(f.outputs[0], .02, .8, True)
def materials():
    brick('brickH', (.36, .125, .075), (.19, .062, .045), (.23, .20, .175)); brick('brickD', (.20, .085, .06), (.115, .05, .04), (.13, .115, .10)); brick('brickP', (.40, .37, .32), (.33, .30, .26), (.27, .25, .22), soot=.35)
    brick('brickO', (.33, .17, .10), (.23, .115, .07), (.21, .18, .15)); brick('cmu', (.30, .30, .29), (.25, .25, .25), (.17, .17, .17), .4, .2, gap=.01); clap('clap', (.23, .25, .26))
    brick('walk', (.185, .188, .195), (.145, .148, .155), (.045, .047, .052), 1.13, 1.13, .3, .012, 0, .42, True, 0, .01); brick('tile', (.42, .40, .36), (.16, .17, .17), (.09, .09, .09), .12, .12, .3, .006, 0, .2, True, 0, .002)
    x = N('floor', .22); v = x.uv(flat=True); c = x.n('TexChecker'); c.inputs['Scale'].default_value = 1 / .42; c.inputs['Color1'].default_value = (.60, .55, .45, 1); c.inputs['Color2'].default_value = (.055, .06, .065, 1); x.l(v, c.inputs[0]); x.out(x.mul(c.outputs[0], x.noise(v, 1.7, .8, 1.08)))
    for n, c, r in (('timber', (.030, .066, .068), .34), ('timberL', (.046, .092, .092), .32), ('fascia', (.026, .036, .046), .42), ('stone', (.37, .35, .32), .62), ('kerb', (.33, .335, .34), .34), ('cornice', (.115, .125, .13), .45), ('sash', (.42, .41, .38), .45), ('sashD', (.075, .085, .09), .45),
        ('iron', (.032, .036, .04), .38), ('green', (.028, .062, .05), .3), ('roof', (.075, .078, .085), .8), ('steel', (.27, .28, .29), .4), ('cream', (.64, .52, .33), .7), ('ceil', (.66, .60, .48), .8), ('wains', (.10, .17, .13), .5), ('wood', (.33, .155, .062), .3), ('woodD', (.16, .075, .035), .35), ('board', (.40, .27, .15), .7),
        ('tinR', (.42, .07, .04), .4), ('tinY', (.55, .34, .07), .4), ('tinG', (.10, .23, .13), .4), ('tinB', (.07, .15, .26), .4), ('tinC', (.62, .56, .43), .45), ('tinO', (.60, .20, .035), .4), ('jar', (.30, .34, .30), .15), ('white', (.72, .71, .67), .5), ('ink', (.02, .02, .022), .5), ('leather', (.30, .055, .035), .35),
        ('linen', (.70, .66, .57), .85), ('blind', (.46, .42, .33), .8), ('hyd', (.44, .075, .035), .35), ('mailb', (.035, .085, .20), .32), ('signG', (.018, .15, .085), .4), ('concrete', (.26, .262, .265), .7), ('bark', (.085, .072, .062), .8), ('grass', (.05, .068, .042), .95), ('paint', (.43, .435, .42), .25), ('tyre', (.022, .022, .024), .7),
        ('awn', (.30, .055, .038), .8), ('awnW', (.52, .49, .43), .8), ('tail', (.32, .02, .015), .25), ('shingle', (.10, .105, .12), .8), ('white2', (.27, .28, .29), .7), ('pine', (.017, .027, .025), 1), ('pine2', (.026, .038, .04), 1), ('hill', (.034, .046, .056), 1), ('pole', (.10, .082, .068), .8), ('drum', (.33, .35, .36), .5)): plain(n, c, r, .07 if n in ('cream', 'ceil', 'wains', 'linen', 'paint', 'steel') else .22)
    for n, c, r in (('void', (.010, .011, .013), .9), ('wglass', (.012, .015, .02), .08), ('amberh', (.30, .20, .03), .4)): plain(n, c, r, 0)
    x = N('road', .3); x.p.inputs['Base Color'].default_value = (.03, .032, .04, 1)
    g = bpy.data.materials.new('glass'); g.use_nodes = True; t = g.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputMaterial'); mx = t.nodes.new('ShaderNodeMixShader'); fr = t.nodes.new('ShaderNodeFresnel'); fr.inputs[0].default_value = 1.5
    tr = t.nodes.new('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value = (.93, .96, .96, 1); gl = t.nodes.new('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = .015
    for a, b in ((fr.outputs[0], mx.inputs[0]), (tr.outputs[0], mx.inputs[1]), (gl.outputs[0], mx.inputs[2]), (mx.outputs[0], o.inputs[0])): t.links.new(a, b)
    M['glass'] = g
    for n, c in EMITC.items():
        x = N('e_' + n, .5); x.p.inputs['Base Color'].default_value = (.03, .03, .03, 1); x.p.inputs['Emission Color'].default_value = (*c, 1); x.p.inputs['Emission Strength'].default_value = 0
EMITC = dict(lamps=(1, .62, .30), pend=(1, .74, .44), goose=(1, .74, .44), neon=(1, .10, .018), street=(1, .60, .27), signal=(1, .30, .0), beacon=(1, .03, .015), phone=(.50, .70, 1))

# ------------------------------------------------------------------ geometry kit
F = dict(ox=0, oy=0, oz=0, c=1, s=0); CUR = [None]
def at(ox=0, oy=0, deg=0, oz=0): F.update(ox=ox, oy=oy, oz=oz, c=cos(rad(deg)), s=sin(rad(deg)))
def W(p): return (F['ox'] + p[0] * F['c'] - p[1] * F['s'], F['oy'] + p[0] * F['s'] + p[1] * F['c'], F['oz'] + p[2])
def part(name, imp, c='STATIC', **props):
    if name not in B: B[name] = dict(v=[], f=[], m=[], uv=[], mats=[], imp=imp, col=c, props=props, keep=False)
    CUR[0] = B[name]; return CUR[0]
def add(vs, fs, m, uv=None):
    b = CUR[0]; n = len(b['v']); b['v'] += [W(p) for p in vs]
    if m not in b['mats']: b['mats'].append(m)
    k = b['mats'].index(m)
    for f in fs: b['f'].append(tuple(i + n for i in f)); b['m'].append(k); b['uv'].append(uv)
def quad(ps, m, n=None, uv=None):
    if n:
        a, b, c = (Vector(p) for p in ps[:3])
        if (b - a).cross(c - a).dot(Vector(n)) < 0: ps = [ps[0], *ps[:0:-1]]
    add(ps, [tuple(range(len(ps)))], m, uv)
BF = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
def _cb():
    vs = [(i, j, k, a) for i in (0, 1) for j in (0, 1) for k in (0, 1) for a in range(3)]; ix = {v: n for n, v in enumerate(vs)}; fs = []
    pos = [Vector([(.5 if q else -.5) * (1 if a == ax else .8) for ax, q in enumerate(v)]) for *v, a in vs]
    for a in range(3):
        o = [x for x in range(3) if x != a]
        for q in (0, 1):
            f = []
            for u, w in ((0, 0), (1, 0), (1, 1), (0, 1)): t = [0, 0, 0]; t[a] = q; t[o[0]] = u; t[o[1]] = w; f.append(ix[(*t, a)])
            fs.append(f)
        for u in (0, 1):
            for w in (0, 1):
                f = []
                for q, ax in ((0, o[0]), (1, o[0]), (1, o[1]), (0, o[1])): t = [0, 0, 0]; t[a] = q; t[o[0]] = u; t[o[1]] = w; f.append(ix[(*t, ax)])
                fs.append(f)
    for i in (0, 1):
        for j in (0, 1):
            for k in (0, 1): fs.append([ix[(i, j, k, a)] for a in range(3)])
    out = []
    for f in fs:
        n = (pos[f[1]] - pos[f[0]]).cross(pos[f[2]] - pos[f[0]]); c = sum((pos[i] for i in f), Vector()); out.append(tuple(f) if n.dot(c) > 0 else tuple(f[::-1]))
    return vs, out
CBV, CBF = _cb()
def box(x0, x1, y0, y1, z0, z1, m, b=0):
    lo, hi = (x0, y0, z0), (x1, y1, z1)
    if not b: add([(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)], BF, m); return
    add([tuple((hi[ax] if q else lo[ax]) + (0 if ax == a else (-b if q else b)) for ax, q in enumerate((i, j, k))) for i, j, k, a in CBV], CBF, m)
def basis(a):
    a = Vector(a).normalized(); e = Vector((0, 0, 1)) if abs(a.z) < .9 else Vector((1, 0, 0)); e1 = e.cross(a).normalized() if abs(a.z) < .9 else Vector((1, 0, 0)); e1 = (e1 - a * e1.dot(a)).normalized(); return e1, a.cross(e1), a
def lathe(prof, segs, m, c=(0, 0, 0), axis=(0, 0, 1), mf=None, ph=0):
    e1, e2, a = basis(axis); c = Vector(c); vs, rings, fs = [], [], []
    for r, h in prof:
        if r < 1e-6: rings.append([len(vs)] * segs); vs.append(tuple(c + a * h))
        else: rings.append(list(range(len(vs), len(vs) + segs))); vs += [tuple(c + e1 * (r * cos(2 * pi * (i + ph) / segs)) + e2 * (r * sin(2 * pi * (i + ph) / segs)) + a * h) for i in range(segs)]
    for k in range(len(prof) - 1):
        for i in range(segs):
            j = (i + 1) % segs; f = []
            for q in (rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]):
                if q not in f: f.append(q)
            if len(f) > 2:
                if mf: add([vs[q] for q in f], [tuple(range(len(f)))], mf(k, i))
                else: fs.append(tuple(f))
    if fs: add(vs, fs, m)
def cyl(x, y, z0, z1, r, m, segs=10, r2=None): lathe([(0, z0), (r, z0), (r2 if r2 is not None else r, z1), (0, z1)], segs, m, (x, y, 0))
def tube(pts, r, m, segs=6, caps=True):
    P = [Vector(p) for p in pts]; n = len(P); rs = r if isinstance(r, (list, tuple)) else [r] * n; vs, fs = [], []; e1 = None
    for i in range(n):
        t = (P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized()
        if e1 is None: e1, e2, _ = basis(t)
        else: e1 = (e1 - t * e1.dot(t)).normalized(); e2 = t.cross(e1)
        vs += [tuple(P[i] + e1 * (rs[i] * cos(2 * pi * k / segs)) + e2 * (rs[i] * sin(2 * pi * k / segs))) for k in range(segs)]
    for i in range(n - 1):
        for k in range(segs): j = (k + 1) % segs; fs.append((i * segs + k, i * segs + j, (i + 1) * segs + j, (i + 1) * segs + k))
    if caps: fs += [tuple(range(segs))[::-1], tuple((n - 1) * segs + k for k in range(segs))]
    add(vs, fs, m)
def arc(c, r, a0, a1, n, plane='yz', x=0):
    o = []
    for i in range(n + 1):
        a = rad(a0 + (a1 - a0) * i / n); p, q = c[0] + r * cos(a), c[1] + r * sin(a); o.append((x, p, q) if plane == 'yz' else ((p, x, q) if plane == 'xz' else (p, q, x)))
    return o
def prism(poly, x0, x1, m, b=0, warp=None, caps=True):
    """polygon in (y, z) pulled along x, with an optional rolled edge"""
    n = len(poly); A = sum(poly[i][0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * poly[i][1] for i in range(n)); poly = poly if A > 0 else poly[::-1]
    def ins(d):
        o = []
        for i in range(n):
            p, q, r = Vector(poly[i - 1]), Vector(poly[i]), Vector(poly[(i + 1) % n]); a, c = (q - p).normalized(), (r - q).normalized(); na, nc = Vector((-a.y, a.x)), Vector((-c.y, c.x)); k = na + nc; k = k / max(.35, k.dot(na)) if k.length > 1e-4 else na; o.append(tuple(q + k * d))
        return o
    rings = [(x0, poly), (x1, poly)] if not b else [(x0, ins(b)), (x0 + b * .3, ins(b * .3)), (x0 + b, poly), (x1 - b, poly), (x1 - b * .3, ins(b * .3)), (x1, ins(b))]
    vs = [(x, p[0], p[1]) for x, r in rings for p in r]; fs = []
    for k in range(len(rings) - 1):
        for i in range(n): j = (i + 1) % n; fs.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
    if caps: fs += [tuple(range(n))[::-1], tuple((len(rings) - 1) * n + i for i in range(n))]
    add([warp(v) for v in vs] if warp else vs, fs, m)
def sweep(prof, path, m):
    """profile (out, z) along a plan path, 'out' is to the right of the walking direction, mitred corners"""
    n = len(path); q = len(prof); vs, fs = [], []
    for i in range(n):
        d = [Vector((path[k + 1][0] - path[k][0], path[k + 1][1] - path[k][1])).normalized() for k in (i - 1, i) if 0 <= k < n - 1]; r = [Vector((e.y, -e.x)) for e in d]; k = r[0] if len(r) == 1 else (r[0] + r[1]) / (1 + r[0].dot(r[1])); vs += [(path[i][0] + k.x * o, path[i][1] + k.y * o, z) for o, z in prof]
    for i in range(n - 1):
        for j in range(q - 1): fs.append((i * q + j, (i + 1) * q + j, (i + 1) * q + j + 1, i * q + j + 1))
    add(vs, fs, m)
def wall(x0, x1, z0, z1, y, holes, m, rev=.18, mr=None):
    zs = sorted({z0, z1, *[h[i] for h in holes for i in (2, 3) if z0 < h[i] < z1]})
    for a, b in zip(zs, zs[1:]):
        hs = sorted(h for h in holes if h[2] < b - 1e-6 and h[3] > a + 1e-6); x = x0
        for h in hs + [(x1, x1, 0, 0)]:
            if h[0] > x + 1e-6: quad([(x, y, a), (h[0], y, a), (h[0], y, b), (x, y, b)], m)
            x = max(x, h[1])
    for a, b, c, d in [h[:4] for h in holes]:
        e = y + rev; r = mr or m; quad([(a, y, c), (a, e, c), (a, e, d), (a, y, d)], r, (1, 0, 0)); quad([(b, y, c), (b, e, c), (b, e, d), (b, y, d)], r, (-1, 0, 0)); quad([(a, y, d), (b, y, d), (b, e, d), (a, e, d)], r, (0, 0, -1)); quad([(a, y, c), (b, y, c), (b, e, c), (a, e, c)], r, (0, 0, 1))
CNT = [0]
def pane(x0, x1, y, z0, z1, kind, y1=None):
    keep = CUR[0]; CNT[0] += 1; y1 = y if y1 is None else y1; part(f'glass_{kind}_{CNT[0]}', 0, 'GLASS', pane=kind); quad([(x0, y, z0), (x1, y1, z0), (x1, y1, z1), (x0, y, z1)], 'glass', uv='q'); CUR[0] = keep
def glow(ps, group, ord_=0., n=None):
    keep = CUR[0]; CNT[0] += 1; part(f'emit_{group}_{CNT[0]}', 0, 'EMIT', emit=group, ord=round(ord_, 3)); quad(ps, 'e_' + group, uv='q'); CUR[0] = keep
def emitpart(group, ord_): CNT[0] += 1; return part(f'emit_{group}_{CNT[0]}', 0, 'EMIT', emit=group, ord=round(ord_, 3))
def light(kind, layer, loc, watts, size=.1, to=None, size_y=None, color=(1, 1, 1), spot=None, blend=.5):
    L = bpy.data.lights.new(layer, kind); L.energy = watts; L.color = color
    if kind == 'AREA': L.shape = 'RECTANGLE'; L.size = size; L.size_y = size_y or size
    elif kind == 'SUN': L.angle = size
    else: L.shadow_soft_size = size
    if spot: L.spot_size = rad(spot); L.spot_blend = blend
    o = bpy.data.objects.new('L_' + layer, L); o.location = loc
    if to is not None: o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False; o.visible_glossy = kind == 'POINT' and layer != 'street'; col('L_' + layer).objects.link(o); return o
def text(s, size, x, y, z, m):
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.size = size; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.resolution_u = 2; c.space_character = 1.08; c.offset = size * .018
    o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); add([(x + v.co.x, y, z + v.co.y) for v in me.vertices], [tuple(p.vertices) for p in me.polygons], m); e.to_mesh_clear(); bpy.data.objects.remove(o); bpy.data.curves.remove(c)

# ------------------------------------------------------------------ building parts
def window(x0, x1, z0, z1, m='sash', kind='up', bars=1, curtain=None, sill='stone', lintel='stone', b=.012, rev=.18, blind=0):
    y = rev - .07; w = .06; zm = (z0 + z1) / 2
    if sill: box(x0 - .1, x1 + .1, -.09, rev, z0 - .11, z0 + .005, sill, b)
    if lintel: box(x0 - .14, x1 + .14, -.035, .02, z1, z1 + .23, lintel, b)
    for a, c, d, e in ((x0, x0 + w, z0, z1), (x1 - w, x1, z0, z1), (x0 + w, x1 - w, z1 - w, z1), (x0 + w, x1 - w, z0, z0 + w * 1.2)): box(a, c, y - .02, y + .06, d, e, m, b)
    box(x0 + w, x1 - w, y + .005, y + .05, zm - .025, zm + .025, m, b * .7)
    for i in range(bars): xc = x0 + (x1 - x0) * (i + 1) / (bars + 1); box(xc - .013, xc + .013, y + .012, y + .04, z0 + w, z1 - w, m)
    pane(x0 + .04, x1 - .04, y + .03, z0 + .04, z1 - .04, kind)
    if blind: quad([(x0 + .02, y + .1, z1 - (z1 - z0) * blind), (x1 - .02, y + .1, z1 - (z1 - z0) * blind), (x1 - .02, y + .1, z1), (x0 + .02, y + .1, z1)], 'blind')
    if curtain:
        for sgn, cov in ((1, curtain[0]), (-1, curtain[1])):
            if not cov: continue
            n = 14; top = []; L = (x1 - x0) * cov; e = x0 if sgn > 0 else x1
            for i in range(n + 1):
                t = i / n; top.append((e + sgn * L * t, y + .13 + .028 * sin(t * pi * 7), e + sgn * L * t * (.86 if t > .5 else 1) - sgn * .0, y + .13 + .04 * sin(t * pi * 7 + .3)))
            for i in range(n):
                p, q = top[i], top[i + 1]; quad([(p[2], p[3], z0), (q[2], q[3], z0), (q[0], q[1], z1 - .03), (p[0], p[1], z1 - .03)], 'linen', (0, -1, 0))
def voidbox(x0, x1, z0, z1, d=.75):
    quad([(x0 + .02, d, z0), (x1 - .02, d, z0), (x1 - .02, d, z1), (x0 + .02, d, z1)], 'void'); quad([(x0, 0.2, z1), (x1, .2, z1), (x1, d, z1), (x0, d, z1)], 'void', (0, 0, -1)); quad([(x1 - .02, .2, z0), (x1 - .02, d, z0), (x1 - .02, d, z1), (x1 - .02, .2, z1)], 'void', (-1, 0, 0))
def bell(c, axis, r, h, m, segs=16, inner='white'):
    """enamel lamp shade, mouth at c, opening against axis"""
    lathe([(r, 0), (r * 1.02, h * .05), (r * .97, h * .1), (r * .82, h * .32), (r * .52, h * .6), (r * .26, h * .78), (r * .2, h), (0, h * 1.02)], segs, m, c, axis); lathe([(0, h * .72), (r * .24, h * .72), (r * .5, h * .55), (r * .8, h * .28), (r * .97, h * .02), (r, 0)], segs, inner, c, axis)
def bulb(c, r, group, ord_, segs=10):
    k = CUR[0]; emitpart(group, ord_); lathe([(r * sin(a), -r * cos(a)) for a in (0, pi * .22, pi * .42, pi * .6, pi * .8, pi)], segs, 'e_' + group, c); CUR[0] = k
def pilaster(x0, x1, m='timber', z1=3.4, y=-.06):
    box(x0, x1, y, .2, K, z1, m, .012); box(x0 - .025, x1 + .025, y - .04, .1, K, .78, m, .015); box(x0 - .02, x1 + .02, y - .03, .1, z1 - .2, z1 - .15, m, .008); box(x0 - .035, x1 + .035, y - .05, .1, z1 - .07, z1, m, .012)
    if x1 - x0 > .15: box(x0 + .05, x1 - .05, y - .014, y + .02, .95, z1 - .32, 'timberL', .008)
def bay(a, b, panels, lights, kind='shop', m='timber', base=.71, zt=2.62, top=3.38, pn=None, ye=0):
    """shop window bay: panelled base, sill, big pane, transom lights"""
    box(a, b, .02 + ye, .2 + ye, K, base, m)
    for i in range(panels):
        w = (b - a) / panels; p, q = a + i * w + .07, a + (i + 1) * w - .07; box(p, q, -.012 + ye, .03 + ye, K + .1, base - .06, m, .01); box(p + .06, q - .06, -.03 + ye, 0 + ye, K + .16, base - .12, 'timberL', .018)
    box(a, b, -.03 + ye, .03 + ye, K, K + .07, m, .01); box(a - .01, b + .01, -.085 + ye, .2 + ye, base, base + .055, m, .014)
    z0 = base + .055
    for p, q, c, d in ((a, a + .05, z0, top), (b - .05, b, z0, top), (a + .05, b - .05, z0, z0 + .055), (a + .05, b - .05, top - .06, top), (a + .05, b - .05, zt, zt + .085)): box(p, q, .015 + ye, .115 + ye, c, d, m, .01)
    for i in range(1, lights): x = a + (b - a) * i / lights; box(x - .014, x + .014, .035 + ye, .085 + ye, zt + .08, top - .05, m)
    pane(a + .03, b - .03, .065 + ye, z0 + .03, top - .03, kind)
def gdoor(x0, x1, y, z0, z1, m='timber', kind='shop', kick=.75):
    for a, b, c, d in ((x0, x0 + .11, z0, z1), (x1 - .11, x1, z0, z1), (x0 + .11, x1 - .11, z1 - .12, z1), (x0 + .11, x1 - .11, z0, z0 + .2), (x0 + .11, x1 - .11, z0 + kick, z0 + kick + .1)): box(a, b, y, y + .05, c, d, m, .008)
    box(x0 + .11, x1 - .11, y + .015, y + .04, z0 + .2, z0 + kick, m); box(x0 + .2, x1 - .2, y, y + .02, z0 + .28, z0 + kick - .08, 'timberL', .012); pane(x0 + .09, x1 - .09, y + .025, z0 + kick + .08, z1 - .1, kind)
    tube([(x1 - .055, y, z0 + .95), (x1 - .055, y - .06, z0 + .98), (x1 - .055, y - .06, z0 + 1.25), (x1 - .055, y, z0 + 1.28)], .011, 'steel', 6)

# ------------------------------------------------------------------ the hero shop
WX = [1.15, 3.85, 6.55, 9.25]
def hero():
    X1, Y1 = SHOP['x1'], SHOP['y1']; L = [(0, Y1), (0, 0), (X1, 0)]
    part('shop_front', 1); at()
    pilaster(-.06, .2)
    for a, b in ((3.72, 3.94), (7.3, 7.5), (9.3, 9.5), (11.28, 11.5)): pilaster(a, b)
    bay(.2, 3.72, 4, 6); bay(3.94, 7.3, 4, 6); bay(9.5, 11.28, 2, 3)
    # recessed, glazed entrance
    y = 1.05; quad([(7.5, -.02, K + .012), (9.3, -.02, K + .012), (9.3, y, K + .012), (7.5, y, K + .012)], 'tile', (0, 0, 1)); quad([(7.5, .1, 3.36), (9.3, .1, 3.36), (9.3, y, 3.36), (7.5, y, 3.36)], 'timberL', (0, 0, -1))
    for s, x, x2 in ((1, 7.5, 7.85), (-1, 9.3, 8.95)):
        for t0, t1, z0, z1 in ((0, 1, K, .71), (0, 1, .71, .77), (0, 1, 3.28, 3.38), (0, .07, .77, 3.3), (.93, 1, .77, 3.3)):
            p = [(x + (x2 - x) * t, .12 + (y - .12) * t) for t in (t0, t1)]; quad([(*p[0], z0), (*p[1], z0), (*p[1], z1), (*p[0], z1)], 'timber', (s, -.4, 0))
        p = (x, .12, x2, y) if s > 0 else (x2, y, x, .12); pane(p[0], p[2], p[1], .77, 3.3, 'shop', p[3])
    box(7.83, 7.93, y - .02, y + .1, K, 3.36, 'timber', .01); box(8.87, 8.97, y - .02, y + .1, K, 3.36, 'timber', .01); box(7.93, 8.87, y - .01, y + .09, 2.36, 2.46, 'timber', .01); pane(7.93, 8.87, y + .04, 2.46, 3.36, 'shop'); gdoor(7.94, 8.86, y + .01, K + .02, 2.36)
    # fascia, sign panel, mouldings: one mitred run round the corner
    sweep([(-.2, 3.38), (.05, 3.38), (.05, 3.43), (.12, 3.445), (.17, 3.49), (.255, 3.52), (.255, 3.56), (.30, 3.575), (.30, 4.52), (.335, 4.535), (.35, 4.57), (.41, 4.61), (.43, 4.64), (.43, 4.69), (0, 4.80)], [(0, Y1), (0, 0), (X1 + .08, 0)], 'fascia')
    for a, b, c, d in ((.72, 10.78, 3.625, 3.65), (.72, 10.78, 4.47, 4.495), (.72, .745, 3.65, 4.47), (10.755, 10.78, 3.65, 4.47)): box(a, b, -.322, -.295, c, d, 'timberL', .006)
    # side street: same bays, then brick with the door to the flat upstairs
    part('shop_side', 1); at(0, Y1, -90)
    pilaster(5.28, 5.5); pilaster(2.96, 3.18); bay(5.5, 9.3, 4, 6); bay(3.18, 5.28, 2, 4)
    wall(0, 2.96, K, 3.4, 0, [(.72, 1.72, K, 2.62)], 'brickH', .22); box(.6, 1.84, -.05, .06, 2.62, 2.84, 'stone', .012); box(.62, 1.82, -.22, .22, K, K + .12, 'stone', .015)
    for a, b, c, d in ((.72, .8, K, 2.62), (1.64, 1.72, K, 2.62), (.8, 1.64, 2.2, 2.27), (.8, 1.64, 2.54, 2.62)): box(a, b, .1, .2, c, d, 'timber', .008)
    box(.8, 1.64, .15, .2, K + .12, 2.2, 'timber'); quad([(.8, .2, 2.27), (1.64, .2, 2.27), (1.64, .2, 2.54), (.8, .2, 2.54)], 'wglass')
    for z0, z1 in ((.42, 1.02), (1.16, 2.06)):
        for a, b in ((.88, 1.18), (1.26, 1.56)): box(a, b, .125, .16, z0, z1, 'timberL', .016)
    box(.85, .9, .1, .15, 1.06, 1.11, 'steel', .012); box(2.0, 2.1, -.03, 0, 1.3, 1.5, 'steel', .01)
    # upper floor
    def upper(U, wins, name, w):
        part(name, 1); z0, z1 = 5.55, 7.6
        wall(0, U, 4.72, 8.2, 0, [(x, x + w, z0, z1) for x in wins], 'brickH', .2)
        box(0, U, -.03, .01, 4.98, 5.06, 'stone', .01)
    at(); upper(X1, WX, 'brick_front', 1.1); part('win_front', 1)
    cur = [(.42, .36), (.40, .30), (.34, .40), (.46, .46)]
    for i, x in enumerate(WX): window(x, x + 1.1, 5.55, 7.6, curtain=cur[i], rev=.2, blind=(.0, 0, .28, .4)[i])
    voidbox(.75, X1, 4.8, 8.1); x = WX[1]; glow([(x + .03, .42, 5.58), (x + 1.07, .42, 5.58), (x + 1.07, .42, 7.58), (x + .03, .42, 7.58)], 'phone')
    # window air conditioner on brackets
    x = WX[2] + .2; box(x, x + .7, -.36, .12, 5.6, 6.02, 'steel', .02); box(x - .14, x, .1, .13, 5.6, 6.02, 'sash'); box(x + .7, x + .84, .1, .13, 5.6, 6.02, 'sash')
    for i in range(7): z = 5.655 + i * .047; box(x + .05, x + .46, -.378, -.35, z, z + .02, 'sashD')
    box(x + .5, x + .65, -.372, -.35, 5.66, 5.95, 'sashD', .008)
    for q in (x + .1, x + .6): tube([(q, -.32, 5.6), (q, 0, 5.28)], .013, 'iron', 4)
    at(0, Y1, -90); SW = [1.2, 4.2, 7.2]; upper(Y1, SW, 'brick_side', 1.0); part('win_side', 1)
    for i, x in enumerate(SW): window(x, x + 1.0, 5.55, 7.6, curtain=((.44, .44), (.3, .42), (.36, .3))[i], rev=.2, blind=(.5, 0, 0)[i])
    voidbox(0, Y1 - .75, 4.8, 8.1)
    # drainpipe with hopper head and clamps on the side wall
    x = 2.62; part('pipe', .8); box(x - .13, x + .13, -.24, 0, 7.92, 8.16, 'iron', .03); tube([(x, -.11, 7.95), (x, -.11, 4.95), (x, -.2, 4.86), (x, -.5, 4.74), (x, -.5, 3.5), (x, -.42, 3.36), (x, -.14, 3.24), (x, -.12, 3.1), (x, -.12, .42), (x, -.2, .28)], .05, 'iron', 8)
    for z in (7.3, 6.1, 5.2, 2.6, 1.2): box(x - .075, x + .075, -.17, 0, z, z + .05, 'iron', .01)
    # cornice, brackets, parapet
    part('cornice', .9); at(); sweep([(0, 8.12), (.05, 8.12), (.05, 8.17), (.09, 8.2), (.09, 8.46), (.15, 8.49), (.18, 8.55), (.43, 8.57), (.43, 8.67), (.47, 8.69), (.53, 8.77), (.55, 8.83), (.55, 8.87), (.02, 8.95)], L, 'cornice'); sweep([(0, 8.9), (0, 9.2), (.05, 9.2), (.05, 9.29), (-.3, 9.29), (-.3, 8.8)], L, 'brickH')
    con = [(0, 8.2), (-.13, 8.2), (-.17, 8.25), (-.17, 8.33), (-.24, 8.38), (-.36, 8.44), (-.39, 8.5), (-.39, 8.575), (0, 8.575)]
    for k in range(16): x = .16 + k * (X1 - .36) / 15; prism(con, x - .055, x + .075, 'cornice', .008)
    at(0, Y1, -90)
    for k in range(13): x = .2 + k * (Y1 - .4) / 12; prism(con, x - .06, x + .06, 'cornice', .008)
    # roof clutter
    part('roof', .3); at(); quad([(.3, .3, 8.85), (X1, .3, 8.85), (X1, Y1, 8.85), (.3, Y1, 8.85)], 'roof'); box(4.1, 5.0, 5.6, 6.4, 8.85, 10.5, 'brickD', .02); box(4.02, 5.08, 5.52, 6.48, 10.5, 10.64, 'stone', .02)
    for x in (4.35, 4.75): cyl(x, 6, 10.6, 11.0, .12, 'pole', 10, .1)
    for a in (0, 1, 2, 3): t = pi / 4 + a * pi / 2; tube([(8.1 + .6 * cos(t), 3.6 + .6 * sin(t), 8.85), (8.1 + .5 * cos(t), 3.6 + .5 * sin(t), 9.9)], .05, 'iron', 5)
    lathe([(0, 9.9), (.7, 9.9), (.72, 9.95), (.72, 10.4), (.735, 10.42), (.72, 10.45), (.72, 11.05), (.78, 11.07), (.0, 11.45)], 18, 'pole', (8.1, 3.6, 0)); lathe([(.2, 8.85), (.2, 9.5), (.32, 9.55), (.32, 9.7), (.1, 9.86), (0, 9.88)], 12, 'steel', (3.1, 2.6, 0)); box(1.3, 2.2, 5, 6.1, 8.85, 9.6, 'steel', .03)
    tube([(1.7, 1.5, 8.8), (1.7, 1.5, 11.9)], .018, 'iron', 5); tube([(1.0, 1.75, 11.6), (2.5, 1.2, 11.6)], .012, 'iron', 4); tube([(1.7, 1.5, 11.5), (2.7, 2.2, 8.9)], .005, 'iron', 3)
    for i in range(7): t = i / 6; w = .45 - .25 * t; x, y = 1.05 + 1.4 * t, 1.73 - .5 * t; tube([(x - w * .36, y - w, 11.6), (x + w * .36, y + w, 11.6)], .008, 'iron', 4)
    gooses()
def gooses():
    at()
    for i, x in enumerate((2.2, 4.6, 7.0, 9.4)):
        part('goose', 1); lathe([(.075, 0), (.075, .02), (.03, .035), (0, .036)], 12, 'green', (x, -.05, 4.98), (0, -1, 0)); tube([(x, -.05, 4.98), (x, -.24, 5.0)] + arc((-.62, 5.0), .38, 10, 172, 9, x=x), .016, 'green', 7)
        c = (x, -.93, 4.80); a = Vector((0, -.36, .93)); bell(c, a, .2, .24, 'green', 18); cc = Vector(c) + a.normalized() * .035; bulb(tuple(cc), .055, 'goose', i / 3)
        light('SPOT', 'sign', (x, -.905, 4.775), 62, .05, (x, -.24, 3.72), color=(1, .74, .46), spot=148, blend=.7)
def interior():
    at(); part('room', .7); x0, x1, y1, zc = .16, 11.3, 6.3, 3.36; yb = y1
    quad([(x0, .16, K + .015), (x1, .16, K + .015), (x1, yb, K + .015), (x0, yb, K + .015)], 'floor', (0, 0, 1)); quad([(x0, .16, zc), (x1, .16, zc), (x1, yb, zc), (x0, yb, zc)], 'ceil', (0, 0, -1))
    quad([(x0, yb, 1.1), (x1, yb, 1.1), (x1, yb, zc), (x0, yb, zc)], 'cream', (0, -1, 0)); quad([(x0, yb, K), (x1, yb, K), (x1, yb, 1.1), (x0, yb, 1.1)], 'wains', (0, -1, 0)); quad([(x1, .16, 1.1), (x1, yb, 1.1), (x1, yb, zc), (x1, .16, zc)], 'cream', (-1, 0, 0)); quad([(x1, .16, K), (x1, yb, K), (x1, yb, 1.1), (x1, .16, 1.1)], 'wains', (-1, 0, 0))
    box(x0, x1, yb - .05, yb, 1.08, 1.15, 'woodD', .01); box(x1 - .05, x1, .2, yb, 1.08, 1.15, 'woodD', .01); box(x0, x1, yb - .1, yb, 3.2, zc, 'cream', .03)
    for x in (3.83, 7.4): box(x - .11, x + .11, .2, yb, 3.18, zc, 'ceil', .02)
    # shelving: three bays of tins and jars on the back wall
    part('shelves', .7); box(.17, .66, 5.72, 6.28, K, 2.93, 'wains', .012); box(.22, .61, 5.695, 5.73, .4, 1.5, 'wains', .012); box(.22, .61, 5.695, 5.73, 1.6, 2.8, 'wains', .012)
    for x in (.7, 2.85, 5.0, 7.15): box(x - .03, x + .03, 5.88, 6.28, 1.0, 2.84, 'woodD', .008)
    box(.6, 7.25, 5.84, 6.28, 2.84, 2.93, 'woodD', .015); box(.62, 7.23, 5.62, 6.28, K, .96, 'wood'); box(.58, 7.27, 5.56, 6.28, .96, 1.02, 'woodD', .012)
    for i in range(9): x = .7 + i * .72; box(x + .04, x + .66, 5.6, 5.63, .3, .88, 'woodD', .012)
    for z in (1.42, 1.82, 2.22, 2.6)[:3]: box(.7, 7.15, 5.92, 6.28, z, z + .03, 'wood', .006)
    pal = ['tinR', 'tinY', 'tinG', 'tinB', 'tinC', 'tinO', 'tinC', 'jar', 'jar']
    for z in (1.02, 1.45, 1.85, 2.25):
        x = .8
        while x < 7.05:
            if min(abs(x - q) for q in (2.85, 5.0, 7.15)) < .13: x += .14; continue
            k = R.choice(pal); r = R.uniform(.05, .085); h = R.uniform(.14, .31); y = 6.06 + R.uniform(-.03, .03); rep = R.choice((1, 1, 2, 3))
            for _ in range(rep):
                if min(abs(x - q) for q in (2.85, 5.0, 7.15)) < .12 or x > 7.05: break
                if k == 'jar': lathe([(r, z), (r, z + h * .7), (r * .75, z + h * .8), (r * .8, z + h * .82), (r * .8, z + h * .95), (0, z + h * .95)], 9, 'jar', (x, y, 0))
                elif R.random() < .2: box(x - r, x + r, y - .06, y + .08, z, z + h, k, .006)
                else: lathe([(r, z), (r, z + h * .3), (r * 1.005, z + h * .3), (r * 1.005, z + h * .72), (r, z + h * .72), (r, z + h), (r * .9, z + h), (0, z + h * .985)], 9, k, (x, y, 0), mf=lambda a, b, k=k: 'tinC' if a == 2 and k != 'tinC' else k)
                x += r * 2 + .02
            x += R.choice((.02, .05, .16))
    # peg board with hanging tools
    part('tools', .7); box(7.75, 11.0, 6.2, 6.28, 1.3, 2.75, 'board', .01); y = 6.17
    for a, b, c, d in ((7.72, 11.03, 2.73, 2.78), (7.72, 11.03, 1.27, 1.32), (7.72, 7.77, 1.3, 2.75), (10.98, 11.03, 1.3, 2.75)): box(a, b, 6.17, 6.28, c, d, 'woodD', .008)
    for x, h in ((8.0, .36), (8.26, .42), (8.52, .34)): box(x - .014, x + .014, y - .01, y + .015, 2.55 - h, 2.55, 'wood', .004); box(x - .075, x + .06, y - .02, y + .025, 2.53, 2.585, 'iron', .008)
    for x, z in ((9.0, 2.42), (9.0, 2.06)): quad([(x, y, z), (x + .62, y, z + .07), (x + .62, y, z + .11), (x, y, z + .17)], 'steel', (0, -1, 0)); box(x - .15, x, y - .015, y + .015, z, z + .17, 'wood', .02)
    for i in range(6): x = 9.95 + i * .15; h = .42 - i * .045; box(x - .012, x + .012, y - .008, y + .008, 2.56 - h, 2.56, 'steel'); lathe([(.035, -.01), (.035, .01), (0, .01)], 8, 'steel', (x, y, 2.56), (0, -1, 0)); lathe([(.028, -.01), (.028, .01), (0, .01)], 8, 'steel', (x, y, 2.56 - h), (0, -1, 0))
    for x, k in ((8.05, 'tinO'), (8.5, 'iron'), (10.2, 'tinY'), (10.6, 'iron')): tube(arc((x, 1.73), .13, 0, 340, 12, 'xz', y), .022, k, 5)
    for x in (9.05, 9.3, 9.55): box(x - .03, x + .03, y - .03, y + .02, 1.45, 1.6, 'tinR', .012); box(x - .008, x + .008, y - .01, y + .01, 1.6, 1.85, 'steel')
    for x, k in ((7.95, 0), (8.35, 1), (8.75, 0)): tube([(x + 2.1, 6.0, K), (x + 2.13, 6.14, 1.25)], .016, 'wood', 5); box(x + 2.0, x + 2.2, 5.93, 5.98, K, K + (.3 if k else .1), 'steel', .01)
    # right-hand corner: framed prints, long tools in a barrel, a rubber plant
    part('corner_r', .7)
    for y0, y3, z0, z1, k in ((1.5, 2.15, 1.75, 2.6, 'tinG'), (2.45, 3.3, 1.8, 2.45, 'tinB'), (3.6, 4.1, 1.75, 2.5, 'tinO')): box(11.25, 11.3, y0, y3, z0, z1, 'woodD', .01); quad([(11.246, y0 + .05, z0 + .05), (11.246, y3 - .05, z0 + .05), (11.246, y3 - .05, z1 - .05), (11.246, y0 + .05, z1 - .05)], 'tinC', (-1, 0, 0)); quad([(11.243, y0 + .13, z0 + .16), (11.243, y3 - .13, z0 + .16), (11.243, y3 - .13, z1 - .3), (11.243, y0 + .13, z1 - .13)], k, (-1, 0, 0))
    lathe([(.2, K), (.25, K + .2), (.255, K + .4), (.21, K + .66), (.19, K + .66), (.19, K + .5), (0, K + .5)], 14, 'wood', (10.75, 1.5, 0))
    for k in range(6): a = k * 1.05; x, y = 10.75 + .1 * cos(a), 1.5 + .1 * sin(a); x2, y2 = 10.75 + .2 * cos(a), 1.5 + .2 * sin(a); tube([(x, y, K + .5), (x2, y2, 1.7 + .08 * k)], .015, 'wood', 5); box(x2 - .1, x2 + .1, y2 - .015, y2 + .015, 1.68 + .08 * k, 1.72 + .08 * k + .16 * (k % 2), 'steel', .008)
    lathe([(.14, .0), (.18, .3), (.16, .3), (0, .27)], 12, 'tinR', (9.85, .55, K)); q = random.Random(4)
    for k in range(16):
        a = k * 2.4; h = .45 + k * .055; l = .34 - k * .009; b = (9.85 + .02 * cos(a), .55 + .02 * sin(a), K + h); t = (b[0] + l * cos(a), b[1] + l * sin(a) * .7, b[2] + .12); n = (-sin(a) * .07, cos(a) * .07); mid = [(u + v) / 2 for u, v in zip(b, t)]; mid[2] += .07
        for up in (1, -1): quad([b, (mid[0] + n[0], mid[1] + n[1], mid[2]), t, (mid[0] - n[0], mid[1] - n[1], mid[2])], 'signG', (0, 0, up))
    tube([(9.85, .55, K + .25), (9.85, .55, K + 1.3)], .012, 'bark', 5)
    # clock, 9:47
    part('clock', .9); r = .19
    c = (8.75, 6.16, 2.95); lathe([(r + .03, 0), (r + .03, .05), (r, .06), (r, .035), (0, .035)], 24, 'white', c, (0, -1, 0), mf=lambda k, i: 'woodD' if k < 3 else 'white')
    def hand(ang, ln, w, y): a = rad(ang); d = (sin(a), cos(a)); n = (d[1], -d[0]); quad([(c[0] + d[0] * u * ln + n[0] * w * v, y, c[2] + d[1] * u * ln + n[1] * w * v) for u, v in ((-.18, -1), (-.18, 1), (1, .5), (1, -.5))], 'ink', (0, -1, 0))
    for i in range(12): a = rad(i * 30); s = .16; quad([(c[0] + sin(a) * q + cos(a) * w, 6.12, c[2] + cos(a) * q - sin(a) * w) for q, w in ((s, -.006), (s, .006), (s + .024, .006), (s + .024, -.006))], 'ink', (0, -1, 0))
    hand(293.5, .1, .009, 6.117); hand(282, .15, .006, 6.114)
    # the counter
    part('counter', .7); a, b, y0, y2 = 2.0, 9.4, 3.25, 3.95; box(a + .35, b, y0 + .06, y2 - .06, K + .1, 1.1, 'wood'); box(a + .35, b, y0 + .12, y2, K, K + .1, 'ink'); ym = (y0 + y2) / 2
    lathe([(.3, K + .1), (.3, 1.1)], 20, 'wood', (a + .35, ym, 0)); lathe([(.34, 1.1), (.365, 1.115), (.365, 1.15), (.34, 1.165), (0, 1.165)], 24, 'tinC', (a + .35, ym, 0)); box(a + .35, b + .04, ym - .365, ym + .365, 1.1, 1.165, 'tinC', .015)
    for i in range(9): x = a + .42 + i * .78; box(x, x + .7, y0 + .03, y0 + .07, K + .18, 1.02, 'woodD', .012); box(x + .07, x + .63, y0 + .012, y0 + .04, K + .26, .94, 'wood', .018)
    tube([(a + .3, y0 - .12, .42), (b, y0 - .12, .42)], .02, 'tinY', 7)
    for i in range(7):
        x = 2.55 + i * .98; at(x, 2.72); lathe([(.19, K), (.19, K + .02), (.05, K + .06), (.03, K + .1), (.03, .82), (.07, .85)], 12, 'steel'); lathe([(.15, .85), (.185, .87), (.19, .91), (.165, .945), (0, .955)], 14, 'leather')
    at()
    for x in (3.0, 3.42): lathe([(.15, 1.165), (.15, 1.2), (.13, 1.22), (.13, 1.6), (.14, 1.62), (.1, 1.7), (.02, 1.73), (0, 1.76)], 14, 'steel', (x, 3.72, 0)); box(x - .015, x + .015, 3.52, 3.6, 1.28, 1.32, 'ink')
    prism([(3.4, 1.165), (3.85, 1.165), (3.85, 1.62), (3.72, 1.62), (3.5, 1.38), (3.4, 1.34)], 6.9, 7.35, 'woodD', .02); box(6.93, 7.32, 3.7, 3.84, 1.6, 1.76, 'tinY', .02); quad([(6.95, 3.489, 1.39), (7.3, 3.489, 1.39), (7.3, 3.68, 1.6), (6.95, 3.68, 1.6)], 'tinC', (0, -1, .8))
    for x, y in ((4.4, 3.45), (5.55, 3.42), (8.3, 3.5)): lathe([(.035, 1.165), (.045, 1.25), (.04, 1.25), (.0, 1.2)], 10, 'white', (x, y, 0))
    for x in (5.1, 8.6): lathe([(.07, 1.165), (.08, 1.3), (.075, 1.36), (.05, 1.4), (0, 1.41)], 10, 'jar', (x, 3.6, 0))
    # low window displays, kept under the eye line
    part('display', .7)
    for a, b in ((.35, 3.6), (4.05, 7.2)): box(a, b, .24, .72, K, .74, 'woodD', .01)
    for x, k, h in ((.7, 'tinO', .2), (.93, 'tinO', .2), (.81, 'tinO', .4), (2.6, 'tinG', .22), (2.86, 'tinG', .22), (4.4, 'tinC', .2), (4.62, 'tinC', .2), (6.75, 'tinR', .24)): lathe([(.1, h - .19 + .72), (.1, h + .72), (.09, h + .725), (0, h + .72)], 12, k, (x, .48, 0))
    box(1.45, 2.05, .36, .62, .74, .98, 'board', .012); box(1.5, 2.0, .335, .37, .82, .92, 'tinR', .01); box(5.3, 5.95, .35, .62, .74, .94, 'tinR', .02); tube([(5.45, .48, .94), (5.45, .48, 1.0), (5.8, .48, 1.0), (5.8, .48, .94)], .012, 'steel', 5)
    # pendants
    for i, x in enumerate((2.35, 4.55, 6.75, 8.95)):
        part('pend', .7); tube([(x, 3.45, zc), (x, 3.45, 2.62)], .008, 'ink', 4); bell((x, 3.45, 2.38), (0, 0, 1), .23, .26, 'green', 18); bulb((x, 3.45, 2.42), .07, 'pend', i / 3); light('POINT', 'shop', (x, 3.45, 2.36), 88, .07, color=(1, .72, .42))
    light('AREA', 'shop', (5.7, 3.2, 3.14), 105, 9.6, (5.7, 3.2, 0), 4.6, (1, .76, .47)); light('AREA', 'shop', (4, 4.6, 2.9), 46, 6.6, (4, 6.2, 1.7), .3, (1, .74, .44)); light('AREA', 'shop', (9.4, 4.6, 2.9), 24, 2.8, (9.4, 6.2, 2.0), .3, (1, .74, .44))
    # what the wide panes throw on the pavement and the road
    for a, b in ((.3, 3.6), (4.0, 7.2), (7.6, 11.1)): light('AREA', 'shop', ((a + b) / 2, -.12, 2.1), 38, b - a, ((a + b) / 2, -2.6, 0), 1.5, (1, .70, .39))
    for a, b in ((.3, 3.9), (4.3, 6.2)): o = light('AREA', 'shop', (-.12, (a + b) / 2, 2.1), 28, 1.5, (-2.6, (a + b) / 2, 0), b - a, (1, .70, .39))
def neon():
    at(); x0, z0, h, w, y = 5.0, 2.06, .27, .19, .19; st = .27
    def T(pts, o): emitpart('neon', o); tube([(x0 + p[0], y, z0 + p[1]) for p in pts], .0125, 'e_neon', 6)
    T([(w / 2 + w / 2 * sin(rad(a)), h / 2 + h / 2 * cos(rad(a))) for a in range(0, 361, 24)], .1)
    x = st; T([(x, 0), (x, h), (x + w * .55, h), (x + w * .86, h * .93), (x + w, h * .75), (x + w * .86, h * .56), (x + w * .55, h * .49), (x + .012, h * .49)], .3)
    x = 2 * st; T([(x + w * .92, h), (x, h), (x, .0), (x + w * .92, 0)], .5); T([(x, h * .51), (x + w * .75, h * .51)], .5); x = 3 * st; [T(q, .7) for q in ([(x, 0), (x, h)], [(x, h), (x + w, 0)], [(x + w, 0), (x + w, h)])]
    a, b, c, d, r = -.13, 3 * st + w + .13, -.13, h + .13, .09; P = []
    for cx, cz, s in ((b - r, d - r, 90), (b - r, c + r, 0), (a + r, c + r, -90), (a + r, d - r, -180)): P += [(cx + r * cos(rad(s - 90 * k / 4)), cz + r * sin(rad(s - 90 * k / 4))) for k in range(5)]
    T(P + [P[0]], .95); part('neon_mount', .7); quad([(x0 + (q[0] - 1.5 * st) * 1.05 + 1.5 * st, y + .03, z0 + (q[1] - h / 2) * 1.09 + h / 2) for q in P], 'ink', (0, -1, 0)); box(x0 - .1, x0 + 1.1, y + .04, y + .055, z0 + .02, z0 + .05, 'ink'); box(x0 - .1, x0 + 1.1, y + .04, y + .055, z0 + h - .05, z0 + h - .02, 'ink')
    for x in (x0 - .05, x0 + 1.05): tube([(x, y + .05, z0 + h), (x, y + .05, 3.3)], .004, 'ink', 3)
    light('AREA', 'sign', (x0 + .5, -.03, z0 + .13), 7, 1.1, (x0 + .5, -2, z0 - .1), .45, (1, .2, .05)); light('AREA', 'sign', (5.75, -.42, 4.06), 58, 8.9, (5.75, -3.2, 2.6), .7, (1, .78, .52)); light('AREA', 'sign', (5.75, -1.0, 4.7), 26, 9.6, (5.75, 0, 6.3), .25, (1, .72, .44))

# ------------------------------------------------------------------ neighbours
def shopfront(x0, x1, m, ord_, door=None, panels=3, lights=4, watts=60, goods=True, top=2.95):
    """dark shop: real reveal, glazed bays, a room with depth and a warm card for the street layer"""
    d = door or (0, 0); segs = [(x0, d[0]), (d[1], x1)] if door else [(x0, x1)]
    for a, b in segs:
        if b - a > .4: bay(a, b, max(1, int((b - a) / 1.1)), max(2, int((b - a) / .7)), 'neigh', m, .62, 2.3, top, ye=.16)
    if door: gdoor(d[0] + .06, d[1] - .06, .75, K, 2.3, m, 'neigh'); box(d[0], d[1], .74, .82, 2.3, 2.4, m, .01); pane(d[0], d[1], .78, 2.4, top, 'neigh'); quad([(d[0], .3, K), (d[0], .8, K), (d[0], .8, top), (d[0], .3, top)], m, (1, 0, 0)); quad([(d[1], .3, K), (d[1], .8, K), (d[1], .8, top), (d[1], .3, top)], m, (-1, 0, 0)); quad([(d[0], 0, K + .01), (d[1], 0, K + .01), (d[1], .8, K + .01), (d[0], .8, K + .01)], 'tile', (0, 0, 1))
    D = 2.1; quad([(x0, .3, K + .01), (x1, .3, K + .01), (x1, D, K + .01), (x0, D, K + .01)], 'woodD', (0, 0, 1)); quad([(x0, .3, top), (x1, .3, top), (x1, D, top), (x0, D, top)], 'void', (0, 0, -1))
    glow([(x0, D, K), (x1, D, K), (x1, D, top), (x0, D, top)], 'street', ord_); glow([(x1 - .01, D, K), (x1 - .01, .34, K), (x1 - .01, .34, top), (x1 - .01, D, top)], 'street', ord_)
    if goods:
        for z in (.95, 1.5, 2.05):  # shelves seen against the light
            box(x0 + .1, x1 - .1, D - .4, D - .05, z, z + .035, 'void'); x = x0 + .2
            while x < x1 - .4:
                w = R.uniform(.06, .3); h = R.uniform(.12, .42); box(x, x + w, D - .3, D - .12, z + .035, z + .035 + h, R.choice(('void', 'woodD', 'tinB', 'tinG', 'sashD'))); x += w + R.choice((.02, .04, .12, .4))
        for x in np.arange(x0 + .1, x1, 1.6): box(x, x + .05, D - .4, D - .03, K, 2.5, 'void')
        x = x0 + .3
        while x < x1 - .5:
            w = R.uniform(.9, 1.7); h = R.uniform(.82, 1.05)
            if not door or x + w < d[0] - .1 or x > d[1] + .1: box(x, min(x + w, x1 - .1), .75, 1.1, K, h, R.choice(('woodD', 'timber', 'sashD')), .02); lathe([(.09, h), (.12, h + .2), (.05, h + .32), (0, h + .33)], 8, R.choice(('tinC', 'tinR', 'tinG')), (x + w * .5, .92, 0))
            x += w + R.uniform(.25, .8)
    light('AREA', 'street', (F['ox'] + (x0 + x1) / 2, F['oy'] - .1, 1.75), watts, x1 - x0 - .3, (F['ox'] + (x0 + x1) / 2, F['oy'] - 3, 1.0), 1.9, (1, .64, .33))
def shell(W_, H, m, holes, side=None, z0=K, cap='stone', depth=10, rev=.2, roofy=True):
    wall(0, W_, z0, H, 0, holes, m, rev); r = H - .45
    if side is not None: quad([(0, 0, side), (0, depth, side), (0, depth, H), (0, 0, H)], m, (-1, 0, 0))
    if roofy: quad([(0, .25, r), (W_, .25, r), (W_, depth, r), (0, depth, r)], 'roof', (0, 0, 1)); quad([(W_ - .25, .2, r), (W_ - .25, depth, r), (W_ - .25, depth, H), (W_ - .25, .2, H)], m, (-1, 0, 0)); box(W_ - .3, W_ + .02, 0, depth, H, H + .07, cap); quad([(0, depth - .2, r), (W_, depth - .2, r), (W_, depth - .2, H), (0, depth - .2, H)], m, (0, -1, 0))
    if cap: box(-.02, W_ + .02, -.06, .3, H, H + .1, cap, .02)
def litwin(x0, x1, z0, z1, o): glow([(x0, .5, z0), (x1, .5, z0), (x1, .5, z1), (x0, .5, z1)], 'street', o)
def cornice(W_, z, s=1., m='cornice', br=0):
    sweep([(0, z), (.05 * s, z), (.07 * s, z + .1 * s), (.1 * s, z + .3 * s), (.34 * s, z + .36 * s), (.34 * s, z + .46 * s), (.42 * s, z + .56 * s), (.42 * s, z + .62 * s), (0, z + .68 * s)], [(0, 0), (W_, 0)], m)
    for k in range(br): x = .2 + k * (W_ - .4) / (br - 1); prism([(0, z + .02), (-.1 * s, z + .04), (-.14 * s, z + .14 * s), (-.3 * s, z + .26 * s), (-.3 * s, z + .36 * s), (0, z + .36 * s)], x - .06, x + .06, m)
def neighbours():
    # n1: painted brick, striped awning
    at(11.5); part('n1', .5); W_ = 7.5; ws = [(x, x + 1.0, 4.45, 6.1) for x in (.8, 3.25, 5.7)]; shell(W_, 7.2, 'brickP', [(.35, 7.15, K, 3.0)] + ws, None); shopfront(.35, 7.15, 'sashD', .1, (4.9, 5.9), watts=120); voidbox(0, W_, 3.4, 6.7); cornice(W_, 6.5, .8, 'sashD')
    for i, w in enumerate(ws): window(*w, m='sashD', kind='neigh', b=0, blind=(.55, .3, .8)[i]); i == 1 and litwin(*w, .14)
    n = 17
    for i in range(n):
        a, b = .15 + i * 7.2 / n, .15 + (i + 1) * 7.2 / n; m = 'awnW' if i % 2 else 'awn'; quad([(a, -1.35, 2.75), (b, -1.35, 2.75), (b, -.02, 3.45), (a, -.02, 3.45)], m, (0, -1, 1)); q = (a + b) / 2; quad([(a, -1.35, 2.75), (a, -1.35, 2.55), (a + (b - a) * .25, -1.35, 2.49), (q, -1.35, 2.47), (a + (b - a) * .75, -1.35, 2.49), (b, -1.35, 2.55), (b, -1.35, 2.75)], m, (0, -1, 0)); quad([(a, -1.34, 2.74), (b, -1.34, 2.74), (b, -.02, 3.43), (a, -.02, 3.43)], 'awnW', (0, 1, -1))
    quad([(.15, -1.35, 2.75), (.15, -1.35, 2.55), (.15, -.02, 2.75), (.15, -.02, 3.45)], 'awn', (-1, 0, 0)); tube([(.15, -1.35, 2.74), (7.35, -1.35, 2.74)], .02, 'steel', 5)
    # n2: three storeys and a fire escape
    at(19); part('n2', .45); W_ = 9.5; ws = [(x, x + 1.05, z, z + 1.75) for z in (4.3, 7.0) for x in (.75, 3.0, 5.4, 7.7)]; shell(W_, 9.6, 'brickD', [(.3, 9.2, K, 3.05)] + ws, 6.8); shopfront(.3, 9.2, 'timber', .25, (.9, 1.9), watts=130); voidbox(0, W_, 3.5, 9.0); cornice(W_, 8.95, .95, 'cornice', 11); box(0, W_, -.14, .02, 3.12, 3.62, 'fascia', .03); box(-.02, W_, -.22, .02, 3.62, 3.7, 'fascia', .015)
    for i, w in enumerate(ws): window(*w, m='sash', kind='neigh', b=0, blind=(.3, .6, 0, .45, .9, .2, .5, .35)[i]); i in (3, 5) and litwin(*w, .2 + i * .03)
    part('escape', .45)
    for z in (3.95, 6.65):
        for k in range(8): y = -1.15 + k * .15; box(2.6, 7.0, y, y + .05, z, z + .03, 'iron')
        box(2.58, 7.02, -1.2, -1.15, z - .06, z + .06, 'iron'); box(2.56, 2.6, -1.2, 0, z - .06, z + .06, 'iron'); box(7, 7.04, -1.2, 0, z - .06, z + .06, 'iron')
        for h in (.5, .95): box(2.57, 7.03, -1.19, -1.16, z + h, z + h + .03, 'iron'); box(2.56, 2.59, -1.19, 0, z + h, z + h + .03, 'iron')
        for k in range(23): x = 2.58 + k * .2; box(x, x + .014, -1.182, -1.168, z, z + .95, 'iron')
        for k in range(5): y = -1.18 + k * .23; box(2.57, 2.584, y, y + .014, z, z + .95, 'iron')
        for x in (2.7, 6.9): tube([(x, -1.1, z), (x, 0, z - .75)], .02, 'iron', 4)
    for y in (-.95, -.4): tube([(3.3, y, 3.98), (6.2, y, 6.65)], .03, 'iron', 4)
    for k in range(11): t = (k + .5) / 11; box(3.3 + 2.9 * t - .1, 3.3 + 2.9 * t + .1, -.95, -.4, 3.98 + 2.67 * t, 4.0 + 2.67 * t, 'iron')
    for x in (6.45, 6.85): tube([(x, -1.02, 2.35), (x, -1.02, 4.9)], .015, 'iron', 4)
    for k in range(9): tube([(6.45, -1.02, 2.45 + k * .28), (6.85, -1.02, 2.45 + k * .28)], .01, 'iron', 3)
    # n3: one-storey workshop, roll-up door not quite shut
    at(28.5); part('n3', .45); W_ = 7.5; H = 6.0; hs = [(.9, 5.0, 0.02, 3.7), (5.6, 6.9, 1.2, 2.5)]; wall(0, W_, 0.02, 4.9, 0, hs, 'cmu', .3)
    for a, b, z0, z1 in ((0, 7.5, 4.9, 5.2), (1.2, 6.3, 5.2, 5.6), (2.4, 5.1, 5.6, 6.0)): quad([(a, 0, z0), (b, 0, z0), (b, 0, z1), (a, 0, z1)], 'cmu')
    for a, b, z in ((0, 1.2, 5.2), (6.3, 7.5, 5.2), (1.2, 2.4, 5.6), (5.1, 6.3, 5.6), (2.4, 5.1, 6.0)): box(a - .04, b + .04, -.05, .28, z, z + .09, 'stone', .015)
    quad([(0, .25, 4.7), (W_, .25, 4.7), (W_, 10, 4.7), (0, 10, 4.7)], 'roof', (0, 0, 1)); box(.72, 5.18, -.05, .08, 3.7, 4.0, 'iron', .02)
    prof = [];  z = .42
    while z < 3.72: prof += [(-.2, z), (-.165, z + .03), (-.165, z + .1), (-.2, z + .13)]; z += .135
    sweep(prof, [(.9, 0), (5.0, 0)], 'steel'); box(.9, 5.0, .15, .23, .34, .43, 'iron', .01)
    for x in (.86, 4.96): box(x, x + .08, .02, .26, .02, 3.7, 'iron')
    quad([(.9, .3, .02), (5, .3, .02), (5, 2.5, .02), (.9, 2.5, .02)], 'concrete', (0, 0, 1)); glow([(.94, .3, .03), (4.96, .3, .03), (4.96, .3, .4), (.94, .3, .4)], 'street', .42); light('AREA', 'street', (30.95 + .5, .2, .2), 60, 3.9, (31.45, -3, .05), .3, (1, .72, .42))
    window(5.6, 6.9, 1.2, 2.5, 'sashD', 'neigh', 2, b=0, blind=.35); litwin(5.6, 6.9, 1.2, 2.5, .47); voidbox(5.2, 7.4, 1, 2.8); part('n3lamp', .45); tube([(3.0, 0, 4.35), (3.0, -.3, 4.5), (3.0, -.55, 4.42)], .02, 'iron', 6); bell((3.0, -.58, 4.18), (0, 0, 1), .22, .22, 'iron', 12)
    for x, y, h in ((2.0, 4, .9), (5.5, 6, 1.3)): lathe([(.2, 4.7), (.2, 4.7 + h), (.34, 4.8 + h), (.34, 4.95 + h), (0, 5.1 + h)], 10, 'steel', (x, y, 0))
    # n4: arched windows, barber pole
    at(36); part('n4', .4); W_ = 11; ws = [(x, x + 1.0, 4.6, 6.5) for x in (.9, 3.0, 5.0, 7.0, 9.1)]; shell(W_, 8.4, 'brickO', [(.3, 5.2, K, 3.0), (5.8, 10.7, K, 3.0)] + ws, 5.9); shopfront(.3, 5.2, 'mailb', .6, (.7, 1.7), watts=75); shopfront(5.8, 10.7, 'leather', .7, (6.2, 7.2), watts=75); voidbox(0, W_, 3.6, 7.8); cornice(W_, 7.55, 1, 'stone', 12)
    for i, w in enumerate(ws):
        window(*w, m='sash', kind='neigh', b=0, lintel=None, blind=(.5, .3, .7, .2, .6)[i]); i in (1, 4) and litwin(*w, .66 + i * .02); c = (w[0] + w[1]) / 2; pts = arc((c, 6.5), .5, 180, 0, 10, 'xz', -.02); quad(pts, 'stone', (0, -1, 0)); o = arc((c, 6.5), .68, 180, 0, 10, 'xz', -.05); q = arc((c, 6.5), .5, 180, 0, 10, 'xz', -.05)
        for k in range(10): quad([q[k], q[k + 1], o[k + 1], o[k]], 'stone', (0, -1, 0))
    box(0, W_, -.1, .02, 3.05, 3.55, 'fascia', .03)
    for x in (.0, 5.3, 10.72): box(x, x + .42 if x == 5.3 else x + .28, -.08, .1, K, 3.05, 'stone', .02)
    part('barber', .4); lathe([(.0, 1.38), (.05, 1.4), (.1, 1.5), (.09, 1.55)], 14, 'steel', (5.5, -.32, 0)); lathe([(.075, 1.55 + k * .045) for k in range(19)], 12, 'white', (5.5, -.32, 0), mf=lambda k, i: ('leather', 'white', 'mailb', 'white')[((i + k) % 12) // 3]); lathe([(.09, 2.36), (.1, 2.42), (.08, 2.5), (.1, 2.56), (.06, 2.66), (0, 2.68)], 14, 'steel', (5.5, -.32, 0))
    for z in (1.5, 2.42): box(5.47, 5.53, -.3, 0, z, z + .04, 'steel')
    # n5: the old hotel at the end
    at(47); part('n5', .35); W_ = 11; ws = [(x, x + 1.1, z, z + 1.8) for z in (4.5, 7.4) for x in (.8, 2.9, 5.0, 7.1, 9.2)]; shell(W_, 10.5, 'brickH', [(.4, 10.6, K, 3.3)] + ws, 8.0); shopfront(.4, 10.6, 'woodD', .85, (4.8, 6.2), watts=130, top=3.2); voidbox(0, W_, 3.7, 10); cornice(W_, 9.65, 1.1, 'cornice', 12); box(0, W_, -.12, .02, 6.85, 7.0, 'stone', .02); box(3.6, 7.4, -1.7, 0, 3.35, 3.6, 'cornice', .04)
    for x in (3.8, 7.2): tube([(x, -1.6, 3.6), (x, 0, 4.4)], .015, 'iron', 4)
    for i, w in enumerate(ws): window(*w, m='sash', kind='neigh', b=0, blind=(.5, .3, .7, .2, .6, .9, .4, .3, .5, .2)[i]); i in (1, 4, 7) and litwin(*w, .86 + i * .015)
    # behind the hero shop, along Elm Street
    at(0, 19, -90); part('b1', .35); W_ = 9.5; ws = [(x, x + .95, 3.9, 5.3) for x in (1.0, 4.2, 7.4)]; shell(W_, 6.4, 'clap', [(.9, 4.1, .02, 2.75), (5.0, 6.0, K, 2.5), (6.9, 8.4, 1.1, 2.4)] + ws, None, .02, 'cornice'); voidbox(0, W_, 3.2, 6)
    for k in range(5): box(.9, 4.1, .1, .16, .05 + k * .54, .56 + k * .54, 'white2', .02)
    box(5.0, 6.0, .1, .16, K, 2.5, 'timberL'); box(5.1, 5.9, .07, .12, K + .2, 1.1, 'timber', .02); box(5.1, 5.9, .07, .12, 1.25, 2.35, 'timber', .02); window(6.9, 8.4, 1.1, 2.4, 'sash', 'neigh', 2, b=0, blind=.4); voidbox(6.5, 8.9, 1, 2.6); box(.7, 4.3, -.05, .02, 2.75, 2.95, 'white2', .015)
    for i, w in enumerate(ws): window(*w, m='sash', kind='neigh', b=0, blind=(.4, .7, .3)[i])
    at(0, 30, -90); part('b2', .3); W_ = 11; ws = [(x, x + 1.0, z, z + 1.6) for z in (1.3, 5.0) for x in (1.2, 4.0, 6.8, 9.3)]; shell(W_, 8.2, 'brickO', ws, None); quad([(W_, 0, 5.8), (W_, 10, 5.8), (W_, 10, 8.2), (W_, 0, 8.2)], 'brickO', (1, 0, 0)); voidbox(0, W_, .8, 7.6); cornice(W_, 7.6, .7, 'cornice')
    for i, w in enumerate(ws): window(*w, m='sashD', kind='neigh', b=0, blind=(.4, .7, .3, .5, .6, .2, .8, .35)[i])
    # across Elm Street: only w1 is ever seen close (left edge of k3), the other two stay plain
    for n, x0, x1, H, k in LEFT:
        at(x0); part(n, .4 if n == 'w1' else .12); W_ = x1 - x0; nw = int(W_ / 2.3); wm = dict(w1='brickO', w2='clap', w3='brickD')[n]; ws = [(.8 + i * (W_ - 1.6 - 1) / (nw - 1), 1.8 + i * (W_ - 1.6 - 1) / (nw - 1), z, z + 1.6) for z in ((4.6,), (), (4.2, 7.0))[('w1', 'w2', 'w3').index(n)] for i in range(nw)]
        shell(W_, H, wm, [(.4, W_ - .4, K, 3.0)] + ws, None); shopfront(.4, W_ - .4, 'timber' if n != 'w2' else 'leather', .3 + .2 * k / 3, (1, 2), watts=90); cornice(W_, H - .7, .9)
        if ws: voidbox(0, W_, 3.4, H - .8)
        for i, w in enumerate(ws): window(*w, kind='neigh', b=.012 if n == 'w1' else 0, bars=1 if n == 'w1' else 0, blind=R.choice((.3, .5, .7)))
        if n == 'w2':
            for i in range(9): a, b = .3 + i, 1.3 + i; quad([(a, -1.2, 2.8), (min(b, W_), -1.2, 2.8), (min(b, W_), 0, 3.4), (a, 0, 3.4)], 'signG' if i % 2 else 'awnW', (0, -1, 1))

    # w1's wall on Elm Street: sash windows, a side door under a small hood, a drainpipe
    H = LEFT[0][3]; at(LEFT[0][2], 0, 90); part('w1_side', .4); ws = [(x, x + 1.0, 4.6, 6.2) for x in (1.1, 4.4, 7.7)] + [(5.0, 6.1, 1.3, 2.7), (7.8, 8.9, 1.3, 2.7)]; wall(0, 10, K, H, 0, ws + [(2.0, 3.0, K, 2.5)], 'brickO', .2); voidbox(0, 10, .8, 7.8, .8)
    for i, w in enumerate(ws): window(*w, m='sash', kind='neigh', blind=(.35, .7, .2, .45, .6)[i])
    box(2.0, 3.0, .12, .2, K, 2.5, 'timber'); box(2.12, 2.88, .09, .14, K + .2, 1.1, 'timberL', .02); box(2.12, 2.88, .09, .14, 1.25, 2.35, 'timberL', .02); box(1.8, 3.2, -.75, 0, 2.72, 2.82, 'cornice', .03); box(1.85, 3.15, -.4, 0, K, K + .12, 'stone', .015)
    for x in (1.95, 3.05): tube([(x, -.65, 2.74), (x, 0, 2.3)], .018, 'iron', 5)
    tube([(9.55, -.1, H - .5), (9.55, -.1, .4), (9.55, -.2, .28)], .05, 'iron', 7); box(0, 10, -.05, .01, 3.5, 3.68, 'stone', .015); box(-.02, 10, -.06, .3, H, H + .1, 'stone', .02)

# ------------------------------------------------------------------ street
def ground():
    at(); part('ROAD', 0, 'ROAD'); quad([(-60, -40, 0), (80, -40, 0), (80, 60, 0), (-60, 60, 0)], 'road', uv='q')
    r = 1.6; cn = arc((-3 + r, -3.4 + r), r, 180, 270, 8, 'xy', K); ring = [(-3, 60, K)] + cn + [(60, -3.4, K)]; path = [(p[0], p[1]) for p in ring]; w = .17
    part('kerb', .6); near = [(-3, 12)] + [(p[0], p[1]) for p in cn] + [(14, -3.4)]; kp = [(0, 0), (0, K - .03), (-.012, K - .008), (-.035, K), (-w, K)]
    sweep(kp, near, 'kerb'); part('kerb_far', .25); sweep(kp, [(-3, 60), (-3, 12)], 'kerb'); sweep(kp, [(14, -3.4), (60, -3.4)], 'kerb')
    inn = [(-3 + w, 12, K)] + arc((-3 + r, -3.4 + r), r - w, 180, 270, 8, 'xy', K) + [(12, -3.4 + w, K)]
    part('walk', .6); quad(inn[1:-1] + [(0.1, -3.4 + w, K), (.1, .1, K), (-3 + w, .1, K)], 'walk', (0, 0, 1)); quad([(.1, -3.4 + w, K), (12, -3.4 + w, K), (12, .1, K), (.1, .1, K)], 'walk', (0, 0, 1)); quad([(-3 + w, .1, K), (.1, .1, K), (.1, 12, K), (-3 + w, 12, K)], 'walk', (0, 0, 1))
    part('walk_far', .22); quad([(12, -3.4 + w, K), (60, -3.4 + w, K), (60, .1, K), (12, .1, K)], 'walk', (0, 0, 1)); quad([(-3 + w, 12, K), (.1, 12, K), (.1, 60, K), (-3 + w, 60, K)], 'walk', (0, 0, 1))
    part('ground_far', .1); quad([(0, 30, K), (60, 30, K), (60, 60, K), (0, 60, K)], 'grass', (0, 0, 1)); quad([(0, 10, K - .01), (60, 10, K - .01), (60, 30, K - .01), (0, 30, K - .01)], 'concrete', (0, 0, 1))
    quad([(-60, -3.4, K), (-12.6, -3.4, K), (-12.6, 12, K), (-60, 12, K)], 'walk', (0, 0, 1)); quad([(-60, 12, K), (-12.6, 12, K), (-12.6, 60, K), (-60, 60, K)], 'grass', (0, 0, 1)); sweep(kp, [(-60, -3.4), (-12.6, -3.4), (-12.6, 60)], 'kerb')
    quad([(-60, -40, K), (80, -40, K), (80, ROAD_Y[0], K), (-60, ROAD_Y[0], K)], 'walk', (0, 0, 1)); quad([(-60, ROAD_Y[0], 0), (80, ROAD_Y[0], 0), (80, ROAD_Y[0], K), (-60, ROAD_Y[0], K)], 'kerb', (0, 1, 0)); quad([(-300, 60, -.02), (400, 60, -.02), (400, 330, -.02), (-300, 330, -.02)], 'grass', (0, 0, 1)); quad([(80, -200, -.03), (400, -200, -.03), (400, 60, -.03), (80, 60, -.03)], 'grass', (0, 0, 1))
    # planted median under the lamp that the layout puts in the middle of Main Street
    y0, y1, xa, xb = -15.15, -13.45, 21.5, 62; rr = (y1 - y0) / 2; nose = [(xb, y1), (xa + rr, y1)] + [(xa + rr + rr * cos(rad(a)), y0 + rr + rr * sin(rad(a))) for a in range(110, 270, 20)] + [(xa + rr, y0), (xb, y0)]; part('median', .3); sweep(kp, nose, 'kerb'); quad([(p[0] + (.12 if i not in (0, len(nose) - 1) else 0), min(max(p[1], y0 + w), y1 - w), K) for i, p in enumerate(nose)], 'grass', (0, 0, 1))
    # drain in the kerb, and a manhole
    part('drain', .5); a, b = 2.6, 3.6; box(a, b, -3.405, -3.3, .02, .125, 'void'); box(a - .1, b + .1, -3.95, -3.42, .001, .012, 'iron')
    for i in range(12): x = a + .02 + i * .08; box(x, x + .035, -3.88, -3.49, .012, .017, 'void')
    at(2.7, -6.3); lathe([(.4, 0), (.4, .012), (.36, .014), (.345, .008), (.335, .013), (.0, .013)], 28, 'iron')
    for i in range(5):
        for j in range(5):
            x, y = (i - 2) * .115, (j - 2) * .115
            if x * x + y * y < .075: box(x - .035, x + .035, y - .035, y + .035, .012, .019, 'iron', .004)
def lamp(x, y, ang, i, shy, imp=.6):
    """swan-neck post: turned base, slim shaft, one long curve and an enamel bell"""
    at(x, y, ang, K); part(f'lamp{i}', imp)
    lathe([(.19, 0), (.19, .06), (.165, .09), (.15, .2), (.125, .42), (.1, .52), (.115, .55), (.115, .59), (.075, .66), (.06, .8), (.048, 3.2), (.044, 3.9), (.062, 3.92), (.062, 3.98), (.034, 4.02)], 12, 'green')
    hz = 4.32; tube([(0, 0, 4.0), (0, 0, 4.28), (0, -.03, 4.52), (0, -.14, 4.74), (0, -.31, 4.86), (0, -.5, 4.85), (0, -.65, 4.74), (0, -.71, 4.6)], [.034, .032, .03, .028, .026, .024, .022, .022], 'green', 8); tube([(0, 0, 4.12)] + [(0, -.09 - .075 * cos(rad(a)) * (1 - k * .07), 4.3 + .1 * sin(rad(a)) * (1 - k * .07)) for k, a in enumerate(range(-30, 300, 40))], .009, 'green', 4)
    lathe([(.05, .2), (.055, .27), (.03, .3), (.022, .34)], 10, 'green', (0, -.71, hz)); bell((0, -.71, hz), (0, 0, 1), .27, .25, 'green', 18, 'void' if shy else 'white'); c = (0, -.71, hz + (.16 if shy else .015))
    if shy: lathe([(.262, -.13), (.27, 0), (.262, 0)], 18, 'green', (0, -.71, hz)); lathe([(.262, 0), (.254, -.13), (.262, -.13)], 18, 'void', (0, -.71, hz))
    bulb(c, .115 if not shy else .05, 'lamps', i / 6, 12)
    p = W(c)
    if shy: light('SPOT', 'lamps', (p[0], p[1], hz + K - .14), 620, .1, (p[0], p[1], 0), color=(1, .62, .30), spot=134, blend=.6)
    else: light('POINT', 'lamps', (p[0], p[1], hz + K - .02), 760, .1, color=(1, .62, .30))
def tree(x, y, seed, h=1., imp=.5):
    at(x, y, 0, K); part('tree%d' % seed, imp); q = random.Random(seed)
    def grow(p, d, L, r, lv):
        n = 3 if lv < 3 else 2; pts = [p]; e = d.copy()
        for i in range(n): e = (e + Vector((q.uniform(-.16, .16), q.uniform(-.16, .16), q.uniform(-.02, .12)))).normalized(); pts.append(pts[-1] + e * L / n)
        r1 = r * (.72 if lv else .8); tube([tuple(v) for v in pts], [r + (r1 - r) * i / n for i in range(n + 1)], 'bark', max(3, 8 - lv * 2), False)
        if lv >= 6: return
        for k in range(2 if lv else 3):
            a = q.uniform(0, 2 * pi) if lv else k * 2.1 + q.uniform(-.3, .3); s = q.uniform(.38, .72); e1, e2, _ = basis(e); nd = (e * cos(s) + (e1 * cos(a) + e2 * sin(a)) * sin(s)).normalized(); nd.z = max(nd.z, .12); grow(pts[-1], nd.normalized(), L * q.uniform(.62, .8), r1 * q.uniform(.62, .78), lv + 1)
        if 0 < lv < 6: a = q.uniform(0, 6.28); e1, e2, _ = basis(e); grow(pts[-2], (e * .6 + e1 * cos(a) * .8 + e2 * sin(a) * .8).normalized(), L * .5, r1 * .5, max(lv + 2, 5))
    grow(Vector((0, 0, 0)), Vector((0, 0, 1)), 2.3 * h, .1 * h, 0); box(-.6, .6, -.6, .6, -.01, .012, 'iron', .01)
def furniture():
    # corner post: street names and a flashing amber signal
    at(-2.25, -2.45, 0, K); part('corner', .7); lathe([(.14, 0), (.14, .05), (.1, .1), (.075, .3), (.05, .36), (.045, 3.25), (.0, 3.28)], 12, 'iron')
    box(-.02, 1.02, -.075, -.06, 2.66, 2.9, 'signG', .004); text('MAIN ST', .165, .5, -.077, 2.775, 'white'); box(-.03, .03, -.085, .05, 2.62, 2.94, 'iron', .01)
    at(-2.25, -2.45, -90, K); box(-1.02, .02, -.075, -.06, 2.95, 3.19, 'signG', .004); text('ELM ST', .165, -.5, -.077, 3.065, 'white')
    at(-2.25, -2.45, -22, K); box(-.17, .17, -.13, .12, 3.34, 4.32, 'amberh', .035); box(-.04, .04, -.04, .04, 3.24, 3.4, 'iron', .01); cyl(0, 0, 4.3, 4.4, .035, 'iron', 8)
    for z, m in ((4.14, 'tail'), (3.83, None), (3.52, 'signG')):
        lathe([(.125, 0), (.125, .03), (.105, .03)], 16, 'iron', (0, -.13, z), (0, -1, 0)); vis = [(.128 * cos(rad(q)), z + .128 * sin(rad(q))) for q in range(-10, 191, 20)]
        for (x0, z0), (x1, z1) in zip(vis, vis[1:]):
            for sg in (1, -1): quad([(x0, -.13, z0), (x1, -.13, z1), (x1 * .97, -.36, z1 - .02), (x0 * .97, -.36, z0 - .02)], 'iron', (sg * (x0 + x1), 0, sg * (z0 + z1 - 2 * z)))
        L_ = [(.108, 0), (.09, .03), (.05, .05), (0, .056)]
        if m: lathe(L_, 16, m, (0, -.14, z), (0, -1, 0))
        else: k = CUR[0]; emitpart('signal', 0); lathe(L_, 16, 'e_signal', (0, -.14, z), (0, -1, 0)); CUR[0] = k
    at(1.95, -2.95, 0, K); part('hydrant', .6); lathe([(.17, 0), (.17, .04), (.11, .05), (.105, .42), (.135, .43), (.135, .47), (.115, .49), (.11, .56), (.075, .64), (.03, .67), (.03, .72), (0, .72)], 14, 'hyd')
    for ax, ln, r in (((1, 0, 0), .19, .055), ((-1, 0, 0), .19, .055), ((0, -1, 0), .2, .075)): lathe([(r * .8, .08), (r * .8, ln - .05), (r, ln - .05), (r, ln), (r * .4, ln + .005), (r * .4, ln + .03), (0, ln + .03)], 10, 'hyd', (0, 0, .34), ax)
    for x in (6.35, 10.3):
        at(x, -3.02, 0, K); part('meters', .6); cyl(0, 0, 0, 1.12, .028, 'steel', 8); prism([(.05, 1.12), (.065, 1.32), (.05, 1.42), (0, 1.47), (-.05, 1.42), (-.065, 1.32), (-.05, 1.12)], -.085, .085, 'iron', .02); quad([(-.05, -.0665, 1.3), (.05, -.0665, 1.3), (.045, -.056, 1.4), (-.045, -.056, 1.4)], 'jar', (0, -1, 0))
    at(12.6, -2.6, 0, K); part('mailbox', .6); prism([(-.27, .3), (.27, .3), (.27, 1.02)] + [(.27 * cos(rad(a)), 1.02 + .27 * sin(rad(a))) for a in range(20, 180, 20)] + [(-.27, 1.02)], -.29, .29, 'mailb', .02); box(-.2, .2, -.3, -.26, .98, 1.12, 'mailb', .012); box(-.15, .15, -.285, -.265, .5, .78, 'mailb', .008)
    for x in (-.24, .24):
        for y in (-.22, .22): box(x - .03, x + .03, y - .03, y + .03, 0, .32, 'mailb', .006)
    at(-2.3, .6, 0, K); part('bin', .6); lathe([(.2, .06), (.23, .75)], 14, 'void'); lathe([(.29, .78), (.3, .81), (.29, .84), (.17, .9), (.15, .9), (.15, .8)], 18, 'iron'); lathe([(.24, 0), (.24, .06), (.2, .06)], 18, 'iron')
    for k in range(18): a = 2 * pi * k / 18; tube([(.235 * cos(a), .235 * sin(a), .03), (.24 * cos(a), .24 * sin(a), .5), (.28 * cos(a), .28 * sin(a), .8)], .013, 'iron', 4, False)
    at(10.38, -.62, 0, K); part('bench', .6)
    for k in range(4): y = -.3 + k * .125; box(-.8, .8, y, y + .1, .43, .465, 'wood', .008)
    for k in range(3): z = .56 + k * .125; box(-.8, .8, .2 + k * .025, .235 + k * .025, z, z + .1, 'wood', .008)
    for x in (-.66, .66): tube([(x, -.28, 0), (x, -.26, .42), (x, .18, .42), (x, .29, .92)], .02, 'iron', 6); tube([(x, .26, 0), (x, .2, .42)], .02, 'iron', 6); tube([(x, -.26, .42), (x, -.28, .62), (x, .0, .66), (x, .22, .62)], .015, 'iron', 6)
def truck(x, y, deg):
    """an older American pickup with a ladder rack, tail to the road"""
    at(x, y, deg); part('truck', .6); zc = .39
    def arch(yc, r=.47): return [(yc + r * cos(rad(a)), zc + r * sin(rad(a))) for a in range(172, 0, -18)]
    tum = lambda v: (v[0] * (1 - .05 * max(0, v[2] - .95) - .07 * max(0, .6 - v[2])) * (1 - .035 * max(0, v[1] - 1.6)), v[1], v[2])
    prism([(-2.66, .5), (-2.1, .47)] + arch(-1.6) + [(-1.05, .42), (1.18, .42)] + arch(1.72) + [(2.3, .47), (2.66, .52), (2.73, .7), (2.72, .92), (2.64, 1.05), (2.4, 1.13), (1.25, 1.2), (.6, 1.21), (-.62, 1.21), (-2.66, 1.24), (-2.71, 1.2), (-2.71, .56)], -.97, .97, 'paint', .06, tum)
    cab = lambda v: (v[0] * (1 - .30 * max(0, v[2] - 1.2)), v[1], v[2]); prism([(-.6, 1.16), (1.2, 1.16), (1.12, 1.24), (.58, 1.76), (.44, 1.83), (.0, 1.86), (-.4, 1.84), (-.54, 1.76)], -.92, .92, 'paint', .06, cab)
    prism([(-.4, 1.29), (.22, 1.29), (.22, 1.73), (-.36, 1.73)], -.928, .928, 'wglass', 0, cab); prism([(.28, 1.29), (.92, 1.29), (.5, 1.71), (.28, 1.73)], -.928, .928, 'wglass', 0, cab); quad([(-.62, -.6, 1.33), (.62, -.6, 1.33), (.58, -.567, 1.7), (-.58, -.567, 1.7)], 'wglass', (0, -1, 0)); quad([(-.74, 1.09, 1.29), (.74, 1.09, 1.29), (.62, .62, 1.735), (-.62, .62, 1.735)], 'wglass', (0, 1, .5))
    quad([(-.76, -2.6, 1.242), (.76, -2.6, 1.242), (.76, -.68, 1.222), (-.76, -.68, 1.222)], 'void', (0, 0, 1)); box(-.8, .8, -.98, -.68, 1.1, 1.42, 'steel', .02)
    for s in (-1, 1): box(s * .86 - .06, s * .86 + .06, -2.735, -2.68, .78, 1.12, 'tail', .015); box(s * 1.08 - .09, s * 1.08 + .09, .84, .92, 1.2, 1.42, 'iron', .02); tube([(s * .9, .88, 1.24), (s * 1.02, .88, 1.28)], .015, 'iron', 4); box(s * .955 - .02, s * .955 + .02, -.08, .06, 1.03, 1.06, 'iron', .006); box(s * .955 - .012, s * .955 + .012, -.99, 1.15, .74, .775, 'steel', .005)
    box(-.76, .76, -2.735, -2.69, .66, 1.17, 'paint', .02); box(-.62, .62, -2.745, -2.72, .76, 1.08, 'paint', .015); box(-.12, .12, -2.76, -2.73, 1.09, 1.14, 'iron', .008); box(-.95, .95, -2.9, -2.72, .46, .62, 'steel', .03); box(-.16, .16, -2.91, -2.89, .48, .6, 'tinC', .004); box(-.92, .92, 2.7, 2.84, .46, .62, 'steel', .03)
    for yc in (-1.6, 1.72):
        for s in (-1, 1): lathe([(.2, -.2), (.36, -.2), (.385, -.17), (.385, -.03), (.36, 0), (.25, .005), (.235, -.03), (.2, -.03), (.12, .0), (.1, .03), (0, .035)], 20, 'tyre', (s * .93, yc, zc), (s, 0, 0), mf=lambda k, i: 'tyre' if k < 5 else 'steel')
        box(-.9, .9, yc - .5, yc + .5, .3, .8, 'void')
    for s in (-1, 1):
        for y in (-2.45, -.72): tube([(s * .84, y, 1.22), (s * .8, y, 2.05)], .022, 'iron', 6)
        tube([(s * .8, -2.75, 2.05), (s * .8, 1.15, 2.05)], .022, 'iron', 6)
    for y in (-2.45, -.72, .6): tube([(-.8, y, 2.05), (.8, y, 2.05)], .02, 'iron', 6)
    for xx in (-.55, -.12): box(xx - .015, xx + .015, -2.95, 1.35, 2.075, 2.15, 'tinO')
    for k in range(14): y = -2.8 + k * .3; box(-.55, -.12, y, y + .03, 2.1, 2.125, 'steel')
    tube([(.35, -2.8, 2.1), (.35, 1.2, 2.1)], .035, 'white', 8)
def distance():
    part('poles', .15)
    def pole(x, y, a, h=10.2): at(x, y, a); tube([(0, 0, 0), (0, 0, h)], [.15, .1], 'pole', 7); box(-1.15, 1.15, -.06, .06, h - .75, h - .62, 'pole'); box(-.8, .8, -.05, .05, h - 1.7, h - 1.6, 'pole'); cyl(.32, -.3, h - 2.9, h - 2.0, .21, 'steel', 10); [cyl(q, 0, h - .62, h - .48, .04, 'jar', 5) for q in (-1.05, -.45, .45, 1.05)]; return [W((q, 0, h - .5)) for q in (-1.05, -.45, .45, 1.05)]
    def wires(A, B_, sag=.9, r=.011):
        at()
        for p, q in zip(A, B_): tube([(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t - sag * 4 * t * (1 - t)) for t in (0, .1, .22, .36, .5, .64, .78, .9, 1)], r, 'ink', 3, False)
    a = [pole(-13.5, y, 0) for y in (2, 20, 38, 56)]; [wires(a[i], a[i + 1]) for i in range(3)]; b = [pole(x, 12.5, 90, 11.6) for x in (13, 31, 49, 66)]; [wires(b[i], b[i + 1]) for i in range(3)]; wires(a[1][2:3] * 2, [(0, 13, 6.2), (0, 24, 7.8)], .7)
    # water tower on legs, red beacon
    at(28, 66); part('tower', .15); Z = 11.6
    for k in range(6): t = 2 * pi * k / 6; tube([(3.4 * cos(t), 3.4 * sin(t), 0), (2.7 * cos(t), 2.7 * sin(t), Z)], .13, 'drum', 5); u = t + pi / 3; tube([(3.15 * cos(t), 3.15 * sin(t), 4), (3.0 * cos(u), 3.0 * sin(u), 7.6)], .035, 'drum', 3); tube([(3.0 * cos(t), 3.0 * sin(t), 7.6), (3.15 * cos(u), 3.15 * sin(u), 4)], .035, 'drum', 3); tube([(3.05 * cos(t), 3.05 * sin(t), 7.6), (3.05 * cos(u), 3.05 * sin(u), 7.6)], .05, 'drum', 3)
    lathe([(0, Z - 1.3), (1.2, Z - 1.1), (2.3, Z - .5), (2.85, Z + .2), (3.3, Z + .2), (3.3, Z + .3), (2.9, Z + .35), (2.9, Z + 3.2), (3.05, Z + 3.25), (1.5, Z + 4.4), (.2, Z + 4.85), (0, Z + 4.9)], 20, 'drum'); cyl(0, 0, 0, Z - 1.2, .4, 'drum', 8); lathe([(3.28, Z + 1.1), (3.28, Z + 1.15)], 18, 'iron'); cyl(0, 0, Z + 4.8, Z + 5.2, .05, 'iron', 5); bulb((0, 0, Z + 5.35), .2, 'beacon', 0)
    # church closing the view up Elm Street
    at(-8.6, 72, 0); part('church', .15); box(-4.2, 4.2, 3, 18, 0, 6, 'white2')
    quad([(-4.2, 3, 6), (4.2, 3, 6), (0, 3, 10.3)], 'white2', (0, -1, 0)); quad([(-4.6, 2.7, 5.7), (-4.6, 18, 5.7), (0, 18, 10.5), (0, 2.7, 10.5)], 'shingle', (-1, 0, 1)); quad([(4.6, 2.7, 5.7), (4.6, 18, 5.7), (0, 18, 10.5), (0, 2.7, 10.5)], 'shingle', (1, 0, 1)); box(-1.5, 1.5, 0, 3.2, 0, 10.8, 'white2', .05); box(-1.7, 1.7, -.2, 3.4, 10.8, 11.1, 'white2', .05); box(-1.15, 1.15, .35, 2.85, 11.1, 13.2, 'white2', .05); quad([(-.5, .34, 11.4), (.5, .34, 11.4), (.5, .34, 12.5), (0, .34, 12.95), (-.5, .34, 12.5)], 'void', (0, -1, 0)); lathe([(1.75, 13.2), (1.2, 13.9), (.0, 21.5)], 8, 'shingle', (0, 1.6, 0), ph=.5); box(-.03, .03, 1.57, 1.63, 21.3, 22.7, 'iron'); box(-.3, .3, 1.57, 1.63, 22.1, 22.18, 'iron')
    quad([(-.7, -.01, 0), (.7, -.01, 0), (.7, -.01, 2.6), (0, -.01, 3.3), (-.7, -.01, 2.6)], 'void', (0, -1, 0)); quad([(-.45, -.01, 5), (.45, -.01, 5), (.45, -.01, 7), (0, -.01, 7.6), (-.45, -.01, 7)], 'void', (0, -1, 0))
    # pines and hills
    q = random.Random(5); part('pines', .1)
    def pine(x, y, h, m):
        at(x, y); n = 4
        for k in range(n): z0 = h * (.1 + .2 * k); r = h * .19 * (1 - k * .21); lathe([(r, z0), (r * .5, z0 + h * .13), (0, min(h, z0 + h * .4))], 7, m, ph=q.random())
    for i in range(46): x = -75 + i * 4.4 + q.uniform(-1.4, 1.4); y = q.uniform(92, 104); abs(x + 8.6) > 3 and pine(x, y, q.uniform(8, 14.5), 'pine')
    for i in range(30): x = 20 + i * 5 + q.uniform(-2, 2); pine(x, q.uniform(40, 58) if not 22 < x < 34 else 88, q.uniform(8, 12), 'pine')
    for x, y, h in ((-16, 47, 11), (-19, 41, 9), (-15.6, 55, 12.5), (3.5, 37, 9), (6, 44, 12), (2.5, 52, 11), (-22, 60, 13), (5, 66, 13), (9, 58, 12)): pine(x, y, h, 'pine')
    for i in range(30): pine(84 + q.uniform(0, 50), 4 + i * 3.2, q.uniform(9, 14), 'pine')
    at(); part('hills', .1)
    for y0, h, m, s in ((150, 15, 'pine2', 1.), (235, 27, 'hill', 2.)):
        X = [-300 + 12 * i for i in range(59)]; Z = [h * (.62 + .22 * sin(x * .017 * s + s) + .16 * sin(x * .041 + 2 * s)) + q.uniform(-.5, .5) for x in X]
        for i in range(58): quad([(X[i], y0, 0), (X[i + 1], y0, 0), (X[i + 1], y0 + 14, Z[i + 1]), (X[i], y0 + 14, Z[i])], m)
    X = [-220 + 12 * i for i in range(46)]
    for i in range(45): z = [18 * (.6 + .25 * sin(x * .02) + .15 * sin(x * .05)) for x in X[i:i + 2]]; quad([(190, X[i + 1], 0), (190, X[i], 0), (204, X[i], z[0]), (204, X[i + 1], z[1])], 'pine2', (-1, 0, 0))

# ------------------------------------------------------------------ finish
def viewpoints():
    ks = sorted(CAMS); P = []
    for sh in ((1, 0), (.5, .5), (0, 1)):
        C = [sh[0] * np.array(CAMS[k]['wide'][0]) + sh[1] * np.array(CAMS[k]['tall'][0]) for k in ks]
        for a, b in zip(C, C[1:]): P += [a + (b - a) * t for t in (0, .25, .5, .75)]
        P.append(C[-1])
    P = np.array(P); return np.concatenate([P + np.array(d) for d in ((-.5, 0, -.25), (.5, 0, .35))])
def flush():
    VP = viewpoints(); tris = culled = 0
    for name, b in B.items():
        if not b['f']: continue
        fs, ms, us = b['f'], b['m'], b['uv']; V = np.array(b['v'], dtype=np.float64)
        if b['col'] == 'STATIC':
            keep = []
            for i, f in enumerate(fs):
                p = V[list(f)]; q = np.roll(p, -1, 0); n = np.cross(p, q).sum(0); l = np.linalg.norm(n)
                if l < 1e-9: continue
                d = VP - p.mean(0); keep.append(i) if ((d @ (n / l)) / np.linalg.norm(d, axis=1)).max() > -.015 else None
            culled += len(fs) - len(keep); fs = [fs[i] for i in keep]; ms = [ms[i] for i in keep]; us = [us[i] for i in keep]
            if not fs: continue
        used = sorted({i for f in fs for i in f}); mp = {o: n for n, o in enumerate(used)}; me = bpy.data.meshes.new(name); me.from_pydata([tuple(V[i]) for i in used], [], [tuple(mp[i] for i in f) for f in fs])
        for m in b['mats']: me.materials.append(M[m])
        me.polygons.foreach_set('material_index', ms); me.polygons.foreach_set('use_smooth', [True] * len(fs)); me.set_sharp_from_angle(angle=rad(33)); uv = me.uv_layers.new(name='UVMap')
        for p, u in zip(me.polygons, us):
            if u == 'q':
                for li, c in zip(p.loop_indices, ((0, 0), (1, 0), (1, 1), (0, 1))): uv.data[li].uv = c
        o = bpy.data.objects.new(name, me); col(b['col']).objects.link(o); [o.__setitem__(k, v) for k, v in b['props'].items()]
        if b['col'] == 'STATIC': o['imp'] = b['imp']; tris += sum(len(f) - 2 for f in fs)
        if b['col'] in ('EMIT', 'GLASS'): o.visible_shadow = False; o.visible_diffuse = False
    STATE.update(tris=tris, culled=culled)
def build():
    bpy.ops.wm.read_factory_settings(use_empty=True); M.clear(); COL.clear(); B.clear(); CNT[0] = 0; R.seed(947)
    for n in ('STATIC', 'ROAD', 'GLASS', 'EMIT', 'ANCHORS'): col(n)
    materials(); ground(); hero(); interior(); neon(); neighbours(); furniture()
    for i, (x, y) in enumerate(LAMPS): lamp(x, y, -90 if x == -2.5 else 0, i, x == -2.5, .6 if i in (0, 1) else .35)
    tree(-2.0, 13.2, 3); tree(20.6, -2.3, 8, 1.05, .4); tree(33.8, -2.3, 11, .95, .3); truck(15.2, -6.35, -24); distance(); flush()
    light('SUN', 'moon', (0, 0, 30), MOON, .05, Vector((0, 0, 30)) + Vector((.62, .42, -.66)), color=(.46, .66, 1)); light('SUN', 'dawn', (0, 0, 30), DAWN, .02, Vector((0, 0, 30)) + Vector((-.93, .33, -.19)), color=(1, .60, .32))
    e = bpy.data.objects.new('A_sign', None); e.location = ((SIGN['x0'] + SIGN['x1']) / 2, SIGN['y'], (SIGN['z0'] + SIGN['z1']) / 2); e['w'] = SIGN['x1'] - SIGN['x0']; e['h'] = SIGN['z1'] - SIGN['z0']; col('ANCHORS').objects.link(e)
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; set_look('off')
MOON, DAWN = .74, 7.5
SKY = dict(moon=((.30, .50, 1), .085), dawn=((.62, .70, 1), .21))
GLOW = dict(lamps=16, pend=14, goose=22, neon=5.5, street=2.0, signal=1.25, beacon=8, phone=0)
def _show(names, sky):
    for n in LAYERS: col('L_' + n).hide_render = n not in names
    c, s = sky; b = bpy.context.scene.world.node_tree.nodes['Background']; b.inputs[0].default_value = (*c, 1); b.inputs[1].default_value = s
def _glow(**k):
    for g in EMITC: M['e_' + g].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = GLOW[g] * k.get(g, 0)
def _dim(layer, f):
    for o in col('L_' + layer).objects:
        if 'w0' not in o: o['w0'] = o.data.energy
        o.data.energy = o['w0'] * f
def set_layer(name): [_dim(n, 1) for n in LAYERS]; _show([name], SKY.get(name, ((0, 0, 0), 0)))
def set_look(look):
    d = look == 'dawn'; [_dim(n, 1) for n in LAYERS]
    if d: _dim('shop', .45); _dim('sign', .45); _dim('street', .5)
    _glow(**dict(off=dict(lamps=1, signal=1, beacon=1), on=dict(lamps=1, signal=1, beacon=1, pend=1, goose=1, neon=1), dawn=dict(pend=.7, goose=.5, neon=.8, street=.36, signal=.7, beacon=.6))[look]); _show(dict(off=['moon', 'lamps'], on=['moon', 'lamps', 'shop', 'sign'], dawn=['dawn', 'shop', 'sign', 'street'])[look], SKY['dawn' if d else 'moon'])
