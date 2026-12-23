---
name: orbit
feels: vast, exact, quiet, a little dizzying
for: one astonishing fact, science and space, climate, launches, anything that is really about scale or time
method: GLSL worlds, a ray-marched atmosphere, small type over black
poster: 6.7
film: "This sunrise already happened." The ride of the light, 8 minutes 20 seconds
---

# Orbit

Space with nothing added: no nebula, no lens flare, no spinning globe. One true sentence that sounds wrong, then the journey that proves it.

**Why it works.** The fact comes first, as a claim. The viewer wants to catch it lying and stays. Then the film cuts from the edge of the Earth to the edge of the Sun, in the same place on the screen, and a clock runs. Nearly all of the way is empty, so the film dares an empty shot. When the light arrives, the clock stops at the number.

| Dial | Setting |
|---|---|
| Light | the Sun and nothing else. Air is computed, not painted: it scatters blue, keeps red for the horizon, swallows a little with ozone |
| Camera | 26 mm from 760 km up for scale, 120 mm for the thin line of air, 24 mm for the morning; the horizon always tilted |
| Colour | black, then whatever the physics gives; gold belongs to the Sun alone |
| Type | Geist, 76 and 42 px, top left, white, always the same place |
| Motion | slower than you think. The clock is the only fast thing |
| Sound | a cabin hum, a wall of noise for the Sun that is cut off dead, eight ticks, one major chord |

**Make it yours.** Change the fact, and check it twice: the numbers sit in `timeline.js` with their sum beside them. `limb` in `worlds.js` gives you any hour from orbit: turn `uSun` from −10 to 60 degrees. Mars needs only other numbers for the radius and the colour of its air.

**Never.** Stars behind a daylit planet, a camera cannot see both. Whooshes in a vacuum, unless the picture cuts on them. A number that you cannot show the source of.

**Watch out.** Real sizes make tiny pictures: the Moon in `between` is ten pixels wide, and that is the point, once. The atmosphere needs its thin line sharp, so look at it at full size before you render.
