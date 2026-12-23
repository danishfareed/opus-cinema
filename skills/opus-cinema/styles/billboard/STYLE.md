---
name: billboard
feels: loud, funny, physical, sure of itself
for: manifestos, launches, campaigns, event teasers, sport, slogans, anything that can be said in ten words
method: type on SVG, set in an elastic alphabet (beams.js) that keeps its stroke weight at any width and height
film: Go outside, a ten-second argument for leaving the house
---

# Billboard

The frame is a building and the words are its walls. Indoors, every new word has to crush another to get in. Then the I in INSIDE turns out to be a door, and the film suddenly has air in it.

**Why it works.** The type does what the words say, by pushing. Nothing fades and nothing floats: a row can only grow by taking room from another row, so you feel weight without a single effect. Colour is part of the plot. Blue is withheld for three seconds, comes through the door, and stays.

| Dial | Setting |
|---|---|
| World | flat. Two colours and black, no gradient, no texture, no grain |
| Camera | none. The words change size instead, from the whole frame to 130 pixels |
| Type | `beams.js`: letters built like girders. Set to all four edges, one margin, one gutter |
| Motion | one verb, shove: a stiff spring that overshoots once. Only the door is slow |
| Constant | the red ball: sun, wind-blown thing, toy, full stop |
| Sound | a stomp in a dry room, a fridge, a hinge. Then a chord, birds, and marimba steps |

**Make it yours.** Change `NOUNS` and the words inside `draw`. `word('ANY', x, y, w, h, 'black')` fills any box, with A to Z, digits and `. , ! ’ -`. `stack()` takes rows with shares and does the crushing for you. Look for the letter in your line that is secretly an object: the I was a door, an O is a hole, a wheel or a sun, an L is a step. Keep the pushes on whole beats (120 BPM is 15 frames).

**Never.** A third colour. Type that fades. Words that stay the same size for two shots. An outline, a shadow or a gradient to help reading: if it can't be read, it is too small.

**Watch out.** Full-bleed letters run under the app's buttons on purpose, which works only while each word is huge and short. Anything that must be read calmly, such as the last line, goes inside the safe area. A W squeezed under 200 px wide clogs, so give it a wide row. Put emptiness somewhere: without the sky and the tiny dogs, the big words stop being big.
