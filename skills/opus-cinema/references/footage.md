# Working with the user's own footage

People's own material beats anything made here for truth. Your job is selection, order, rhythm, frame, colour and sound.

## First, look

1. `oc study video.mp4` for size, length, cuts, colour, loudness, and a sheet. Read the sheet.
2. If anyone speaks, you need the words, and this studio can't listen. Ask for the script, or for subtitles: YouTube, phones and meeting tools all write them (`.srt` or `.vtt`). Read them before touching the picture. Without any text you can still find the pauses, cut the air and look, but say that you don't know what is said, and don't choose sentences blindly.
3. Write a short log: what is usable, from where to where, why. Quote the best sentences with their times.

Never change the original files. Everything you make goes in the film folder.

## Find the film in a long recording

- Mark every sentence that would make sense to a stranger. Then the ones that surprise.
- The best one goes first. The second best goes last.
- Remove what the picture already says, and everything before the first real thought.
- A cut may never change what a person meant. Don't join halves of different sentences, or lift an answer away from its question if that alters it.

## Tighten speech

```bash
oc captions talk.mov talk.srt                              # or a text file with what is said → talk.words.json
oc tighten talk.mov talk.words.json --out edit.json        # pieces to keep, words moved with them, and the new length
oc clip talk.mov . --name talk                             # frames and audio.wav; add --stabilise for shaky hands
```

`oc tighten talk.mov` works without any words. It takes out silence, not "um": to drop a word or a false start, take its time out of `keep` by hand.

```js
import { clip, edit } from 'opus/footage.js';
import tight from './edit.json' with { type: 'json' };                 // the film lasts tight.duration seconds
const talk = await clip('assets/clips/talk'), at = edit(tight.keep);
cap = captions({ words: tight.words, style: 'punch' });
// draw:
const { source, piece } = at(T);
await talk.draw(ctx, f.width, f.height, source, { focus: [0.5, 0.38], zoom: piece % 2 ? 1.14 : 1 });
```

```js
// score.js: the same edit list drives the sound
export const files = ['assets/clips/talk/audio.wav'];
for (const k of tight.keep) s.file(files[0], k.at, { from: k.from, to: k.to, fadeIn: 0.008, fadeOut: 0.02, bus: 'voice' });
```

- Leave breaths and real pauses. A speaker with every gap removed sounds like a machine. Try `--gap 0.45` for calm speakers.
- Hide a jump with a size change of at least 12%, a reaction, or something relevant. Never the same size twice in a row.
- Start picture 2 to 4 frames after the sound, or the other way round (L and J cuts), when moving between places.

## Reframe to vertical

- `focus: [x, y]` is the point to keep; give it keys, `[[0, [.4, .4]], [2.1, [.6, .4]]]`, to follow someone. Move once and settle, don't chase.
- Eyes stay at about 38% of the height in every shot.
- Below 1080 px of source width a crop goes soft. Use it smaller: footage in the middle, type above and below, or a designed frame.
- Two people: cut between them, or stack them.

## Repair

| Problem | Do |
|---|---|
| Shaky | `oc clip … --stabilise`; or add more deliberate movement |
| Phone HDR looks washed out | `oc clip` converts it |
| Mixed white balance | grade per clip on canvas (`ctx.filter`), then one `look` over all |
| Dull light | lower the surroundings instead of raising the face; warm the skin side |
| Noisy room | keep the voice loud, add a constant `room` bed so cuts don't pump, music low |
| Empty background | crop tighter, or use the empty space for type |

## B-roll

Show the consequence, not the noun. "We were tired": the coffee machine with six cups, not a tired face. Each insert 1 to 2.5 seconds, enter on the word before the one it belongs to.
No footage for it? Make it here in the same light and grain, ask the user for a photo and give it depth with `parallax`, or use type.

## Photos

A still becomes a shot with a reason to move: push towards what matters, slide a foreground past, or stay completely still and let the sound move. Split subject and background only when a clean cut-out exists. Change faces and bodies of real people never.
