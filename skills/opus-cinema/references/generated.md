# AI footage: when, how, and what it costs

Everything else in this skill is free and local. Generated clips are optional, need the user's own fal.ai key, and cost the user money every time.

## Use it for

People, animals, faces, hands, crowds, cloth, real places, liquids splashing: things code draws badly. Two or three generated shots cut into a film made here usually look better than a film made only of generated shots, because type, light, rhythm and sound hold it together.

Not for: text on screen, exact products, interfaces, charts, precise camera timing, or anything that must be the same twice.

## Before spending

1. `oc doctor` shows whether `FAL_KEY` is set. If not, say what it is for and offer the free route. Never ask the user to paste a key into the chat; they set it in their own terminal.
2. Open the model's page on fal.ai and read its current price, lengths, sizes and input names. Models change monthly, so don't quote prices or names from memory.
3. **Ask first, with the total**: number of clips × price, and allow for one retry each. One yes covers that plan only.
4. Make the cheapest version first: one clip, lowest size, then look at it.

```json
{ "model": "<id from the model's page>",
  "input": { "prompt": "…", "image_url": "frames/first.png", "duration": 5, "aspect_ratio": "9:16" } }
```
```bash
node "${CLAUDE_SKILL_DIR}/scripts/generate.mjs" shot-03.json --out assets/raw/shot-03.mp4 --approved "1 clip, 0.40 USD"
oc clip assets/raw/shot-03.mp4 .
```
After that it is footage like any other. This command is separate from `oc` so that the user is asked each time. `--approved` holds the amount they said yes to; never fill it in without that yes. If it's interrupted, run the same command again: it picks up the job that was already paid for. Local image paths are sent inside the request. Input names differ between models.

## Start from an image

Image-to-video is far steadier than text-to-video. Make the first frame here (`oc still`) or use the user's photo. You then control composition, light and colour, and only buy movement.

## Prompt like a director, not a poet

One shot per prompt, five parts, present tense:

> **Camera** (size, lens, move) + **Subject** (who, two concrete details) + **Action** (one verb, start to end) + **Place and light** (source, direction, time) + **Texture** (stock, weather, sound if the model makes sound)

"Slow push-in, medium close-up, 50 mm. A baker in her sixties, flour on her glasses, folds dough once and stops to listen. Bakery at 4 am, one bare bulb from the left, blue window behind. 35 mm film, soft grain. Sound: oven hum, dough on wood."

- One action. Two actions become a morph.
- Say what is there, not what isn't.
- Words like *cinematic, epic, stunning, 8K* do nothing. Lens, source and weather do.
- Describe the end position, so the clip has an ending.

## Continuity

- Write a character sheet once and repeat it word for word in every prompt.
- Use the last frame of one clip as the first of the next only if the shot continues. For a new angle, make a new first frame.
- Same light direction, same time of day, same lens family.
- Cut before it goes wrong. Most clips have two good seconds. Take them.
- Grade everything together: one `look` over all sources joins them.

## Look for faults

Hands, teeth, eye lines, feet sliding, objects that appear or vanish, text, reflections, the last half second. `oc strip` over the used part, at full size.

## People and honesty

- Don't generate a real, recognisable person doing or saying something they didn't, and don't put them in places or company they weren't. Get permission for likeness and voice.
- Nothing sexual, no children in unsafe or suggestive situations, no fake news, records, reviews or evidence.
- If a viewer could take it for a real recording, tell the user it needs a label. The big platforms ask for one on realistic AI content. Check their current rules.
- Tell the user which shots were generated, and with which model.
