"""A film set on top of Blender. Metres, seconds, kelvin, f-stops. X right, Y away from the camera, Z up.

A set is built once and filmed many times. So everything that changes is a function of film time T:

    @live
    def door(T): hinge.rotation_euler.z = radians(80) * ease(T, 2.0, 3.1)

Never read the last frame and never use random without a seed: frames are filmed in any order.
"""
import math
import os
import random
import sys
from math import cos, pi, radians, sin

import bpy
from mathutils import Euler, Vector

D = bpy.data
LIVE = []
DRAFT = False  # True during a rehearsal: quick pictures, for shapes and movement only


def live(f):
    """Register a function of film time. It runs before every frame."""
    LIVE.append(f)
    return f


def clock(T):
    for f in LIVE:
        f(T)


def ease(T, a, b, lo=0.0, hi=1.0):
    """0 to 1 between two moments, starting and landing softly"""
    x = min(1.0, max(0.0, (T - a) / (b - a)))
    return lo + (hi - lo) * x * x * x * (x * (6 * x - 15) + 10)


def keys(T, points):
    """keys(T, [(0, a), (2, b), (5, c)]): numbers or tuples, eased between the moments"""
    if T <= points[0][0]:
        return points[0][1]
    for (a, u), (b, v) in zip(points, points[1:]):
        if T <= b:
            k = ease(T, a, b)
            return tuple(p + (q - p) * k for p, q in zip(u, v)) if isinstance(u, (tuple, list)) else u + (v - u) * k
    return points[-1][1]


# ---------------------------------------------------------------- the stage


def fresh(width, height, fps=30, samples=96, draft=False):
    """An empty stage and the best renderer this machine has. draft: the quick one, for a rehearsal"""
    global DRAFT
    bpy.ops.wm.read_factory_settings(use_empty=True)
    LIVE.clear()
    DRAFT = draft
    s = bpy.context.scene
    r, c = s.render, s.cycles
    r.resolution_x, r.resolution_y, r.fps = width, height, fps
    if sys.platform != 'darwin':  # without a screen or a graphics card, bloom() on the card ends Blender on the spot
        r.compositor_device = 'CPU'
    if draft:
        slow = os.environ.get('OPUS_CINEMA_DRAFT') == 'cycles'  # for machines without a graphics card
        r.engine = 'CYCLES' if slow else 'BLENDER_EEVEE'
        c.samples, c.use_denoising, c.max_bounces = 8, True, 2
        s.eevee.taa_render_samples = 8
        s.view_settings.view_transform = 'Standard'  # colours stay the colours you gave the actors
        r.image_settings.file_format, r.image_settings.quality = 'JPEG', 94
        w = s.world = D.worlds.new('draft')
        w.use_nodes = True
        w.node_tree.nodes['Background'].inputs[0].default_value = (0.42, 0.47, 0.55, 1)
        w.node_tree.nodes['Background'].inputs[1].default_value = 0.55
        return s
    r.engine = 'CYCLES'
    r.use_persistent_data = True  # keep the set in memory from frame to frame
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('METAL', 'OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
        try:
            prefs.compute_device_type = kind
        except TypeError:  # not in this build
            continue
        prefs.get_devices()
        if any(d.type == kind for d in prefs.devices):
            for d in prefs.devices:
                d.use = d.type == kind
            c.device = 'GPU'
            print(f'CAMERA {kind}: ' + ', '.join(d.name for d in prefs.devices if d.use), flush=True)
            break
    else:
        print('CAMERA processor only: slow', flush=True)
    c.samples, c.use_adaptive_sampling, c.adaptive_threshold = samples, True, 0.02
    c.use_denoising, c.denoiser, c.denoising_input_passes = True, 'OPENIMAGEDENOISE', 'RGB_ALBEDO_NORMAL'
    c.denoising_use_gpu = c.device == 'GPU'
    c.sample_clamp_indirect, c.max_bounces, c.volume_bounces = 6, 8, 1
    c.caustics_reflective = c.caustics_refractive = False
    s.view_settings.view_transform = 'AgX'  # film-like: bright lights go white, not neon
    s.view_settings.look = 'AgX - Medium High Contrast'
    r.image_settings.file_format = 'PNG'
    return s


def exposure(stops):
    bpy.context.scene.view_settings.exposure = stops


def put(o, parent=None):
    bpy.context.scene.collection.objects.link(o)
    if parent:
        o.parent = parent
    return o


def pivot(name, at=(0, 0, 0), turn=(0, 0, 0), scale=1.0, parent=None):
    """An invisible handle to hang things on. turn in degrees; a number turns around the vertical"""
    e = put(D.objects.new(name, None), parent)
    e.location, e.scale = at, (scale,) * 3
    e.rotation_euler = [radians(a) for a in (turn if isinstance(turn, (tuple, list)) else (0, 0, turn))]
    return e


# ---------------------------------------------------------------- things

_library = {}


def pieces(file):
    """The meshes of the user's own 3D file (.glb or .gltf), off stage: {name: object}"""
    if file not in _library:
        before = set(D.objects)
        bpy.ops.import_scene.gltf(filepath=file)
        new = [o for o in D.objects if o not in before]
        bpy.context.view_layer.update()
        where, parts = {o: o.matrix_world.copy() for o in new}, {}
        for o in new:
            if o.type == 'MESH':
                o.parent = None  # its place in the file, whatever it was hanging on
                o.matrix_world = where[o]
                name = o.name.split('.')[0]
                parts[o.name if name in parts else name] = o
        for o in new:
            for c in list(o.users_collection):
                c.objects.unlink(o)
        _library[file] = parts
    return _library[file]


def copy(o, parent, at=(0, 0, 0)):
    """Another one of the same. Costs almost no memory."""
    n = put(D.objects.new(o.name, o.data), parent)
    n.location, n.scale, n.rotation_mode = at, o.scale, o.rotation_mode
    n.rotation_quaternion, n.rotation_euler = o.rotation_quaternion, o.rotation_euler
    return n


def prop(file, at=(0, 0, 0), turn=0, scale=1.0, only=None, parent=None):
    """The user's own object, for example their product: prop(f.file('assets', 'bottle.glb'), at=(0, 0, 0.8)).
    only: names of the parts to use, when a file holds several versions"""
    e = pivot(os.path.basename(file), at, turn, scale, parent)
    for name, o in pieces(file).items():
        if only is None or name in only:
            copy(o, e, o.location)
    return e


def size(e):
    """Real size of a prop, (x, y, z), and its lowest corner"""
    bpy.context.view_layer.update()
    p = [o.matrix_world @ Vector(c) for o in e.children_recursive if o.type == 'MESH' for c in o.bound_box]
    lo = Vector(min(v[k] for v in p) for k in range(3))
    return Vector(max(v[k] for v in p) for k in range(3)) - lo, lo


def box(name, dims, at, material, parent=None, bevel=0.004, turn=(0, 0, 0)):
    """A block. The bevel is what catches the light: real edges are never sharp"""
    x, y, z = (v / 2 for v in dims)
    me = D.meshes.new(name)
    me.from_pydata(
        [(a * x, b * y, c * z) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)],
        [],
        [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)],
    )
    me.materials.append(material)
    o = put(D.objects.new(name, me), parent)
    o.location, o.rotation_euler = at, [radians(a) for a in turn]
    if bevel:
        me.polygons.foreach_set('use_smooth', [True] * 6)
        b = o.modifiers.new('bevel', 'BEVEL')
        b.width, b.segments, b.harden_normals = bevel, 3 if bevel < 0.01 else 8, True  # flat faces, round edges
    return o


