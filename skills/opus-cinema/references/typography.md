# Type on screen

Most short videos are watched with the sound off or low, so type is often the lead actor. Treat it as casting.

## Cast the typeface

Choose by voice, then check it at thumb size.

| Voice | Look for | Families to try (`oc font "<name>"`) |
|---|---|---|
| Plain authority | tight grotesk, heavy | Archivo, Familjen Grotesk, Schibsted Grotesk, Hanken Grotesk |
| Technical, precise | square-ish sans or mono | Geist, IBM Plex Mono, JetBrains Mono, Martian Mono |
| Warm, human | soft or humanist | Bricolage Grotesque, Figtree, Gabarito, Rethink Sans |
| Luxury, quiet | high contrast serif, light | Cormorant Garamond, Bodoni Moda, Playfair Display |
| Literary | text serif with character | Newsreader, Fraunces, Source Serif 4, Hedvig Letters Serif |
| Loud | wide or condensed black | Anton, Bebas Neue, Big Shoulders Display, Unbounded, Dela Gothic One |
| Hand-made | real pen, not "fun" | La Belle Aurore, Homemade Apple, Square Peg |
| Giant numerals | fat hairline contrast, figures that are pictures | Abril Fatface, Bodoni Moda 900, Rozha One |
| Retro machine | pixel, terminal | Silkscreen, VT323, DotGothic16 |

One family, two weights, is enough for almost every film. Two families need a job each: one speaks, one labels.
Before settling on Inter, Poppins, Montserrat or Space Grotesk, ask whether you chose it or it arrived by itself.
For type that stretches or squeezes, `oc font "Archivo" my-film --axes` also brings width (`font-stretch: 62%` to `125%`), slant and optical size where the family has them.
Fonts here come from Fontsource with open licences and are stored in the film folder. For other scripts pass `--subset arabic`, `devanagari`, `japanese` and so on, and look at a still before going on.

## Sizes on a 1080-wide canvas

| Role | Size |
|---|---|
| Hook or single word | 160 to 420 px |
| Statement, up to 6 words | 96 to 150 |
| Captions | 60 to 90 |
| Supporting line | 44 to 60 |
| Label, credit | 32 to 40; below 26 nobody can read it |

- Tracking tightens as size grows: `-0.02em` at 100 px, `-0.045em` at 300. Small caps labels open up: `0.04em` to `0.1em`.
- Line height falls with size: 0.9 to 1.0 for display, 1.2 to 1.3 for captions.
- Set real quotes, real apostrophes, real dashes, and tabular figures for anything that counts (`font-variant-numeric: tabular-nums`).
- Break lines by meaning. Never leave "a", "the" or "of" at the end of a line, or one short word alone.

## Readable against a moving picture

In order of preference:

1. Compose the picture with a calm place for the type. Decide this when framing the shot.
2. Put type *in* the scene: on the label, lit by the lamp, behind the object.
3. Take light out of that part of the picture (a flag, a vignette, a darker sky).
4. Soft shade behind letters (`shade` in captions, layered large-radius shadows).
5. A solid plate, designed as part of the style.

A hard drop shadow or a black outline is what a template does. `oc check` measures contrast at the letter edges: 4.5 to 1 for small text, 3 to 1 for display.

## How long it stays

Reading needs about 0.25 s to find the text and 0.28 s per word after that. A six-word line needs two seconds. Read it aloud once at normal speed, and that is the minimum. If two pieces of text are up at once, the viewer reads neither.

## Kinetic type that means something

The move should say the same thing as the word.

| Idea | Move |
|---|---|
| Weight, finality | `slam`, camera shakes 4 frames, everything else stops |
| Growth | `swell` on a variable weight axis |
| Doubt | letters set one by one, unevenly, then hold too long |
| Speed | word stretched along its path, blurred, cut before it stops |
| Loss | letters lose their light, not their opacity |
| Precision | masked `rise`, exact same distance for every line |
| Reveal | an object leaves and the word was behind it |

Rules that keep it professional:
- Reveal by word for reading, by letter only for one or two words, by line for paragraphs.
- Masked rises need room for descenders. `reveal` handles it.
- One type move per film as the default, plus one exception at the most important moment.
- Scale is the cheapest drama: one word at 400 px after ten seconds of 60 px text.

## Layout

- Hang type from one strong left edge, or centre everything. Do not mix.
- Keep one margin all through the film. The eye learns where to look.
- Leave a third of the frame empty in at least half the shots.
- The hook goes in the upper half. The lower quarter belongs to the app.
- Numbers: make the digit enormous and the unit small.
