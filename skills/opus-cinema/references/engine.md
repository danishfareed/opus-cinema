# The engine: every call, with working examples

A film is a folder. One page draws any moment of it on request, in any order. That is the only rule, and everything else follows from it.

```
my-film/
  timeline.js    size, fps, shots, cues. Shared by picture and sound
  film.html      the picture
  stage.py       the set, when Blender films it (`set.md`)
  score.js       the sound (optional: music, effects, voice, mix)
  audio/         script.txt, vo.wav, words.json, mix.wav
  fonts/ assets/ out/
```

## Rules that must hold

1. **Everything comes from time.** No `Math.random`, `Date`, timers, CSS transitions that start themselves, or variables that remember the last frame. Several browsers draw different frames at once. Use `rng(seed)`, `hash(n)`, `noise(x)`.
2. **Pose everything, every time.** `draw` runs for frame 300 without frame 299 having run. Never `+=`.
3. **Load in `ready`, draw in `draw`.** Fonts, textures, clips and sets are made once.
4. **Put times in `timeline.js`.** Sound and picture read the same `cues`, so they cannot drift apart.

## timeline.js

```js
export const size = '9:16', fps = 30;               // '9:16' '4:5' '1:1' '16:9' '2.39:1' or [w, h]
export const shots = [
  { id: 'hook', dur: 1.8 },
  { id: 'proof', dur: 3.2, overlap: 0.3 },           // starts 0.3 s before the hook ends: a dissolve or a wipe
  { id: 'end', dur: 2.4 },
];
export const cues = { hit: 0.4, reveal: 1.8, name: 4.9 };   // film seconds that both picture and sound obey
```

`at: 3.2` on a shot pins its start. A shot is on screen only between its start and end.
Cues counted from a shot survive a change of length. Put this line above them:

```js
const at = (id, plus = 0) => { let t = 0; for (const s of shots) { t -= s.overlap ?? 0; if (s.id === id) return t + plus; t += s.dur; } };
export const cues = { hit: at('hook', 0.4), reveal: at('proof'), name: at('end', 0.2) };
```

Node reads this file for the sound, so it may not import `opus`. `score.js` may import `./timeline.js`.

## film.html

```html
<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Name</title>
<link rel="stylesheet" href="fonts/fonts.css">
<style>
  #film { color: #f3efe6; font-family: "Funnel Display", sans-serif }
  .line { position: absolute; left: var(--safe-left); right: var(--safe-right); top: 260px; font-size: 120px; line-height: 1; letter-spacing: -.03em }
</style></head><body><main id="film">
  <section data-shot="hook"><div class="line" id="a">Nobody reads this first.</div></section>
</main><script type="module">
import { film, ease, tween, track, inv, lerp, clamp, noise } from 'opus';
import { split, reveal } from 'opus/type.js';
import { size, fps, shots, cues } from './timeline.js';
let A;
film({ size, fps, cues, look: 'film', audio: 'audio/mix.wav',
  ready() { A = split('#a', 'words'); },
  shots: shots.map((s) => ({ ...s, draw({ t, T, p, dur }) {     // t: seconds into the shot, T: film seconds, p: 0..1
    if (s.id === 'hook') reveal(A, t, { at: 0.1, move: 'rise', each: 0.06, out: 1.5 });
  } })),
  frame({ T }) { /* drawn over every shot: captions, a progress line */ },
});
</script></body></html>
```

`film()` options: `size fps shots cues look audio ready frame`, plus `samples` (whole-page motion blur, 1 to 16, for DOM and SVG films with fast movement), `shutter` (180 is normal, 45 is crisp and nervous, 360 is dreamy; the 3D camera follows it too), `safe` (override margins), `weight: 'heavy'` (at most two browsers at once, for path tracing).
CSS variables: `--w --h --safe-top --safe-right --safe-bottom --safe-left`. `f.width f.height f.safe` in `ready(f)`.
Tell the checker what a text is for: `data-role="caption"` (follows a voice), `data-role="counter"` (a running number, nobody reads every value), `data-role="decor"` (not meant to be read), `data-bleed` (runs off the frame on purpose). It cannot see words drawn on a canvas or in the 3D scene; check those yourself with `oc phone`.
`draw` also gets `shot.el`, the shot's `<section data-shot="id">` if there is one. Prepare everything once in `ready`; there is no set-up step per shot.