def words(text, at, height, material, parent=None, font=None, turn=(90, 0, 0), depth=0.001, spacing=1.0, align='CENTER'):
    """Letters as an object: a sign, a label, a neon"""
    t = D.curves.new('words', 'FONT')
    t.body, t.size, t.extrude, t.space_character = text, height, depth, spacing
    t.align_x, t.align_y = align, 'CENTER'
    if font:
        t.font = D.fonts.load(font, check_existing=True)
    t.materials.append(material)
    o = put(D.objects.new('words', t), parent)
    o.location, o.rotation_euler = at, [radians(a) for a in turn]
    return o


# ---------------------------------------------------------------- materials


class Nodes:
    """Terse shader maths: n = Nodes(tree); n.math('MULTIPLY', a, b)"""

    def __init__(self, tree):
        self.t = tree

    def set(self, socket, v):
        if isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, socket)
        elif v is not None:
            socket.default_value = v

    def new(self, kind, props=None, **inputs):
        n = self.t.nodes.new(kind)
        for k, v in (props or {}).items():
            setattr(n, k, v)
        for k, v in inputs.items():
            self.set(n.inputs[k.replace('_', ' ')], v)
        return n

    def math(self, op, *a, clamp=False):
        n = self.t.nodes.new('ShaderNodeMath')
        n.operation, n.use_clamp = op, clamp
        for i, v in enumerate(a):
            self.set(n.inputs[i], v)
        return n.outputs[0]

    def vec(self, op, *a):
        n = self.t.nodes.new('ShaderNodeVectorMath')
        n.operation = op
        for i, v in enumerate(a):
            self.set(n.inputs[3] if op == 'SCALE' and i == 1 else n.inputs[i], v)
        return n.outputs[1] if op in ('LENGTH', 'DISTANCE', 'DOT_PRODUCT') else n.outputs[0]

    def ramp(self, x, lo, hi, a=0.0, b=1.0):
        n = self.t.nodes.new('ShaderNodeMapRange')
        n.interpolation_type = 'SMOOTHSTEP'
        for i, v in enumerate((x, lo, hi, a, b)):
            self.set(n.inputs[i], v)
        return n.outputs[0]

    def times(self, a, b):
        """Two colours multiplied"""
        n = self.new('ShaderNodeMix', {'data_type': 'RGBA', 'blend_type': 'MULTIPLY'})
        for i, v in ((0, 1.0), (6, a), (7, b)):
            self.set(n.inputs[i], v)
        return n.outputs[2]

    def mix(self, k, a, b):
        """From colour a to colour b"""
        n = self.new('ShaderNodeMix', {'data_type': 'RGBA'})
        for i, v in ((0, k), (6, a), (7, b)):
            self.set(n.inputs[i], (*v, 1) if isinstance(v, tuple) and len(v) == 3 else v)
        return n.outputs[2]

    def noise(self, at, scale, detail=5.0, rough=0.55):
        """Clouds between 0 and 1, `scale` of them in a metre"""
        return self.new('ShaderNodeTexNoise', Vector=at, Scale=scale, Detail=detail, Roughness=rough).outputs[0]

    def xyz(self, x=0.0, y=0.0, z=0.0):
        return self.new('ShaderNodeCombineXYZ', X=x, Y=y, Z=z).outputs[0]

    def image(self, file, at, color=True):
        n = self.t.nodes.new('ShaderNodeTexImage')
        n.image = D.images.load(file, check_existing=True)
        if not color:
            n.image.colorspace_settings.name = 'Non-Color'
        self.set(n.inputs[0], at)
        return n.outputs[0]

    def value(self, f):
        """A number inside a material that follows film time: n.value(lambda T: ...)"""
        out = self.t.nodes.new('ShaderNodeValue').outputs[0]
        live(lambda T: setattr(out, 'default_value', f(T)))
        return out


