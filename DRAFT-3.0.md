# Opus Cinema 3.0: the draft

This is the complete plan for the next version, to read and change first. Step 1 is done: since 2.1 the AI camera, the built-in voice and the downloaded objects of section 2 are gone, and floors, walls and skies come from formulas. Everything else in here is still to be built.

## 1. The rule

**Claude makes the whole film. No other AI model is used, anywhere.**

- No video model, no picture model, no voice model, no speech-recognition model.
- One footnote: Blender's own noise filter (Open Image Denoise) is a small trained network. It takes grain out of a finished picture and adds nothing, so it stays.
- No key, no account, no payment. The tools and fonts are downloaded once. After that it works without internet.
- Everything you see and hear is built by Claude for that film: people, clothes, animals, places, weather, light, camera, music, sounds.
- Tools are allowed, because they only do what Claude tells them: Blender (the 3D studio), ffmpeg (makes the video file), a browser (titles and drawn films), Node.js, and free fonts.
- Your own files are always welcome: your clips, photos, logo, voice, music.

One sentence for the front page: **"Claude writes it, builds it, lights it, films it and scores it. Nothing else does."**

## 2. What went out, in 2.1

| Out | Why |
|---|---|
| The AI camera: ordering takes, prices, keys, picture generation, comparing and picking takes | it is another model |
| The built-in voice (Kokoro) | it is another model |
| Automatic transcription (Whisper) | it is another model |
| Downloaded 3D objects, surfaces and skies (Poly Haven) | people scanned them, so Claude didn't build them |

In the code that is `generate.mjs`, `price.mjs`, `crew.mjs`, `dailies.mjs`, `speech.mjs`, `props.mjs` and `takes.md`, about 1,500 lines, and roughly 20 of the 45 unit tests. The commands `dailies`, `pick`, `voice`, `transcribe` and `props` go with them.

One of the 22 drawn films, Skylight, spoke with that built-in voice. It has words on screen now.

**What you lose, plainly:**

- No spoken voice-over unless you record it. A voice made only by code sounds like a robot, so the skill won't pretend otherwise.
- No automatic captions from speech. You give the text, and Claude times it to the pauses in your recording. That is exact per phrase, not per word.
- Finding "the best 30 seconds" in a long talk needs a transcript from you, for example from your phone or YouTube.

## 3. What stays

- **Story first**: who, wants, but, so, now. And the test on a viewer who knows nothing. That viewer is a fresh Claude, so no other model is involved.
- The rehearsal with coloured figures (today called the draft): fast, free, with sound.
- The Blender camera: real lenses, focus, mist, rain, wet ground, film grain.
- The sound studio, which already makes every note and effect from code.
- Editing, colour, titles, the quality checks, and your own footage.
- The 22 drawn styles, in the background. No new ones.

## 4. What Claude builds instead

This is the real work. Today the figures walk, sit, look, reach and carry correctly, but they look like toys. 3.0 keeps those movements and puts real bodies on them.

### People
- **Body**: one continuous skin over the existing skeleton, not separate tubes. Real proportions by age and build. Shoulders, knees and hands that bend without breaking.
- **Head**: skull, brow, nose, lips, ears, eyelids and wet eyes. Wrinkles and pores as real relief. Light that goes slightly into the skin.
- **Hair, beard, eyebrows**: real strands.
- **Clothes**: cut as cloth, dropped onto the body, then moved by it and by the wind. Wool, oilskin, cotton, leather. Buttons, seams, wet edges.
- **Acting**: breathing, blinking, eyes that move before the head, weight shifting from foot to foot, fingers that close around things. Nobody is ever completely still.

### Animals and creatures
- The same method: one skin, muscles that shift, fur or wet skin, weight in every step. First the whale, then a dog.

### Places
- **Building kit**: walls, windows, doors, stairs, rails, roofs, street furniture, rooms, with worn edges and nothing perfectly straight.
- **Materials from formulas**: brick, plaster, concrete, asphalt, wood, rusty iron, brass, glass, cloth, stone. Each with dirt where dirt really collects.
- **Sky**: real sun height, moon, clouds, haze, stars.

### Nature
- **Sea**: real wave shapes, foam on the crests, spray against rock, water that runs off things.
- **Weather**: rain exists. New: drips, splashes, snow, smoke, steam, breath in cold air.

