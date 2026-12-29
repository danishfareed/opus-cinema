"""People, animals and machines, built and moved by code. The shapes are still simple, the movement is not: feet stay
where they land, weight goes over the leg that carries it, heads turn before bodies do.

In the rehearsal they play as coloured figures. On film they hold from behind, in silhouette, far away, in shadow, or as
a hand. Not yet as a face in the light: stage the shot so that nobody misses it.

    keeper = person('keeper', YELLOW, 1.78, [(0, (0, 4)), (3, (0, 1))])     walks from A to B, then stands
    keeper.look([(3.0, None), (3.6, (0, 40, 25))])                          then lifts the head
    keeper.hand('right', [(3.2, None), (3.9, (0.4, 0.6, 1.1))])             and takes hold of the rail

Give every actor its own strong colour in the rehearsal and leave the set grey, so that everybody can tell who is who.
A colour may also be a material: person('her', YELLOW if f.draft else matter('wool', (0.02, 0.03, 0.03), 0.95), ...)
Places are (x, y) on the floor in metres, points are (x, y, z), moments are film time.
"""
from bisect import bisect_right

import numpy as np
from mathutils import Matrix, Quaternion

from cine import *

ORANGE, BLUE, YELLOW, GREEN = (0.9, 0.2, 0.02), (0.02, 0.12, 0.8), (0.95, 0.6, 0.02), (0.03, 0.5, 0.08)
RED, PINK, PURPLE, CYAN = (0.75, 0.01, 0.01), (0.9, 0.2, 0.45), (0.25, 0.04, 0.6), (0.02, 0.6, 0.7)
WHITE, GREY, DARK, SKIN = (0.8, 0.8, 0.8), (0.3, 0.3, 0.31), (0.03, 0.03, 0.035), (0.75, 0.48, 0.34)
UP = Vector((0, 0, 1))


def flat(color, name='flat'):
    """Plain matte paint: all a rehearsal needs. A material goes through as it is"""
    if isinstance(color, bpy.types.Material):
        return color
    m = matter(name, color, 0.9)
    m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.1
    return m


# ---------------------------------------------------------------- shapes that hang between two points


def _loft(name, rings, material):
    """rings: [(height, radius x, radius y)] along Z"""
    n, V, F = 12, [], []
    for z, a, b in rings:
        V += [(a * cos(2 * pi * i / n), b * sin(2 * pi * i / n), z) for i in range(n)]
    for r in range(len(rings) - 1):
        for i in range(n):
            j = (i + 1) % n
            F.append((r * n + i, r * n + j, r * n + n + j, r * n + n + i))
    F += [tuple(range(n))[::-1], tuple(range(len(V) - n, len(V)))]
    me = D.meshes.new(name)
    me.from_pydata(V, [], F)
    me.polygons.foreach_set('use_smooth', [True] * len(F))
    me.materials.append(material)
    return put(D.objects.new(name, me))


def limb(name, r0, r1, material, flat_by=1.0):
    """A rounded bar of length 1. between() stretches it from one joint to another"""
    o = _loft(name, [(0, r0 * 0.7, r0 * 0.7 * flat_by), (0.08, r0, r0 * flat_by)]
              + [(0.92, r1, r1 * flat_by), (1, r1 * 0.7, r1 * 0.7 * flat_by)], material)
    return o


def ball(name, size, material):
    """An egg: size is (width, depth, height)"""
    k = [(-cos(pi * i / 8) / 2 * size[2], max(0.002, sin(pi * i / 8) / 2)) for i in range(9)]
    return _loft(name, [(z, r * size[0], r * size[1]) for z, r in k], material)


def between(o, a, b, front=None):
    """Stretch a limb from a to b. front: the way its wide side faces"""
    d = Vector(b) - Vector(a)
    L = max(d.length, 1e-4)
    z = d / L
    x = (front or Vector((0, -1, 0))).cross(z)
    x = x.normalized() if x.length > 1e-3 else z.orthogonal().normalized()
    R = Matrix((x, z.cross(x), z)).transposed().to_4x4()
    return Matrix.Translation(a) @ R @ Matrix.Diagonal((1, 1, L, 1))


