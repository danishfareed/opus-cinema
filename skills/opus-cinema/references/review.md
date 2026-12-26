# Review: look, hear, fix, repeat

A film is not finished when it renders. It is finished when you have watched it as three people: the viewer, the editor and the client.

## The loop

0. `oc audience`, once the draft plays: can somebody who knows nothing retell the story? (`story.md`)
1. `oc sheet`: is it one film? Do the shots differ? Does the orange line have a shape?
2. `oc phone`: is it clear at thumb size in one second?
3. `oc cuts`: does the eye land in the right place after every cut?
4. `oc strip` on the two most important moves: is the spacing good?
5. `oc still` at full size on the hero frame: would you hang it on a wall?
6. `oc sound`: does every important cue have a sound? Is there silence somewhere?
7. `oc check`: fix every FAIL, and every warning you cannot defend. It reads text on the page. Words painted on a canvas or in 3D are invisible to it, so check their size, contrast and place yourself in `oc phone`. If a counter or a caption is judged as a sentence, give it a `data-role` (see `engine.md`).
8. `oc render --draft`, then `oc sheet out/draft.mp4`. Then the master, then the same checks on the master. Only `oc check` on the finished file reads every frame, so only that one can clear a film of dangerous flashing.

Look at the images. Write down what you *see*, not what the code should do. Then fix the worst thing first, and look again. Expect three rounds.

## Scorecard

Score each from 0 to 10 with a reason. Under 8 on any of the first five, or under 7 anywhere, is not done.

| | Question |
|---|---|
| **Hook** | Would a stranger stop on frame 0? Is there a question by second 1? |
| **Story** | Who wants what, what do they decide, what is different at the end? Did a stranger see it too? |
| **Idea** | Can you say it in one sentence? Is it a picture other people wouldn't have made? |
| **Image** | Does any paused frame look composed and lit on purpose? |
| **Rhythm** | Is there a slow part, a fast part and a stop? |
| Motion | Weight, arcs, holds. Nothing moves without a reason |
| Type | Readable, well broken, one voice |
| Colour | Few colours, each with a job |
| Sound | Tells the story with your eyes closed |
| Ending | Pays off, then leaves. Loops if it should |
| Truth | Every claim, number and name is real or clearly invented |

Then the last question: **what would a very good director mock about this?** Fix that.

## Symptom and cure

| Symptom | Likely cause | Cure |
|---|---|---|
| Looks like a template | centred text over a gradient, everything fades up | choose one physical idea; put type into the scene; use one verb per shot |
| Looks like 3D | even light, grey reflections, sharp edges | strips and a dark side; `block` for edges; `stop: 2`; grain |
| Flat | no black, no size contrast | flag one side dark; one element four times bigger |
| Muddy | many mid-tones, many hues | cut to one hue; lift the subject one stop |
| Pretty, but nobody cares | nobody in it wants anything | put the want in a hand in the first shot; give the decision a shot (`story.md`) |
| Boring middle | shots answer nothing | cut one shot; move the best image earlier |
| Confusing | two things move or speak at once | one lead per beat |
| Feels long | every shot has equal length | cut the second half of each shot; hold only one |
| Feels cheap | generic music, whooshes everywhere | fewer notes, real contact sounds, half a second of silence |
| Text can't be read | too short, too low, too busy behind | hold; move up; calm the picture |
| Dark on a phone | subject below 45% brightness | raise `ev`, keep the background |
| Flicker | randomness per frame, moving noise | `hash`/`rng`; `check` names the moment |
| Rings or a grid of dots in the blur | too few samples | `samples: 40` to `80` for that shot; check the corners |
| Shadow stops short of the object | shadow bias | `bias: 0.0002` in `cam.set`, or a smaller `reach` |
| No shadow at all from a far lamp | depth precision | `set.sun` |
| Cuts bulge, dust sits underneath | geometry wound inside out | `skin`, or swap two corners of each triangle |
| Noise crawls in traced shots | few samples | `denoise: 0.8`, more `spp`, grain on top |
| Cut feels like a mistake | same size, same angle | change size by two steps or angle by 30° |
| Voice and picture fight | the picture repeats the sentence | let the picture run ahead or contradict |

## When something breaks

- *Font failed to load*: run `oc font` again for that family and weight.
- *No uniform "x"*: declare it in `uniforms`.
- *Black frame*: open `oc preview` and read the console; usually the camera is inside an object, or `ev` is far down.
- *Not repeatable*: something keeps state. Search for `+=`, `Math.random`, `Date`, `push(` inside `draw`.
- *'PI' : macro redefined*: your shader patch defines something three.js already has. Wrap it in `#ifndef`.
- *Slow*: time one frame. Count triangles before anything else. Lower `samples`, shader steps or `res`. Render one shot at a time with `--shot`.
