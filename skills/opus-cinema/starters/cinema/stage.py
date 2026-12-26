"""The set, its light and its cameras. Everything that moves follows film time T."""
from cine import *


def stage(f):
    # a corner of a room: a floor, a wall, one thing worth looking at
    oak, plaster = matter('oak', (0.16, 0.085, 0.045), 0.42), matter('plaster', (0.42, 0.40, 0.37), 0.85)
    box('floor', (6, 6, 0.1), (0, 0, -0.05), oak, bevel=0)
    box('wall', (6, 0.1, 3), (0, 1.2, 1.5), plaster, bevel=0)
    clay = matter('clay', (0.36, 0.13, 0.07), 0.6)
    box('table', (0.9, 0.5, 0.04), (0, 0.5, 0.7), oak)
    for x in (-0.4, 0.4):
        for y in (0.3, 0.7):
            box('leg', (0.04, 0.04, 0.68), (x, y, 0.34), oak)
    box('thing', (0.16, 0.16, 0.24), (0.06, 0.48, 0.84), clay, bevel=0.03, turn=(0, 0, 24))

    # dusk outside, and a lamp that somebody switches on
    lamp((-2.2, -0.6, 1.9), 40, 7500, size=(1.2, 1.6), aim=(0, 0.6, 0.8))
    key = lamp((0.75, 0.1, 1.5), 0, 2600, size=0.05)

    @live
    def switch(T):
        key.data.energy = 26 if T > f.cues['light'] else 0

    exposure(0.6)
    bloom()
    return {
        'wide': camera(lambda T: ((0.5 - 0.05 * T, -2.6 + 0.05 * T, 1.15), (0, 0.5, 0.95)), lens=32, stop=2.8),
        'close': camera(lambda T: ((-0.42, -0.35 + 0.02 * T, 0.98), (0.05, 0.48, 0.85)), lens=50, stop=1.8),
    }