def _melt(name, parts, voxel, smooth):
    """One continuous shape out of many: limbs grow together at the joints, the way a sleeve hides an elbow. Returns the
    function that does it again when the parts have moved"""
    V, F, n = [], [], 0
    for o in parts:
        o.hide_render = True
        co = np.empty(len(o.data.vertices) * 3, np.float32)
        o.data.vertices.foreach_get('co', co)
        V.append(np.c_[co.reshape(-1, 3), np.ones(len(co) // 3, np.float32)])
        F += [[i + n for i in f.vertices] for f in o.data.polygons]
        n += len(V[-1])
    me = D.meshes.new(name)
    me.from_pydata(np.concatenate(V)[:, :3].tolist(), [], F)
    me.materials.append(parts[0].data.materials[0])
    whole = put(D.objects.new(name, me))
    grow = whole.modifiers.new('grow', 'REMESH')
    grow.mode, grow.voxel_size, grow.use_smooth_shade = 'VOXEL', voxel, True
    soft = whole.modifiers.new('soft', 'SMOOTH')
    soft.factor, soft.iterations = 0.5, smooth

    def melt():
        at = np.concatenate([v @ np.array(o.matrix_world, np.float32).T for v, o in zip(V, parts)])[:, :3]
        me.vertices.foreach_set('co', at.ravel())
        me.update()

    return melt


def _elbow(a, c, l1, l2, pole):
    """Where the knee or elbow goes, and how far the foot or hand really gets"""
    d = c - a
    r = min(max(d.length, abs(l1 - l2) + 1e-3), (l1 + l2) * 0.9995)
    d = d.normalized() if d.length > 1e-6 else -UP
    c = a + d * r
    x = (l1 * l1 - l2 * l2 + r * r) / (2 * r)
    side = pole - d * pole.dot(d)
    side = side.normalized() if side.length > 1e-4 else d.orthogonal().normalized()
    return a + d * x + side * math.sqrt(max(0.0, l1 * l1 - x * x)), c


def bar(a, b, r0, color, r1=None, parent=None):
    """A fixed round thing from a to b: a post, a tower, a tree trunk, a drum. r1: the radius at b"""
    o = _loft('bar', [(0, r0, r0), (1, r0 if r1 is None else r1, r0 if r1 is None else r1)], flat(color) if isinstance(color, tuple) else color)
    o.data.polygons.foreach_set('use_smooth', [len(p.vertices) == 4 for p in o.data.polygons])
    m = between(None, Vector(a), Vector(b))
    if parent:
        o.parent = parent
        o.matrix_local = m
    else:
        o.matrix_world = m
    return o


def tube(points, r, color, closed=False):
    """A bent pipe through points: a railing, a rope, a road, a river. points may be a function of film time"""
    c = D.curves.new('tube', 'CURVE')
    c.dimensions, c.bevel_depth, c.bevel_resolution = '3D', r, 2
    P = points(0) if callable(points) else points
    s = c.splines.new('POLY')
    s.points.add(len(P) - 1)
    s.use_cyclic_u = closed
    c.materials.append(flat(color) if isinstance(color, tuple) else color)
    lay = lambda P: s.points.foreach_set('co', [v for p in P for v in (*p, 1)])
    lay(P)
    if callable(points):
        live(lambda T: (lay(points(T)), c.update_tag()))
    return put(D.objects.new('tube', c))


def ring(at, radius, n=40):
    """Points of a flat circle, for tube(..., closed=True)"""
    return [(at[0] + radius * cos(2 * pi * i / n), at[1] + radius * sin(2 * pi * i / n), at[2]) for i in range(n)]


def beam(at, toward, length, r0, r1, color=(1, 0.85, 0.55), strength=0.5):
    """A shaft of light you can see. toward: a direction, or a function of film time that returns one. strength: the same"""
    m, n, out = blank('beam')
    mix = n.new('ShaderNodeMixShader', Fac=n.value(lambda T: strength(T) * 0.5) if callable(strength) else strength * 0.5)
    n.set(mix.inputs[1], n.new('ShaderNodeBsdfTransparent').outputs[0])
    n.set(mix.inputs[2], n.new('ShaderNodeEmission', Color=(*color, 1), Strength=1.6).outputs[0])
    n.set(out, mix.outputs[0])
    m.surface_render_method = 'BLENDED'
    o = _loft('beam', [(0, r0, r0), (1, r1, r1)], m)
    o.visible_shadow = False
    go = toward if callable(toward) else lambda T: toward
    a = Vector(at)

    def shine(T):
        o.matrix_world = between(None, a, a + Vector(go(T)).normalized() * length)

    live(shine)
    return o


# ---------------------------------------------------------------- getting from A to B


class Way:
    """A path walked in time. Points are (moment, place). It runs smoothly through them; the same place twice is a stop"""

    def __init__(self, points):
        self.P, self.t = [Vector(p) for _, p in points], [t for t, _ in points]
        turn, self.seg = [], []
        self.P = [p.to_3d() for p in self.P]
        # distances along a smooth curve through the places
        self.S, self.table = [0.0], [(0.0, self.P[0])]
        for i in range(len(self.P) - 1):
            a, b = self.P[i], self.P[i + 1]
            if (b - a).length > 1e-4:
                p = next((q for q in reversed(self.P[:i]) if (q - a).length > 1e-4), a - (b - a))
                n = next((q for q in self.P[i + 2:] if (q - b).length > 1e-4), b + (b - a))
                k, u, v = (b - a).length / 2, (b - p).normalized(), (n - a).normalized()
                for j in range(1, 25):
                    x = j / 24
                    h = (2 * x**3 - 3 * x * x + 1) * a + (x**3 - 2 * x * x + x) * k * 1.5 * u
                    q = h + (3 * x * x - 2 * x**3) * b + (x**3 - x * x) * k * 1.5 * v
                    self.table.append((self.table[-1][0] + (q - self.table[-1][1]).length, q))
            self.S.append(self.table[-1][0])
        # speed at every point: none at the ends and at stops, in between the calm average of its neighbours
        dt = [max(1e-6, b - a) for a, b in zip(self.t, self.t[1:])]
        v = [(b - a) / d for a, b, d in zip(self.S, self.S[1:], dt)]
        self.v = [0.0] + [0.0 if a * b <= 0 else 2 * a * b / (a + b) for a, b in zip(v, v[1:])] + [0.0]
        self.dist = [s for s, _ in self.table]
        # every walk between two stops gets a whole number of steps
        self.walks, i = [], 0
        while i < len(v):
            if v[i] <= 0:
                i += 1
                continue
            j = i
            while j < len(v) and v[j] > 0:
                j += 1
            self.walks.append((self.S[i], self.S[j], (self.S[j] - self.S[i]) / (self.t[j] - self.t[i])))
            i = j

    def far(self, T):
        """Metres travelled at a moment"""
        t = self.t
        if T <= t[0] or len(t) == 1:
            return 0.0
        if T >= t[-1]:
            return self.S[-1]
        i = bisect_right(t, T) - 1
        d = t[i + 1] - t[i]
        x = (T - t[i]) / d
        a, b, u, w = self.S[i], self.S[i + 1], self.v[i] * d, self.v[i + 1] * d
        return (2 * x**3 - 3 * x * x + 1) * a + (x**3 - 2 * x * x + x) * u + (3 * x * x - 2 * x**3) * b + (x**3 - x * x) * w

    def at(self, s):
        """The place at a distance; before the start and after the end it goes straight on"""
        T, d = self.table, self.dist
        if len(T) == 1:
            return T[0][1].copy()
        if s <= 0:
            return T[0][1] + (T[1][1] - T[0][1]).normalized() * s
        if s >= d[-1]:
            return T[-1][1] + (T[-1][1] - T[-2][1]).normalized() * (s - d[-1])
        i = min(bisect_right(d, s), len(T) - 1)
        (a, p), (b, q) = T[i - 1], T[i]
        return p.lerp(q, (s - a) / max(1e-9, b - a))

    def way(self, s, reach=0.3):
        """The direction of travel there, or None for somebody who never moves"""
        if len(self.table) == 1:
            return None
        return (self.at(s + reach) - self.at(s - reach)).normalized()


def _steps(way, s, height, side):
    """One foot: (how far along the path it is, how far through the air 0..1 or None when it carries weight)"""
    d = 0.0
    for a, b, v in way.walks:
        if s <= a:
            return a, None
        D_, v = b - a, min(v, 7)
        N = max(1, round(D_ / (height * min(0.95, 0.246 + 0.132 * v / (height / 1.75)))))
        L, x = D_ / N, (s - a) / D_ * N
        p = 2 * x if x < 0.5 else N + 2 * (x - N + 0.5) if x > N - 0.5 else x + 0.5
        if s < b - 1e-6:
            j = min(N, int(p))  # the step being taken now. Steps alternate; the last one brings the feet together
            land = lambda k: a if k < 0 else a + min(k + 1, N) * L
            if j % 2 == side:
                f = p - j
                return land(j - 2) + (land(j) - land(j - 2)) * ease(f, 0, 1), f
            return land(j - 1), None
        d = b
    return d, None


def _points(K, T, default):
    """[(moment, point or None)]: None is the natural pose, everything between is eased"""
    if not K:
        return default
    get = lambda p: default if p is None else Vector(p(T) if callable(p) else p)
    if T <= K[0][0]:
        return get(K[0][1])
    for (a, u), (b, v) in zip(K, K[1:]):
        if T <= b:
            return get(u).lerp(get(v), ease(T, a, b))
    return get(K[-1][1])


def _turn(z):
    return Matrix.Rotation(z, 4, 'Z')


class Actor:
    """What people and animals share: a path, a direction, something to look at, and a floor under the feet"""

    def __init__(self, name, height, path, floor):
        self.name, self.h = name, height
        self.way = Way(path if isinstance(path, list) else [(0, path)])
        self.floor = floor if callable(floor) else lambda x, y: floor
        self.K = {}
        self.parts, self.carrier, self.one = {}, None, []
        live(self._film)

    def face(self, keys):
        """[(moment, place or None)]: which way the body points. None: where it walks. A turn takes 0.6 s or more"""
        self.K['face'] = keys
        return self

    def look(self, keys):
        """[(moment, point or None)]: what the head looks at. A point may be a function of film time"""
        self.K['look'] = keys
        return self

    def tip(self, keys):
        """[(moment, degrees)]: falls over, forwards or (negative) backwards"""
        self.K['tip'] = keys
        return self

    def on(self, place):
        """Rides on something that moves: a function of film time that returns a Matrix, or an object"""
        self.carrier = place if callable(place) else lambda T: place.matrix_world
        return self

    def _num(self, k, T):
        return keys(T, self.K[k]) if self.K.get(k) else 0.0

    def _front(self, T, s):
        at = self.way.at(s)
        ahead = self.way.way(s) or Vector((0, -1, 0))
        if not self.K.get('face'):
            return ahead
        # turn by the shorter side, not through the middle
        A = lambda v: math.atan2(v.y, v.x)
        K, rest = self.K['face'], A(ahead)
        ang = lambda p: rest if p is None else A(Vector(p(T) if callable(p) else p).to_3d() - at)
        a = ang(K[0][1])
        for (t0, u), (t1, v) in zip(K, K[1:]):
            if T > t0:
                p, q = ang(u), ang(v)
                a = p + ((q - p + pi) % (2 * pi) - pi) * ease(T, t0, t1)
        return Vector((cos(a), sin(a), 0))

    def _film(self, T):
        M = self.pose(T)
        if self.K.get('tip'):
            s = self.way.far(T)
            at, f = self.way.at(s), self._front(T, s)
            at.z = self.floor(at.x, at.y)
            R = Matrix.Rotation(-radians(self._num('tip', T)), 4, f.cross(UP) * -1)
            W = Matrix.Translation(at) @ R @ Matrix.Translation(-at)
            M = {k: W @ m for k, m in M.items()}
        if self.carrier:
            C = self.carrier(T)
            M = {k: C @ m for k, m in M.items()}
        for k, m in M.items():
            self.parts[k].matrix_world = m
        for melt in self.one:
            melt()


# ---------------------------------------------------------------- people


# a head on film, in heights of the person: size (wide, deep, high), and where it sits (forwards, up) from the middle
PROFILE = {
    'skull': ((0.088, 0.108, 0.1), (0, 0.014)),
    'cheeks': ((0.07, 0.078, 0.084), (0.014, -0.024)),
    'brow': ((0.058, 0.02, 0.016), (0.043, 0.014)),
    'bridge': ((0.012, 0.018, 0.03), (0.049, 0.0)),
    'tip': ((0.017, 0.018, 0.013), (0.056, -0.011)),
    'lips': ((0.03, 0.014, 0.018), (0.048, -0.031)),
    'chin': ((0.03, 0.022, 0.02), (0.042, -0.053)),
}


def _hand(H, material, side):
    """A palm, four fingers and a thumb, a little apart. Its length is 1, as with every limb"""
    k, bones = 0.0052 * H, [((0, 0), 0.02 * H, 0.0, 0.56, 0.5)]
    bones += [((x * 0.0145 * H, 0), k, 0.4, end, 1) for x, end in ((-1, 0.9), (-0.35, 1.0), (0.35, 0.97), (1, 0.82))]
    bones.append(((side * 0.024 * H, 0.006 * H), k * 1.1, 0.12, 0.58, 1))
    me, V, F = D.meshes.new('hand'), [], []
    for (x, y), r, a, b, thin in bones:
        o = _loft('bone', [(a, r * 0.6, r * 0.6 * thin), (a + 0.05, r, r * thin), (b - 0.05, r * 0.9, r * 0.9 * thin), (b, r * 0.5, r * 0.5 * thin)], material)
        F += [[i + len(V) for i in f.vertices] for f in o.data.polygons]
        V += [(v.co.x + x, v.co.y + y, v.co.z) for v in o.data.vertices]
        D.objects.remove(o)
    me.from_pydata(V, [], F)
    me.materials.append(material)
    return put(D.objects.new('hand', me))


class Person(Actor):
    def __init__(self, name, color, height, path, floor, wear, skin):
        super().__init__(name, height, path, floor)
        H, c, s, dark = height, flat(color, name), flat(skin, 'skin'), flat(DARK, 'dark')
        P = self.parts
        P['hips'] = limb('hips', 0.075 * H, 0.075 * H, c, 0.9)
        P['belly'] = limb('belly', 0.082 * H, 0.088 * H, c, 0.72)
        P['chest'] = limb('chest', 0.09 * H, 0.105 * H, c, 0.66)
        P['shoulders'] = limb('shoulders', 0.042 * H, 0.042 * H, c)
        P['neck'] = limb('neck', 0.032 * H, 0.03 * H, s)
        P['head'] = ball('head', (0.088 * H, 0.108 * H, 0.132 * H), s)
        P['nose'] = limb('nose', 0.013 * H, 0.008 * H, s)
        P['eyes'] = limb('eyes', 0.010 * H, 0.010 * H, dark)
        P['jaw'] = limb('jaw', 0.012 * H, 0.012 * H, dark)
        for k in 'LR':
            P['arm' + k], P['fore' + k] = limb('arm', 0.036 * H, 0.029 * H, c), limb('fore', 0.029 * H, 0.021 * H, c)
            P['hand' + k] = limb('hand', 0.024 * H, 0.02 * H, s, 0.55)
            P['thigh' + k], P['shin' + k] = limb('thigh', 0.056 * H, 0.04 * H, c), limb('shin', 0.04 * H, 0.027 * H, c)
            P['foot' + k] = limb('foot', 0.03 * H, 0.026 * H, dark, 0.8)
        self.wear, self.let_go = wear, {}
        if 'hair' in wear:
            P['hair'] = ball('hair', (0.102 * H, 0.112 * H, 0.105 * H), dark)
        if 'long hair' in wear:
            P['tail'] = limb('hair', 0.048 * H, 0.03 * H, dark, 0.5)
            P['hair'] = ball('hair', (0.102 * H, 0.112 * H, 0.105 * H), dark)
        if 'bun' in wear:
            P['bun'] = ball('bun', (0.044 * H, 0.038 * H, 0.042 * H), dark)
            P['hair'] = ball('hair', (0.096 * H, 0.108 * H, 0.106 * H), dark)
        if 'hat' in wear:
            P['brim'], P['crown'] = limb('brim', 0.11 * H, 0.11 * H, c), limb('crown', 0.056 * H, 0.05 * H, c)
        if 'coat' in wear or 'dress' in wear:
            P['coat'] = limb('coat', 0.085 * H, 0.15 * H, c, 0.85)
        if 'pack' in wear:
            P['pack'] = limb('pack', 0.085 * H, 0.08 * H, flat(tuple(v * 0.4 for v in color) if isinstance(color, tuple) else color, 'pack'), 0.75)
        if 'cape' in wear:
            P['cape'] = limb('cape', 0.1 * H, 0.2 * H, c, 0.12)
        if isinstance(color, bpy.types.Material):  # on film: no painted face, and no gaps between the limbs
            for k in ('eyes', 'jaw', 'nose', 'head', 'handL', 'handR'):
                D.objects.remove(P.pop(k))
            for k, (dims, _) in PROFILE.items():
                P[k] = ball(k, [v * H for v in dims], s)
            P['handL'], P['handR'] = _hand(H, s, -1), _hand(H, s, 1)
            limbs = [k + side for side in 'LR' for k in ('arm', 'fore', 'thigh', 'shin')]
            self.one = [
                _melt(name, [P[k] for k in ('hips', 'belly', 'chest', 'shoulders', 'coat', *limbs) if k in P], 0.0075 * H, 9),
                _melt(name + ' head', [P[k] for k in ('neck', *PROFILE)], 0.0026 * H, 5),
                _melt(name + ' hands', [P['handL'], P['handR']], 0.002 * H, 3),
            ]
            hair = [P[k] for k in ('hair', 'bun') if k in P]
            if hair:
                self.one.append(_melt(name + ' hair', hair, 0.003 * H, 2))

    def hand(self, side, keys):
        """[(moment, point or None)] for 'left' or 'right': what it reaches for. None: hangs and swings"""
        self.K['hand' + side[0].upper()] = keys
        return self

    def carry(self, side, o, at=(0, 0, 0), turn=(0, 0, 0), until=None):
        """Put an object into a hand. until: the moment it lets go. The thing falls to the floor and stays there"""
        self.K['carry' + side[0].upper()] = (o, Matrix.Translation(at) @ Euler([radians(a) for a in turn]).to_matrix().to_4x4(), until)
        return self

    def sit(self, keys, seat=0.45):
        """[(moment, 0 standing .. 1 seated)] on something this high, which stands behind the feet. seat=0.1 is a crouch"""
        self.K['sit'], self.seat = keys, seat
        return self

    def bend(self, keys):
        """[(moment, degrees)]: the upper body leans forward"""
        self.K['bend'] = keys
        return self

    def talk(self, spans):
        """[(from, to)]: this one is speaking. The jaw moves, the head and a hand go with the words"""
        self.K['talk'] = spans
        return self

    def place(self, T):
        """Where the head is, for a camera or somebody else's look: lambda T: anna.place(T)"""
        s = self.way.far(T)
        p = self.way.at(s)
        z = self.floor(p.x, p.y) + 0.93 * self.h - self._num('sit', T) * (0.53 * self.h - getattr(self, 'seat', 0))
        v = Vector((p.x, p.y, z))
        return self.carrier(T) @ v if self.carrier else v

    def pose(self, T):
        H, way, s = self.h, self.way, self.way.far(T)
        speed = (way.far(T + 0.05) - way.far(T - 0.05)) / 0.1
        f = self._front(T, s)
        r, at = f.cross(UP), way.at(s)
        ground = lambda p: Vector((p.x, p.y, self.floor(p.x, p.y)))
        go = min(1.0, speed / (0.8 * H))
        run = ease(speed, 1.9, 3.2)
        sit, K = self._num('sit', T), self.K
        out = {}

        # feet: planted, or on their way to the next place
        ankle, foot, thigh, shin = 0.039 * H, 0.105 * H, 0.245 * H, 0.246 * H
        F, air, limit = {}, {}, 1e9
        for side, k in ((0, 'L'), (1, 'R')):
            d, a = _steps(way, s, H, side)
            w = way.way(d) or f
            lateral = w.cross(UP) * (0.055 - 0.02 * go) * H * (1 if k == 'R' else -1)
            if not way.walks or speed < 1e-3:
                lateral = r * 0.062 * H * (1 if k == 'R' else -1)
            p = ground(way.at(d) + lateral)
            lift = 0 if a is None else sin(pi * a) ** 1.3 * (0.05 + 0.09 * run) * H
            F[k], air[k] = p + UP * (ankle + lift), a
            if a is None:  # hips can't be higher than the leg that carries them is long. A runner takes off instead
                flat_ = (Vector((at.x, at.y, 0)) - Vector((p.x, p.y, 0))).length
                low = p.z + ankle + math.sqrt(max(0.01, ((thigh + shin) * 0.998) ** 2 - flat_**2))
                limit = min(limit, low + run * 0.8 * max(0, p.z + ankle + (thigh + shin) * 0.95 - low))
        base = ground(at).z
        hips = Vector((at.x, at.y, min(limit, base + ankle + (thigh + shin) * 0.988)))
        both = [k for k in 'LR' if air[k] is not None]
        if both and run > 0:  # a runner leaves the ground between two steps
            hips.z += run * 0.035 * H * abs(sin(pi * air[both[0]]))
        if sit:
            rest = Vector((at.x, at.y, base)) - f * 0.2 * H + UP * (self.seat + 0.07 * H)
            hips = hips.lerp(rest, sit) + f * 0.06 * H * sin(pi * min(1, max(0, sit)))
        sway = 0.012 * H * go * (0 if not both else (1 if air['L'] is not None else -1) * sin(pi * (air[both[0]])))
        hips += r * sway
        breath = 0.0025 * H * sin(T * 1.7 + len(self.name))
        turn = 0.0  # shoulders go against the hips
        if both:
            k = both[0]
            turn = (1 if k == 'L' else -1) * -cos(pi * air[k]) * (0.10 + 0.12 * run) * go
        lean = radians(self._num('bend', T)) + radians(3) * go + radians(11) * run + radians(24) * sin(pi * sit) ** 2 * (0 < sit < 1)
        up = (UP * cos(lean) + f * sin(lean)).normalized()
        waist, neck = hips + up * 0.11 * H, hips + up * (0.288 * H + breath)
        rs = Quaternion(UP, turn) @ r
        fs = rs.cross(up) * -1
        out['hips'] = between(self.parts['hips'], hips - r * 0.05 * H, hips + r * 0.05 * H, UP)
        out['belly'] = between(None, hips - up * 0.02 * H, waist + up * 0.03 * H, f)
        out['chest'] = between(None, waist, neck + up * 0.012 * H, fs)
        sh = {k: neck + rs * (0.118 * H * (1 if k == 'R' else -1)) - up * 0.012 * H for k in 'LR'}
        out['shoulders'] = between(None, sh['L'], sh['R'], up)

        # head
        talk = next((T - a for a, b in K.get('talk', []) if a <= T <= b), None)
        nod = 0 if talk is None else sin(talk * 5.1) * 0.5 + sin(talk * 8.3 + 1) * 0.5
        crown = neck + up * 0.045 * H
        skull = crown + up * 0.055 * H + f * 0.012 * H
        aim = _points(K.get('look'), T, skull + (f + up * 0.02) * 10) - skull
        side = max(-1.35, min(1.35, math.atan2(aim.dot(r), aim.dot(f))))
        rise = max(-0.9, min(1.05, math.atan2(aim.dot(up), math.hypot(aim.dot(r), aim.dot(f)))))
        q = Quaternion(up, -side) @ Quaternion(r, rise + nod * 0.05)
        hf, hu = q @ f, q @ up
        hr = hf.cross(hu)
        R = Matrix((hr, hf, hu)).transposed().to_4x4()
        out['neck'] = between(None, neck - up * 0.01 * H, skull - hu * 0.03 * H, f)
        out['head'] = Matrix.Translation(skull) @ R
        out['nose'] = between(None, skull + hf * 0.046 * H - hu * 0.004 * H, skull + hf * 0.068 * H - hu * 0.014 * H, hu)
        out['eyes'] = between(None, *(skull + hf * 0.046 * H + hu * 0.012 * H + hr * 0.022 * H * i for i in (-1, 1)), hu)
        open_ = 0 if talk is None else abs(sin(talk * 9.7)) * 0.012 * H
        jaw = skull + hf * 0.042 * H - hu * (0.036 * H + open_)
        out['jaw'] = between(None, jaw - hr * 0.012 * H, jaw + hr * 0.012 * H, hu)
        if self.one:  # the painted face belongs to the rehearsal
            for k in ('eyes', 'jaw', 'nose', 'head'):
                del out[k]
            for k, (_, (ahead, high)) in PROFILE.items():
                out[k] = Matrix.Translation(skull + (hf * ahead + hu * high) * H) @ R

        # legs
        for k in 'LR':
            hip = hips + r * 0.052 * H * (1 if k == 'R' else -1)
            splay = r * 0.12 * (1 if k == 'R' else -1)
            knee, end = _elbow(hip, F[k], thigh, shin, (f + splay).normalized())
            a = air[k]
            tilt = 0 if a is None else (-0.9 * sin(pi * min(1, a / 0.55)) if a < 0.55 else 0.45 * sin(pi * (a - 0.55) / 0.45)) * go
            w = (f + splay * 0.8).normalized()
            toe = w * cos(tilt) + UP * sin(tilt)
            heel = end - UP * ankle * 0.45 - toe * 0.035 * H
            out['thigh' + k], out['shin' + k] = between(None, hip, knee, f), between(None, knee, end, f)
            out['foot' + k] = between(None, heel, heel + toe * 0.15 * H, UP)

        # arms
        a1, a2 = 0.182 * H, 0.15 * H
        for k in 'LR':
            m = 1 if k == 'R' else -1
            swing = 0
            if both:  # the arm goes with the other leg
                j = both[0]
                swing = -cos(pi * air[j]) * (1 if j != k else -1)
            drop = -up * (0.31 - 0.10 * run) * H + r * m * (0.035 * H)
            natural = sh[k] + drop + f * (swing * (0.12 + 0.07 * run) * go + 0.03 + 0.06 * run) * H + UP * 0.06 * H * max(0, swing) * go
            if sit:
                natural = natural.lerp(hips + f * 0.2 * H + r * m * 0.07 * H + UP * 0.075 * H, ease(sit, 0.4, 1))
            if talk is not None and k == 'R':
                natural += (f * 0.09 + up * 0.10) * H * (0.6 + 0.4 * sin(talk * 3.1)) * ease(talk, 0, 0.5)
            goal = _points(K.get('hand' + k), T, natural)
            pole = (-f * 0.8 - UP * 0.5 + r * m * 0.55).normalized()
            el, wrist = _elbow(sh[k], goal, a1, a2, pole)
            out['arm' + k], out['fore' + k] = between(None, sh[k], el, f), between(None, el, wrist, f)
            along = (wrist - el).normalized()
            out['hand' + k] = between(None, wrist - along * 0.005 * H, wrist + along * 0.085 * H, r * m)
            if K.get('carry' + k):
                o, G, until = K['carry' + k]
                if until is not None and T > until:
                    if k not in self.let_go:
                        self.pose(until)
                        self.let_go[k] = o.matrix_world.copy()
                    M = self.let_go[k].copy()
                    low, p = min((M @ Vector(c)).z for c in o.bound_box), M.translation
                    M.translation.z -= min(max(0, low - self.floor(p.x, p.y)), 4.9 * (T - until) ** 2)
                    o.matrix_world = M
                else:
                    C = self.carrier(T) if self.carrier else Matrix()
                    face = Matrix((r, f, UP)).transposed().to_4x4()
                    o.matrix_world = C @ Matrix.Translation(wrist + along * 0.05 * H) @ face @ G

        # clothes
        if 'hair' in out or 'hair' in self.parts:
            out['hair'] = Matrix.Translation(skull + hu * 0.02 * H - hf * (0.013 if self.one else 0.012) * H) @ R
        if 'bun' in self.parts:
            out['bun'] = Matrix.Translation(skull - hf * 0.084 * H + hu * 0.022 * H) @ R
        if 'tail' in self.parts:
            out['tail'] = between(None, skull - hf * 0.045 * H, skull - hf * 0.062 * H - UP * 0.16 * H - f * 0.05 * H * go, hf)
        if 'brim' in self.parts:
            top = skull + hu * 0.036 * H
            out['brim'], out['crown'] = between(None, top, top + hu * 0.012 * H, hf), between(None, top, top + hu * 0.065 * H, hf)
        if 'coat' in self.parts:
            hem = hips - UP * (0.24 * (1 - sit * 0.75)) * H - f * 0.015 * H * go + f * 0.14 * H * sit
            out['coat'] = between(None, waist + up * 0.01 * H, hem, f)
        if 'pack' in self.parts:
            out['pack'] = between(None, waist - fs * 0.12 * H, neck - fs * 0.12 * H - up * 0.03 * H, fs)
        if 'cape' in self.parts:
            out['cape'] = between(None, neck - fs * 0.085 * H, hips - fs * (0.13 + 0.16 * go + 0.12 * run) * H - UP * 0.36 * H, fs)
        return out


def person(name, color, height=1.75, path=(0, 0), floor=0.0, wear=(), skin=SKIN):
    """path: a place, or [(moment, place), ...]. floor: a height, or a function (x, y) for stairs and hills.
    wear: any of 'hair', 'long hair', 'bun', 'hat', 'coat', 'dress', 'pack', 'cape'. They matter for the silhouette"""
    return Person(name, color, height, path, floor, (wear,) if isinstance(wear, str) else wear, skin)


# ---------------------------------------------------------------- animals and machines


class Beast(Actor):
    def __init__(self, name, color, height, length, path, floor, neck, tail, ears, bulk):
        super().__init__(name, height, path, floor)
        H, c, dark, P = height, flat(color, name), flat(DARK, 'dark'), self.parts
        self.L, self.neck, self.tail, b = length, neck, tail, bulk * H
        P['body'] = limb('body', 0.2 * b, 0.235 * b, c, 1.15)
        P['rump'], P['chest'] = ball('rump', (0.4 * b, 0.46 * b, 0.46 * b), c), ball('chest', (0.44 * b, 0.46 * b, 0.54 * b), c)
        P['neck'] = limb('neck', 0.15 * b, 0.1 * b, c)
        P['head'] = limb('head', 0.12 * b, 0.075 * b, c, 0.9)
        P['eyes'] = limb('eyes', 0.022 * b, 0.022 * b, dark)
        for i in range(3):
            P[f'tail{i}'] = limb('tail', (0.05 - i * 0.012) * b, (0.04 - i * 0.012) * b, c)
        if ears:
            for k in 'LR':
                P['ear' + k] = limb('ear', 0.04 * b, 0.012 * b, c, 0.5)
        self.ears = ears
        for k in ('FL', 'FR', 'BL', 'BR'):
            P['up' + k], P['low' + k] = limb('leg', 0.085 * b, 0.05 * b, c), limb('leg', 0.05 * b, 0.035 * b, c)
            P['paw' + k] = limb('paw', 0.045 * b, 0.04 * b, dark, 0.8)

    def place(self, T):
        s = self.way.far(T)
        p, f = self.way.at(s), self._front(T, s)
        return Vector((p.x, p.y, self.floor(p.x, p.y) + self.h * (1 + self.neck * 0.6))) + f * self.L * 0.65

    def pose(self, T):
        H, L, way, s = self.h, self.L, self.way, self.way.far(T)
        speed = (way.far(T + 0.05) - way.far(T - 0.05)) / 0.1
        go, out = min(1.0, speed / H), {}
        f, at = self._front(T, s), way.at(s)
        r = f.cross(UP)
        leg = 0.62 * H
        tops, bounce = {}, 0
        for end, m, flip in (('F', 0.5, 0), ('B', -0.5, 1)):
            for side, k in ((0, 'L'), (1, 'R')):
                d, a = _steps(way, s, H * 0.9, side ^ flip)
                w = way.way(d) or f
                p = way.at(d) + w * m * L + w.cross(UP) * 0.11 * H * (1 if k == 'R' else -1)
                p.z = self.floor(p.x, p.y) + 0.04 * H + (0 if a is None else sin(pi * a) * 0.11 * H)
                tops[end + k] = (p, a)
                bounce = bounce if a is None else sin(pi * a)
        z = lambda p: self.floor(p.x, p.y) + 0.72 * H - 0.02 * H * (1 - bounce) * go + 0.004 * H * sin(T * 1.9)
        front, back = at + f * L * 0.5, at - f * L * 0.5
        front.z, back.z = z(front) + 0.03 * H, z(back)
        out['body'], F = between(None, back, front, UP), Matrix((r, f, UP)).transposed().to_4x4()
        out['rump'], out['chest'] = Matrix.Translation(back) @ F, Matrix.Translation(front) @ F
        base = front + f * 0.12 * H + UP * 0.12 * H
        nod = 0.03 * H * sin(s / H * 5) * go
        top = base + (f * (0.35 + 0.25 * go) + UP * (0.9 - 0.35 * go)).normalized() * self.neck * H + UP * nod
        aim = _points(self.K.get('look'), T, top + f * 10 - UP * 1.5) - top
        side = max(-1.5, min(1.5, math.atan2(aim.dot(r), aim.dot(f))))
        rise = max(-1.0, min(0.9, math.atan2(aim.z, math.hypot(aim.dot(r), aim.dot(f)))))
        hf = Quaternion(UP, -side) @ Quaternion(r, rise) @ f
        hr = hf.cross(UP).normalized()
        hu = hr.cross(hf)
        out['neck'] = between(None, base - UP * 0.08 * H, top, f)
        out['head'] = between(None, top - hf * 0.09 * H, top + hf * 0.3 * H, hu)
        out['eyes'] = between(None, *(top + hf * 0.08 * H + hu * 0.075 * H + hr * 0.07 * H * i for i in (-1, 1)), hu)
        if self.ears:
            for k, m in (('L', -1), ('R', 1)):
                e = top - hf * 0.04 * H + hu * 0.08 * H + hr * m * 0.07 * H
                out['ear' + k] = between(None, e, e + (hu + hr * m * 0.3 - hf * 0.2).normalized() * self.ears * H, hf)
        p = back - f * 0.2 * H + UP * 0.12 * H
        for i in range(3):
            w = sin(T * (2.2 + 5 * go) - i * 0.9) * (0.25 + 0.15 * i)
            q = p + (-f + r * w - UP * (0.5 - 0.35 * go)).normalized() * self.tail * H / 3
            out[f'tail{i}'], p = between(None, p, q, UP), q
        for k, (p, a) in tops.items():
            hip = (front if k[0] == 'F' else back) + r * 0.11 * H * (1 if k[1] == 'R' else -1) - UP * 0.05 * H
            knee, end = _elbow(hip, p, leg * 0.52, leg * 0.6, f * (1 if k[0] == 'F' else -1))
            out['up' + k], out['low' + k] = between(None, hip, knee, f), between(None, knee, end, f)
            out['paw' + k] = between(None, end - f * 0.02 * H - UP * 0.015 * H, end + f * 0.09 * H - UP * 0.015 * H, UP)
        return out


def beast(name, color, height=0.6, length=None, path=(0, 0), floor=0.0, neck=0.35, tail=0.5, ears=0.12, bulk=1.0):
    """Anything on four legs. height: at the shoulder. Dog 0.55, wolf 0.8, horse 1.6 (neck 0.6), elephant 3 (bulk 1.6),
    a giant 40. bulk: 0.7 is a greyhound, 1.6 a bear"""
    return Beast(name, color, height, length or height * 0.95, path, floor, neck, tail, ears, bulk)


def swimmer(name, color, length, path, girth=0.2, fins=True, beat=None):
    """A whale, a fish, a snake, a dragon: a long body that bends along a path of (moment, (x, y, z)). It breaches,
    dives and coils because the body follows the head"""
    way, m, n = Way(path), flat(color, name), 18
    girth *= length
    shape = [math.sin(pi * min(1, (i + 0.9) / n) ** 0.72) ** 0.8 * (1 - 0.35 * i / n) for i in range(n)]
    V = lambda k: [(cos(2 * pi * j / 14) * 0.5, sin(2 * pi * j / 14) * 0.46, 0) for j in range(14)]
    me = D.meshes.new(name)
    rings = n + 2
    F = [(r * 14 + j, r * 14 + (j + 1) % 14, r * 14 + 14 + (j + 1) % 14, r * 14 + 14 + j) for r in range(rings - 1) for j in range(14)]
    me.from_pydata([(0, 0, 0)] * (rings * 14), [], F)
    me.polygons.foreach_set('use_smooth', [True] * len(F))
    me.materials.append(m)
    body, eye = put(D.objects.new(name, me)), [ball('eye', (girth * 0.07,) * 3, flat(DARK, 'dark')) for _ in '12']
    parts = [limb('fin', girth * 0.16, girth * 0.05, m, 0.25) for _ in range(5 if fins else 0)]
    beat = beat or max(0.25, 2.2 / math.sqrt(length))

    def swim(T):
        head = way.far(T)
        spine = []
        for i in range(rings):
            x = i / (rings - 1)
            p, d = way.at(head - x * length), way.way(head - x * length, length * 0.04) or Vector((0, -1, 0))
            r = d.cross(UP).normalized() if abs(d.z) < 0.999 else Vector((1, 0, 0))
            u = r.cross(d)
            spine.append((p + u * sin(T * beat * 2 * pi - x * 4.5) * x * x * length * 0.07, d, r, u))
        co = []
        for i, (p, d, r, u) in enumerate(spine):
            g = girth * (0.12 if i == 0 else 0.05 if i == rings - 1 else shape[i - 1])
            co += [c for x, y, _ in V(i) for c in (p + r * x * g + u * y * g)]
        me.vertices.foreach_set('co', co)
        me.update()
        p, d, r, u = spine[3]
        for k, e in zip((-1, 1), eye):
            e.location = p + r * k * girth * shape[2] * 0.49 - u * girth * 0.05
        if parts:
            p, d, r, u = spine[5]
            flap = sin(T * beat * 4) * 0.25
            for k, o in zip((-1, 1), parts):
                a = p + r * k * girth * 0.4 - u * girth * 0.15
                o.matrix_world = between(o, a, a + (r * k - d * 0.7 - u * (0.35 + flap)).normalized() * length * 0.17, u)
            p, d, r, u = spine[-1]
            for k, o in zip((-1, 1), parts[2:]):
                o.matrix_world = between(o, p + d * length * 0.03, p + (r * k * 0.9 - d * 0.55).normalized() * length * 0.13, u)
            p, d, r, u = spine[12]
            parts[4].matrix_world = between(parts[4], p + u * girth * 0.2, p + (u * 0.6 - d * 0.5) * length * 0.07, r)

    live(swim)
    body['way'] = 0
    return body


def car(name, color, path, size=(1.8, 4.4, 1.45), floor=0.0):
    """path: [(moment, place)]. It leans when it brakes and its wheels turn. Returns the body: people can be .on() it"""
    way, (w, l, h) = Way(path if isinstance(path, list) else [(0, path)]), size
    m, dark, glass = flat(color, name), flat(DARK, 'dark'), flat((0.08, 0.1, 0.13), 'glass')
    e = pivot(name)
    box('body', (w, l, h * 0.42), (0, 0, h * 0.42), m, e, 0.12)
    box('cabin', (w * 0.86, l * 0.5, h * 0.4), (0, -l * 0.05, h * 0.8), glass, e, 0.16)
    box('roof', (w * 0.8, l * 0.36, 0.05), (0, -l * 0.05, h), m, e, 0.02)
    for x in (-1, 1):
        box('light', (w * 0.2, 0.05, h * 0.1), (x * w * 0.36, l / 2, h * 0.48), glow('front', 4300, 6), e, 0.01)
        box('light', (w * 0.2, 0.05, h * 0.08), (x * w * 0.36, -l / 2, h * 0.5), glow('back', (1, 0.02, 0.01), 3), e, 0.01)
    wheels = []
    for x in (-1, 1):
        for y in (-0.31, 0.31):
            q = pivot('wheel', (x * w * 0.46, y * l, h * 0.23), parent=e)
            t = limb('tyre', h * 0.23, h * 0.23, dark)
            t.parent, t.matrix_local = q, Matrix.Translation((-0.1, 0, 0)) @ Euler((0, pi / 2, 0)).to_matrix().to_4x4() @ Matrix.Diagonal((1, 1, 0.2, 1))
            box('spoke', (0.22, h * 0.06, h * 0.34), (0, 0, 0), flat(GREY), q, 0)
            wheels.append(q)

    def drive(T):
        s = way.far(T)
        p, f = way.at(s), way.way(s, 0.6) or Vector((0, -1, 0))
        push = (way.far(T + 0.1) - 2 * way.far(T) + way.far(T - 0.1)) / 0.01
        z = floor(p.x, p.y) if callable(floor) else floor
        pitch = max(-0.05, min(0.05, push * 0.006))
        e.matrix_world = Matrix.Translation((p.x, p.y, z)) @ _turn(math.atan2(-f.x, f.y)) @ Matrix.Rotation(pitch, 4, 'X')
        for q in wheels:
            q.rotation_euler.x = -s / (h * 0.23)

    live(drive)
    return e


def flock(name, color, count, start, speed, spread=(8, 8, 3), size=0.5, seed=5):
    """Birds. start: the middle of them at 0 s; speed: metres per second as (x, y, z)"""
    m, R = flat(color, name), random.Random(seed)
    v = Vector(speed)
    f = v.normalized()
    r = f.cross(UP).normalized()
    u = r.cross(f)
    for i in range(count):
        o = put(D.objects.new(name, D.meshes.new(name)))
        o.data.from_pydata([(0, 0.35, 0), (0, -0.35, 0), (0.9, -0.1, 0), (-0.9, -0.1, 0)], [], [(0, 1, 2), (1, 0, 3)])
        o.data.materials.append(m)
        off, ph, rate = Vector(R.uniform(-a, a) for a in spread), R.uniform(0, 6.3), R.uniform(2.4, 3.4)

        def fly(T, o=o, off=off, ph=ph, rate=rate):
            flap = sin(T * rate * 2 * pi + ph) * 0.55
            o.data.vertices[2].co.z = o.data.vertices[3].co.z = flap
            wander = r * sin(T * 0.7 + ph) * 0.6 + u * sin(T * 0.9 + ph * 2) * 0.4
            o.matrix_world = Matrix.Translation(Vector(start) + v * T + off + wander) @ Matrix((r, f, u)).transposed().to_4x4() @ Matrix.Scale(size, 4)

        live(fly)


def sea(width, height=0.6, length=14.0, color=(0.05, 0.14, 0.2), at=(0, 0, 0), detail=110, toward=20):
    """Water with a swell. height: of the waves. 0.1 a lake, 0.6 a windy day, 4 a storm. Returns the height at (x, y, T)"""
    R = random.Random(11)
    W = []
    for i in range(7):
        k = 2 * pi / (length * (0.32 + 0.9 * i / 6))
        a = radians(toward + R.uniform(-38, 38))
        W.append((k * cos(a), k * sin(a), math.sqrt(9.81 * k), height * 0.27 * (0.45 + 0.9 * i / 6), R.uniform(0, 6.3)))
    level = lambda x, y, T: at[2] + sum(A * (1 - abs(sin((kx * x + ky * y - w * T + p) / 2))) * 1.6 - A * 0.6 for kx, ky, w, A, p in W)
    # small cells near the middle, large ones far away
    g = [width / 2 * (abs(2 * i / detail - 1) ** 1.8) * (1 if 2 * i > detail else -1) for i in range(detail + 1)]
    P = [(at[0] + x, at[1] + y) for y in g for x in g]
    n = detail + 1
    me = D.meshes.new('sea')
    me.from_pydata([(x, y, 0) for x, y in P], [], [(j * n + i, j * n + i + 1, j * n + n + i + 1, j * n + n + i) for j in range(detail) for i in range(detail)])
    m = matter('sea', color, 0.25)
    me.materials.append(m)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    put(D.objects.new('sea', me))

    def swell(T):
        me.vertices.foreach_set('co', [c for x, y in P for c in (x, y, level(x, y, T))])
        me.update()

    live(swell)
    return level


def stairs(steps, at=(0, 0), rise=0.17, going=0.28, width=1.4, color=GREY, base=0.0):
    """Steps that climb away from the camera (towards +Y) from `at`. Returns the floor function for the people on them"""
    m = flat(color, 'stairs')
    for i in range(steps):
        box('step', (width, going, rise * (i + 1)), (at[0], at[1] + going * (i + 0.5), base + rise * (i + 1) / 2), m, bevel=0.01)

    def floor(x, y):
        k = math.floor((y - at[1]) / going) + 1
        return base + rise * max(0, min(steps, k)) if abs(x - at[0]) <= width / 2 else base

    return floor