def blank(name):
    """A material with nothing in it: (material, Nodes, connect the last shader here)"""
    m = D.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes.clear()
    n = Nodes(m.node_tree)
    return m, n, n.new('ShaderNodeOutputMaterial').inputs[0]


def matter(name, color=(0.5, 0.5, 0.5), rough=0.5, metal=0.0, **more):
    """Paint, metal, plastic, clear glass. more: any input of Blender's Principled shader, with _ for spaces"""
    m = D.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF'].inputs
    b['Base Color'].default_value, b['Roughness'].default_value, b['Metallic'].default_value = (*color, 1), rough, metal
    for k, v in more.items():
        b[k.replace('_', ' ')].default_value = v
    return m


def glow(name, color, strength):
    """Something that is a light. strength: a number, or a function of film time"""
    m, n, out = blank(name)
    e = n.new('ShaderNodeEmission', Color=(*(kelvin(color) if isinstance(color, (int, float)) else color), 1))
    n.set(e.inputs[1], n.value(strength) if callable(strength) else strength)
    n.set(out, e.outputs[0])
    return m


def pane(m='pane', tint=(0.8, 0.85, 0.85), mirror=0.12):
    """Window glass: light goes through, and the street is still reflected. It can also take the place of a material"""
    m = D.materials.new(m) if isinstance(m, str) else m
    m.use_nodes = True
    m.node_tree.nodes.clear()
    n = Nodes(m.node_tree)
    f = n.new('ShaderNodeFresnel', IOR=1.5).outputs[0]
    mix = n.new('ShaderNodeMixShader')
    n.set(mix.inputs[0], n.math('ADD', f, mirror, clamp=True))
    n.set(mix.inputs[1], n.new('ShaderNodeBsdfTransparent', Color=(*tint, 1)).outputs[0])
    n.set(mix.inputs[2], n.new('ShaderNodeBsdfAnisotropic', Roughness=0.04).outputs[0])
    n.set(n.new('ShaderNodeOutputMaterial').inputs[0], mix.outputs[0])
    return m


SKINS = ('asphalt', 'concrete', 'paving', 'brick', 'plaster', 'wood', 'iron')


