---
name: phosphor
feels: noir, dry, nerdy, tactile
for: command-line tools, developer launches, changelogs, security, anything whose hero is a line of text
method: GLSL macro photography of a picture tube, fed by a tiny character raster
poster: 8.8
film: a tool called alibi finds the commit that broke it, and then finds you an excuse
---
# Phosphor

A detective film that takes place on one piece of glass. The camera never shows a screenshot: it is so close that the letters are made of dots, the dots are made of stripes, and the lens has to choose which line to believe.

**Why it works.** A terminal gives you suspense for free: one line, then a wait, then the next. The blind at the window, the hum and the walking bass say "interrogation", so four lines of output become a story, with a suspect. The joke is played straight.

| Dial | Setting |
|---|---|
| Light | the text itself (gold), and one cold window with a blind. Nothing else |
| Colour | fresh characters burn blue-white and cool to gold in a fifth of a second; cleared ones linger in dull green |
| Lens | 22 to 50 mm at a hand's width, open to f/0.4: focus is a few millimetres deep |
| Move | ride the cursor; then hold still and rack from line to line, one line per beat |
| Type | a bitmap font at its true size, read into a 168 by 224 raster. The tube does the rest |
| Sound | keys, plucked bass, finger snaps, vibraphone; no music at all while the verdict loads |

**Make it yours.** `terminal.js` holds everything the program prints, with times: put in your real command and real output. Keep each line under 22 characters. `timeline.js` holds the beat. In `film.html`, `camera` says which line is sharp when. For a green or white tube change one colour in `phosphor()` in `tube.js`.

**Never.** Fake output that the tool can't produce. Green rain, glitches, a hooded figure. Scan lines laid over the frame: here they belong to the glass, bend with it, and go soft with the lens. More than one joke.

**Watch out.** Text drawn in a shader is invisible to `oc check`: judge its size with `oc phone`. A solid cursor outshines the letters, so it runs at half beam. The slot mask makes moiré at medium distances, so it fades out as soon as one stripe is smaller than a pixel.
