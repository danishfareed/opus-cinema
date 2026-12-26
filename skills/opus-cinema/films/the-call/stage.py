"""A payphone rings on an empty street. Nobody answers. One window is lit, and it was there all along."""
from cine import *


def stage(f):
    street(f)
    furniture(f)
    telephone(f)
    somebody(f)

    # night: one cold sky far away, damp air, and rain that you only see where a lamp stands behind it
    sky(f.hdri('blaubeuren_night'), 0.07, (0.55, 0.75, 1.25))
    mist((-14, -14, -0.2), (42, 1.5, 14), 0.014)
    rain((-8, -9.5, -0.1), (24, -0.05, 9), 30000)
    bloom()
    exposure(0.55)

    return {
        # from the gutter, the phone small and bright in a street that is too big for it
        'wide': camera(
            lambda T: ((-4.7 + 0.24 * T, -5.05 + 0.05 * T, 0.5 + 0.02 * T), (2.15, -2.1, 1.9)),
            lens=24, stop=1.6, focus=(1.3, -1.8, 1.7), squeeze=1.5,
        ),
        # so close that ringing is something you see
        'phone': camera(
            lambda T: ((0.5 + 0.02 * (T - 3.6), -1.86 + 0.03 * (T - 3.6), 1.63), (1.16, -1.665, 1.69)),
            lens=50, stop=1.4, focus=(1.12, -1.68, 1.7), squeeze=1.4, sway=0.0012,
        ),
        # the only lit window, which was in the first picture too
        'window': camera(
            lambda T: ((2.2 + 0.03 * (T - 6.6), -5.6, 1.1), (7.22, 0, 7.42)),
            lens=78, stop=2.0, focus=(7.0, 0, 7.5), squeeze=1.4, sway=0.003,
        ),
    }


def street(f):
    """A house front from a kit: every 3 metres a bay, every 3 metres a floor"""
    kit = pieces(f.prop('modular_urban_apartments_facade'))
    dark = matter('room', (0.012, 0.012, 0.014), 0.9)
    for m in D.materials:
        if 'facade_plaster' in m.name:
            m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.5  # rain on a wall shines
        if 'facade_glass' in m.name:
            pane(m)
    for i in range(-3, 13):
        bay = pivot(f'bay {i}', (i * 3, 0, 0.12))
        kind = 'centered_small' if i % 3 else 'centered_large'
        if i in (1, 6, 10):
            copy(kit['wall_door_centered_small_01'], bay)
            copy(kit['door_centered_small_01'], bay)
        else:
            copy(kit[f'wall_window_{kind}_01'], bay)
            copy(kit[f'window_{kind}_01'], bay)
            copy(kit['base_standard_01'], bay, (0, 0, -0.12))
        for floor in (1, 2, 3):
            model = 2 if floor < 3 else 3
            copy(kit[f'wall_window_{kind}_0{model}'], bay, (0, 0, floor * 3))
            copy(kit[f'window_{kind}_0{model}'], bay, (0, 0, floor * 3))
        copy(kit['cornice_standard_standard_01'], bay, (0, 0, 2.95))
        copy(kit['crown_standard_standard_01'], bay, (0, 0, 11.9))
        box('room', (3, 0.02, 12), (-1.5, 0.9, 6), dark, bay, bevel=0)

    walk = wet(f.prop('concrete_pavement'), 2.2, puddles=0.5, dark=0.5, seed=4)
    road = wet(f.prop('asphalt_02'), 2.6, puddles=0.8, dark=0.4, seed=9)
    box('walk', (60, 2.7, 0.3), (12, -1.35, -0.03), walk, bevel=0.02)
    box('road', (60, 9, 0.2), (12, -7.2, -0.12), road, bevel=0)
    box('far walk', (60, 3, 0.3), (12, -12.4, -0.03), walk, bevel=0.02)


