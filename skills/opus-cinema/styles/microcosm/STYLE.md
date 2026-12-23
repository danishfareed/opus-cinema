---
name: microcosm
feels: tender, patient, luminous, strangely familiar
for: science and health, biotech, skin care, education, ambient loops, screens that run all day
method: one GLSL world that computes how thick the clear stuff is, seen in relief-contrast light
film: a cell divides, and one of the two becomes the cell of the first frame
---

# Microcosm

Life in a drop of water, seen the way a relief-contrast microscope sees it: everything is clear, and only slopes catch the light. One cell divides. The camera goes with one half until it is the first frame again.

**Why it works.** The loop is the subject. A cell that divides is back where it started, twice, so the film has an ending and no end. And the light is honest: the shader adds up thickness and shows its slope, as the real instrument does, so a hundred soft things sit in one picture and none looks pasted in.

| Dial | Setting |
|---|---|
| Light | from the top right, always. Bright where the glass gets thicker, dark where it gets thinner; a lamp falling off towards the corners |
| Camera | three sizes: a cell, its middle, the pair. The close shot opens out of focus, as if somebody turned the knob |
| Colour | petrol water, cream light, and one stain: violet, for the thing to look at |
| Type | none |
| Motion | everything drifts, nothing travels. One fast second in nine |
| Sound | a waltz of five bars on marimba, a heartbeat, bubbles; the copy is heard once in each ear |

**Make it yours.** `life()` in `film.html` is the whole story as curves over time: change when it splits, or never let it. Yeast is small `uSize` and no `uSpindle`; a pill dissolving is one outline and `grains()` that leave it. For a brand colour change `mid`, keep the light cream.

**Never.** Glow, neon or black space: that is another instrument. More than one stain. Labels with arrows.

**Watch out.** For a perfect loop, time has to be a circle: noise walks round `cos` and `sin` of the lap, grains make whole turns, the background moves by exactly one of its own periods. Compare the first frame with the one after the last. In the score, `loop = true` lets the last notes ring into the first bar.
