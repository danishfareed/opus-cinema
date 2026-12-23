---
name: monolith
feels: vast, patient, almost colourless, then lit once
for: film trailers and title cards, launches that can afford silence, architecture, memorials, album openers
method: GLSL worlds in one shared place, a hand-drawn silhouette as a texture, title in the DOM
film: The Quiet Year, an invented film. Once a year the sun lines up with a cut in the stone
---

# Monolith

One tiny person, one impossible shape, fog between them, and a single thing that happens. The shape is an upside-down mountain that ends just above flooded ground. Its reflection completes it: the frame is an hourglass, with somebody sitting on a kitchen chair at the neck.

**Why it works.** The chair. It says how long they have been here and that they knew what would come. After that the light only has to arrive. Everything vertical is the same line: the cut in the stone, the blade across the plain (turned on its side), and at the end the I in QUIET, which stands exactly where the person stood.

| Dial | Setting |
|---|---|
| World | one set of measurements in metres (`place.js`): stone 2.5 km away, point 26 m above the water, sun five degrees high |
| Light | fog marched towards a hidden sun. `sunAt` asks two questions: is the stone in the way, and does the cut line up |
| Camera | 2.39:1, 24 fps, 40 mm at knee height, almost still. Straight down for one shot, straight up for another |
| Colour | cold grey until the cut opens. `FIRE` is the only warm colour and the stone owns it |
| Type | Tenor Sans, wide, standing on the water line with its own reflection. One letter is made of light |
| Motion | fog, scarf, water. Then one second in which light falls 300 metres |
| Sound | a low D and wind; a half step that shouldn't be there; one open chord; silence; one piano note |

**Make it yours.** Change `halfWidth` and you have another shape: a needle, a bowl, a door. Keep it wider than the frame. Change what the person brought: a chair, a dog, a suitcase, a folding table. For another title, choose the letter the light can become (I, L, T) and centre the line on it: `setTitle` does the measuring.

**Never.** A second light. A person bigger than a tenth of the frame in the wide shots. Lens flares, rumbling debris, a tagline.

**Watch out.** The wide shot must work at the size of a stamp, so keep the sky at least three stops above the stone. Fog steps are the cost: 26 towards the sky, 12 in the reflection.
