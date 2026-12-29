# Sound: half of the film

People forgive a soft picture. They do not forgive bad sound. And picture feels better edited than it is when every important frame has a sound on it.

## Plan it in four layers

1. **Voice**, if there is one. Everything makes room for it.
2. **Music**: one idea, one key, one instrument family.
3. **Effects**: the things you see. Contact, movement, light.
4. **Air**: the room. Digital silence between sounds feels broken; a quiet `room` bed feels real.

Write the sound column in the shot table before animating. A cut that has a sound is a decision. One without is an accident.

## Sync

- The eye accepts sound up to two frames late and not one frame early. Put hits **on** the frame of contact.
- Anticipation needs to *end* on the frame. In the score, `riser`, `swell` and `whoosh` are placed by their peak, so `s.sfx('riser', 'reveal')` finishes exactly at the cue.
- `oc sound` reports each cue: how many milliseconds from the hit, how much louder. "No audible hit here" on an important cue is a fault. If silence is the point, say so in the score: `export const silent = ['blackout']`.

## Writing music that isn't wallpaper

- **Start from the feeling and pick a key colour**: major with added 9ths is open; minor 9ths are tender; suspended chords wait for something; a single low note is tension.
- **Two to four chords are plenty.** Change chord on the cut that changes the meaning, not on a grid.
- **One figure** of 4 to 6 notes, repeated, with one note changed when the story turns.
- **Leave out the bass** until the subject arrives. Its entrance is a bigger event than any impact.
- **Thin out before the peak.** Take everything away for half a second (`s.hush`), then land.
- **End, don't fade**: resolve to the first chord, or stop dead on the last cut.

| Feeling | Tempo | Ingredients |
|---|---|---|
| Luxury, awe | no pulse | drone, felt piano, far bell, long space |
| Curiosity | 88 to 100 | pluck figure, soft kick, shaker |
| Confidence, product | 100 to 116 | bass, clap, short chords, clicks |
| Drive, sport | 126 to 140 | kick on every beat, toms, risers |
| Tension | 60 to 70 or free | drone, heartbeat, ticks that get closer |
| Warmth, people | 72 to 84 | keys, pad, vinyl or room |
| Comedy | any, with holes | pluck, rim, and a hard stop before the joke |
| Trailer | half-time 70 | boom, strings, silence, impact |

## Effects

- **Layer**: a landing is a low thud, a mid knock and a tiny high tick, not one file.
- **Scale by size on screen.** A close-up is louder, drier and brighter than a wide.
- **Pan with the picture**, about half as far as the object really is.
- **Restrain.** One whoosh per scene change at most. If every word pops, nothing pops.
- **Hear things nobody shows**: the street behind the window, the fridge. Cheap realism.

## Voice

This studio has no voice of its own, and most films don't need one: a story is told by what happens, an explainer by short lines on the picture (`lines` in `engine.md`). Where a voice belongs, it is a person's. Write the script, ask the user to record it, a phone in a quiet room is enough, and give them three tips: hold it a hand's width away, stand up, read each line twice.

`oc captions vo.wav script.txt` lays the script over the recording: one line in the script for each breath. It finds the pauses by loudness, so every line starts where it is heard, and the words inside are estimated by their length. On a 20 second test the lines were 0.02 s off, single words usually 0.07 and at worst 0.3. Compare its lines with the pauses you see in `oc ears`. If the speaker left something out, change the script to what was really said.

Write for the ear:
- Sentences of 4 to 12 words. One thought each. Present tense, active verbs.
- Around 150 words a minute for calm, 170 to 185 for shorts. Twenty seconds is 50 to 60 words.
- Put the important word last. "It runs on *light*."
- Say what the picture cannot show, and shut up when the picture can.

Until the recording is there, time the film with `lines`. When it comes, set the cuts from its times.

## Mixing

- Voice sits on top. Music ducks 5 to 9 dB under it (`s.duck`).
- Masters come out near -14 LUFS with peaks under -1 dB; the renderer does this.
- **Phone test**: speakers reproduce almost nothing under 150 Hz. If the only thing on the hit is `sub`, nobody hears it. Give every bass event a partner above 200 Hz.
- `out/ears.png` shows level, spectrum and cues. Look for a gap where the picture has an event, and for a solid block with no shape.

## Someone else's track

Use music only if the user owns or licenses it. `oc beats track.mp3` finds tempo, beats and lifts; put those times into `timeline.js` and cut to them. For a trend sound, deliver a version with `--mute` and the beat times, so the user can add the sound inside the app, where it is licensed.
