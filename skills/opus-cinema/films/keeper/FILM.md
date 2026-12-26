---
name: keeper
film: On his last night a lighthouse keeper switches off the light. Then something out in the dark calls.
filmed: the AI camera, led by draft.py. The draft is free; two takes were about $5.80 in December 2026
teaches: a want in the hand, a decision you can see, everybody together in the last frame
---

# The Keeper

```
WHO    a lighthouse keeper, seventy, suitcase already packed
WANTS  to leave. He pulls the lever, and the light goes out for good
BUT    out in the dark something calls
SO     he lets the suitcase fall and puts the light back on
NOW    he looks up at the one it was for, all those years
```

18 seconds, four shots in one roll, no words.

**Why it works.** The suitcase is there from the first frame, so nobody has to explain that he's leaving. When it drops, nobody has to explain that he isn't. Every shot changes something: light → dark, leaving → staying, dark → light, alone → not alone. The last frame holds the whole film: the suitcase, the keeper, the light, the whale.

**It took three versions**, each shown to a viewer who knew nothing (`oc audience`):

1. The same whale and storm, no suitcase, no lever. "A spectacle with a witness more than a story about someone."
2. Suitcase and lever. The leaving was clear, but "the decision happens off screen", and the keeper wasn't in his own ending.
3. This one. The decision got an object, and the ending got its hero back. The viewer pointed at the suitcase on the floor and read it as "I'm not leaving", and saw that at the end "they are no longer alone". They also thought he was standing *on* the suitcase in the last shot. The camera moved half a metre.

Not one of these changes made the picture prettier or the film more expensive to stage. They were made with grey figures, for free.

**The sound tells it.** The lamp's motor is the music, and you notice it when it stops. The lonely call at 5.5 s and the huge one at the end are the same four notes.

**How it is staged.** Everything that has to be *exact* is in `draft.py`: his hand stays on the lever while it moves, he looks at the sea before he looks at the lamp, the shafts of light turn through the place where the whale will be. Everything that has to be *true* is in `timeline.js`: his age, the wet oilskin, the end of a storm.

```bash
oc new my-keeper --film keeper
oc draft my-keeper && oc sound my-keeper && oc render my-keeper --draft
```

Then `references/takes.md`: pictures of the cast, price, takes, dailies.

**Make it yours.** Somebody who has done one thing for a very long time, on the day they stop, and the one it mattered to: a bus driver, a teacher, a baker, a dog that waits.
