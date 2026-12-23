"""Plain-box stand-in for scene.py with the same API. Used to build and test the baker and the engine."""
import bpy, sys, math, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import *
from mathutils import Vector
M = {}
COL = {}
LAYERS = ['moon', 'lamps', 'shop', 'sign', 'street', 'dawn']
def col(n):
    if n not in COL: COL[n] = bpy.data.collections.new(n); bpy.context.scene.collection.children.link(COL[n])
    return COL[n]
def mat(n, c, e=0, r=.7):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r
    if e: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = e
    M[n] = m; return m
def box(x0, x1, y0, y1, z0, z1, m, c='STATIC', **props):
    me = bpy.data.meshes.new('b'); v = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    me.from_pydata(v, [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]); o = bpy.data.objects.new('b', me); me.materials.append(M[m]); col(c).objects.link(o)
    for k, v in props.items(): o[k] = v
    return o
def quad(vs, m, c, **props):
    me = bpy.data.meshes.new('q'); me.from_pydata(vs, [], [(0, 1, 2, 3)]); me.uv_layers.new(name='UVMap'); o = bpy.data.objects.new('q', me); me.materials.append(M[m]); col(c).objects.link(o)
    for i, uv in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): me.uv_layers[0].data[i].uv = uv
    for k, v in props.items(): o[k] = v
    return o
def light(kind, layer, loc, energy, size=.3, rot=(0, 0, 0), size_y=None, color=(1, 1, 1)):
    L = bpy.data.lights.new(layer, kind); L.energy = energy; L.color = color
    if kind == 'AREA': L.shape = 'RECTANGLE'; L.size = size; L.size_y = size_y or size
    elif kind == 'SUN': L.angle = size
    else: L.shadow_soft_size = size
    o = bpy.data.objects.new(layer, L); o.location = loc; o.rotation_euler = rot; col('L_' + layer).objects.link(o); return o
