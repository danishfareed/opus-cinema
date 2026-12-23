# Motion: how things move, and what that says

Motion has one job: show what matters, in order. If you removed the movement and nothing was lost, it was decoration.

## Timing and spacing

**Timing** is how many frames a move takes. **Spacing** is how far the thing travels in each of them. Two moves with equal timing feel like different objects when their spacing differs. Easing curves are spacing.

| What moves | Length at 30 fps | Curve |
|---|---|---|
| Small thing, small distance (a tick, a button) | 5 to 8 frames | `soft` |
| A word or card arriving | 12 to 20 frames | `arrive` |
| Something leaving | two thirds of its arrival | `leave` |
| A panel or product crossing the frame | 18 to 30 frames | `glide`, `dolly` |
| Camera push that nobody should notice | whole shot | `creep` |
| Whip, slam, smash | 3 to 6 frames | `snap` |

- Exits are faster than entrances. The viewer has already read it.
- Heavy things start late and stop late. Light things start at once and overshoot.
- Never use `linear` for a thing. Use it for time itself: a clock, a scrolling ribbon, a turntable.
- One easing family per film. Mixed families look like several people made it.

## The classic principles, translated

The Disney animators' twelve principles still explain most weak motion. In code:

| Principle | What it becomes |
|---|---|
| Squash and stretch | `scale(1 + v, 1 - v)` from speed, volume kept. 4 to 8% reads as life, 20% as cartoon |
| Anticipation | 3 to 5 frames the wrong way before a big move (`anticipate`) |
| Staging | one thing moves at a time, or everything moves as one group |
| Follow through, overlap | children arrive 2 to 4 frames after the parent and settle later |
| Slow in, slow out | easing |
| Arcs | move on a curve (`path`) unless it is a machine |
| Secondary action | the shadow, the reflection, the cable that swings after |
| Timing | frames equal weight |
| Exaggeration | push the pose until it is too much, then take back a third |
| Appeal | a clear silhouette on any paused frame |

## Choreography

A shot with ten moving parts is one gesture with ten followers.

1. **Name the lead.** One element carries the shot. It moves first and furthest.
2. **Stagger the rest** by 30 to 70 ms. Under 20 ms looks simultaneous, over 120 ms looks like a queue.
3. **Give the stagger a reason.** From the point of impact outward, along the reading direction, from the light.
4. **Hold.** After a move, 10 to 20 frames where nothing new starts. Readers need rests.
5. **Hand over.** The last moving thing of shot A points at the first of shot B, in the same direction and speed.

Movement along one axis per beat is easy to follow. Up then right is two beats, not one diagonal.

## Continuity between shots

The strongest transitions are not effects. Something carries over: a shape (a coin becomes the sun), a direction, a colour field, a speed, a sound. In practice:

- **Match cut**: put both objects at the same centre and size. `oc cuts` shows both sides; overlay them in your head.
- **Speed match**: cut in the middle of a move, continue at the same speed. Both shots need motion blur.
- **Object wipe**: something near the lens crosses the frame; the cut hides behind it.
- **Morph**: interpolate real parameters (radius, position, colour in OKLab), never a crossfade between two pictures.
- **Zoom through**: scale into a letter counter, a pupil, a window; the next scene is already inside.

## Physical feeling without a physics engine

- **Spring** for anything a person touches: `spring(t, { freq: 2.5, damp: 0.7 })`. Raise `freq` for small things.
- **Gravity**: `y = y0 + v*t - 4.9*t*t`, bounce with restitution 0.4 to 0.6, contact shadow tightening as it lands.
- **Impact**: 2 frames held at the hit, `shake(t, at, 1)`, dust or light pushed outward, and the low sound on the same frame.
- **Drag**: a trailing part follows `value(t - 0.06)`. Free overlap, still a pure function of time.
- **Particles**: position is a formula of index and time. Seed each with `hash(i)`. Give them one force, and sizes spread over at least four to one.

## Motion blur and frame rate

- 24 fps with a 180° shutter reads as cinema. 30 reads as social and product. 60 reads as interface and sport.
- 3D and GLSL shots blur themselves. For DOM or SVG moving more than about 40 px a frame, set `samples: 8` in `film()`.
- Drawn on twos (`onTwos`) looks hand-made. Keep the camera on ones or it stutters.

## Speed as emotion

Constant energy is no energy. Plan a curve before animating: calm, build, peak, rest. `oc sheet` draws it for you as the orange line. If the line is flat, the film is flat, whatever is in it.

## Common faults

| You see | Cause | Do |
|---|---|---|
| Looks like slides | everything fades and rises the same way | give each shot one verb: press, tear, pour, snap |
| Floaty | long eases, no contact, no shadow | shorten by a third, add the landing |
| Twitchy | too many small moves | delete half, slow the rest |
| Robotic | equal stagger, equal length | vary by 15% with `hash(i)`, follow an arc |
| Cheap | bounce on everything | bounce only what a hand would touch |
| Unreadable | text still moving while it must be read | arrive, then hold |
