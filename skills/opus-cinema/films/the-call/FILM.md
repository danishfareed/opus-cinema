---
name: the-call
film: A payphone rings on an empty street. Who would call an empty street?
filmed: the set (Blender), free
teaches: a plant and its payoff, an action you can only hear, sound that crosses a cut
---

# The Call

```
WHO    somebody behind a curtain. We only ever see a shadow
WANTS  anybody at all to pick up
BUT    the phone they are calling stands on an empty street, in the rain, at night
SO     after the fourth ring they put the receiver down
NOW    the last lit window in the street goes dark
```

10.8 seconds, three shots, no words, no face.

**Why it works.** You are given the wrong question on purpose. Shot 1 asks *who is this call for?* Shot 3 answers *who is it from?* The lit window was in the first picture all the time, looking like decoration. That is a plant: when it comes back, it feels found, not explained.

**The proof is a sound.** The bell stops in the exact moment the receiver goes down. Nothing in the picture says that the two belong together. Your ear does it, and you feel clever and sad at once. The second ring also starts across the street and goes on at your ear: the cut is inside the sound.

**What the first version taught.** The window lit up *after* the ringing, and somebody stood there. It looked just as good. Shown to a viewer who knew nothing (`oc audience`), it was "an event or a reveal, though, not a decision", and "it ended one beat too early". One arm and one receiver turned a mood into a story. The next stranger, from silent pictures alone: "the person upstairs is ringing the payphone below, hoping someone will answer. Nobody does, so they give up and put the light out."

**What it is made of.** `stage.py`: a kit of house parts copied into a street, a kiosk made of boxes, a scanned phone, wet ground, mist, rain. The person is six soft shapes painted on a curtain by a formula. Look at `somebody()`: leaving out is cheaper than modelling, and stronger.

```bash
oc new my-call --film the-call
oc props get my-call          # about 200 MB of scanned things from Poly Haven
oc shoot my-call --at 1.3,3.6,7.2
oc shoot my-call && oc sound my-call && oc render my-call
```

**Make it yours.** Somebody reaches for somebody and we see the wrong end first: a letter on a mat, a second plate on a table, a message with one grey tick, a light left on in a hall.
