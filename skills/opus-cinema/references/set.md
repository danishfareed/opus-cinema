# The set: photoreal, free, and exactly as you say

Blender films a set that you build in code: real lenses, real light, scanned objects. No model, no key, no luck. It is the right camera for places, objects, products, rooms, streets, weather and still life. It is the wrong one for faces and animals: those are filmed by the AI camera (`draft.md`), or stay in silhouette, in shadow, out of focus or out of frame, which is often the better idea.

`oc setup --camera` installs Blender once (about 350 MB to download, 0.9 GB on disk). `oc new <folder> --kind cinema` starts a film. The very first render on a machine spends 3 to 5 minutes preparing the graphics card.

## Dress it with real things

```bash
oc props chair                       # search: objects with their size in metres
oc props brick --kind tex            # surfaces
oc props night --kind hdri           # skies: they light the set and are what shiny things reflect
oc props get <film> painted_wooden_chair_01 cobblestone_03 moonless_golf --res 2k
```

They come from Poly Haven and are free for any use (CC0). `assets/props/CREDITS.md` names the makers; name them in the description too, it costs nothing.
Scanned things sometimes carry a real company's name. Turn it away, keep it out of focus or cover it. Never let a brand play in the user's film by accident.

## stage.py

```python
from cine import *

def stage(f):                         # f.cues, f.shots, f.prop('name'), f.hdri('name')
    sky(f.hdri('moonless_golf'), 0.05)
    floor = box('floor', (12, 12, 0.1), (0, 0, -0.05), wet(f.prop('cobblestone_03')), bevel=0)
    prop(f.prop('painted_wooden_chair_01'), at=(0.4, 1.2, 0), turn=30)
    key = lamp((1.5, 0.3, 2.4), 0, 2050, size=0.06)
    @live
    def switch(T): key.data.energy = 60 * ease(T, f.cues['on'], f.cues['on'] + 0.08)
    return { 'wide': camera(lambda T: ((0, -4 + 0.1 * T, 1.4), (0, 1, 1.0)), lens=28, stop=2) }
```

| | |
|---|---|
| Light | `lamp(at, watts, kelvin, size)` bulb or softbox, `sun(height, side)`, `sky(file)`, `glow(name, colour, strength)` for anything that shines |
| Matter | `surface(folder, tile)` scanned, `wet(folder)` after rain, `matter(name, colour, rough, metal)`, `pane()` for windows |
| Air | `mist(lo, hi, density)`, `rain(lo, hi)`, `dust(lo, hi)`, `bloom()`, `exposure(stops)` |
| Time | `@live`, `ease(T, a, b)`, `keys(T, [(t, value), …])` |
| Camera | `camera(path, lens, stop, focus, sway, squeeze)`. `focus` can be a function: a focus pull |

`oc new <folder> --film the-call` gives you a finished street at night to take apart. `oc props get <film>` without names fetches everything its `stage.py` asks for (about 200 MB for this one).

The top of `set/cine.py` and each function's first lines say the rest.

## Make it look filmed

1. **Fewer lamps.** One that you can see in the frame, one that you can't. Then let the rest go black.
2. **Real numbers.** A street lamp is 2050 K, a bulb 2700 K, a phone screen 7000 K. Two colours of light, not four.
3. **Something between you and the subject**: rain, a railing, breath, a dark shoulder.
4. **Wet ground doubles every lamp.** Dry ground eats it.
5. **Wide open lens** (`stop` 1.4 to 2.8), focus on one thing, and the camera hardly moves.
6. **Nothing is new.** Straight edges, clean walls and even spacing look computer-made. Turn every object a few degrees.
7. **Glass in front of a light** must be `pane()`, or it swallows the light.

Stills first: `oc shoot <film> --at 1.2,4` until each would hang on a wall. Then `oc shoot <film> --draft`, then the whole film in the background. It films at 60% size and enlarges, which nobody sees in a film with depth of field. Time one frame and tell the user: the 11 seconds of `films/the-call` took an hour and a half on a MacBook with an M4 Pro that was busy with other work. `--scale 1` films every pixel and takes about four times as long. An interrupted shoot continues where it stopped. Don't run two at once, they share one graphics card.

## Together with the AI camera

A set you filmed is also the best picture of a place: put `out/set-<shot>-<t>.png` into `world.pictures`, and the AI shots happen in the same room as the free ones. Shoot the empty places here, the people there, and cut between them.
