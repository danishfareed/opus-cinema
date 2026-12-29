# Changelog

## 2.1.0 (December 2026)

Only Claude. No video, picture or voice model has a hand in the films any more, and nothing in them is downloaded.

**Gone**

- The AI camera: `generate.mjs`, `oc dailies`, `oc pick`, and with it every price and every key.
- The synthetic voice and the speech recogniser: `oc voice`, `oc transcribe`, `oc setup --voice`.
- Scanned objects from Poly Haven: `oc props`, `f.prop()`, `f.hdri()`.

**New**

- Asphalt, concrete, paving, brick, plaster, wood, iron, wet floors with puddles, and the whole sky from noon to a starry night, all from formulas (`surface`, `wet`, `sky`).
- One `stage.py` for both steps: `oc draft` rehearses it with coloured figures, `oc shoot` films the same file. `draft.py` is no longer needed.
- People on film: give a person cloth instead of a colour and the limbs grow into one shape, with a profile and fingers. Good for a silhouette at a window, not for a face in the light.
- `oc captions`: your recording and its text, or subtitles you already have, become the time of every word. It listens for pauses, not for words.
- `oc tighten` works on the recording itself and finds the silences by loudness.
- `lines()` in `opus/captions.js` for words on the picture without a voice. _Skylight_ tells its story that way now.
- Your own 3D files on the set: `prop(f.file('assets', 'bottle.glb'))`.
- `oc new <folder> --kind movie` starts with a complete little scene, _The Other Cup_.

**If you have a film made with 2.0**

- Films that use scanned objects or takes still work with [version 2.0.0](https://github.com/danishfareed/opus-cinema/tree/v2.0.0). That includes _The Call_, whose source is [there](https://github.com/danishfareed/opus-cinema/tree/v2.0.0/skills/opus-cinema/films/the-call).
- Rename `draft.py` to `stage.py` and give it light. `oc draft` now writes to `assets/clips`.
- The folder `voice` and the file `props.json` in `~/.cache/opus-cinema` are no longer used. You can delete them.

## 2.0.0 (December 2026)

From drawn films to filmed ones.

- **The AI camera.** Stage a scene as a 3D draft with people, animals and creatures (`oc draft`), let a video model turn it into real footage (`generate.mjs film`), compare the takes with the draft (`oc dailies`) and choose (`oc pick`). Today's price first, and no order above what you agreed to.
- **The set.** Photoreal shots with Blender and scanned objects, free (`oc setup --camera`, `oc props`, `oc shoot`).
- **Story.** A new guide, and `oc audience`: the film as plain pictures for a viewer who knows nothing.
- Two films with their complete source: _The Call_ and _The Keeper_ (`oc new <folder> --film the-call`).
- `oc check` and `oc render` say when a shot still plays its draft.
- `oc new` without a kind starts a set, no longer a type film. `references/generated.md` became `draft.md` and `takes.md`.
- The twenty-two drawn styles are still here.

## 1.0.0 (December 2026)

First release: the camera, light, lab, type, captions and score engines, the `oc` command, seventeen guides, six starters and twenty-two styles.