def build():
    bpy.ops.wm.read_factory_settings(use_empty=True); M.clear(); COL.clear()
    mat('brick', (.30, .12, .085)); mat('dark', (.09, .10, .13)); mat('walk', (.34, .34, .35)); mat('road', (.03, .032, .04), r=.2); mat('fascia', (.05, .06, .09)); mat('glow', (1, .6, .3), 4); mat('lamp', (1, .66, .35), 30); mat('glass', (.02, .03, .05)); mat('wall', (.55, .42, .3))
    s = SHOP; i = dict(imp=1.0); f = dict(imp=.15); n_ = dict(imp=.45)
    quad([(-60, -40, 0), (80, -40, 0), (80, 60, 0), (-60, 60, 0)], 'road', 'ROAD')
    box(-3, 60, -3.4, 60, 0, KERB, 'walk', imp=.6); box(-60, -12.6, -3.4, 60, 0, KERB, 'walk', imp=.3); box(-60, 80, -40, ROAD_Y[0], 0, KERB, 'walk', imp=.2)
    box(s['x0'], s['x1'], s['y0'], s['y1'], s['sign_z1'], s['top'], 'brick', **i); box(-.15, 11.65, -.25, 9.5, 3.4, 4.7, 'fascia', **i); box(-.3, 11.7, -.4, 9.5, 8.7, 9.1, 'dark', **i)
    box(0, 11.5, 0, .3, .16, .7, 'dark', **i); box(0, .3, 0, 9.5, .16, .7, 'dark', **i); box(.3, 11.4, 8.9, 9.1, .16, 3.4, 'wall', imp=.7); box(11.2, 11.4, .3, 9, .16, 3.4, 'wall', imp=.7); box(2.2, 9.6, 3.2, 4.0, .16, 1.2, 'fascia', imp=.7)
    for x in (0, 3.7, 7.6, 11.2): box(x, x + .25, -.05, .3, .16, 3.4, 'dark', **i)
    for y in (4, 9.2): box(-.05, .3, y, y + .25, .16, 3.4, 'dark', **i)
    for a, b in ((.25, 3.7), (3.95, 7.6), (7.85, 11.2)): quad([(a, .05, .7), (b, .05, .7), (b, .05, 3.4), (a, .05, 3.4)], 'glass', 'GLASS', pane='shop')
    for a, b in ((.3, 4), (4.25, 9.2)): quad([(.05, b, .7), (.05, a, .7), (.05, a, 3.4), (.05, b, 3.4)], 'glass', 'GLASS', pane='shop')
    for k, x in enumerate((1.2, 4.2, 7.2, 9.9)):
        quad([(x, -.01, 5.6), (x + 1.1, -.01, 5.6), (x + 1.1, -.01, 7.6), (x, -.01, 7.6)], 'glass', 'GLASS', pane='up')
        if k == 1: quad([(x, -.005, 5.6), (x + 1.1, -.005, 5.6), (x + 1.1, -.005, 7.6), (x, -.005, 7.6)], 'glow', 'EMIT', emit='phone')
    for n, x0, x1, h, k in RIGHT + LEFT:
        box(x0, x1, 0, 10, 0, h, 'dark', **n_); quad([(x0 + .6, -.02, .7), (x1 - .6, -.02, .7), (x1 - .6, -.02, 2.9), (x0 + .6, -.02, 2.9)], 'glow', 'EMIT', emit='street', ord=abs(x0) / 60); light('AREA', 'street', ((x0 + x1) / 2, -.2, 1.8), 160, x1 - x0 - 1.2, (math.radians(90), 0, 0), 2.0)
    for n, y0, y1, h in BACK: box(0, 9, y0, y1, 0, h, 'dark', **n_)
    for x, y in LAMPS:
        box(x - .06, x + .06, y - .06, y + .06, 0, 4.6, 'dark', imp=.6); box(x - .16, x + .16, y - .16, y + .16, 4.6, 5.05, 'lamp', 'EMIT', emit='lamps'); light('POINT', 'lamps', (x, y, 4.5), 260, .18)
    for x in (2, 4.4, 6.8, 9.2): box(x - .12, x + .12, 2.4, 2.64, 2.5, 2.7, 'lamp', 'EMIT', emit='pend', ord=x / 10); light('POINT', 'shop', (x, 2.5, 2.4), 90, .1)
    for x in (2.2, 4.6, 7.0, 9.4): box(x - .1, x + .1, -1.0, -.8, 4.98, 5.1, 'lamp', 'EMIT', emit='goose', ord=x / 10); light('SPOT', 'sign', (x, -.9, 5.0), 70, .06, (math.radians(-22), 0, 0)).data.spot_size = 2.2
    light('SUN', 'moon', (0, 0, 20), .35, .03, (math.radians(48), 0, math.radians(-38))); light('SUN', 'dawn', (0, 0, 20), 2.2, .02, (math.radians(80), 0, math.radians(78)))
    e = bpy.data.objects.new('A_sign', None); e.location = ((SIGN['x0'] + SIGN['x1']) / 2, SIGN['y'], (SIGN['z0'] + SIGN['z1']) / 2); e['w'] = SIGN['x1'] - SIGN['x0']; e['h'] = SIGN['z1'] - SIGN['z0']; col('ANCHORS').objects.link(e)
    W = bpy.data.worlds.new('w'); bpy.context.scene.world = W; W.use_nodes = True
SKY = dict(moon=((.55, .7, 1), .05), dawn=((1, .8, .66), .5))
def _show(names, sky):
    for n in LAYERS: col('L_' + n).hide_render = n not in names
    c, s = sky; b = bpy.context.scene.world.node_tree.nodes['Background']; b.inputs[0].default_value = (*c, 1); b.inputs[1].default_value = s
def set_layer(name): _show([name], SKY.get(name, ((0, 0, 0), 0)))
def set_look(look): _show(dict(off=['moon', 'lamps'], on=['moon', 'lamps', 'shop', 'sign'], dawn=['dawn', 'shop', 'sign', 'street'])[look], SKY['dawn' if look == 'dawn' else 'moon'])