def _skin(n, kind, seed):
    """What a surface is made of, worked out at every point: (colour, roughness 0..1, height 0..1, depth in metres)"""
    if kind not in SKINS:
        raise SystemExit(f'No surface "{kind}". Have: {", ".join(SKINS)}')
    place = n.new('ShaderNodeTexCoord')
    P = n.vec('ADD', place.outputs['Object'], (seed * 3.7, seed * 5.3, seed * 1.9))
    p, face = n.new('ShaderNodeSeparateXYZ', Vector=P).outputs, n.new('ShaderNodeSeparateXYZ', Vector=place.outputs['Normal']).outputs
    # stones and boards lie flat on whatever they cover: u runs along it, v runs up a wall or away on a floor
    flat = n.math('GREATER_THAN', n.math('ABSOLUTE', face[2]), 0.7)
    side = n.math('GREATER_THAN', n.math('ABSOLUTE', face[0]), 0.7)
    pick = lambda k, a, b: n.math('ADD', a, n.math('MULTIPLY', k, n.math('SUBTRACT', b, a)))
    u, v = pick(n.math('MULTIPLY', side, n.math('SUBTRACT', 1.0, flat)), p[0], p[1]), pick(flat, p[2], p[1])
    add, sub, mul = (lambda a, b, op=op: n.math(op, a, b) for op in ('ADD', 'SUBTRACT', 'MULTIPLY'))
    clouds, grain = n.noise(P, 0.7), n.noise(P, 160, 3)

    def cells(scale, at=P, feature='F1'):
        c = n.new('ShaderNodeTexVoronoi', {'feature': feature}, Vector=at, Scale=scale)
        return c.outputs['Distance'], None if feature != 'F1' else n.new('ShaderNodeSeparateColor', Color=c.outputs['Color']).outputs[0]

    def cracks(scale, width):  # thin lines that wander: 1 in the crack
        bent = n.vec('ADD', P, n.vec('SCALE', n.new('ShaderNodeTexNoise', Vector=P, Scale=2.3, Detail=6.0).outputs[1], 0.45))
        return mul(n.ramp(cells(scale, bent, 'DISTANCE_TO_EDGE')[0], width, 0), n.ramp(n.noise(P, 0.5), 0.5, 0.62))

    def laid(wide, high, gap, bond=0.5):
        """Bricks, slabs or boards of a real size: (which one 0..1, 1 in the joint)"""
        b = n.new('ShaderNodeTexBrick', {'offset': bond}, Vector=n.xyz(u, v), Scale=1.0, Mortar_Size=gap / 2, Mortar_Smooth=0.35, Brick_Width=wide, Row_Height=high)
        n.set(b.inputs['Color1'], (0, 0, 0, 1))
        n.set(b.inputs['Color2'], (1, 1, 1, 1))
        n.set(b.inputs['Mortar'], (0.5, 0.5, 0.5, 1))
        return n.new('ShaderNodeSeparateColor', Color=b.outputs[0]).outputs[0], b.outputs[1]

    if kind == 'asphalt':
        d, tone = cells(105)
        stone, crack = n.ramp(d, 0.62, 0.2), cracks(0.45, 0.008)
        c = n.mix(mul(stone, n.ramp(tone, 0.35, 1.0)), (0.021, 0.021, 0.023), (0.125, 0.12, 0.112))
        c = n.times(c, n.mix(clouds, (0.6, 0.6, 0.62), (1.35, 1.33, 1.3)))
        return n.mix(crack, c, (0.008, 0.008, 0.009)), sub(0.92, mul(stone, 0.2)), sub(mul(stone, 0.9), crack), 0.005
    if kind == 'concrete':
        d, tone = cells(38)
        pore, crack = mul(n.ramp(d, 0.2, 0.08), n.ramp(tone, 0.72, 0.76)), cracks(0.35, 0.005)
        c = n.mix(n.ramp(add(mul(clouds, 0.7), mul(n.noise(P, 6), 0.3)), 0.32, 0.68), (0.17, 0.165, 0.155), (0.34, 0.33, 0.31))
        return n.mix(n.math('MAXIMUM', pore, crack), c, (0.05, 0.048, 0.045)), add(0.62, mul(grain, 0.3)), sub(add(0.6, mul(grain, 0.25)), n.math('MAXIMUM', pore, crack)), 0.003
    if kind == 'paving':
        one, joint = laid(0.6, 0.4, 0.012)
        c = n.mix(add(mul(one, 0.55), mul(clouds, 0.45)), (0.12, 0.116, 0.11), (0.3, 0.29, 0.275))
        c = n.times(c, n.mix(n.noise(P, 34), (0.75, 0.75, 0.75), (1.2, 1.2, 1.2)))
        level = add(add(0.62, mul(one, 0.18)), mul(grain, 0.1))  # no two slabs lie at the same height
        return n.mix(joint, c, (0.03, 0.028, 0.024)), add(0.6, mul(grain, 0.3)), mul(level, sub(1.0, joint)), 0.007
    if kind == 'brick':
        one, joint = laid(0.225, 0.075, 0.011)
        c = n.mix(one, (0.15, 0.045, 0.026), (0.36, 0.135, 0.075))
        c = n.times(c, n.mix(n.noise(P, 30), (0.55, 0.52, 0.5), (1.35, 1.35, 1.35)))
        c = n.mix(joint, c, n.mix(n.noise(P, 55), (0.15, 0.14, 0.125), (0.34, 0.32, 0.29)))
        c = n.times(c, n.mix(n.ramp(clouds, 0.3, 0.7), (0.5, 0.48, 0.46), (1.1, 1.1, 1.1)))  # soot
        return c, add(0.7, mul(grain, 0.25)), add(mul(sub(1.0, joint), add(0.6, mul(one, 0.15))), mul(n.noise(P, 90, 4), 0.25)), 0.008
    if kind == 'plaster':
        runs = n.noise(n.xyz(mul(u, 5.5), mul(v, 0.5)), 1.0)  # what rain leaves under every ledge
        crack = cracks(0.4, 0.004)
        c = n.mix(n.ramp(add(mul(clouds, 0.5), mul(runs, 0.5)), 0.36, 0.64), (0.27, 0.245, 0.205), (0.52, 0.49, 0.44))
        return n.mix(crack, c, (0.1, 0.09, 0.075)), add(0.7, mul(grain, 0.25)), sub(add(mul(n.noise(P, 26), 0.6), mul(grain, 0.2)), mul(crack, 0.8)), 0.003
    if kind == 'wood':
        one, joint = laid(1.9, 0.135, 0.004, 0.37)
        at = n.xyz(add(mul(u, 1.6), mul(one, 37.0)), mul(v, 26.0), mul(one, 11.0))
        veins, fine = n.noise(at, 1.0, 4), n.noise(n.xyz(mul(u, 9.0), mul(v, 300.0), one), 1.0, 2)
        c = n.mix(add(mul(n.ramp(veins, 0.3, 0.7), 0.75), mul(fine, 0.25)), (0.085, 0.041, 0.018), (0.3, 0.17, 0.085))
        c = n.times(c, n.mix(one, (0.68, 0.66, 0.64), (1.15, 1.15, 1.15)))
        return n.mix(joint, c, (0.012, 0.008, 0.005)), add(0.34, mul(fine, 0.25)), sub(add(0.55, mul(add(veins, fine), 0.12)), joint), 0.003
    # iron: old paint that lost against the rain
    rust = n.ramp(add(mul(n.noise(P, 3.2, 8, 0.65), 0.75), mul(n.noise(P, 24), 0.25)), 0.5, 0.56)
    c = n.mix(n.noise(P, 42, 6, 0.7), (0.085, 0.024, 0.008), (0.33, 0.115, 0.032))
    return n.mix(rust, (0.022, 0.026, 0.027), c), add(0.3, mul(rust, 0.55)), add(0.4, mul(rust, n.noise(P, 60, 6, 0.7))), 0.003


