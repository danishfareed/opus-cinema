---
name: camcorder
feels: tender, clumsy, funny until it isn't
for: family stories, anniversaries, charities, thank-you films, a brand that wants to say "we were there"
method: a small 3D set shot twice per frame, recorded onto a simulated tape in GLSL
film: four birthdays on one tape, and the one person who is never in the picture
---
# Camcorder

A home tape from the nineties. Nobody is on it, and you can still tell who made it, because the camera has a character: it is proud of the cake, it is bad at focusing, and one evening it catches itself in a window.

**Why it works.** Every fault of the machine does a job. The autofocus hunts, and finds the person behind the camera. The tape is stopped and started, and three years pass. The candles go out, and the only light left is the one that says "recording". A clean picture could not tell this story.

| Dial | Setting |
|---|---|
| Picture | 540 × 960, no larger. Two fields per frame, a sixtieth of a second apart, on odd and even lines |
| Colour | a tenth of the detail of the brightness, late and to the right; reds bleed first |
| Lens | wide open and close, 32 to 70 mm; focus overshoots, comes back, overshoots less |
| Hands | `handheld()` slow and small, a tilted horizon, a zoom that starts late |
| Light | candles only, plus their reflection and a door left open somewhere behind. When they go, the gain goes up and the noise with it |
| Sound | the camera's own microphone: motor, room, a cheap keyboard that wobbles; each cut joins the tune in the middle |

**Make it yours.** `years` in `timeline.js` holds dates, times and candles; `PARTY` in `room.js` dresses the table for each of them. Whoever is in the window is painted in `holder.js`. Other rooms work too: a car at night, a shop after closing. Keep one dark window, and one thing the camera wasn't meant to see.

**Never.** A filter over a clean render: scan lines, noise and smear belong to the recording, so they are made before the picture is shown. A "REC" frame with a battery: that was in the viewfinder, never on the tape. Glitches between glitches: the tape tears only where somebody pressed a button.

**Watch out.** The set and the tape share one `cinema`; a second one costs a second graphics context, and a busy machine drops it. Text is part of the tape, so `oc check` can't see it: use `oc phone`. Fine detail dies here. Spend the time on light and on silhouettes.