## Motion: `opus`

| Call | Gives |
|---|---|
| `tween(t, t0, t1, a, b, ease.arrive)` | one move; numbers or arrays |
| `track(t, [[0, 0], [1.2, 100, ease.dolly], [3, 80]])` | keyframes; the easing shapes the move into that key |
| `spring(t - t0, { freq: 2.2, damp: 0.8 })` | 0 → 1 with natural settle |
| `envelope(t, start, end, in, out)` | 0 → 1 → 0 |
| `stagger(i, n, 0.05, 'center')` | offsets from `start end center edges random` |
| `path([[x,y,z], ...], k)` | smooth curve through points |
| `inv(a, b, x)` `lerp` `clamp` `remap` | the usual |
| `noise(x, seed)` `fbm` `hash(n)` `rng(seed)` | repeatable randomness |
| `handheld(t, amount)` `shake(t, at, amount)` | operator sway; impact |
| `onTwos(t, 24)` | hold drawings for two frames: hand-made feel. Give the film `fps = 24`; at 30 the holds come out uneven |
| `mixColor(a, b, k)` `kelvin(K)` `contrast(a, b)` | colour in OKLab |

Easings: `arrive` (things entering), `leave` (things going), `glide` (between two rests), `dolly` (a heavy camera), `creep` (a push you barely notice), `snap` (almost a cut), `soft` (small UI moves), `overshoot`, `anticipate`, `linear`, `steps(n)`.

## Type: `opus/type.js`

`split('#id', 'chars' | 'words' | 'lines')` once in `ready`, then `reveal(parts, t, { at, move, each, from, out })`. It sets `visibility` on every part, so hide a parent with `display: none` or opacity.
Moves: `rise fall slam pop focus drift type swing swell` (swell needs a variable font), or your own `(d) => ({ x, y, s, r, o, blur, wght })`.
Also `fit(el, maxW, maxH)`, `count(el, from, to, k, format)`, `scramble(el, text, k)`, `draw(svgPath, k)`.

## Captions: `opus/captions.js`

With a recording, `oc captions` writes `words.json` (`footage.md`). Without a voice, say what stands there and when: `lines([[0.2, 1.9, 'It goes red'], [2.3, 4, 'because the blue has left']])` gives the same kind of words.

```js
const words = await (await fetch('audio/words.json')).json();   // or: lines(says)
cap = captions({ words, style: 'punch', top: '64%', emphasise: { free: '#ffd84d' }, shade: 0.6, css: 'font-family:"Funnel Display"' });
// in film({ frame({ T }) { cap(T); } })
```

`accent` is the colour of the word being spoken (the default is a warm yellow; choose a dark one on light pictures).
Styles: `clean` (quiet subtitle), `punch` (one phrase, active word lifts), `karaoke` (words fill), `boxed` (plate for busy footage), `stack` (words build a block).

## The camera: `opus/camera.js`

```js
import { cinema, orbit, frameDistance } from 'opus/camera.js';
import { studio, setups } from 'opus/light.js';
import { mat } from 'opus/materials.js';
import { THREE, mesh, block, lathe, slab, cyc, phone, book, glowPanel, canvasTexture } from 'opus/props.js';

const cam = await cinema({ width: f.width, height: f.height, fps, samples: 24 });      // one per film: a second one takes a second graphics context, and busy machines drop those
const set = cam.set({ env: setups.edge(), background: '#050506', reach: 2.5,           // reach: metres of set that cast shadows
  lab: { ev: 0, tone: 'agx', contrast: 1.05, bloom: 0.05, halation: 0.12, vignette: 0.25 } });
const cup = set.add(mesh(lathe([[0, 0], [.4, 0], [.45, .9]]), mat.ceramic('#e9e2d4')));
const lamp = set.practical({ pos: [0, 1, .4], kelvin: 2200, watts: 6, size: 0.1 });     // a lamp in the scene

set.shoot(t, (u, c) => {              // u is the exact instant inside the open shutter: pose from u, never from t
  Object.assign(c, { pos: orbit([0, .5, 0], 3, tween(u, 0, 3, -30, -10, ease.dolly), 12), look: [0, .5, 0],
    lens: 85, stop: 2, focus: [0, .5, .4], shake: handheld(u, 0.4) });
  cup.rotation.y = u * 0.4;
}, { lab: { ev: -0.5 } });            // per-shot lab changes
```

