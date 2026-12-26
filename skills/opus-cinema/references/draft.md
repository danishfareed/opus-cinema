# From a rough 3D draft to a real-looking film

A video model is a brilliant camera operator who has never read your script. Asked in words, it invents its own framing, timing and people, different every time. Shown a draft, it follows. So you direct in 3D, where everything obeys, and the model makes it real.

```
draft.py  →  oc draft  →  watch it with sound  →  yes to the price  →  takes  →  oc dailies  →  oc pick  →  render
 stand-ins    seconds      free to change            the user             assets/takes   you judge       cuts, grade, mix
```

Start with `oc new <folder> --kind movie`. It holds a complete two-shot scene to change. `oc new <folder> --film keeper` is a finished one with four shots: read its `FILM.md` and `draft.py` before your first own.

## 1. timeline.js says what cannot be seen in a draft

```js
export const cast = {
  keeper: { draft: 'the yellow figure', is: 'a lighthouse keeper of seventy, short white beard, worn yellow oilskin', pictures: 'assets/cast/keeper.jpg' },
};
export const world = { place: '…', light: '…', film: '…', sound: '…', never: ['…'], pictures: '…' };
export const shots = [
  { id: 'gallery', dur: 4.4, by: 'ai', roll: 'storm', with: ['keeper'], does: 'He comes out against the wind and takes hold of the rail', feels: '…' },
];
export const ai = { model: '…', takes: 2, input: {} }; // optional
```

- **draft**: the stand-in's colour and shape, the way the model will recognise it. **is**: who that really is: age, build, hair, two pieces of clothing, one flaw. The same words serve every shot.
- **roll**: shots with the same roll are filmed in one go. The model then keeps faces, weather and light the same across the cuts. Use one roll per scene, up to the model's longest clip. Longer rolls cost more to repeat, so put the riskiest shot in a roll of its own.
- **does**: what happens, in one or two sentences, with the smallest true detail. Don't describe the camera or the positions: the draft shows them, and words that disagree with it make it worse.
- **world.light** names the source and where it stands. "Cinematic" is not a light.
- **says**: `{ who: 'the keeper', how: 'half to himself', line: 'There you are.' }` for speech, together with `keeper.talk([(5.0, 6.2)])` in the draft.

## 2. draft.py: crude shapes, exact movement

`from actors import *` gives you stand-ins and everything in `cine` (see `set.md`). The scene is a function that returns cameras by shot id. All times are film times.

| Call | What it does |
|---|---|
| `person(name, COLOUR, height, path, floor=0, wear=('coat','hat'))` | walks a path `[(moment, (x, y)), …]`. Same place twice is a stop. 1.4 m/s walks, 3 runs. `wear`: hair, long hair, hat, coat, dress, pack, cape |
| `.look([(t, None), (t2, (x, y, z))])` | the head turns. `None` is straight ahead. A point can be a function: `lambda T: dog.place(T)` |
| `.face([(t, None), (t2, (x, y))])` | the body turns |
| `.hand('right', [(t, None), (t2, (x, y, z))])` | reaches for something |
| `.sit([(t, 0), (t2, 1)], seat=0.45)`, `.bend(…degrees)`, `.tip(…degrees)` | sits or crouches, leans, falls |
| `.talk([(from, to)])`, `.carry('left', object, until=8.1)`, `.on(object)` | speaks, holds (and lets go: it falls and stays there), rides on something that moves |
| `beast(name, COLOUR, height, path=…)` | anything on four legs, from a cat to a giant. `neck`, `tail`, `ears`, `bulk`, `length` |
| `swimmer(name, COLOUR, length, [(t, (x, y, z)), …])` | whale, fish, snake, dragon: the body follows the head |
| `car(…)`, `flock(…)`, `sea(width, height)`, `stairs(n)` | traffic, birds, water, steps |
| `bar(a, b, r)`, `tube(points, r)`, `ball(…)`, `box(…)`, `beam(at, toward, length, r0, r1)` | towers, rails, ropes, rocks, walls, shafts of light. A beam's `strength` may be a function of time: a lamp that goes out |

Rules that decide whether the take works:

- **One strong colour per actor**, grey for the set. Two orange things are one person to the model.
- **True sizes in metres.** Scale is read from them: a giant is only a giant next to a person.
- **Give weight time.** Big things move slowly. A 200 m whale needs five seconds to rise, a cat needs half of one to turn.
- **Every shot has one move**, of the actor or of the camera. If both move, one of them leads.
- **Put in what must be there, leave out what the model does better**: rain, spray, dust, cloth, hair, leaves, crowds in the far background. Those go into the words.
- **Leave air in the frame.** Faces need to be at least a fifth of the picture's height to come out well.
- Hands that hold something need the thing in the draft, even as a box.

The draft is filmed by Blender (`oc setup --camera`, once). On a server without a graphics card, set `OPUS_CINEMA_DRAFT=cycles`.

`oc draft <film> --at 1.2,4` films single moments in a few seconds. Work like that until every picture would hold as a photograph, then `oc draft <film>`. Look at `oc sheet` and at `oc strip` over each movement.

## 3. Watch the film before it is paid for

Until a take is picked, the film plays its drafts. Write `score.js`, run `oc sound`, `oc render <film> --draft`, and judge story, cuts, rhythm and music now. A joke that doesn't land with grey figures won't land with real ones. Show the user this version together with the price.

Then `takes.md`: pictures of the cast, price, filming, dailies.

## When a draft is the wrong tool

- Nobody and nothing alive in it, and it should be free: film the set itself, `set.md`.
- One portrait or landscape that hardly moves: a picture as the first frame is enough, `takes.md`.
- Words, charts, screens, logos: code. Models can't spell and don't know the product.
