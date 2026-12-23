---
name: nocturne
feels: hushed, expensive, warm in the dark
for: perfume, spirits, jewellery, watches, any object with glass, metal or liquid
method: path-traced 3D, HDR softbox lighting, synthesised score
poster: 9.9
film: Four shots of a perfume bottle that the light has to find.
---

# Nocturne

An object in the dark, seen one edge at a time. The camera drifts a few centimetres, the reflections slide across the glass, and the viewer looks at every curve the maker cared about.

**Why it works.** The first frame holds a single bright line, and the eye has to ask what it belongs to. Each shot then answers with one material: glass, brass, liquid. The whole bottle and its name come last, when they're wanted. Rays are really traced here: the amber bends the light behind it, and the brass carries the shape of the softbox.

| Dial | Setting |
|---|---|
| World | one bottle on wet slate in `bottle.js`; everything else is black |
| Light | two or three softboxes per shot, warm behind the glass, cool on the edge. They are the `studio([…])` lists in `film.html`: change `az`, `el` and `stops` |
| Camera | 58 to 80 mm, wide open, moving a few centimetres per shot with `ease.creep` |
| Colour | black, amber, brass. The cool edge light is the only other colour |
| Type | Cormorant Garamond, one phrase per shot, coming into focus the way the lens does |
| Motion | `trace(…, { still: true })`: slow enough that no motion blur is needed |
| Sound | D minor, no drums: a low drone, single piano notes, a swell that lands as the amber lights up |

**Make it yours.** Model your object in `bottle.js` from a few exact shapes, with small bevels everywhere: a bevel is what catches the light. Light it with stills first (`oc still . 1.2 --scale 0.5`), one softbox at a time. Write one sentence and break it across the shots.

**Never.** A fill light that shows everything. A spinning turntable. A list of features.

**Watch out.** This is the slowest film in the library, because every pixel follows dozens of light paths. Judge it with `oc sheet` and `oc draft`, and start the full render when you're finished for the day. For a faster version replace `trace` with `shoot`: glass gets simpler, the light stays.