Camera pose: `pos look roll lens stop focus` (metres, or a point to hold sharp) `blades` (5 to 9 for shaped bokeh) `squeeze` (1.8 for anamorphic ovals) `shift` (lens shift: move the subject in frame without tilting) `shake`.
Every shot starts from the default pose, so name what you want each time. At 9:16 the picture is `distance × 36 / lens` metres high; at 16:9 it is that wide.
Units are metres. Build really small things (a watch, a coin) about ten times life size, and divide the f-number by ten too: `stop: 0.3` to `1.1` there gives the shallow focus of a real macro lens.
Pin a word to a thing: `const [x, y] = set.project([0, 1, 0], pose)` gives the film pixel where that point lands. Put the pose in a function of time and use it for the shot and the label.
`cam.set` also takes `center` and `reach` (where shadows are drawn), `shadow` (map size), `bias`, `samples`, and a texture as `background`. `shoot` takes `samples` for one difficult shot. Drafts take a quarter of them, but never fewer than 8, so the light stays true.
A lamp: `set.practical({ pos, kelvin | color, watts, size, target, angle, soft, tube, shadow })`. `tube: [2, 0, 0]` stretches it into a strip light two metres long. With `target` it is a spot, without it shines all around, and its shadows cost six drawings per sample instead of one. Move it with `lamp.moveTo([x, y, z])`, dim it with `lamp.intensity` inside `shoot`. At 0 it costs nothing.
The sun: `const sun = set.sun({ az: -120, el: 25, kelvin: 4300, power: 5, size: 0.4 })`, angles as in `studio`. Inside `shoot`, `sun.aim(az, el)` moves it and `sun.level(power)` dims it. Don't build one from a far `practical`. Things between the sun and the set (window bars, leaves) cast their shadows from up to `2.5 × reach` away.
Light that changes while the camera runs: `env = blend(studio([…]), studio([…]))` from `opus/light.js`, then set `env.h` from 0 to 1 inside `shoot`. Reflections stay those of the first.
Thin things lying on a surface need about a centimetre of air under them (at ten times life size), or they shadow themselves in stripes. The opposite fault, a pale line between an object and its shadow, goes away with `bias: 0.0002` in `cam.set` or a smaller `reach`.
Arms, branches and wires: `lampShadow(mesh(…))` from `props.js` lets them cast shadows from lamps and the sun but not from the sky, where thin things leave a stack of faint polygons.
`samples` 24 is a good master. Use 40 to 80 when something bright or speckled is far out of focus, and look at the corners at full size: too few show as a grid of dots.
`fringe` puts purple edges on fine speckle (flour, sand, seeds, stars). Set it to `0.0003` there.
Lab keys: `ev tone contrast saturation bloom halation vignette fringe distort flare weave`. Tones: `agx` (film, the default), `aces` (harder, richer), `neutral` (keeps product and clay colours true), `soft`, `none` (flat graphics whose colours must match exactly).

**Speed.** Cost is triangles × samples × shadow maps, plus a little for every object. A few million triangles make any set crawl: keep fine meshes for the close-ups and swap them per shot (`m.geometry = close ? fine : coarse`). Merge what never moves (`mergeGeometries` from `three/addons/utils/BufferGeometryUtils.js`), use `InstancedMesh` for crowds, give shadows only to lamps whose shadows you see, and try fewer samples in shots where little moves. Measure one full-size frame before writing the second shot.

