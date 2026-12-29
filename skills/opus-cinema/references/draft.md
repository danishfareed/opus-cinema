# The rehearsal: find the film before you light it

Every scene is one file, `stage.py`, and it is used twice. `oc draft` plays it with coloured figures, a short film in about a minute. `oc shoot` films the same file with real light. So all the arguments about story, framing and timing happen where a change costs nothing.

```
stage.py  →  oc draft  →  watch it with sound  →  add light and matter  →  oc shoot  →  render
 shapes       a minute     change anything          set.md                  much longer  cuts, grade, mix
```

Start with `oc new <folder> --kind movie`: two shots with a complete little story in them. `oc new <folder> --film keeper` is four shots with a turn in the middle: read its `FILM.md` and `stage.py` before your first own.

## 1. timeline.js says when, and why

```js
export const shots = [
  { id: 'cup', dur: 3.2, does: 'She pushes one of the cups across to the empty chair', feels: 'Every morning, the same movement' },
];
export const cues = { push: 5.2, there: 6.3 };   // stage.py and score.js both read these
```

- **does**: what happens, in one or two sentences, with the smallest true detail. If you can't write it without "and then", it is two shots.
- **feels**: something an actor could play. "Sad" isn't. "He puts it down as if it could wake up" is.
- **cues**: every moment that is seen and heard. Never type a time into `stage.py` that belongs here.
- A shot that isn't filmed by Blender says so: `by: 'footage'` or `by: 'code'`.

## 2. stage.py: simple shapes, exact movement

`from actors import *` gives you people, animals and everything in `cine` (see `set.md`). The scene is a function that returns cameras by shot id. All times are film times. `f.draft` is true in the rehearsal.

| Call | What it does |
|---|---|
| `person(name, COLOUR, height, path, floor=0, wear=('coat','hat'), skin=…)` | walks a path `[(moment, (x, y)), …]`. Same place twice is a stop. 1.4 m/s walks, 3 runs. `wear`: hair, long hair, bun, hat, coat, dress, pack, cape |
| `.look([(t, None), (t2, (x, y, z))])` | the head turns. `None` is straight ahead. A point can be a function: `lambda T: dog.place(T)` |
| `.face([(t, None), (t2, (x, y))])` | the body turns |
| `.hand('right', [(t, None), (t2, (x, y, z))])` | reaches for something. An arm is about 0.6 m long: if the hand floats, `.bend` the body |
| `.sit([(t, 0), (t2, 1)], seat=0.45)`, `.bend(…degrees)`, `.tip(…degrees)` | sits or crouches, leans, falls |
| `.talk([(from, to)])`, `.carry('left', object, until=8.1)`, `.on(object)` | speaks, holds (and lets go: it falls and stays there), rides on something that moves |
| `beast(name, COLOUR, height, path=…)` | anything on four legs, from a cat to a giant. `neck`, `tail`, `ears`, `bulk`, `length` |
| `swimmer(name, COLOUR, length, [(t, (x, y, z)), …])` | whale, fish, snake, dragon: the body follows the head |
| `car(…)`, `flock(…)`, `sea(width, height)`, `stairs(n)` | traffic, birds, water, steps |
| `bar(a, b, r)`, `tube(points, r)`, `ball(…)`, `box(…)`, `beam(at, toward, length, r0, r1)` | towers, rails, ropes, rocks, walls, shafts of light. A beam's `strength` may be a function of time: a lamp that goes out |

Rules that decide whether the film works:

- **One strong colour per actor**, grey for the set. Two orange things are one person to a viewer.
- **True sizes in metres.** A giant is only a giant next to a person.
- **Give weight time.** Big things move slowly. A 200 m whale needs five seconds to rise, a cat needs half of one to turn.
- **Every shot has one move**, of the actor or of the camera. If both move, one of them leads.
- **The object tells it.** A suitcase that drops, a cup that crosses the table: what the hands do is read faster than any face, and it is what this studio films best.
- **Stage for the light you will have.** Somebody in front of a window, under one lamp, walking away. Decide it now: turning a person round later changes the whole scene.
- **Leave air in the frame.** For vertical, build the set narrow and tall: at 28 mm and four metres away you see about two metres.

The rehearsal is filmed by Blender too (`oc setup --camera`, once). On a server without a graphics card, set `OPUS_CINEMA_DRAFT=cycles`.

`oc draft <film> --at 1.2,4` films single moments in a few seconds. Work like that until every picture tells its part, then `oc draft <film>`. Look at `oc sheet` and at `oc strip` over each movement.

## 3. Watch it with sound

Until a shot is filmed, the film plays its rehearsal. Write `score.js`, run `oc sound`, `oc render <film> --draft`, and judge story, cuts, rhythm and music now. A moment that doesn't land with coloured figures won't land with real light. Test it with `oc audience` (`story.md`).

Then `set.md`: matter, light, air, and the long shoot.

## When not to rehearse

- Nobody and nothing moves: go straight to `oc shoot --at`.
- Words, charts, screens, logos: code (`engine.md`).
- The film stands or falls with a face: ask the user to film it, ten seconds on a phone is enough, and build the rest around it (`footage.md`).