def furniture(f):
    """Everything a street collects. Nothing stands straight"""
    prop(f.prop('covered_car'), (9.4, -3.85, -0.02), 90)
    prop(f.prop('covered_car'), (21, -3.8, -0.02), -90)
    prop(f.prop('metal_trash_can'), (4.7, -0.55, 0.12), 20)
    prop(f.prop('trashbag'), (4.0, -0.5, 0.12), 70)
    prop(f.prop('trashbag'), (3.55, -0.42, 0.12), 200, scale=0.82)
    prop(f.prop('fire_hydrant'), (14.2, -2.2, 0.12))
    prop(f.prop('exterior_aircon_unit'), (7.6, -0.22, 3.7), only=['exterior_aircon_unit_rusted'])
    prop(f.prop('water_manhole_cover'), (2.2, -5.2, -0.052), 30)
    for x in (6.4, 17.5, 29):  # sodium lamps: the only warm light, until the end
        prop(f.prop('street_lamp_01'), (x, -2.35, 0.12), 90, scale=1.12)
        lamp((x, -2.35, 0.12 + 3.62 * 1.12), 90, 2050, size=0.16)
    for m in list(D.materials):
        if m.name.startswith('street_lamp_01_glass'):
            pane(m, (1, 0.93, 0.8), 0.02)
        if m.name.startswith('street_lamp_01_bulb'):
            b = m.node_tree.nodes['Principled BSDF'].inputs
            b['Emission Color'].default_value, b['Emission Strength'].default_value = (*kelvin(2050), 1), 420


def telephone(f):
    """The kiosk is built, the phone in it is scanned. Its tube light stutters while the bell takes the current"""
    rings = [(f.cues[k], 1.2) for k in ('ring1', 'ring2', 'ring3')]
    ringing = lambda T: any(a < T < a + d for a, d in rings)
    power = lambda T: 0.8 + 0.2 * sin(T * 61) * sin(T * 23) if ringing(T) else 1.0
    green = (0.72, 1, 0.86)

    steel = matter('steel', (0.34, 0.36, 0.37), 0.32, 1)
    paint = matter('paint', (0.012, 0.05, 0.042), 0.28, Coat_Weight=0.6, Coat_Roughness=0.08)
    clear = matter('clear', (0.92, 0.97, 0.96), 0.02, Transmission_Weight=1.0, IOR=1.45)
    k = pivot('kiosk', (1.35, -1.75, 0.12), -62)
    box('post', (0.11, 0.11, 2.36), (0, 0.17, 1.18), paint, k, bevel=0.012)
    box('foot', (0.34, 0.3, 0.02), (0, 0.14, 0.01), steel, k)
    box('back', (0.66, 0.025, 0.98), (0, 0.1, 1.56), paint, k)
    box('roof', (0.78, 0.56, 0.055), (0, -0.12, 2.11), paint, k, bevel=0.012)
    for x in (-0.345, 0.345):
        box('side', (0.01, 0.42, 0.86), (x, -0.12, 1.6), clear, k, bevel=0.002)
        box('rail', (0.022, 0.022, 0.98), (x, -0.335, 1.6), paint, k)
    box('shelf', (0.68, 0.3, 0.02), (0, -0.06, 1.08), steel, k)

    box('tube', (0.52, 0.035, 0.018), (0, -0.17, 2.072), glow('tube', green, lambda T: 42 * power(T)), k, bevel=0.006)
    key = lamp((0, -0.17, 2.055), 17, green, size=(0.52, 0.06), parent=k)
    box('sign', (0.78, 0.11, 0.19), (0, -0.34, 2.235), paint, k, bevel=0.01)
    face = glow('face', (0.62, 0.95, 0.84), lambda T: 3.2 * power(T))
    box('face', (0.72, 0.008, 0.135), (0, -0.399, 2.235), face, k, bevel=0.003)
    ink, font = matter('ink', (0.004, 0.02, 0.016)), f.file('fonts', 'barlow-semi-condensed-latin-600.woff2')
    words('TELEPHONE', (0, -0.4055, 2.235), 0.118, ink, k, font, spacing=1.12)
    phone = prop(f.prop('korean_public_payphone_01'), parent=k)

    @live
    def bell(T):
        key.data.energy = 17 * power(T)
        phone.location = (0.05 + (sin(T * 2 * pi * 21) * 0.0011 if ringing(T) else 0), -0.04, 1.1)