Shapes from `props.js`: `block(w, h, d, r)` (rounded box; heavy, so for crowds use `RoundedBoxGeometry` with 2 segments), `lathe([[radius, y, fillet], …])` (turned objects; turn the seam away from the camera), `slab(w, h, d, r)` (rounded card), `face(w, h, r)` (flat, for screens and labels), `cyc({ color, width, back, radius })` (seamless studio floor), `glowPanel({ w, h, round, color, power, pos })`, `canvasTexture(w, h, (ctx) => …)`, `phone({ screen })`, `book()`.
Grown things (bread, fruit, stones, bodies) come from `skin(base, push, { nu, nv })`: `base(u, v)` is a rough closed shape, `push(point, normal, u, v)` moves each point in or out and can return `{ d, coat: [a, b, c] }`, three numbers per point that arrive in your shader as `attribute vec3 coat`. `styles/flour/bread.js` builds loaves and croissants with it, crust shader included.
For your own geometry, check that the outside is outside. If cuts bulge, dust sits underneath or the light seems to come from the wrong side, the triangles are wound backwards, and `DoubleSide` hides it.
Paper cut-outs need `alphaMap` with `alphaTest: 0.5`; a transparent `map` throws the shadow of a rectangle.
Your own surfaces: `bump(fn, { strength, repeat, key })`, `bake(fn)` and `maps` from `opus/materials.js`. Give `bump` a `key` when many things share it, and it is baked once. Your own shader patches (`onBeforeCompile`) can start with `NOISE` from `opus/glsl.js`; `cam.renderer` is there too.

**Path tracing**, for glass, liquid, jewellery and light that bounces: replace `set.shoot(t, …)` with `await set.trace(t, …, { spp: 56, res: 0.55, bounces: 6, still: true })`, make `draw` async, use `film({ weight: 'heavy' })` and add `denoise: 0.8` to the look. Expect many seconds per frame. Finished frames are kept, so a stopped master carries on when you run the same command again. In preview it falls back to the fast camera.

**GLSL worlds**, for skies, water, terrain, fluids, cells and anything made of rules:

```js
const sea = cam.world({ uniforms: { uSun: 0.4, uCam: [0, 2, 8] }, frag: /* glsl */ `
  vec3 scene(vec2 uv, vec2 frag) {                    // uv: -1..1 on the short side; return linear light
    Ray r = lensRay(uv, uCam, vec3(0., 2., 0.), 0., 35., 4., 8.);
    vec3 sun = normalize(vec3(.3, uSun, -1.));
    return skyColor(r.d, sun, 1.) + sunDisc(r.d, sun);
  }` });
sea.shoot(t, (u) => ({ uSun: tween(u, 0, 4, .4, .05) }));    // returns uniforms for that instant
```

Whatever you list in `uniforms` is declared for you: a number is a `float`, an array of 2 to 4 is a `vec`, a THREE texture is a `sampler2D` (set `needsUpdate = true` after redrawing it). Leave `uniform …;` lines out of `frag`. THREE itself comes from `import * as THREE from 'three'`.

Ready to use inside `frag`:

| Name | What it is |
|---|---|
| `uTime uRes uSeed uLens uJit` | time of this sample, canvas size, a 0..1 number that changes per sample, the point on the lens, the shift inside the pixel |
| `PI sat(x) rot(a)` | constant, clamp 0..1, 2D rotation |
| `h11 h21 h31 h22`, `vnoise(p) fbm(p, octaves)`, `voronoi(p)` | hashes (inputs → outputs), noise in 2D or 3D, distance to the nearest cell point |
| `sdBox(p, halfSize, radius)`, `sdCyl(p, radius, halfHeight)` | distances |
| `smin(a, b, k)` | soft union. Where both are equal it adds `k/4` of thickness, so subtract that if size matters |
| `kelvin(K)`, `hg(cosAngle, g)` | light colour, scattering in haze |
| `lensRay(uv, from, at, roll, mm, stop, focus)` → `Ray { o, d }` | the same 36 mm frame as the 3D camera, lens counted along the **long** side, metres everywhere. Tiny scenes need tiny stops |
| `focusOn(from, at, p)` | the `focus` that makes point `p` sharp. It is measured along the lens axis, so it's shorter than the straight distance |
| `skyColor(dir, sun, haze)`, `sunDisc(dir, sun)` | a clear sky |

`uv` runs -1..1 on the short side and further on the long one: y to ±1.78 at 9:16, x to ±1.78 at 16:9, x to ±2.39 at 2.39:1.
A world takes 12 samples a frame unless you say otherwise: `cam.world({ samples: 20, … })`. Fewer is faster; full-size worlds cost seconds a frame, so judge them at `--scale 0.4`.
A thin bright line that moves fast can break into separate copies, because each sample has one moment in time. Raise `samples`, or shift time per pixel as `styles/ferro/metal.js` does.
Black patches usually mean `pow()` of zero or a negative number, `sqrt` of a negative, or `normalize` of nothing: wrap the input in `max(x, 1e-4)`. `patch`, `sample`, `filter` and `input` are reserved words.

