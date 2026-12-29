# Editing: when to cut, and what the cut says

## Why cut at all

Cut when the viewer has *finished* with the shot, a hair before they know it. In order of importance, a good cut is right for:

1. **the emotion** of the moment,
2. **the story** (it moves something forward),
3. **the rhythm**,
4. where the **eye** already is on screen,
5. the flat geometry of the frame,
6. the geometry of the space.

This ranking is Walter Murch's, and its lesson is what to give up first: sacrifice from the bottom. A cut that is spatially wrong but emotionally right works. The reverse never does.

## Pace

| Kind of film | Average shot | Range |
|---|---|---|
| Hype, sport, montage | 0.4 to 0.9 s | with one shot of 2 s+ to breathe |
| Reel, ad, app promo | 1.0 to 2.0 s | |
| Talking head, story | 1.5 to 3.5 s | punch-ins count as cuts |
| Explainer | 2.5 to 5 s | visuals change on ideas, not on a timer |
| Luxury, mood | 3 to 6 s | |
| Loop / single take | none | movement must carry it |

**Rhythm is variation.** A cut every 1.5 s is a metronome. Try 2.4, 1.6, 0.8, 0.4, 0.4, 3.0: accelerate into the turn, then hold. `oc check` warns when every shot has the same length.

Read time sets the floor. A shot with nothing to read and one subject needs about 0.5 s to register. A new space needs 1.2 s. Text needs `words / 3.6 + 0.25` s.

## The cuts and what they are for

- **Straight cut.** 90% of all cuts. If you are reaching for a transition, first try nothing.
- **Cut on action.** Cut in the middle of a movement and finish it in the next shot. The movement hides the cut. Overlap the action by 2 to 3 frames.
- **Match cut.** Two shots share a shape, position, movement or sound. The most memorable cut there is, and it needs planning: put both objects at the same screen position and size, and check with `oc cuts`.
- **Smash cut.** Loud to silent, dark to bright, busy to still. Give it no preparation at all.
- **Jump cut.** Same framing, time removed. Honest and modern for talking heads. Change size by 15% or more so it looks meant.
- **J cut.** The next scene's sound starts 0.2 to 0.6 s before its picture. It pulls the viewer across.
- **L cut.** This scene's sound continues over the next picture. It makes two shots one thought.
- **Cutaway / insert.** Shows the thing being mentioned, on the word that names it. Also hides an edit in the voice.
- **Cross-cut.** Two places, one clock. Shorten each visit as they converge.
- **Invisible cut.** Through black, a passing object, a whip or a matching texture.
- **Dissolve.** Time passed, or two images are one idea. 0.5 to 1.5 s. If it means neither, use a cut.
- **Fade to black.** A full stop. In shorts it reads as "over", and people leave.

### Motivated transitions (when a straight cut is not enough)

Use something already in the picture: the object that wipes the lens, the light that blooms, the letter the camera flies through, the shadow that covers the frame. In code these are easy: scale a shape until it fills the frame and make it the next background. Keep them under 0.5 s, use one kind per film, and place one at a chapter change, not at every cut.

Avoid spins, page curls, star wipes, random glitches and light leaks used as filler.

## Eye trace

At the cut, the viewer's eye is somewhere specific. Two useful choices: put the new point of interest **at the same place** (smooth, fast cutting possible) or **at the opposite side** (a jolt; allow 6 to 10 frames more). Never leave it to chance. Fast montages only work when the eye does not have to travel.

## Cutting to music

- Lay the music first, or design the grid first: `s.bpm()` in the score and the same number in `timeline.js`.
- Cut on beats, but **not on every beat**. Cutting on 1 and 3, then skipping, feels played. Cutting on all four feels programmed.
- Change scenes on bar lines, chapters on 4 or 8 bars.
- Cut 1 frame *before* a hard transient, not after it. Late cuts feel broken; early ones feel sharp.
- Put movement peaks, not only cuts, on accents: the hand lands, the lid closes, the word appears.
- Ignore the beat at the emotional moment. That is how it becomes one.

Shot length from tempo, in seconds:

| BPM | 1 beat | 2 beats | 1 bar | 2 bars |
|---|---|---|---|---|
| 80 | 0.75 | 1.5 | 3.0 | 6.0 |
| 100 | 0.6 | 1.2 | 2.4 | 4.8 |
| 120 | 0.5 | 1.0 | 2.0 | 4.0 |
| 140 | 0.43 | 0.86 | 1.71 | 3.43 |

Choose a tempo that gives whole frames per beat (at 30 fps: 90, 100, 120, 150 BPM), or cuts will drift by a frame.

## Cutting to voice

- The voice is the clock. Record it first, then build `timeline.js` from the times that `oc captions` prints.
- Change the picture **on the word that needs it**, or up to 0.15 s before. Never after.
- Cut picture inside sentences, not at the full stops. Cutting at every pause makes a slideshow.
- Leave 0.3 to 0.5 s of air after a line that matters.

## Silence and stillness

The strongest edit is often to stop. Before the peak: 0.2 to 0.6 s of no music, and a held frame. `s.hush(from, to)`. Use it once. Twice is a trick.

## The cutting-room pass

After the first assembly:

1. Watch only the first 3 seconds (`oc strip film 0 3`). Would you stay?
2. Remove the first shot. Is it better? It often is.
3. Remove every shot in turn. Keep only those that hurt to lose.
4. Take 2 to 4 frames off the tail of every shot. Then give them all to one shot.
5. Look at `oc cuts`: size change, direction, brightness jump, eye position.
6. Look at the movement curve in `oc sheet`: does it have a shape, or is it a flat line?
