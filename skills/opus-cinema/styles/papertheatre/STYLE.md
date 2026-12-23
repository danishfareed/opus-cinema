---
name: papertheatre
feels: handmade, warm, a little dangerous
for: children's books, folk tales, theatres and festivals, toys, brand stories told as a fable, seasonal greetings
method: 3D set of cut card on a real crankshaft, one swinging lamp, everything posed from three weather curves
film: A small ship. A big storm. A small ship
---

# Papertheatre

A toy theatre on a table: layers of cut card, one lamp, sticks, strings and a crank. The camera goes through the arch, under the stage, between the waves, and out again. The storm is not weather. Somebody turns the crank too fast and knocks the lamp.

**Why it works.** The machinery is on show, so nobody is asked to believe in the sea, and then they do anyway. All the drama comes from one light: when the lamp swings, every shadow on the stage swings with it. The last sign says the same three words as the first, and now they mean that the ship is still there.

| Dial | Setting |
|---|---|
| Light | one bulb on a cord at 2900 K; footlights behind the shells for the front waves; for the calm, a sun that is a disc of tissue paper with a lamp behind it |
| Camera | 24 to 34 mm, close, always moving a little: in through the arch, below the stage, beside the ship, back out |
| Colour | five blues that the lamp turns green, cream, gold. Red is the ship and the theatre |
| Type | Londrina Solid, which looks cut with scissors, on cards that hang from threads and swing |
| Motion | every wave rides on a wheel. Things that hang fall, bounce and sway; things on sticks go up and down |
| Sound | a music box on the same crank as the sea: it hurries when the storm comes and runs down at the end. Rim, tom, paper, rain |

**Make it yours.** Change the shapes in `cutouts.js` and keep the machine in `stage.js`: a forest with a wolf, a city with a tram, a product as the only thing in red. `weather.js` holds the drama in a few curves, so a different story is mostly a different set of curves. Three signs, three words each.

**Never.** Paper without thickness, or without the pale core at the edge. Light with no source. Anything that moves without a stick, a string or a wheel.

**Watch out.** Card and shadow maps are cheap, draw calls are not: `glue()` joins every rigid piece into one object, and a lamp that is out is switched off completely. Between the layers it gets dark quickly; look at the storm with `oc phone`.
