# Colour: palette, grade, look

Two separate decisions. The **palette** is what colours exist in the scene. The **grade** is what the film does to all of them.

## Palette

Pick a ratio before picking colours: 60% one field, 30% a second, 10% an accent that appears only when it means something. In a short film the accent can be a story event: withhold it for ten seconds, then use it once.

| Scheme | Feels | Works when |
|---|---|---|
| One hue, many values | designed, calm | value contrast is strong |
| Warm subject, cool world | alive, cinematic | skin, food, fire, lamps |
| Two opposites, one dominant | energy | one of them stays under 15% |
| Near-neutral plus one saturated | premium, precise | the object is the only colour |
| Neighbouring hues | mood, dusk, nostalgia | the light carries it |

- Mix with `mixColor` (OKLab). RGB mixing goes grey in the middle.
- Black is a colour choice. `#0b0c10` and `#0e0a08` are different films.
- Skin, food, grass and sky are colours everyone knows. Keep them believable or break them completely.
- Say each colour's job in the treatment. A colour without a job goes.

Combinations that arrive by themselves: purple to blue gradients on near-black, teal glow, cream paper with terracotta. They are fine when the subject asks for them and lazy when it doesn't.

## Grade: `look` in film()

A name, or a recipe that starts from one: `look: { base: 'film', contrast: 1.05, grain: 0.2 }`. Stills, sheets and the master all get the same treatment.

| Look | Character | Good for |
|---|---|---|
| `clean` | barely touched | product, interface, explainers |
| `film` | gentle contrast, warm highlights, soft halation, grain | default for anything photographic |
| `kodachrome` | dense, warm, saturated reds | travel, food, summer, memory |
| `tealorange` | cool shadows, warm skin | action, trailers. Overused, so go lightly |
| `golden` | sun in the lens | weddings, mornings, hope |
| `moonlight` | blue, low saturation, darker | night, secrets, sleep |
| `neon` | magenta and blue push, bloom | city nights, music, games |
| `noir` | hard black and white, heavy grain | crime, drama, jokes about drama |
| `silver` | soft black and white | portraits, craft, history |
| `bleach` | contrasty, drained | war, sport, grit |
| `documentary` | honest, slightly flat | founders, real stories |
| `faded` | lifted blacks, warm cream | nostalgia, 1970s print |
| `pastel` | low contrast, light | beauty, kids, spring |
| `print` | paper-like | 2D, collage, editorial |

Recipe keys: `exposure contrast pivot black white sat temp tint shadow mid high hues grain grainSize halation bloom vignette denoise bw`. `shadow`, `mid` and `high` take `['#colour', amount]`. `hues: { blue: [shift, saturation, lightness] }` bends one family.

## Order of work

1. **Exposure**: the subject sits where you want it, before any colour.
2. **Contrast**: one true black and one true white somewhere, most of the time.
3. **Balance**: remove a cast you didn't choose.
4. **Separation**: subject and background differ in value first, hue second.
5. **Look**: the character. Turn it up until you notice it, then back by a third.
6. **Match**: shots next to each other agree in black level and skin. Check with `oc cuts`.

Do not double up. If the camera's lab already has bloom, halation and vignette, set them to 0 in the look.

## On a phone, outdoors

Half the audience is watching on a dim screen in daylight. Mid-tones do the work: a film whose picture lives below 15% brightness is a black rectangle on the bus. If the film is dark by intention, keep the subject's lit side above 45%.
Contrast of value survives compression. Fine texture and subtle dark gradients do not; a little grain stops banding.
