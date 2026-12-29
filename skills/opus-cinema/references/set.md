# The set: built from nothing, filmed for real

Blender films a set that you build in code: a real lens, real light, real shadows, air you can see. Every wall, floor and sky comes from formulas in `set/cine.py`, so nothing is downloaded, nothing repeats, and everything belongs to the user.

It is strong at places, objects, products, rooms, streets, weather, still life, and people as shapes in the light. It can't yet do a face in the light, hair or fingers close up, leaves, or cloth that moves. Keep those in silhouette, in shadow, out of focus or out of frame, which is often the better idea anyway.

`oc setup --camera` installs Blender once (about 350 MB to download, 0.9 GB on disk). `oc new <folder> --kind cinema` starts with an empty set, `--kind movie` with a room and somebody in it. The very first render on a machine spends 3 to 5 minutes preparing the graphics card.

## stage.py

```python
from cine import *                    # or: from actors import *, with people and animals

def stage(f):                         # f.cues, f.shots, f.draft, f.file('assets', 'bottle.glb')
    sky(-8, 40, clouds=0.7)           # after sunset
    box('street', (12, 12, 0.1), (0, 0, -0.05), wet('asphalt', puddles=0.7), bevel=0)
    box('wall', (6, 0.3, 4), (0, 2.5, 2), surface('brick', (0.8, 0.7, 0.65)), bevel=0)
    key = lamp((1.5, 0.3, 2.4), 0, 2050, size=0.06)
    @live
    def switch(T): key.data.energy = 60 * ease(T, f.cues['on'], f.cues['on'] + 0.08)
    return { 'wide': camera(lambda T: ((0, -4 + 0.1 * T, 1.4), (0, 1, 1.0)), lens=28, stop=2) }
```

| | |
|---|---|
| Light | `lamp(at, watts, kelvin, size)` bulb or softbox, `sun(height, side)`, `sky(height, side, strength, clouds, stars)`, `glow(name, colour, strength)` for anything that shines |
| Matter | `surface(kind, tint, rough, bump, seed)` with asphalt, concrete, paving, brick, plaster, wood, iron. `wet(kind, puddles)` after rain, for floors. `matter(name, colour, rough, metal)` for paint, china, chrome, glass. `pane()` for windows |
| Air | `mist(lo, hi, density)`, `rain(lo, hi)`, `dust(lo, hi)`, `bloom()`, `exposure(stops)` |
| Things | `box`, `bar`, `tube`, `ball`, `words` (a sign, a neon), and `prop(file, at, turn)` for the user's own 3D file (.glb or .gltf), such as their product |
| Time | `@live`, `ease(T, a, b)`, `keys(T, [(t, value), …])` |
| Camera | `camera(path, lens, stop, focus, sway, squeeze)`. `focus` can be a function: a focus pull |

- **The sky** takes the height of the sun: 50 is noon, 8 a low sun, 0 sunset, -12 night. For hard light and shadows add `sun()` with the same height and side.
- **The tint** of a surface is its colour, `(1, 1, 1)` is the stuff as it is. A `seed` gives another piece of it: two walls with the same seed have the same stains.
- **Your own matter**: `blank(name)` gives you an empty material and `Nodes` to write formulas with. Look at `_skin` in `set/cine.py` first.

The top of `set/cine.py` and each function's first lines say the rest.

## Make it look filmed

1. **Fewer lamps.** One that you can see in the frame, one that you can't. Then let the rest go black.
2. **Put the light behind.** Against a window, a lamp or a wet street, simple shapes become people and objects. Lit from the front they are what they are: boxes.
3. **Real numbers.** A street lamp is 2050 K, a bulb 2700 K, a phone screen 7000 K. Two colours of light, not four.
4. **Something between you and the subject**: rain, a railing, breath, a dark shoulder.
5. **Wet ground doubles every lamp.** Dry ground eats it.
6. **Wide open lens** (`stop` 1.4 to 2.8), focus on one thing, and the camera hardly moves.
7. **Nothing is new.** Straight edges, clean walls and even spacing look computer-made. Turn every object a few degrees, move one chair out, put something small where somebody left it.
8. **Detail where the eye is.** A door needs a handle, a cup a saucer, a table legs that carry it. Twenty small things near the subject do more than two hundred in the background.
9. **Glass in front of a light** must be `pane()`, or it swallows the light.

## People on film

In the rehearsal a person is a colour. On film give them matter: `person('her', GREEN if f.draft else matter('wool', (0.012, 0.017, 0.016), 0.95), …, skin=…)`. Then the limbs grow into one shape without joints, the head gets a profile and the hands get fingers.

- Dark wool, light behind, `mist` in the room: the outline does the acting.
- Turned away or in profile against something bright. A profile only small.
- Hands touch things quickly and leave again. Don't hold on one.
- Look at the still at full size and at `oc phone`. If somebody would say "that's a doll", go further back, darker, or cut to the object.

## Filming

Stills first: `oc shoot <film> --at 1.2,4` until each would hang on a wall. Then `oc shoot <film> --draft`, then the whole film in the background. It films at 60% size and enlarges, which nobody sees in a film with depth of field. `--scale 1` films every pixel and takes about three times as long. Time one frame and tell the user what the whole film will take. The 7.6 seconds of the `movie` starter took 21 minutes on a MacBook with an M4 Pro that was busy with other work, 7 seconds a frame. Mist, big soft lamps and glass make it slower. An interrupted shoot continues where it stopped. Don't run two at once, they share one graphics card.