Both draw on one canvas behind your HTML. Two sets in one frame: pass `{ opacity }` on the second to dissolve.

**Materials** `mat`: `metal(kind, { rough, brushed, wear })` with kinds gold brass copper bronze silver steel titanium aluminium chrome gunmetal; `glass liquid plastic gloss rubber ceramic leather fabric wood marble stone({ wet }) paper wax screen(texture) glow`.
**Light** `studio([{ az, el, w, h, kelvin | color, stops, soft, round }], { ambient })`; setups `beauty edge tabletop golden noir neon overcast`. See `lighting.md`.

**Where a shot starts**, inside `film.html`: `draw` gets `shot.start` and film time `T`. To know it earlier, `import { layout } from 'opus/motion.js'` and call `layout(shots)`: every shot comes back with `start` and `end`.

**Your own WebGL or 2D canvas**: `<canvas class="stage">` at `f.width × f.height`, made with `{ preserveDrawingBuffer: true }`. Draw everything from the time you are given. If the graphics card drops it, the frame is made again. Film a set into it: `set.shoot(…)`, then `ctx.drawImage(cam.canvas, …)`.

**A picture through another picture** (video tape, a TV, a print, a dirty window): film the set, copy `cam.canvas` into a 2D canvas made with `{ willReadFrequently: true }`, turn that into a `THREE.CanvasTexture`, and give it to a `cam.world` of the same `cinema` as a uniform. Set `needsUpdate = true` each frame and `colorSpace = THREE.NoColorSpace`, because the picture is already graded. `cinema({ scale })` films at a lower resolution than the page; use `Math.min(yours, window.__OC_RENDER__?.scale ?? 1)`, or previews cost the full price. See `styles/camcorder`.

**Pixel art**: a `<canvas width="180" height="320">` (or 135 × 240) stretched over the frame with `image-rendering: pixelated`, `look: 'none'`, whole-number positions only. For a close-up, make the canvas smaller on the cut instead of zooming. See `styles/pixel`.

**One schedule for eye and ear.** When many small things make sounds (flaps, footsteps, typing), put their times in one plain module and import it in both `film.html` and `score.js`. Then every click sits on its picture. See `styles/departures/board.js`. It may import `./timeline.js`, but not `opus`: the score runs in Node, where that name does not exist.

## Hand-made 2D: `opus/craft.js`

`paper(w, h, { color })`, `ink(ctx, points, { width, wobble, k })`, `cutout(ctx, points, { color, lift })`, `hatch(ctx, path, box, {...})`, `circle(cx, cy, r)`. Draw on your own `<canvas>` sized `f.width` × `f.height` and pass `onTwos(t)` as the time so lines boil at 12 drawings a second.

## Real footage and stills: `opus/footage.js`

```js
const k = await clip('assets/clips/kitchen');                       // made by: oc clip kitchen.mov
await k.draw(ctx, w, h, ramp(t, [[0, 1], [1, 4], [2, 1]]), { focus: [0.5, 0.35], zoom: 1.1 });
const depth = await parallax([{ src: 'assets/sky.jpg', depth: 0 }, { src: 'assets/person.png', depth: 1 }]);
depth(ctx, w, h, [tween(t, 0, 3, -.02, .02), 0, 0.06 * p]);         // drift sideways, push in
const at = edit(tight.keep), { source, piece } = at(t);               // plays the list made by: oc tighten
```

`clip.draw` is async. `ramp` turns film time into source time for speed changes.

## score.js

```js
export const seed = 3, files = ['audio/vo.wav'], master = { glue: 0.5, warmth: 0.25 };   // also ceiling: -1.2 (dB)
export default (s, { duration, shots, cues }) => {
  s.bpm(96).bus('music', { gain: -6, space: 0.3, size: 0.7 });
  s.file('audio/vo.wav', 0, { bus: 'voice' }).duck('music', 'voice', { depth: 6 });
  s.chord('pad', 'Dm9', 0, 4, { octave: 3, bright: 0.3 });
  s.seq('pluck', 'D4 . F4 A4 - .', { at: 0, step: 0.5 });
  s.beats('kick', 'x...x...', { at: 'reveal', bars: 4, step: 0.5 });
  s.sfx('swell', 'reveal', { dur: 1.2 }).sfx('impact', 'reveal', { size: 0.5 });
  s.hush(3.6, 'reveal');                                             // true silence before the hit
};
```