def surface(kind, tint=(1, 1, 1), rough=1.0, bump=1.0, seed=0.0):
    """A material from formulas, in its real size, on floors and walls: asphalt, concrete, paving, brick, plaster, wood
    or iron. No pictures, so it never repeats and stays sharp up close. seed: another piece of the same stuff"""
    m = D.materials.new(kind)
    m.use_nodes = True
    n, b = Nodes(m.node_tree), m.node_tree.nodes['Principled BSDF']
    color, dull, height, deep = _skin(n, kind, seed)
    n.set(b.inputs['Base Color'], n.times(color, (*tint, 1)))
    n.set(b.inputs['Roughness'], n.math('MULTIPLY', dull, rough, clamp=True))
    n.set(b.inputs['Normal'], n.new('ShaderNodeBump', Strength=min(1.0, bump), Distance=deep * max(1.0, bump), Height=height).outputs[0])
    return m


def wet(kind, puddles=0.6, dark=0.45, seed=0.0, falling=True, tint=(1, 1, 1)):
    """The same surface after rain: darker, mirror-flat in the puddles, and rings where drops land. For floors."""
    m = D.materials.new('wet ' + kind)
    m.use_nodes = True
    n, b = Nodes(m.node_tree), m.node_tree.nodes['Principled BSDF']
    color, dull, height, deep = _skin(n, kind, seed)
    P = n.new('ShaderNodeTexCoord').outputs['Object']
    # water collects where the ground is low, on a scale of metres and again on a scale of millimetres
    low = n.noise(n.vec('ADD', P, (seed, seed, 0)), 0.42, 4.0)
    level = n.math('ADD', low, n.math('MULTIPLY', n.math('SUBTRACT', 0.5, height), 0.16))
    pool = n.ramp(level, 0.62 - puddles * 0.24, 0.67 - puddles * 0.24)
    dry = n.math('SUBTRACT', 1.0, pool)
    n.set(b.inputs['Base Color'], n.times(color, (dark * tint[0], dark * tint[1], dark * tint[2] * 1.03, 1)))
    n.set(b.inputs['Roughness'], n.math('ADD', n.math('MULTIPLY', n.math('MULTIPLY', dull, 0.42), dry), 0.015))
    b.inputs['IOR'].default_value = 1.36
    stone = n.new('ShaderNodeBump', Strength=0.75, Distance=deep * 1.5)
    n.set(stone.inputs['Height'], n.math('MULTIPLY', height, n.math('ADD', n.math('MULTIPLY', dry, 0.985), 0.015)))
    last = stone.outputs[0]
    if falling:
        now, rings = n.value(lambda T: T), None
        for i, (scale, rate) in enumerate(((7.0, 1.7), (11.0, 2.3), (17.0, 2.9))):
            cell = n.new('ShaderNodeTexVoronoi', {'voronoi_dimensions': '2D'}, Scale=scale)
            n.set(cell.inputs['Vector'], n.vec('ADD', P, (i * 3.7, i * 5.1, 0)))
            chance = n.new('ShaderNodeSeparateColor', Color=cell.outputs['Color']).outputs[0]
            start = n.math('MULTIPLY', chance, 13.7)
            age = n.math('FRACT', n.math('ADD', n.math('MULTIPLY', now, rate), start))
            d = cell.outputs['Distance']
            x = n.math('SUBTRACT', d, n.math('MULTIPLY', age, 0.42))
            wave = n.math('SINE', n.math('MULTIPLY', x, 62.0))
            wave = n.math('MULTIPLY', wave, n.math('EXPONENT', n.math('MULTIPLY', n.math('MULTIPLY', x, x), -420.0)))
            fade = n.math('MULTIPLY', n.math('SUBTRACT', 1.0, age), n.ramp(d, 0.5, 0.34))
            wave = n.math('MULTIPLY', wave, fade)
            rings = wave if rings is None else n.math('ADD', rings, wave)
        ripple = n.new('ShaderNodeBump', Strength=0.5, Distance=0.0022, Normal=last)
        n.set(ripple.inputs['Height'], n.math('MULTIPLY', rings, n.math('ADD', n.math('MULTIPLY', pool, 0.9), 0.1)))
        last = ripple.outputs[0]
    n.set(b.inputs['Normal'], last)
    return m


