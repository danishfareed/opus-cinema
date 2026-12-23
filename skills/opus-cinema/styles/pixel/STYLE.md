---
name: pixel
feels: playful, fast, warm, nostalgic
for: games, apps with a streak or a score, launches with a sense of humour, any story about something small going a long way
method: a 180 by 320 canvas, sprites typed out as letters, whole numbers only
film: a lost sock breaks out of the washing machine, crosses town, and finds the other one
---
# Pixel

One level of a game that never existed, played perfectly. The hero is sixteen pixels high, so everything it feels has to be said with a squash, a pause, and one drawing of two eyes.

**Why it works.** The counter in the corner says "sock ×1" from the first frame. Everybody reads that as lives. It isn't: it is the problem, and the ending changes one digit. The rest is game feel: anticipation, arc, contact, hold, dust.

| Dial | Setting |
|---|---|
| Colours | twelve, in `INK`. No blends, no transparency: the glow of the moon is a hard ring |
| Grid | 180 × 320 for wide shots, 135 × 240 for close ones. Both divide 1080 × 1920, so every game pixel is a true square |
| Hero | seven drawings: stand, up, down, squash, flat, happy, startled. The pose follows from the jump, never from a clock |
| Time | a beat is 0.4 s, and every landing is on one. After the big hits the world stands still for four frames |
| Depth | stars, moon, two rows of houses, shelves, machines: each layer moves by its own fraction of the camera, then rounds |
| Sound | four voices: two pulses, a triangle, a noise. No reverb. Collecting something plays the next note of a scale |

**Make it yours.** `sprites.js` is the art: change the letters and the hero is somebody else. `jumps` in `timeline.js` is the choreography, from where to where and when; the buttons hang themselves on the path, and the score reads the same list. Keep the turn in the counter: decide first what "×1" means in your story.

**Never.** Half pixels, rotated sprites, smooth zooms: change the canvas size on a cut instead. A thirteenth colour. Real game characters, or anything that looks like them. A chip tune that ignores the picture.

**Watch out.** `look: 'none'`, or the grain and glow of the engine land between the pixels. The canvas needs `image-rendering: pixelated`. Letters drawn on a canvas are invisible to `oc check`: look at `oc phone`. A small hero is lost in front of lit windows, so give a long jump a wake.
