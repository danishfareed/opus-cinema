# Realism: making it look photographed

A picture looks computer-made for reasons you can name. Fix the reasons in this order; each is worth more than the next.

1. **Light with a shape.** One clear key, a reason for it, and a dark side. Even light is the first giveaway.
2. **Something to reflect.** Glossy things show their surroundings. No softbox in the room means a grey plastic look. Place strips and cards with `studio()` until the highlight draws the edge of the object.
3. **Edges that catch light.** No real object has a perfect 90° edge. `block`, `slab` and `lathe` round theirs; do the same on your own geometry.
4. **Uneven surfaces.** Roughness must vary: smudges, scratches, grain. The `mat` presets do this through `wear`.
5. **A lens.** A focal length, an aperture, a distance, and one plane in focus.
6. **Contact.** Objects press into what they stand on: a tight dark line under them, a soft shadow beyond.
7. **Scale cues.** Dust, a fingerprint, a thread, a crumb. One is enough.
8. **Imperfect placing.** Rotate things 2 to 7 degrees. Nothing in a real room is square to the lens.
9. **A camera with mass.** It eases, overshoots a little, breathes.
10. **The lab.** Highlight roll-off, slight halation, grain, no crushed or clipped areas.

## Which tool draws it

| Subject | Method | Why |
|---|---|---|
| Solid products, rooms, food, devices | `set.shoot` | real blur, soft shadows, seconds per frame or less |
| Glass, liquid, gems, stacked metal | `set.trace` | light must bend and bounce |
| Sky, sea, dunes, clouds, planets, cells | `cam.world` (GLSL) | endless detail from a formula |
| Letters, charts, interfaces | DOM and SVG | sharp at any size |
| Ink, paper, collage | `craft.js` on canvas | line and texture |
| Faces, crowds, animals close up | the user's footage (`footage.md`) | don't fake these in 3D |
| People in silhouette, from behind, far away | the set (`set.md`) | the light draws them |
| Real rooms, streets, weather, products | the set (`set.md`) | real light, real lenses, matter from formulas |

Mix them: a DOM headline over a traced bottle, a canvas screen on a 3D phone, a GLSL sky behind a set.

## Build a set

1. **Block it in grey** at `samples: 4`. Get lens, height and composition right before any material.
2. **Light it in grey.** If it isn't interesting now, no texture will save it.
3. **Hero material**, then its neighbours.
4. **Dirt and accidents.**
5. **Atmosphere**: background glow, haze, dust.
6. **Master samples**, one still at full size, then look at 100%.

Model only what the lens sees. Three objects with good edges beat thirty with none.

## Material notes

- **Metal** is its reflections. Give it one bright strip, one dark gap and a gradient. Brushed metal wants a source across the grain.
- **Glass** is seen by its edges. Dark surroundings with strips give bright edges; a bright field with dark cards gives dark ones. Light the liquid from behind.
- **Black objects** are lit only by reflection. Shape the reflection, not the object.
- **White objects** sit at 80 to 90% brightness, never 100, or the form disappears.
- **Fabric and paper** need light from a low side angle, so the weave shows.
- **Skin** needs warm, large, soft light and a small hard glint. Slight translucency helps: `wax`.
- **Food** is never one colour. Vary how baked, how wet and how dusty it is over the surface, break the edge of every variation with fine grain, and light it from behind or low from the side. `styles/flour/bread.js` is a worked example.
- **Screens** throw light. Put a `practical` in front of a phone with the screen's average colour, or it looks pasted in.
- **Water** is the sky seen in it, broken by slopes.

## GLSL worlds that hold up

- Think in layers of scale: a big shape, a medium break-up, a fine grain. Missing the middle one is the usual fault.
- Aerial perspective is depth: with distance, contrast falls and colour moves to the sky's.
- Light from the sun direction in every part: sky, haze, ground, water.
- Drift, don't boil: move the sampling position slowly in one direction. Changing noise in place looks like static.
- Keep brightness in linear light and let the lab roll it off. A sun is hundreds, not one.
- Limit steps in loops and stop early. If a frame takes over a second, trace at fewer samples first.

## Path tracing without waiting all day

- Trace only shots where light goes through or between things. Other shots use the fast camera with the same set.
- `res: 0.5` to `0.6` with `spp` 40 to 60, the look's `denoise: 0.8`, and a little grain look better than 200 samples and no grain.
- Noise comes from small bright sources. Make them larger, or lower their level and raise exposure.
- `bounces: 6` handles a bottle with liquid. Raise it only if the glass goes black inside.
- Test with `oc still --samples 0.3 --scale 0.5`, then time one full frame before starting the master, and tell the user how long it will take.
- Camera-only movement: `still: true`, which reuses the scene.

## The uncanny list

Never ship these: an object floating a few pixels above its shadow, reflections that don't match the background, texture that slides, repeating tiles, perfectly parallel props, hair or hands made from primitives, text that is sharper than everything around it, bokeh with stepped rings (raise `samples`), and a highlight that jumps between frames.
