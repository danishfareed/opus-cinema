# Cinematography: where the camera is, and why

The engine's camera works like a real one: focal length in mm on a full-frame body (turned upright for vertical), f-stop, focus distance, shutter angle. World units are metres. If a shot would be impossible with a real camera, know that you are choosing that.

```js
Object.assign(c, { pos:[x,y,z], look:[x,y,z], lens: 50, stop: 2.8, focus: [x,y,z] /* or metres */, roll: 0, shake: handheld(u, 0.3) })
```

## Shot size is emotional distance

| Size | Vertical frame shows | Use it for |
|---|---|---|
| Extreme wide | Subject under 15% of height | Loneliness, scale, arrival |
| Wide | Whole subject, room around it | Where are we |
| Full | Subject fills height | Posture, whole product |
| Medium | Waist up, or half the object | Conversation, use |
| Close | Face, or one feature | Decision, detail |
| Extreme close / macro | Eye, edge, texture | Obsession, luxury, tension |
| Insert | Hand, button, label | Information |

**Vertical is a portrait format.** It loves faces, standing figures, tall things, hands and stacked depth. It hates two people side by side and wide panoramas. To show two things, put one in front of the other or cut between them. Stage in depth: foreground at the bottom, subject in the middle, world at the top.

**Change size by at least two steps on a cut** (wide to close, not medium to medium-close). Small changes look like mistakes.

## Angle is power

- **Eye level**: equal, honest. The default for people and trust.
- **Low** (camera below, looking up): power, monumentality. Products at 5 to 15° below their middle look heroic.
- **High**: small, vulnerable, or a clear overview.
- **Top down**: pattern, order, process. Food, desks, maps. No horizon, so it cuts with anything.
- **Dutch (roll 4 to 12°)**: something is wrong. Once per film at most, and level it when the problem is solved.
- **Ground level**: speed, animals, feet, drama with ordinary things.
- **Over the shoulder / point of view**: puts the viewer in the scene. POV is the most natural angle for phone video.

## Lens is attitude

| mm | Feels like | Notes |
|---|---|---|
| 14 to 20 | Inside the event, distorted | Keep faces away from the edges. Moves feel fast |
| 24 to 28 | Phone-like, documentary | The native look of social video |
| 35 | Natural and present | A safe default for people in places |
| 50 | Neutral | Objects look right |
| 85 | Flattering, intimate | Portraits, products. Background simplifies |
| 100 to 135 | Compressed, watched | Hero product shots, layered cities |
| 200+ | Surveillance, heat haze, stacked depth | Subject seems to run without getting closer |

Choose **two or three focal lengths for the whole film**. One wide, one long. Consistent glass makes separate shots feel like one film. Move the camera to change size; change the lens to change the relationship between subject and background.

## Focus tells people where to look

- f/1.4 to 2: one plane sharp. Beautiful in close shots, meaningless in wides.
- f/2.8 to 4: subject sharp, world soft. The working range.
- f/8 to 11: everything readable. Explanations, comedy, landscapes, miniatures avoided.
- Small real objects shot close have very little depth of field. If a "tiny" object is sharp front to back it looks big; if a building has shallow focus it looks like a toy. Use this deliberately.
- **Rack focus** is a cut without cutting. 0.4 to 0.9 s, `ease.glide`, land on the word or beat.
- Focus on a point (`focus: [x,y,z]`) so the subject stays sharp while the camera moves.

## Every move needs a motive

| Move | Says | Numbers that work |
|---|---|---|
| Locked off | Look at the performance. Trust | The most underused option |
| Slow push in | Something is becoming important | 5 to 12% closer over 3 to 5 s, `ease.creep` |
| Pull out | Reveal, consequence, ending | Start tight on a detail that changes meaning |
| Orbit | Admire it from all sides | 15 to 35° over 3 to 4 s. A full circle is a showroom turntable |
| Truck / slide | Discovery, parallax | Needs something in the foreground to work |
| Crane / rise | Release, scale | Rise while tilting down to keep the subject placed |
| Whip | Energy, joins two places | 5 to 8 frames, motion blur on, cut in the middle |
| Handheld | Alive, present, real | `handheld(u, 0.25)` for calm, 0.8 for tension. Never on text |
| Dolly zoom | The ground shifts | `dollyZoom()`; once per career, or per film |
| Snap zoom | Comedy, documentary shock | 4 to 6 frames, then hold |

Rules that keep moves from feeling digital:

- **Start and stop like something heavy.** Use `ease.dolly` or `ease.glide`. Linear moves only when the cut comes before the move ends.
- **Be already moving when the shot starts, and still moving when it ends**, except where the stop is the point.
- **One axis dominates.** A push with a slight rise is cinema. Five simultaneous parameters is a screensaver.
- **Match speed across cuts.** If the outgoing shot drifts left, the incoming one should too, or be still.
- **Bigger lens, smaller move.** At 85 mm, 5 cm is a lot.

## Composition

- Decide where the eye should land, then remove everything that competes with that spot.
- In 9:16 the strongest zone is the middle third, slightly above centre. The bottom 20% belongs to the app, and the right edge to its buttons.
- **Negative space is not empty**, it points at the subject. Leave it on the side the subject faces.
- Use **layers**: something soft in front, subject, something behind. Depth is the first thing people mean by "cinematic".
- **Frame inside the frame**: doorways, hands, windows, gaps.
- Lines lead. Find the diagonal and put the subject where it arrives.
- Symmetry is formal and slightly unnatural. Commit fully or stay clearly off centre.
- **Headroom**: eyes on the upper third line. Too much space above a head looks like an accident.
- Keep horizons level to within half a degree, or tilt them on purpose by at least four.

## Continuity

- **The line**: draw a line between two subjects, and keep the camera on one side of it. Cross it only in a move the viewer can see, or through a neutral shot from on the line.
- **Screen direction**: what exits right enters left. Progress usually reads left to right for left-to-right readers; reverse it for return or struggle.
- **Eye trace**: the viewer's eye is at one spot when you cut. Put the next shot's subject near that spot for a smooth cut, or far away for a jolt. `oc cuts` shows both sides of every cut.

## Coverage for a short

A reliable five-shot sequence for any action: **wide** (where), **close on hands** (what), **close on face or front** (who), **over the shoulder** (relationship), **the unexpected angle** (why this film). Shoot the unexpected one first.

## Shots that rarely fail for objects

1. Light sweeps across an edge while the camera is still. 100 mm, f/2.
2. Low push towards the hero face, 85 mm, backlit.
3. Macro slide along a texture with focus falling off, 100 mm, f/2.8.
4. Top-down with a hand or shadow entering.
5. Rack from a foreground detail to the logo.
6. Pull out from abstract macro until the object is recognised.
7. Hero wide: centred, slightly low, halo of light behind, name appears.
