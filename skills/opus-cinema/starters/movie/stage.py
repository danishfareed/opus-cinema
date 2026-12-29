"""One scene for both steps: `oc draft` rehearses it with a coloured figure, `oc shoot` films it with real light.
She is filmed against a window, so the light draws her and nobody misses a face."""
from actors import *


def stage(f):
    c = f.cues
    wall, wood = surface('plaster', (0.75, 0.8, 0.78)), surface('wood', (0.55, 0.5, 0.46))
    china = matter('china', (0.75, 0.72, 0.66), 0.16)

    # an old kitchen with one tall window behind the table
    box('floor', (6, 8, 0.1), (0, -1, -0.05), wood, bevel=0)
    box('ceiling', (6, 8, 0.1), (0, -1, 3.2), wall, bevel=0)
    for x in (-1.95, 1.95):
        box('wall', (2.5, 0.16, 3.2), (x, 2.4, 1.6), wall, bevel=0.01)
    box('wall', (1.4, 0.16, 0.75), (0, 2.4, 0.375), wall, bevel=0.01)
    box('wall', (1.4, 0.16, 0.55), (0, 2.4, 2.93), wall, bevel=0.01)
    paint = matter('paint', (0.3, 0.3, 0.27), 0.45)
    for x in (-0.68, 0, 0.68):
        box('frame', (0.05, 0.08, 1.92), (x, 2.36, 1.7), paint)
    for z in (0.78, 1.95, 2.64):
        box('frame', (1.4, 0.08, 0.05), (0, 2.36, z), paint)
    box('sill', (1.5, 0.3, 0.04), (0, 2.28, 0.76), paint)
    box('table', (0.86, 0.72, 0.045), (0, 1.15, 0.73), wood, bevel=0.008)
    for x in (-0.37, 0.37):
        for y in (0.86, 1.44):
            box('leg', (0.05, 0.05, 0.71), (x, y, 0.355), wood)
    for x, back in ((-0.82, -1.02), (0.72, 0.92)):  # hers is pulled out
        box('seat', (0.42, 0.42, 0.04), (x, 1.15, 0.45), wood)
        box('back', (0.03, 0.42, 0.12), (back, 1.15, 0.86), wood)
        for y in (0.97, 1.33):
            box('post', (0.035, 0.035, 0.92), (back, y, 0.46), wood)
            box('post', (0.035, 0.035, 0.44), (2 * x - back, y, 0.22), wood)

    # her cup, and the one that crosses the table
    slide = lambda T: ease(T, c['push'], c['there'])
    cup(china, lambda T: (-0.24, 0.98, 0.753))
    cup(china, lambda T: (-0.12 + 0.28 * slide(T), 1.2, 0.753))

    coat = GREEN if f.draft else matter('wool', (0.012, 0.017, 0.016), 0.95)
    her = person('her', coat, 1.66, [(0, (-1.9, 0.2)), (c['sit'] - 1.45, (-0.62, 0.72)), (c['sit'] - 0.9, (-0.56, 1.15))], wear=('coat', 'bun'),
                 skin=SKIN if f.draft else matter('skin', (0.2, 0.1, 0.065), 0.55, Subsurface_Weight=0.2))
    her.face([(c['sit'] - 1.5, None), (c['sit'] - 0.8, (3, 1.15))])
    her.sit([(c['sit'] - 0.5, 0), (c['sit'] + 0.4, 1)], seat=0.47)
    her.look([(c['sit'], None), (c['sit'] + 0.7, (0.9, 1.15, 1.15)), (c['push'] - 0.3, (0.9, 1.15, 1.15)), (c['push'], (-0.1, 1.2, 0.8)),
              (c['there'], (0.25, 1.2, 0.8)), (c['there'] + 0.7, (0.95, 1.15, 1.2))])
    her.bend([(c['push'] - 0.3, 3), (c['there'], 33), (c['there'] + 0.9, 9)])
    her.hand('left', [(c['push'] - 0.7, None), (c['push'] - 0.1, (-0.21, 1.2, 0.785)), (c['there'], (0.07, 1.2, 0.785)), (c['there'] + 0.9, (-0.18, 1.24, 0.775))])
    her.hand('right', [(c['sit'] + 0.4, None), (c['sit'] + 1.1, (-0.31, 0.97, 0.79))])

    # early morning: cold light through the window and nothing else
    sky(5, 160, 0.35, clouds=0.9)
    lamp((0, 3.1, 2.3), 130, 7000, size=(1.6, 2.2), aim=(0, 1.0, 0.8))
    mist((-2.9, -2.9, 0.01), (2.9, 2.3, 3.1), 0.02)
    exposure(0.4)
    bloom()
    return {
        'enter': camera(lambda T: ((0.02 * T, -3.7 + 0.06 * T, 1.3), (-0.02, 1.2, 1.24)), lens=28, stop=2.8, focus=(-0.5, 1.15, 1.1)),
        'cup': camera(lambda T: ((-0.13, -2.05 + 0.03 * (T - 4.4), 0.95), (-0.15, 1.2, 1.0)), lens=26, stop=2, focus=lambda T: (-0.12 + 0.28 * slide(T), 1.2, 0.79)),
    }


def cup(m, place):
    o = pivot('cup')
    bar((0, 0, 0.004), (0, 0, 0.075), 0.03, m, 0.041, parent=o)
    bar((0, 0, 0), (0, 0, 0.006), 0.07, m, 0.076, parent=o)
    live(lambda T: setattr(o, 'location', place(T)))
