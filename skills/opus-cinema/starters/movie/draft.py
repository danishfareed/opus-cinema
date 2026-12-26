"""The rough 3D draft: where everybody is, how they move, what the camera sees. Shapes are crude, movement is not."""
from actors import *


def stage(f):
    c = f.cues
    room, wood = flat((0.42, 0.42, 0.44), 'room'), flat((0.3, 0.27, 0.24), 'wood')
    box('floor', (5, 6, 0.1), (0, 0, -0.05), wood, bevel=0)
    box('back', (5, 0.1, 2.8), (0, 2.4, 1.4), room, bevel=0)
    box('left', (0.1, 6, 2.8), (-2.3, 0, 1.4), room, bevel=0)
    box('window', (0.05, 1.1, 1.5), (2.2, 0.9, 1.6), glow('window', 7000, 2.5), bevel=0)
    box('table', (1.3, 0.8, 0.05), (0.2, 0.55, 0.73), wood)
    for x in (-0.35, 0.75):
        for y in (0.25, 0.85):
            box('leg', (0.05, 0.05, 0.7), (x, y, 0.35), wood)
    box('chair', (0.44, 0.44, 0.05), (0.2, 1.45, 0.44), wood)
    box('chair back', (0.44, 0.04, 0.5), (0.2, 1.68, 0.7), wood)

    # she walks round the table, turns to it and sits
    her = person('her', ORANGE, 1.66, [(0, (-1.7, 1.5)), (c['sit'] - 0.7, (0.2, 1.2))], wear=('coat', 'hair'))
    her.face([(c['sit'] - 1.0, None), (c['sit'] - 0.4, (0.2, -3))])
    her.sit([(c['sit'] - 0.3, 0), (c['sit'] + 0.6, 1)], seat=0.46)
    her.look([(c['sit'], None), (c['sit'] + 0.8, (0.2, 0.5, 0.8)), (c['look'], (0.2, 0.5, 0.8)), (c['look'] + 0.7, (2.2, 0.2, 2.0))])
    her.hand('left', [(c['sit'] + 0.3, None), (c['sit'] + 1.0, (0.36, 0.86, 0.79))])
    her.hand('right', [(c['sit'] + 0.4, None), (c['sit'] + 1.1, (0.08, 0.84, 0.79))])

    sun(28, 70, 3.0, 7000, soft=6)
    return {
        'enter': camera(lambda T: ((-0.5 + 0.06 * T, -2.5 + 0.08 * T, 1.35), (0, 1.0, 1.0)), lens=24),
        'window': camera(lambda T: ((0.75, -0.55 + 0.05 * (T - 3.6), 1.2), (0.2, 1.25, 1.14)), lens=45),
    }
