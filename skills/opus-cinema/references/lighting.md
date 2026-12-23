# Lighting: the difference between rendered and photographed

Most "fake" images are lit fake: from everywhere, by nothing. Before placing a light, answer: **what is the source, in the story?** A window, a screen, a street lamp, the sun at 5 pm. Then make every other light support that answer.

## The five decisions

1. **Direction.** Front light describes and flattens. Side light (60 to 100°) sculpts. Back light separates and glamorises. Top light is noon, interrogation or food. Under light is a screen, a fire or a threat.
2. **Quality.** Size relative to the subject decides softness, nothing else. A 60° softbox is a cloudy window. A 5° disc is the sun. Move the same lamp further away and it gets harder.
3. **Ratio.** The difference between key and fill, in stops: 1 is commercial and cheerful, 2 is natural, 3 is dramatic, 4+ is noir. **Choose the shadow side first**: how dark may it go before information is lost?
4. **Colour.** Temperatures only mean something against each other. Tungsten 3200 K against dusk 7500 K is a story. Everything at 5600 K is a scan.
5. **Shape and falloff.** Real light is uneven. Gradients across a background, a bright spot off centre, a flag cutting the top. Even illumination is the look of a default scene.

## In the engine

`studio([...sources])` paints lights on a dome around the set. Glossy surfaces reflect the actual shapes, so **on shiny objects you are not lighting the object, you are choosing what it reflects**.

```js
studio([
  { az: -40, el: 40, w: 70, h: 70, kelvin: 5600, stops: 0,  soft: 0.6 },  // key: camera left, high, big
  { az: 160, el: 35, w: 12, h: 60, kelvin: 7000, stops: 0.5 },            // rim: behind right, narrow strip
], { ambient: { color: '#8fa3c8', stops: -7 } })
```

`az` 0 is at the camera, 90 is camera right, 180 is behind. `stops` is what reaches the subject, so you can resize a source without changing exposure. Named plots in `setups`: `beauty`, `edge`, `tabletop`, `golden`, `noir`, `neon`, `overcast`. They are first drafts, not finished lighting.

`set.sun({ az, el, kelvin, power })` adds a hard sun with parallel shadows over the whole set. It is the quickest way to make anything look like a morning, and the lower it stands the more texture you see.

`set.practical({ pos, kelvin, watts, size })` adds a lamp inside the scene, with real falloff and a soft shadow from its physical size. Add one visible practical to any interior and it immediately feels inhabited.

## Plots by subject

| Subject | Plot |
|---|---|
| **Glass, bottles, liquid** | Dark field: light only from behind and the sides, black in front. Edges draw themselves. For colour, put a soft disc directly behind the liquid. Path trace it |
| **Metal, watches, jewellery** | Large soft sources with **black gaps between them**. Polished metal is a mirror: it needs dark to look bright. If the side facing you goes black, hang a dim panel behind the camera instead of raising the exposure |
| **Black products** | Long strips on both sides from behind (az ±130), almost no front light. The highlight line is the drawing |
| **Matte plastic, ceramics, packaging** | Big key at 45°, fill 2 stops under, thin rim to separate |
| **Food** | One big source from behind at 160 to 200°, bounce from the front at -2. Gloss and steam only show against back light |
| **Fabric, leather, paper, food crumb** | Hard, raking light from the side at a low angle. Texture is made of shadows |
| **Skin (footage or generated)** | Large, soft, slightly above, 45° off; shadow side towards camera. Small catchlight in the upper eye |
| **Screens and phones** | Dim room, the screen is the key. Add one long reflection across the glass to prove it is glass |
| **Architecture** | Low sun raking across, long shadows, or blue hour with warm windows |
| **Cars** | One overhead bank longer than the car. The highlight should run the length of the body unbroken |

## Light can move

A moving light is often better than a moving camera, and cheaper: sweep a strip along an edge, raise the exposure from black as something is named, let a cloud pass. In path-traced shots with a still camera, animate `lab.ev` for a fade up of light rather than fading the picture.

For a day that passes, `blend(morning, noon)` from `opus/light.js` slides between two domes while `sun.aim(az, el)` moves the sun. `styles/flour` goes from six to nine o'clock that way. For a sweep across something glossy, move a `practical` or rotate the object and camera together: reflections come from the first dome and don't blend.

## Time of day as a preset for meaning

| Time | Key | Sky / fill | Reads as |
|---|---|---|---|
| Dawn | 3500 K, 3 to 6° high, very soft | Blue-pink, -1.5 | Beginning, hope, quiet |
| Morning | 4800 K, 25° | Clean blue, -2 | Routine, optimism |
| Noon | 5600 K, 80°, hard | Neutral, -3 | Exposed, comic, honest |
| Golden hour | 3000 K, 5 to 12°, back or side | Cool, -2 | Memory, romance, "premium" (overused) |
| Blue hour | 9000 K dome, no sun | Warm practicals 2700 K | City, longing, technology |
| Night | One hard cool source high, warm practicals | Nearly black | Secret, danger, intimacy |

## Atmosphere

Air is visible in most films worth looking at. A slight haze gives depth (far things lift towards the light colour), makes beams visible, and hides hard horizons. In GLSL worlds, mix towards the sky colour with distance: `col = mix(col, fog, 1. - exp(-d*density))`. In three.js use `scene.fog` sparingly and match it to the brightest part of the background.

## Check a frame like a gaffer

- Squint, or shrink it to 5%. Can you still tell what it is and where the light comes from?
- Is something truly dark, and one thing truly bright? If the whole frame lives in the middle, it is a scan.
- Does the shadow under the object touch the object? Floating is always a contact shadow problem.
- Do the highlights have a shape? Dots are bare bulbs. Rectangles are windows. No highlight at all is plastic.
- Is the background lit differently from the subject? Same light on both means no depth.
