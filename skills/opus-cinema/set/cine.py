"""A film set on top of Blender. Metres, seconds, kelvin, f-stops. X right, Y away from the camera, Z up.

A set is built once and filmed many times. So everything that changes is a function of film time T:

    @live
    def door(T): hinge.rotation_euler.z = radians(80) * ease(T, 2.0, 3.1)

Never read the last frame and never use random without a seed: frames are filmed in any order.
"""
import math
import os
import random
from math import cos, pi, radians, sin

import bpy
from mathutils import Euler, Vector

D = bpy.data
LIVE = []
DRAFT = False  # True while filming a rough draft for the AI camera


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
    """An empty stage and the best renderer this machine has. draft: the quick one, for shapes and movement only"""
    global DRAFT
    bpy.ops.wm.read_factory_settings(use_empty=True)
    LIVE.clear()
    DRAFT = draft
    s = bpy.context.scene
    r, c = s.render, s.cycles
    r.resolution_x, r.resolution_y, r.fps = width, height, fps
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


# ---------------------------------------------------------------- real things

_library = {}


def pieces(folder):
    """The meshes of a downloaded prop, off stage: {name: object}. For kits, where you choose the parts."""
    if folder not in _library:
        before = set(D.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(folder, os.path.basename(folder) + '.gltf'))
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
        _library[folder] = parts
    return _library[folder]


def copy(o, parent, at=(0, 0, 0)):
    """Another one of the same. Costs almost no memory."""
    n = put(D.objects.new(o.name, o.data), parent)
    n.location, n.scale, n.rotation_mode = at, o.scale, o.rotation_mode
    n.rotation_quaternion, n.rotation_euler = o.rotation_quaternion, o.rotation_euler
    return n


def prop(folder, at=(0, 0, 0), turn=0, scale=1.0, only=None, parent=None):
    """Put a downloaded prop on the set. only: names of the parts to use, when a file holds several versions"""
    e = pivot(os.path.basename(folder), at, turn, scale, parent)
    for name, o in pieces(folder).items():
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
    """Window glass: light goes through, and the street is still reflected. Give it a material of a prop to replace it"""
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


def _maps(folder):
    find = {'color': ('diff', 'col'), 'rough': ('rough',), 'normal': ('nor_gl',), 'height': ('disp',)}
    have = sorted(os.listdir(folder))
    return {k: next((os.path.join(folder, f) for f in have if f.startswith(w)), None) for k, w in find.items()}


def surface(folder, tile=2.0, tint=(1, 1, 1), rough=1.0, bump=0.7, turn=0.0):
    """A scanned surface, in real metres: tile is how much wall or floor one picture covers"""
    m = D.materials.new(os.path.basename(folder))
    m.use_nodes = True
    n, b, f = Nodes(m.node_tree), m.node_tree.nodes['Principled BSDF'], _maps(folder)
    place = n.new('ShaderNodeMapping', Vector=n.new('ShaderNodeTexCoord').outputs['Object'])
    place.inputs['Scale'].default_value, place.inputs['Rotation'].default_value[2] = (1 / tile,) * 3, radians(turn)
    at = place.outputs[0]

    def image(file, color):  # from three sides, so that walls and floors both work without unwrapping
        out = n.image(file, at, color)
        out.node.projection, out.node.projection_blend = 'BOX', 0.15
        return out

    n.set(b.inputs['Base Color'], n.times(image(f['color'], True), (*tint, 1)))
    if f['rough']:
        n.set(b.inputs['Roughness'], n.math('MULTIPLY', image(f['rough'], False), rough, clamp=True))
    if f['height']:
        h = n.new('ShaderNodeBump', Strength=bump, Distance=0.01, Height=image(f['height'], False))
        n.set(b.inputs['Normal'], h.outputs[0])
    return m


def wet(folder, tile=2.4, puddles=0.6, dark=0.4, seed=0.0, falling=True):
    """The same surface after rain: darker, mirror-flat in the puddles, and rings where drops land. For floors."""
    m = D.materials.new('wet ' + os.path.basename(folder))
    m.use_nodes = True
    n, b, f = Nodes(m.node_tree), m.node_tree.nodes['Principled BSDF'], _maps(folder)
    P = n.new('ShaderNodeTexCoord').outputs['Object']
    at = n.vec('SCALE', P, 1 / tile)
    height = n.image(f['height'], at, False)
    # water collects where the ground is low, on a scale of metres and again on a scale of millimetres
    low = n.new('ShaderNodeTexNoise', Vector=n.vec('ADD', P, (seed, seed, 0)), Scale=0.42, Detail=4.0, Roughness=0.55)
    level = n.math('ADD', low.outputs[0], n.math('MULTIPLY', n.math('SUBTRACT', 0.5, height), 0.16))
    pool = n.ramp(level, 0.62 - puddles * 0.24, 0.67 - puddles * 0.24)
    dry = n.math('SUBTRACT', 1.0, pool)
    n.set(b.inputs['Base Color'], n.times(n.image(f['color'], at), (dark, dark, dark * 1.03, 1)))
    rough = n.math('MULTIPLY', n.image(f['rough'], at, False), 0.42)
    n.set(b.inputs['Roughness'], n.math('ADD', n.math('MULTIPLY', rough, dry), 0.015))
    b.inputs['IOR'].default_value = 1.36
    stone = n.new('ShaderNodeBump', Strength=0.75, Distance=0.012)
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


def sky(file, strength=1.0, tint=(1, 1, 1), turn=0.0):
    """A real place photographed all around. It lights the set and is what shiny things reflect"""
    w = D.worlds.new('sky')
    bpy.context.scene.world = w
    w.use_nodes = True
    n = Nodes(w.node_tree)
    place = n.new('ShaderNodeMapping', Vector=n.new('ShaderNodeTexCoord').outputs['Generated'])
    place.inputs['Rotation'].default_value[2] = radians(turn)
    e = n.new('ShaderNodeTexEnvironment', Vector=place.outputs[0])
    e.image = D.images.load(file, check_existing=True)
    back = w.node_tree.nodes['Background']
    n.set(back.inputs[0], n.times(e.outputs[0], (*tint, 1)))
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