### Camera
- An operator who breathes, follows a little late and corrects. Focus that searches and finds. Exposure that belongs to one source of light.

### The rule for faces
A human face in bright light, close up, is the hardest picture there is. So the film is directed around what is really convincing:

1. **Safe now**: from behind, silhouette, hands, hood or brim, half in shadow, far away.
2. **After the face test passes**: three-quarter face in soft or low light.
3. **Only if it truly looks real**: a speaking face in daylight.

The skill must say which level it has reached. It never promises more.

## 5. How a film gets made

```
story → rehearsal → watch it with music → build → light → test pictures → film → colour, sound, titles → check
         seconds      change it for free                     3 rounds       hours
```

One file describes the scene for both steps. In the rehearsal a person is a coloured figure. In the film the same person, on the same path, at the same second, has skin, a coat and weight. So nothing has to be staged twice, and what worked in the rehearsal works in the film.

## 6. Film one: The Keeper, for real

The proof of the whole idea. 18 seconds, vertical, four shots, no words. The story is tested already and stays.

```
WHO    a lighthouse keeper, seventy, suitcase already packed
WANTS  to leave. He switches the light off for good
BUT    out in the dark something calls
SO     he lets the suitcase fall and puts the light back on
NOW    he looks up at the one it was for, all those years
```

**Look**: night, end of a storm. The lamp is the only warm light. When it dies, only cold moonlight behind clouds is left. Black sea, thin rain, wet iron.

| # | Time | What we see | Camera | What changes | What the viewer hears |
|---|---|---|---|---|---|
| 1 | 0 to 4.6 s | From behind and to the side: the keeper in a wet yellow oilskin, suitcase in one hand. Two warm beams turn through the rain. His hand closes on an iron lever, polished by forty years of use. He pulls it. The beams die. He stays a moment, then goes. | shoulder height, wide lens, almost still | light → dark | the lamp's motor hums. It runs down, and only now you notice it was the music |
| 2 | 4.6 to 9.4 s | He comes along the gallery in moonlight, half his face under the brim. A call. He stops. His head turns to the water, then up to the dead lamp. Water runs off the brim. The suitcase drops and stays standing. He walks back. We stay with the suitcase. | chest height, long lens, focus moves from him to the suitcase | leaving → staying | wind, one long lonely call, the thud of the case |
| 3 | 9.4 to 14.8 s | Far away, a small dark tower on a huge black sea. The light comes on and turns. In its beam a whale far bigger than any real one rises beside the tower, slowly, water falling off it in sheets. | from the water, wide, floating slightly | dark → light | the lever, the motor, deep water, strings |
| 4 | 14.8 to 18 s | Low behind the forgotten suitcase. The keeper at the rail, small, head far back. The whale passes over him, lit from below by the turning beam. Its water rains on both. | on the floor, very wide, still | alone → not alone | the same four notes as the lonely call, now close and enormous |

**To build**: the keeper (body, hood and brim, beard, hands, oilskin), the suitcase, lever, lamp with its glass lens, iron gallery with rust and rivets, whitewashed tower, rock, sea with foam, whale (skin, scars, throat grooves, eye, falling water), clouds and moon.

**What changes from the rehearsal**: shot 1 moves behind him, and shot 2 keeps the brim over his eyes. His decision is told by the suitcase, not by his face, so the film doesn't depend on the hardest thing.

**Riskiest first**: the whale leaving the water (shot 3), then the coat in the wind (shot 1).

## 7. Film two: The Call, rebuilt

The film stays as it is, shot for shot: a payphone rings on an empty street, and we find out who is calling. But its house fronts, phone, lamps, parked car and ground were downloaded. Claude builds all of them again: the house fronts, the payphone with its receiver and keys, street lamps, bins, a car under a cover, wet asphalt and paving.

It must look at least as good as today's version, side by side. If it doesn't, today's version comes off the front page and the new one waits until it does.

## 8. Film three, later: The Last Loaf

For the kind of video people really ask for: a small business, warm light, morning.

```
WHO    the last customer in the queue, pyjamas under the coat
WANTS  the loaf
BUT    there is one left, and one person in front
SO     that person turns around and breaks it in half
NOW    two strangers eat warm bread on the pavement. The sign turns: sold out, 8:58
```

About 14 seconds. Mostly hands, bread, steam and backs. It starts only when hands pass their test, because here they carry the story.

## 9. How we know it looks real

