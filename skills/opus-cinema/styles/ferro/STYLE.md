---
name: ferro
feels: physical, precise, dangerous to touch, very loud and then very quiet
for: music visualisers, track and album announcements, audio gear, cars, perfume, anything black and expensive
method: one GLSL world, ray-marched liquid metal, driven by the beat list of the score
film: "Iron Tide" by Low Field, an invented techno track played by a pool of magnetic liquid
---

# Ferro

Black liquid metal that a drum pulls into spikes. One spike, then a field, then a ball that leaves the pool in the silence before the drop. At the end the name appears as the reflection of a light, broken up by the last kick, and settles as the surface calms.

**Why it works.** The beat is written down once, in `timeline.js`. The score plays that list and the metal moves with it, so sound and picture are not synchronised, they are the same thing. Each part shows more metal than the one before: one, many, all. The film has no colour for six seconds, so one orange light is enough for a climax.

| Dial | Setting |
|---|---|
| Light | black studio, softboxes only. On a mirror you light the reflection, not the object: overhead for the pool, strips at the sides for the flanks |
| Camera | 62 mm at the height of the surface, 40 mm from above, 85 mm inside the spikes; straight cuts on the kick |
| Colour | black, white, one orange that enters on the drop and plays the stabs |
| Type | Unica One, cut out of a light and never seen directly |
| Motion | up in two frames, down in half a beat; a ring runs outwards from every kick |
| Sound | 120 BPM, so a beat is 15 frames. Kick, drops of metal, half a second of nothing, the drop |

**Make it yours.** For your own track, run `oc beats track.mp3` and put the kicks into `kicks` as `[time, force]`. `uCell` sets how far apart the spikes stand, `uTall` how high, `uReach` how wide the magnet is. Put another name into `paintWord()`. Liquid gold is `fresnel()` with a tint and a floor of 0.7.

**Never.** An evenly lit room: metal in a grey room is grey plastic. Spikes that move between the beats for decoration. A second colour.

**Watch out.** Keep the beat on whole frames (90, 100, 120 or 150 BPM at 30 fps) and start the movement about 0.05 s early, or it feels late. Tips are thin and bright: give every pixel its own shift in time and on the lens, as `scene()` does, or fast tips show as combs.
