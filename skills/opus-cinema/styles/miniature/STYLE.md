---
name: miniature
feels: tender, clever, blue hour with the lamps on
for: places and communities, travel, property, seasonal greetings, anything that is bigger or smaller than people think
method: 3D model town merged from hundreds of small parts, forty lens samples a frame, a painted window for the world outside
film: Unwind. The last train of the evening, and what makes it run
---

# Miniature

A town at dusk, filmed as if it were real: a platform, a passenger, a train that nearly takes the camera with it. Then one slow rise shows that the wheel at the end of the line is a key, and that the whole town stands on a music box. The spring runs down, the train just makes it to a station called Unwind, and the windows go out one by one.

**Why it works.** "It's a model" is no surprise any more. "It's a machine, and it is about to stop" is. Train, key, tune, ratchet and lamps all ask one function how much spring is left, so when it tires they all tire together and nobody has to be told why.

| Dial | Setting |
|---|---|
| Scale | the set is ten times life, so f-numbers are ten times smaller: stop 0.3 to 1.1 gives the focus of a real lens on a real model |
| Camera | first two shots at the eye height of a tiny person, then a single crane from 1.4 to 8.5 units that never cuts |
| Light | warm `practical` lamps at 2300 to 2800 K inside a 12000 K window. Only the station lamp casts shadows |
| Windows | one instanced mesh. Every pane has its own brightness, colour and bedtime |
| Material | sanded card, felt roofs, bottle-brush firs, static grass, cotton smoke. `kit.js` glues parts by material, so detail is cheap |
| Drive | `left(t)` in `timeline.js`: degrees still in the spring. Change that curve and picture and sound both follow |
| Sound | bell and marimba on the exact second each pin passes the comb, and a ratchet that slows down. The last note comes late |

**Make it yours.** Keep `kit.js` and `Panes`, and build your own street, harbour or campus. Then decide what the model is standing on, because that is your turn: a palm, a drawer, a cake, a delivery box. Put one clue in the first frame and let it be mistaken for something else.

**Never.** A blur filter along the top and bottom of the picture; the focus has to come from the lens. Flicker on every window. A fast crane: size is a matter of slowness.

**Watch out.** Lit windows get smaller as the camera leaves, so the picture darkens by itself; open the exposure a little on the way up. An ordinary object nearby, here a pencil, settles the scale at once, so keep it out of frame until you want that.