Claude can't grade its own work, so every important picture has to pass three tests:

1. **The stranger.** A fresh Claude sees the picture with no explanation and answers: filmed, computer-made or drawn? And what gave it away? What it names gets fixed. An element passes when two strangers in a row say "filmed", or can't tell.
2. **The story.** Another stranger sees the whole film silently and says who wants what and what changed.
3. **The person who asked for the film.** They see the test pictures before the hours of filming start.

If something doesn't pass after five rounds, it isn't shown closely: further away, darker, out of focus, or a different shot. The film gets changed, not the standard.

## 10. The order of work

Each step ends with something to look at. The next one starts only when it's good.

| Step | What | The result |
|---|---|---|
| 1 (done, 2.1) | Take the other models out, everywhere: code, instructions, front page, gallery. Publish that as 2.1, so the public page is right again | a repo with no other model in it |
| 2 | The keeper standing still: body, coat, hands, wet oilskin | one picture |
| 3 | Tower, gallery, lever, lamp, in the rain | one picture |
| 4 | Sea, sky, whale | one picture |
| 5 | Two seconds of each: walking in the coat, pulling the lever, the whale rising | three short clips |
| 6 | The Keeper, complete, with sound | **the film** |
| 7 | The Call, rebuilt | the second film |
| 8 | Guides, starters, tests, gallery, front page. Publish 3.0 | the release |
| 9 | The Last Loaf | the third film |

**Time**: writing the code is the short part. Filming is the long one. The Call needed about an hour and a half for 11 seconds on an M4 Pro Mac. The Keeper has 432 frames, with sea, mist and moving cloth, so the estimate is 2 to 5 hours of filming, running in the background. Step 5 gives the real number.

**Space**: one film needs about 1 to 2 GB while it's being made.

## 11. What could go wrong

| Risk | The answer |
|---|---|
| People look like dolls | the rule for faces in section 4, and the stranger test before any filming |
| The whale looks like rubber | wet highlights, scars, slow weight, and the beam showing only parts of it |
| The coat cuts through the body | cloth is calculated once, checked frame by frame, and stored |
| Filming takes too long | smaller picture enlarged afterwards, fewer light samples, mist only where it's seen |
| It looks worse than AI video | in some shots it will, bright close faces above all. The strength is elsewhere: it's exact, it's the same every time, it can be changed, it's free, and every part is Claude's own |

## 12. What changes in the repo

- **Out**: the files in section 2, their tests, their lines in `THIRD_PARTY.md`, and every mention in the instructions, front page, gallery and release text.
- **New in `set/`**: `body.py` (people), `wear.py` (clothes), `hair.py`, `creature.py`, `nature.py` (sea, sky, weather), `build.py` (buildings), `matter.py` (materials). `actors.py` keeps the movements. `cine.py` keeps camera and light.
- **New guides**: `people.md`, `nature.md`, `build.md`. `draft.md` becomes the rehearsal guide. `set.md` is rewritten.
- **Commands**: `oc draft` rehearses, `oc shoot` films, both from the same `stage.py`. `oc tighten` finds pauses by loudness. New: `oc captions <recording> <text>`.
- **Starters**: `movie` and `cinema` become one, a real person in a real room. `voice` uses your own recording.
- **A new test guards the rule**: it fails if the skill's code contacts any address outside a short list of tool downloads and fonts, or if a model package comes back.

## 13. It's finished when

- [x] the skill contains no other AI model, and the new test proves it
- [ ] The Keeper is a finished film, and strangers call its shots "filmed" or can't tell
- [ ] a stranger tells its story correctly from the silent pictures
- [ ] The Call is rebuilt and at least as good as before
- [ ] somebody can type "make me a film about…" on a fresh computer and get a person in a place, with a story, without a key or an account
- [ ] all tests pass on Mac, Linux and Windows
- [ ] the front page promises only what the two films show

## 14. Choices made so far

Any of them can still change. Opinions are welcome in the issues.

1. **The voice and transcription go too**, not only the video models. They are other models as well.
2. **Downloaded 3D objects go too.** Claude should build everything. Keeping them would be quicker and sometimes prettier.
3. **The Keeper comes first**, because its story is already tested and it shows everything at once: a person, a creature, weather, light.
4. **Faces stay half hidden** until they pass the test.
5. **The public page gets corrected first** (step 1), before the long work.
