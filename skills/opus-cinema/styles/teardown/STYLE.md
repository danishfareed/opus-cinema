---
name: teardown
feels: exact, bright, dry-humoured
for: product launches and explainers, hardware, engineering, "how it is made", feature lists that deserve better than bullets
method: 3D object modelled part by part, one height per part, hairline labels typeset on the page and pinned to the set
film: Dunnock P4, an invented pocket radio that comes apart beautifully and goes back together almost completely
---

# Teardown

A pocket radio opens into a tower of floating layers while a parts list writes itself down the left side: 4 screws, 1 shell, 1 dial. Everything drops home in half a second, the dial lights up, the band comes back. Then the focus finds what is lying in front of it. 1 screw.

**Why it works.** Exploded views are always perfect, and nobody who ever owned a screwdriver believes them. The labels are the straight man: they count honestly in the first second, and the last one is the punchline. The sound follows the same logic, because the radio is playing: no speaker, no bass; no battery, no music.

| Dial | Setting |
|---|---|
| Object | ten times life size, real thickness everywhere, bevels of a tenth of a millimetre, small things with character: a leaning capacitor, a battery with an opinion |
| Heights | `PLACES` in `moves.js` holds a closed and an open height per part. `cues` say when each one leaves, `LANDS` when it falls home |
| Light | one large key high on the left, a cool strip on the right, two big dim panels that only exist to be reflected in the metal |
| Colour | pale sweep and aluminium; sage, vermilion, copper and brass in small amounts; amber only when it is switched on |
| Type | Familjen Grotesk at 46 px, one flush-left column, tabular figures, a 2 px line that is always level |
| Camera | 60 mm and calm for the tower, 34 mm between two layers, then a focus pull at stop 0.4 for the ending |
| Sound | 120 beats a minute. Every part owns a layer of the music and takes it along when it leaves |

**Make it yours.** Model your own product as five to seven parts, each one built round the middle of its underside, and give each a line in `PLACES`, `OUTLINES` and `LIST`. Then find the honest detail that everybody who has held the thing will recognise, and end on that.

**Never.** Labels that decorate: every line must touch the part it names. Letters lying in perspective. All the parts leaving at once. Specifications nobody can check.

**Watch out.** Parts that share a space when closed will show through each other the moment the lid is off; look at every frame of the lift with `oc strip`. Metal facing the camera reflects what is behind the camera, so if a plate goes dark, put a dim panel there instead of raising the exposure.
