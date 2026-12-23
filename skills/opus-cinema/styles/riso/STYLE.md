---
name: riso
feels: handmade, cheerful, a bit crooked, loud from across the street
for: event posters, markets, festivals, zines, record releases, food, anything small and proud of it
method: greyscale plates on canvas, one per ink, turned into halftone and multiplied on paper by a small shader
film: Moth Market, a poster for a night market where moths buy light, until the sun comes up
---

# Riso

A poster that prints itself. Every ink is a time of day: blue is the night, pink is the market, yellow is the morning. When the third ink comes, the customers leave for a bigger lamp. All but one.

**Why it works.** Three inks and paper make eight colours, and they all belong together because they are made of each other. The passes give the film its chapters, and each one changes what the picture means. Nobody has to be told: the audience sees the drum roll and waits for the next colour.

| Dial | Setting |
|---|---|
| Ink | `INKS` in `press.js`: blue #22309a, pink #ff4a72, yellow #ffd21c, multiplied. Never a fourth |
| Dots | screens at 45, 75 and 0 degrees; 13 px on the poster, 18 to 22 px when we go close, as if the camera had |
| Crooked | pink sits 5 px right, yellow 4 px left; every drawing shakes 1.6 px more, and turns by a hair |
| Drawing | 12 a second at 24 fps. The drum itself rolls on every frame, because a machine is smooth |
| Type | one fat face (Dela Gothic One), knocked out of an ink or overprinted, never outlined |
| Sound | clunk, roller and landing sheet for every pass; walking bass and marimba; nothing at all when the eyes move |

**Make it yours.** Draw with densities, not colours: `P.fill(shape, { blue: 0.6, pink: 1 })`. An ink you leave out overprints, an ink at 0 is knocked out. That one difference is the whole style. Pick inks whose overprint you want: green and orange give brown, teal and pink give violet. Give every ink a job before you choose its colour.

**Never.** A colour that is not on a plate. Soft shadows, blur, fades. Dots of the same angle on two plates. A pass without a reason.

**Watch out.** Densities above 0.98 print solid, so a gradient that starts at 1 shows a hard line; start at 0.94. Dots under 11 px turn to mud in a compressed video. Dark on dark disappears: an animal on the night needs its light parts in paper or pink. Halftone eats bitrate, so expect files three to four times larger.
