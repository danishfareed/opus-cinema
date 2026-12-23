---
name: clay
feels: funny, hand-made, stubborn
for: mascots and characters, food and drink, kids, small-business humour, sign and word gags, seasonal greetings
method: 3D puppets re-sculpted on every drawing, a fingerprint shader, no words outside the set
film: MON. A clay cup sleeps through Monday, until the sign over its head swings round and says NOW
---

# Clay

Stop-motion plasticine. A cup, an alarm clock, and three letters on one nail. The slap that kills the alarm shakes the nail, MON turns upside down into NOW, and the cup pulls off the W.

**Why it works.** Every joke is caused by the one before it, and all of it is made of the same stuff: clay can be flattened, stretched and peeled. The best gag is hiding inside the word, so nothing needs explaining, in any app, with the sound off.

| Dial | Setting |
|---|---|
| Material | `clayMaterial` in `clay.js`: finger presses with ridges, fixed to the surface. About a third change between drawings, the rest stay |
| Motion | on twos at 24 fps (`onTwos`). Poses with names in `acting.js`, held longer than feels polite, then left in two drawings |
| Squash | `h` in `cup.js` is height; width follows it, so the volume never changes. A longer arm is a thinner arm |
| Light | one very large window, high left, that never flickers. The clay is alive, the morning is not |
| Colour | orange actor, blue wall, yellow for whatever makes noise, cream to read on |
| Camera | locked, or creeping on every frame. Wide shots for the jokes, close-ups for the thinking |
| Sound | marimba, plucks, a snore made in `score.js`. The music stops whenever something funny happens |

**Make it yours.** Keep `clay.js` and build another actor from `sculpt` (any geometry you can bend) and `roll` (anything you could roll between two hands). Look for the gag in your own word or object first: what does it say upside down, with a letter missing, or squashed? Then write the poses, and only then the timing.

**Never.** Smooth in-betweens. Motion blur on the puppets. Light that changes with the drawings. A second gag before the first one has landed.

**Watch out.** If every mark changes on every drawing the surface fizzes; keep most of them. Sets are not touched between drawings, so walls and tables must not boil. Eyelids and eyebrows do the acting: give them a darker clay than the face, or a phone will not see them.
