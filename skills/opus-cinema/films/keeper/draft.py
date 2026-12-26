"""The Keeper. On his last night he switches off the light, and learns who it was for."""
from actors import *

TOP = 34.0  # the gallery, metres above the sea


def stage(f):
    c = f.cues
    lit = lambda T: 1 - ease(T, c['dark'], c['dark'] + 0.12) + ease(T, c['on'], c['on'] + 0.12)
    lighthouse(lit)
    sea(1600, 2.6, 46, detail=150)
    moon = sun(30, -60, 1.6, 7000, soft=4)
    live(lambda T: setattr(moon.data, 'energy', 0.5 + 1.1 * lit(T)))

    # the lever on the wall of the lamp room: up is on
    hinge, long = Vector((0.2, -1.95, TOP + 1.12)), 0.46
    angle = lambda T: radians(55 - 105 * ease(T, c['pull'], c['dark'] + 0.06))
    grip = lambda T: hinge + Vector((0, -cos(angle(T)), sin(angle(T)))) * long
    box('plate', (0.24, 0.05, 0.42), hinge, flat(DARK), bevel=0)
    arm = limb('lever', 0.028, 0.028, flat(GREEN, 'lever'))
    knob = ball('knob', (0.055,) * 3, flat(GREEN, 'lever'))

    @live
    def lever(T):
        arm.matrix_world, knob.location = between(arm, hinge, grip(T)), grip(T)

    # it rises on the left, passes behind the tower far above it, and goes down on the right
    path = [
        (c['rise'] - 6, (-330, 190, -190)), (c['rise'], (-128, 110, -22)), (c['over'], (16, 62, 138)), (c['over'] + 6, (170, 50, 40)),
    ]
    swimmer('whale', BLUE, 210, path, girth=0.23)
    whale = Way(path)

    # he says goodbye, switches it off and goes. He is called, looks at the sea, looks at the lamp, lets the case fall,
    # goes back, puts the light on, and comes out to see who it was
    round_ = lambda deg, r=2.85: (r * cos(radians(deg)), r * sin(radians(deg)))
    at_lever, case = (0.2, -2.68), box('case', (0.2, 0.56, 0.4), (0, 0, 0), flat(PINK, 'case'), bevel=0)
    keeper = person(
        'keeper', YELLOW, 1.78,
        [(0, at_lever), (c['leave'], at_lever), (c['leave'] + 1.4, round_(-62)), (c['stop'], round_(-36)), (c['drop'] + 0.15, round_(-36)),
         (c['drop'] + 1.1, round_(-62)), (c['on'] - 0.4, at_lever), (c['on'] + 0.9, at_lever), (c['on'] + 2.1, round_(-60, 3.2)), (14.4, round_(-2, 3.45))],
        floor=TOP, wear=('coat', 'hat'),
    )
    keeper.carry('left', case, at=(0, 0, -0.24), until=c['drop'])
    keeper.hand('right', [(c['leave'] - 0.45, grip), (c['leave'] + 0.2, None), (c['on'] - 0.5, None), (c['on'] - 0.1, grip), (c['on'] + 0.5, grip), (c['on'] + 0.9, None)])
    keeper.face([(0, (0.2, 0)), (c['leave'] - 0.1, (0.2, 0)), (c['leave'] + 0.6, None), (c['on'] - 0.5, None), (c['on'], (0.2, 0)), (c['on'] + 0.9, (0.2, 0)),
                 (c['on'] + 1.4, None), (14.2, None), (14.8, (9, 40))])
    lamp_, out_there = (0, 0, TOP + 3.0), (34, -52, TOP - 10)
    keeper.look([
        (1.1, lamp_), (1.7, grip), (c['dark'] + 0.3, grip), (c['leave'] - 0.1, (0.2, -1.4, TOP + 1.0)), (c['leave'] + 0.6, None),
        (c['call'] + 0.35, None), (c['call'] + 0.9, out_there), (c['lamp'], out_there), (c['lamp'] + 0.7, lamp_), (c['drop'], lamp_), (c['drop'] + 0.5, None),
        (14.0, None), (14.8, lambda T: whale.at(whale.far(T))),
    ])
    keeper.bend([(0, -4), (1.1, -4), (1.8, 6), (c['leave'], 9), (c['call'], 9), (c['call'] + 0.8, 0), (14, 2), (15, -9)])

    def goodbye(T):  # his face, and when he has gone, what he leaves behind
        k = ease(T, c['drop'] + 0.1, c['drop'] + 0.85)
        return keeper.place(min(max(T, c['stop'] - 0.4), c['drop'])).lerp(case.matrix_world.translation + Vector((-0.2, -0.1, 0.3)), k)

    low = Vector((2.0, -3.35, TOP + 0.5))  # the case and the man side by side, not one on top of the other
    return {
        'lever': camera(lambda T: ((-2.35 + 0.04 * T, -3.0, TOP + 1.3), (0.35, -2.25, TOP + 1.62)), lens=20, sway=0.012),
        'listen': camera(lambda T: ((3.28, -0.36, TOP + 1.42), goodbye(T)), lens=30, sway=0.01),
        'answer': camera(lambda T: ((58, -165, 7), keys(T, [(c['on'] + 0.3, (-4, 0, 34)), (c['over'], (4, 0, 86))])), lens=20, sway=0.15),
        'together': camera(lambda T: (low, low + Vector((0.30, 0.95, 0.42 + 0.02 * (T - 14.8)))), lens=16, sway=0.01),
    }


def lighthouse(lit):
    top = TOP
    bar((0, 0, -4), (0, 0, top), 4.4, WHITE, 2.9)
    bar((0, 0, top - 0.5), (0, 0, top), 3.3, GREY, 4.1)
    bar((0, 0, top), (0, 0, top + 1.9), 1.9, WHITE)
    bar((0, 0, top + 1.9), (0, 0, top + 3.9), 1.9, glow('lamp', (1, 0.8, 0.45), lambda T: 0.12 + lit(T)))
    bar((0, 0, top + 3.9), (0, 0, top + 5.6), 2.35, RED, 0.2)
    for h in (0.55, 1.08):
        tube(ring((0, 0, top + h), 3.95, 48), 0.03, DARK, closed=True)
    for i in range(20):
        x, y = 3.95 * cos(2 * pi * i / 20), 3.95 * sin(2 * pi * i / 20)
        bar((x, y, top), (x, y, top + 1.08), 0.025, DARK)
    for i in range(16):
        a = 2 * pi * i / 16
        ball('rock', (7, 6, 5 + 3 * sin(i * 7)), flat((0.1, 0.1, 0.11), 'rock')).location = (7 * cos(a), 7 * sin(a), -3)
    for side in (1, -1):  # it turns once in seven seconds
        spin = lambda T, k=side: (k * cos(1.2 - T * 0.9), k * sin(1.2 - T * 0.9), 0.03)
        beam((0, 0, top + 2.9), spin, 420, 0.35, 15, strength=lambda T: 0.45 * lit(T))