def somebody(f):
    """A lit room behind a curtain and a person on the phone: a few soft shapes, shadow on cloth. It is all you need"""
    m, n, out = blank('somebody')
    P = n.new('ShaderNodeTexCoord').outputs['Object']
    q = n.new('ShaderNodeSeparateXYZ', Vector=P)
    x, z = q.outputs[0], q.outputs[2]
    add, sub, mul, div = (lambda a, b, op=op: n.math(op, a, b) for op in ('ADD', 'SUBTRACT', 'MULTIPLY', 'DIVIDE'))
    length = lambda a, b: n.vec('LENGTH', n.new('ShaderNodeCombineXYZ', X=a, Y=b).outputs[0])

    def blob(cx, cz, rx, rz, soft):
        return n.ramp(length(div(sub(x, cx), rx), div(sub(z, cz), rz)), 1 + soft, 1 - soft)

    def bone(a, b, r, soft=0.02):
        """A soft stick from a to b. The ends may move: functions of film time"""
        (ax, az), (bx, bz) = ([n.value(lambda T, p=p, i=i: p(T)[i]) for i in (0, 1)] for p in (a, b))
        dx, dz, px, pz = sub(bx, ax), sub(bz, az), sub(x, ax), sub(z, az)
        t = n.math('DIVIDE', add(mul(px, dx), mul(pz, dz)), add(add(mul(dx, dx), mul(dz, dz)), 1e-5), clamp=True)
        return n.ramp(length(sub(px, mul(dx, t)), sub(pz, mul(dz, t))), r + soft, r - soft)

    # the receiver at the ear, then down on its hook below the window sill. The head follows it a little
    down = lambda T: ease(T, f.cues['down'] - 0.55, f.cues['down'])
    mix = lambda a, b: lambda T: tuple(u + (v - u) * down(T) for u, v in zip(a, b))
    bow = n.value(lambda T: -0.035 * ease(T, f.cues['down'] - 0.3, f.cues['down'] + 0.5))
    X, Z = -0.27, 0.0  # where the head is on the cloth: in the middle of the left pane, seen from the street
    hand, elbow = mix((X + 0.135, Z - 0.02), (X + 0.22, Z - 0.70)), mix((X + 0.31, Z - 0.34), (X + 0.33, Z - 0.42))
    shapes = [
        blob(X, add(Z, bow), 0.105, 0.14, 0.12),  # head
        blob(X, Z - 0.16, 0.062, 0.14, 0.2),  # neck
        blob(X, Z - 0.62, 0.29, 0.40, 0.08),  # shoulders and coat
        bone(lambda T: (X + 0.21, Z - 0.34), elbow, 0.06),
        bone(elbow, hand, 0.045),
        bone(lambda T: (hand(T)[0] - 0.02, hand(T)[1] + 0.085), lambda T: (hand(T)[0] - 0.012, hand(T)[1] - 0.085), 0.024, 0.01),  # receiver
    ]
    shadow = shapes[0]
    for s in shapes[1:]:
        shadow = n.math('MAXIMUM', shadow, s)
    folds = add(0.8, mul(n.math('SINE', add(mul(x, 40), mul(n.math('SINE', mul(x, 14.8)), 1.6))), 0.13))
    inside = n.ramp(n.vec('DISTANCE', P, (0.5, -0.1, 0.1)), 2.3, 0.1, 0.28, 1.25)
    cloth = mul(mul(folds, inside), sub(1.0, mul(shadow, 0.93)))
    on = n.value(lambda T: 3.4 if T < f.cues['off'] else 0.0)
    e = n.new('ShaderNodeEmission', Color=(*kelvin(2750), 1), Strength=mul(on, cloth))
    n.set(out, e.outputs[0])
    box('window', (2.6, 0.02, 2.6), (7.5, 0.45, 7.55), m, bevel=0)