`at` is a number or a cue name, and it is **the moment you hear it**: a riser ends there, a whoosh peaks there, a hit lands there. For a sound that swells, like `paper`, that is its loudest point; `{ start: true }` makes it begin there instead.
Voices: `sub bass pad strings pluck piano keys bell marimba drone lead`. Drums: `kick snare clap hat shaker rim tom boom`.
Effects: `whoosh riser swell impact drop click tick pop key shutter shimmer glitch paper heartbeat match shopbell footstep`. Beds (start at `at`, last `dur`): `room wind rain waves vinyl fire crust sizzle pour`.
`drop` is a falling tone, not water; with `from` lower than `to` it becomes a droplet. `footstep` takes `hard` 0 to 1 (slippers to heels), `pour` takes `size` (small cup to big jug).
The voice `bell` rings for 2.6 seconds after the note; `{ release: 0.6 }` damps it.
`step` in `seq` and `beats` is in beats: 0.5 is an eighth note, 0.25 a sixteenth.
Your own sound: fill a `Float32Array` at 48000 a second and `s.put(samples, at, { bus, gain, pan })`; `s.r()` is repeatable randomness.
One sound at a time: `note(voice, pitch, at, dur, { vel, gain, pan, bus, bright, attack, release })`, `hit(drum, at, { gain, pan, bus })`.
Slow starters (`drone pad strings`, `wind waves`) take a second or so to arrive. Give them a small `attack`, or a negative `at` so they are already sounding on frame 0.
Buses `music drums fx voice bed`, or any name you like; `bus(name, { gain, space, size })`, `duck`, `ride(bus, [[t, dB], …])`, `beat(n)`, `bar(n)`.
`hush(from, to)` stops everything but the voice, echoes included. `{ tail: true }` lets the room ring on, `{ buses: ['drums'] }` stops only those.
`export const loop = true` plays the score round, so the last notes ring into the first frame. Start a bed one fade early: `s.sfx('room', -0.4, { dur: duration + 0.4 })` (rain 0.6, wind and waves 1).

## Commands

`oc` means `node "${CLAUDE_SKILL_DIR}/scripts/oc.mjs"`. Run it alone for the list, or `oc render --help` for one command. The ones you use on every film:

| Command | Use |
|---|---|
| `oc still <film> 0 1.3 4.6 --scale 0.5 --tile` | finished frames, graded; `--tile` also puts them side by side in `out/stills.png` |
| `oc sheet <film>` | the whole film on one picture, with movement and brightness curves |
| `oc strip <film> 2.0 2.6` | consecutive frames of one move, in `out/strip-2-2.6.png` |
| `oc cuts <film>` | both sides of every cut |
| `oc phone <film>` | thumb size, under app buttons |
| `oc check <film>` | measured faults, with times |
| `oc sound <film>` | mix, loudness, and whether each cue has a sound on it |
| `oc render <film> --draft` | half size, quick, at most 24 fps: for rhythm, not for judging single frames of a 30 fps film |
| `oc render <film>` | the master, `out/master.mp4`, at most 30 Mbit/s. `--crf 14` lifts that limit for an archive copy. `--tabs 1` leaves the machine free for other work |
| `oc render <film> --shot hook` | one shot, or `--from 2 --to 4` |
| `oc render <film> --alpha` | transparent ProRes 4444 `.mov`, to lay over other video |

| `oc audience <film>` | the film as plain numbered pictures, for a fresh agent that knows nothing: does the story arrive? |
| `oc draft <film>` | rehearses `stage.py` with coloured figures (`draft.md`). `--at 1.2,4` for single pictures |
| `oc shoot <film>` | films the same `stage.py` with real light (`set.md`). `--at` for stills, `--draft` for a quick look |
| `oc captions <recording> <text>`, `oc tighten <recording>` | when each word is said, and the recording without its silences (`footage.md`) |

Open the images they write with the Read tool. You cannot judge a film from its code.
