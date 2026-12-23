---
name: flour
feels: warm, early, appetising, a little wistful
for: bakeries, cafés, restaurants, markets and any small business with one fact to tell: opening hours, a date, a price, "only today"
method: real 3D seen from above, words sifted into flour, objects that leave clean prints when they are taken
poster: 5.4
film: Eleven loaves make a 6. The counter turns while hands take them, and what is left is a 9
---

# Flour

A shop counter seen from straight above. Everything you read lies in the flour, everything you want lies on top of it, and nobody's face is ever shown: the customers are shadows.

**Why it works.** The film was made from one sentence: "We open at 6 and sell out by 9." Its idea is a fact about shapes: a 6 turned half way round is a 9. So the only difference between opening and closing is whether there is still bread in it. One move of the camera tells three hours, and the last frame leads back to the first.

| Dial | Setting |
|---|---|
| The table | `counter.js`: what lies where, and when it is taken. Picture and score both read it |
| Food | `bread.js`: `boule`, `long`, `croissant`, `seeds`. Each is one `skin` pushed in and out by oven spring, blisters and a blade. The skin carries how baked, how floury and how open it is |
| Ground | `counterTop` in `bakery.js`: a stencil of loaves and words, broken up by grain. Swap flour for sand, snow, sugar, sawdust, soil |
| Light | one low sun that climbs from 27° to 46° and swings round, through a window with bars. `blend` moves the sky with it |
| People | shadows only, made with `lampShadow` |
| Camera | 85 mm from above, 100 mm close. Only the camera turns |
| Sound | one marimba note per loaf. A loaf that has gone no longer plays, so the tune sells out with the counter |

**Make it yours.** Find what your two facts have in common before you build anything. Numbers that turn into each other: 6 and 9, 8 and ∞, 1 and 7. Or things that leave a print: tools on a wall, cups on a wet bar, books on a dusty shelf, shells in sand. Change `words` and the list in `counter.js`; `words.name` writes the shop's name inside the 9.

**Never.** A montage of products with a price. Faces. Prints that appear before the thing has left. A cut in the middle of the turn.

**Watch out.** Food from above is flat unless the sun is low. The close-ups swap in finer loaves (`userData.near`); keep that, because eleven fine ones cost ten times as much. Look at every loaf from the side once: a cut that bulges means its skin is inside out. A numeral built from objects has to read at thumb size in grey before anything else is worth doing.