# ---------------------------------------------------------------- light


def kelvin(t):
    """Colour of a real lamp: candle 1850, sodium street lamp 2050, bulb 2700, daylight 5600, open shade 8000"""
    t /= 100
    r = 255 if t <= 66 else 329.7 * (t - 60) ** -0.1332
    g = 99.47 * math.log(t) - 161.1 if t <= 66 else 288.1 * (t - 60) ** -0.0755
    b = 255 if t >= 66 else 0 if t <= 19 else 138.5 * math.log(t - 10) - 305
    return tuple((min(255, max(0, v)) / 255) ** 2.2 for v in (r, g, b))


def lamp(at, watts, color=3200, size=0.1, aim=None, parent=None, kind=None):
    """size: a number for a bulb of that radius, (width, height) for a softbox. Big and near is soft, small is hard"""
    kind = kind or ('AREA' if isinstance(size, tuple) else 'POINT')
    l = D.lights.new(kind.lower(), kind)
    l.energy, l.color = watts, kelvin(color) if isinstance(color, (int, float)) else color
    if kind == 'AREA':
        l.shape = 'RECTANGLE'
        l.size, l.size_y = size if isinstance(size, tuple) else (size, size)
    else:
        l.shadow_soft_size = size
    o = put(D.objects.new(kind.lower(), l), parent)
    o.location = at
    if aim is not None:
        o.rotation_euler = (Vector(aim) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    return o


def sun(height, side, strength=4.0, color=5200, soft=0.5):
    """height above the horizon and direction, in degrees. soft: how big the sun is; 0.5 is a clear day, 5 is haze"""
    l = D.lights.new('sun', 'SUN')
    l.energy, l.color, l.angle = strength, kelvin(color), radians(soft)
    o = put(D.objects.new('sun', l))
    o.rotation_euler = (radians(90 - height), 0, radians(side))
    return o


def sky(height=-12, side=0, strength=1.0, clouds=0.5, tint=(1, 1, 1), glow=(0.5, 0.3, 0.16), stars=0.0, seed=0.0):
    """The sky all around, from formulas. It lights the set and is what shiny things reflect.

    height  of the sun over the horizon in degrees: 50 noon, 8 a low sun, 0 sunset, -12 night
    side    where the sun is, as in sun(). For its hard light and its shadows add a sun() of the same height
    clouds  0 clear, 0.5 broken, 1 closed. glow: what a town throws on the night's horizon. stars: 0 to 1
    """
    w = D.worlds.new('sky')
    bpy.context.scene.world = w
    w.use_nodes = True
    n = Nodes(w.node_tree)
    way = n.new('ShaderNodeTexCoord').outputs['Generated']
    up = n.new('ShaderNodeSeparateXYZ', Vector=way).outputs[2]
    day = ease(height, -9, 3)
    high = n.math('MAXIMUM', up, 0.0)
    low = n.math('EXPONENT', n.math('MULTIPLY', high, -7.0))  # 1 at the horizon, 0 overhead
    color = n.mix(low, (0.006, 0.011, 0.026), tuple(0.012 + 0.09 * v for v in glow))
    if stars:
        d = n.new('ShaderNodeTexVoronoi', Vector=way, Scale=190.0)
        big = n.new('ShaderNodeSeparateColor', Color=d.outputs['Color']).outputs[0]
        dot = n.math('MULTIPLY', n.ramp(d.outputs['Distance'], 0.13, 0.03), n.math('POWER', big, 9.0))
        color = n.mix(n.math('MULTIPLY', dot, stars, clamp=True), color, (1.6, 1.7, 2.0))
    if day > 0:
        air = n.new('ShaderNodeTexSky', {'sun_disc': False, 'sun_elevation': radians(max(height, 0.5)), 'sun_rotation': radians(180 - side)})
        color = n.mix(day, color, n.vec('SCALE', air.outputs[0], 0.12))
    if clouds:
        # a flat ceiling far above, seen from below: small and close together towards the horizon
        over = n.vec('SCALE', way, n.math('DIVIDE', 1.0, n.math('ADD', high, 0.12)))
        puffs = n.noise(n.vec('ADD', over, (seed * 7.1 + 3, seed * 3.3, 0)), 0.85, 8.0, 0.58)
        thick = n.math('MULTIPLY', n.ramp(puffs, 0.72 - 0.44 * clouds, 0.88 - 0.44 * clouds), n.ramp(up, 0.0, 0.05))
        red = ease(height, 14, 0)  # a low sun colours them from below
        sunlit = [a + (b - a) * red for a, b in zip((0.95, 0.93, 0.9), (0.62, 0.27, 0.15))]
        shaded = [a + (b - a) * red for a, b in zip((0.3, 0.32, 0.36), (0.09, 0.075, 0.105))]
        lit = tuple(0.02 + 0.05 * g + day * v for g, v in zip(glow, sunlit))
        shade = tuple(0.009 + 0.02 * g + day * v for g, v in zip(glow, shaded))
        color = n.mix(n.math('MULTIPLY', thick, 0.94), color, n.mix(n.ramp(puffs, 0.45, 0.78), lit, shade))
    back = w.node_tree.nodes['Background']
    n.set(back.inputs[0], n.times(color, (*tint, 1)))
    back.inputs[1].default_value = strength


# ---------------------------------------------------------------- air


def mist(lo, hi, density=0.014, forward=0.65, color=(0.85, 0.92, 1)):
    """Air you can see. It turns lamps into cones and gives distance. 0.01 is a damp night, 0.05 is fog"""
    m = D.materials.new('mist')
    m.use_nodes = True
    m.node_tree.nodes.clear()
    n = Nodes(m.node_tree)
    v = n.new('ShaderNodeVolumeScatter', Color=(*color, 1), Density=density, Anisotropy=forward)
    n.set(n.new('ShaderNodeOutputMaterial').inputs['Volume'], v.outputs[0])
    return box('mist', [b - a for a, b in zip(lo, hi)], [(a + b) / 2 for a, b in zip(lo, hi)], m, bevel=0)


def _falling(name, material, lo, hi, layers, count, wind, seed, blade):
    """Layers with different speeds never line up again within a shot, so the pattern doesn't repeat"""
    H = hi[2] - lo[2]
    for k, speed in enumerate(layers):
        R, V, F = random.Random(seed + k), [], []
        for _ in range(count // len(layers)):
            x, y, z = R.uniform(lo[0], hi[0]), R.uniform(lo[1], hi[1]), R.uniform(0, H)
            for zz in (z, z + H):
                blade(R, V, F, x, y, zz, speed)
        me = D.meshes.new(name)
        me.from_pydata(V, [], F)
        me.materials.append(material)
        o = put(D.objects.new(name, me))
        o.visible_shadow = False

        def fall(T, o=o, speed=speed):
            d = (speed * T) % H
            o.location = (wind[0] / speed * d, wind[1] / speed * d, lo[2] - d)

        live(fall)


def rain(lo, hi, count=30000, wind=(-0.9, 0.25), seed=3, width=0.0011):
    """Drops as the streaks a shutter makes of them. You only see them where light comes from behind: put a lamp there"""
    m, n, out = blank('rain')
    mix, thin = n.new('ShaderNodeMixShader', Fac=0.5), n.new('ShaderNodeMixShader', Fac=0.55)
    n.set(mix.inputs[1], n.new('ShaderNodeBsdfTranslucent', Color=(0.9, 0.94, 1, 1)).outputs[0])
    n.set(mix.inputs[2], n.new('ShaderNodeBsdfAnisotropic', Roughness=0.2).outputs[0])
    n.set(thin.inputs[1], n.new('ShaderNodeBsdfTransparent').outputs[0])
    n.set(thin.inputs[2], mix.outputs[0])
    n.set(out, thin.outputs[0])

    def streak(R, V, F, x, y, z, speed):
        length, w = speed / 60 * R.uniform(0.75, 1.1), width * R.uniform(0.6, 1.5)
        sx, sy = wind[0] / speed * length, wind[1] / speed * length
        for ax, ay in ((w, 0), (0, w)):
            j = len(V)
            V += [(x - ax, y - ay, z), (x + ax, y + ay, z)]
            V += [(x + ax - sx, y + ay - sy, z + length), (x - ax - sx, y - ay - sy, z + length)]
            F.append((j, j + 1, j + 2, j + 3))

    _falling('rain', m, lo, hi, (7.1, 8.3, 9.4), count, wind, seed, streak)


def dust(lo, hi, count=500, seed=7, size=0.0007):
    """Motes that hang in a beam of light. They drift on slow currents and never fall"""
    m, R = matter('dust', (0.9, 0.87, 0.8), 0.6), random.Random(seed)
    me = D.meshes.new('mote')
    k = size
    me.from_pydata(
        [(k, 0, 0), (-k, 0, 0), (0, k, 0), (0, -k, 0), (0, 0, k), (0, 0, -k)],
        [],
        [(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)],
    )
    me.materials.append(m)
    for _ in range(count):
        o, p = put(D.objects.new('mote', me)), Vector(R.uniform(a, b) for a, b in zip(lo, hi))
        o.scale, a, v = (R.uniform(0.5, 1.8),) * 3, [R.uniform(0, 2 * pi) for _ in range(3)], R.uniform(0.15, 0.5)

        def drift(T, o=o, p=p, a=a, v=v):
            o.location = p + Vector((sin(T * v + a[0]), sin(T * v * 0.8 + a[1]), sin(T * v * 0.6 + a[2]))) * 0.035

        live(drift)


# ---------------------------------------------------------------- the camera


def camera(path, lens=35, stop=2.0, focus=None, sway=0.004, squeeze=1.0, roll=0.0, seed=1.0):
    """A real camera on a heavy arm.

    path    (place, aim), or a function of film time that gives them
    lens    millimetres, for a picture as tall (or wide) as super 35 film: 18 wide, 35 normal, 50 to 85 close
    stop    f-number: 1.4 melts the background, 8 keeps everything
    focus   the point that is sharp, or a function of film time: that is a focus pull. Default: what it looks at
    sway    metres it drifts, like an operator breathing. 0 for a locked tripod, 0.02 for a nervous shoulder
    squeeze 1.3 to 2 gives the tall oval lights of anamorphic cinema lenses
    """
    c = D.cameras.new('camera')
    c.lens, c.sensor_width, c.sensor_height, c.clip_start = lens, 24.9, 24.9, 0.02
    c.dof.use_dof, c.dof.aperture_fstop, c.dof.aperture_ratio, c.dof.aperture_blades = not DRAFT, stop, squeeze, 9
    c.clip_end = 5000 if DRAFT else 1000
    o = put(D.objects.new('camera', c))
    go = path if callable(path) else lambda T: path

    def film(T):
        at, aim = (Vector(v) for v in go(T))
        breath = Vector((sin(T * 1.1 + seed), sin(T * 0.83 + seed * 2), sin(T * 1.37 + seed * 3))) * sway
        o.location = at + breath
        look = (aim + breath * 0.4 - o.location).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
        o.rotation_euler = (look @ Euler((0, 0, radians(roll))).to_matrix().to_4x4()).to_euler()
        sharp = Vector((focus(T) if callable(focus) else focus) or aim)
        c.dof.focus_distance = (sharp - o.location).length

    live(film)
    return o


def bloom(strength=0.35, size=0.5, threshold=1.2):
    """Bright lights spill inside the lens. It is what tells the eye that a lamp is really bright"""
    s, t = bpy.context.scene, D.node_groups.new('lens', 'CompositorNodeTree')
    s.compositing_node_group = t
    t.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    a, g, out = (t.nodes.new(k) for k in ('CompositorNodeRLayers', 'CompositorNodeGlare', 'NodeGroupOutput'))
    for k, v in {'Type': 'Bloom', 'Quality': 'High', 'Threshold': threshold, 'Strength': strength, 'Size': size}.items():
        g.inputs[k].default_value = v
    t.links.new(a.outputs['Image'], g.inputs['Image'])
    t.links.new(g.outputs['Image'], out.inputs[0])
