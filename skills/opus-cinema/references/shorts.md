# Shorts, reels, vertical

A vertical short competes with a thumb. It gets no introduction, no patience and often no sound. It also gets something cinema never had: the viewer can watch it again without deciding to.

## The first second

Frame 0 is the cover, the thumbnail and the audition. Before the first cut the viewer must have a question.

- **Start in the middle.** Cut the first two seconds of any first draft. The film usually begins there.
- **Movement on frame 1**, not frame 20. No fade from black. No logo.
- **The hook is a picture first**, then words, then voice, all saying the same thing.
- **Under nine words** on screen, and readable before the thumb arrives.

### Hooks by mechanism

Pick by what the film can honestly pay off. Then write ten and keep one.

| Mechanism | Shape | Example |
|---|---|---|
| Contradiction | the known thing is wrong | "A sunset isn't red. It's what's left of blue." |
| Unfinished action | start one frame before the outcome | a glass already falling |
| Visible impossibility | show it, explain later | a phone that burns down like a candle |
| Direct cost | what it takes from you | "This setting is costing you an hour a day." |
| Specific number | exact, odd, checkable | "38 times more air." |
| Rule broken | do what nobody does | the ad that tells you not to buy |
| Insider view | what the pros see | "Watch the left hand." |
| Countdown | a visible end | "Seven cuts. One room. No edits." |
| Identity | a group sees itself | "If you label your cables, this is for you." |
| Result first | the end, then how | finished cake, then flour |

Not worth it: "You won't believe", "Wait for it", "Stop scrolling", fake errors, arrows pointing at nothing. They spend trust.

## Holding

People leave at sentence ends, scene ends and when they've got the point. So:

- **Open the next question before closing this one.** Each shot answers one thing and raises another.
- **Change something real every 1.5 to 3 seconds**: size, place, light, subject, silence. Not a zoom for its own sake.
- **Escalate.** The third example must be stranger than the second.
- **Pay off at 80 to 90%**, then leave quickly. A long outro teaches people to leave earlier.
- **Never say what happens next.** "Now let's look at…" is an exit sign.

| Length | Structure |
|---|---|
| 6 to 9 s | one image, one turn, loop |
| 12 to 20 s | hook, two proofs, turn, line |
| 25 to 40 s | hook, problem, three steps rising, payoff, last look |
| 45 to 90 s | hook, promise, three mini-stories each with its own hook, return to the first image |

Shorter is safer. A film is as long as its question.

## Loops

The best ending is the beginning.
- **Visual loop**: last frame equals first frame, in position and speed. Check with `oc strip` across the end.
- **Sentence loop**: the last line runs into the first: "…and that is why / a sunset isn't red."
- **Sound loop**: end on a chord that wants the first chord, and put `export const loop = true` in `score.js`: the last notes ring on into the first frame instead of stopping dead.

## The safe area

Working margins on 1080 × 1920 that stay clear of buttons, names and descriptions across TikTok, Reels and Shorts: **220 top, 420 bottom, 140 right, 72 left**. Platforms move their buttons, so these are deliberately generous, not official numbers. The engine exposes them as CSS variables, `oc phone` draws them, `oc check` enforces them.

- Faces, products and words live in the middle 60% of the height.
- Captions sit around 60 to 68% of the height, not at the bottom.
- Profile grids crop the cover to 4:5 or 3:4. Keep the hook inside the central 1080 × 1350.

## Composing vertically

- Stack, don't spread. Foreground at the bottom, subject in the middle, air on top.
- Faces fill more: from eyebrows to chin in the middle third.
- Tall subjects are gifts: bottles, phones, people standing, waterfalls, stairs.
- Two things side by side get small. Put one above the other, or cut between them.
- Vertical camera moves (tilt, crane, drop) feel larger here than sideways ones.

## Captions

On by default for any voice. Set with `captions()` from real word times. Two to four words, breaking with the sentence. One accent colour, only on words that carry meaning. Never cover a mouth or the product.

## One film, several places

- Master 1080 × 1920, 30 fps, H.264, AAC, around -14 LUFS. That uploads everywhere vertical video is accepted.
- `size` is one word in `timeline.js`. For 4:5, 1:1 or 16:9 change it, then **recompose**: move the camera, reset the type. Never crop.
- Rules on length, music and disclosure change often. Look them up on the platform's own help pages when the user needs the exact number.

## Deliver with it

Offer these when the film is going to be posted, in the user's language: a cover (`oc still` at the best frame), a caption of one or two sentences that doesn't repeat the hook, alt text, and three alternative first lines to test. Hashtags only if asked.
