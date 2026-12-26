# Takes: the AI camera, what it costs, and how to choose

`G` below is `node "${CLAUDE_SKILL_DIR}/scripts/generate.mjs"`. It is separate from `oc`, so the user is asked before anything is paid.

## The order of things

1. **Pictures of the cast.** Every `pictures` file named in `timeline.js` has to exist. Best is the user's own: their product, their dog, their shop, themselves. Missing ones: `G cast <film>` shows the price (a cent or a few each) and makes them after a yes. Look at each one at full size. A wrong picture makes every take wrong.
2. **The price.** `G film <film>` reads today's price from the model's page, prints a list and writes a brief per roll. It sends nothing. If it says *price unknown*, the page has a rule that the program doesn't fully understand: read the page's own words, work out one take on the high side, show the user the sum, and add `--each <dollars>`.
3. **Ask once, with the total**: "Two takes of the 14-second scene cost about $4.50. Shall I?" A yes covers that amount for that plan. The number is worked out from the model's page, a little high; the bill itself comes from fal.ai.
4. **Film.** `G film <film> --approved 4.50`. It orders nothing above that amount. Takes land in `assets/takes/<roll>/`, and each keeps its number for good. If anything was interrupted, the same command collects what was ordered and orders nothing new. For more takes, run it once more after that.
5. **Dailies.** `oc dailies <film>` puts every take under the draft. Choose, `oc pick <film> <roll> <take>`, and look at the film again.

A first test of an idea: one take at the lowest size. Finals: two takes, because one of two is usually good.

## Three ways to film

| The user has | Do |
|---|---|
| a fal.ai key | They set `FAL_KEY` in their own terminal. Never ask them to paste a key into the chat |
| a video connector in this session (Higgsfield has one for Claude) | Give its tool the text of `brief.md`, the draft as the reference video and the pictures in the order listed. Tell the user what it will cost first. Save results as `take-1.mp4`, … |
| a subscription to a video website | `brief.md` says what to paste and attach. They put the results into the takes folder |
| none of these | Film the set for free: `set.md`. Say what would be different |

## Which model

Names, prices and limits change every month: `G facts <id>` reads them live. These accepted a draft as input on 26 December 2026. The price is for a 5-second shot at 720p, draft included.

| Model id | Per 5 s | Longest | Good to know |
|---|---|---|---|
| `meta/muse-video-2/video-to-video` | $0.80 | 30 s | The default. 720p only, sound included, up to 20 pictures |
| `minimax/h3/reference-to-video` | from $0.30 | 15 s | The cheapest. At least 5 s, sizes up to 4K |
| `kling/v4/reference-to-video` | $0.94 | 30 s | 1080p for $1.41, also 4K |
| `alibaba/wan-3.0/reference-to-video` | $1.00 | 30 s | Drafts of 15 s at most in all |
| `bytedance/seedance-2.5/reference-to-video` | about $2.80 | 30 s | Up to 30 pictures, 1080p and 4K |

None of them makes 4:5 or 2.39:1. The price list says which shape comes instead; keep the edges of the draft empty then.

They differ in taste as much as in quality. For an important film, film the riskiest shot once with two of them and let the pictures decide.

**A shot without a draft**: write a request by hand and use an image-to-video model. The first frame comes from the user's photo, from `oc shoot --at` or from `oc still`:

```json
{ "model": "kling/v4/image-to-video", "input": { "prompt": "…", "start_image_url": "out/set-door-2.00.png", "duration": 5, "resolution": "1080p" } }
```

`G door.json --out assets/raw/door.mp4 --approved 1.20`, then `oc clip assets/raw/door.mp4 <film>`. Prompt for one shot: camera, subject with two details, one action with its end, light with its source, film stock. If a shot must land on an exact picture, give the last frame too.

## Dailies: be the hardest person in the room

Read the sheet from left to right, then open `oc strip` over the hard second of the best take, at full size.

1. **Does it do what the draft does?** `follows the draft` compares where and when things move. Use it to compare takes of the same shot, not as a school mark: rain and waves lower it. Look for *late*, *cut nobody asked for*, *missing cut*.
2. **Is it the same person in every shot?** Hair, coat, age.
3. **Bodies**: hands, teeth, eyes that look at the right thing, feet that don't slide, things that appear or vanish.
4. **Weight and light**: does the big thing feel heavy, does the light come from where it should?
5. **Would you believe it with the sound off?**

Then decide, and write the reason in `TREATMENT.md`:

| What you see | What to do |
|---|---|
| Good for two of its five seconds | Take those: shorten the shot in the edit |
| Still looks like a toy | Cast pictures are missing or too weak; name materials in `is` and `place` |
| Two people became one, or swapped | Colours too close, or both pictures show similar faces |
| Ignores the camera | The words describe another camera: take them out |
| Movement is mush | Too much at once. One action per shot, or a longer shot |
| The face is wrong | The face is too small in the frame, or its picture isn't sharp |
| Wrong twice in the same way | Change the draft, not the luck. A third take of the same thing is money burned |

Say what a retake costs before you ask for it.

## After the pick

The takes are footage now. One `look` over all shots joins them. The sound a model makes is in `assets/clips/<shot>/audio.wav`: use it quietly as air under your own score, or leave it out. Text, titles and captions are always yours. 720p takes are fine for phones; for a big screen film the final take at 1080p.

## People and honesty

- A real, recognisable person only with their permission, and never doing or saying something they didn't, or in a place or company they weren't. Stand-ins for a cast are invented people.
- Nothing sexual, no children in unsafe or suggestive situations, no false news, records, reviews or evidence.
- Files named in a request are uploaded to fal.ai without their real names and expire after a day. Tell the user before you upload their own photos.
- Say which shots were made by a model, and by which. If a viewer could take it for a real recording, tell the user it needs a label: the big platforms ask for one.
