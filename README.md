<div align="center">

<a href="https://danishfareed.github.io/opus-cinema/"><img src="docs/trailer.webp" width="100%" alt="Trailer: short sentences are typed, and a film appears beside each one"></a>

# Opus Cinema

**Say what you want to see. Get a finished film.**

A Claude skill that directs, lights, animates, scores, voices and renders shorts, reels, product films, explainers and trailers. It runs on your own computer, and it's free.

[**Watch the films**](https://danishfareed.github.io/opus-cinema/) · [Install](#install) · [What to ask for](#what-to-ask-for) · [How it works](#how-it-works)

</div>

## Install

In [Claude Code](https://code.claude.com/docs/en/overview):

```bash
claude plugin marketplace add danishfareed/opus-cinema
claude plugin install opus-cinema@opus-cinema
```

Start a new session and ask for a video. The first time, Claude downloads the tools it needs (about 110 MB, plus about 600 MB if a film needs a voice).

You need [Node.js 20 or newer](https://nodejs.org) and Chrome or Edge. Without a browser it downloads one. No Python, no ffmpeg to install, no API keys, no account.

<details>
<summary>Other ways to install</summary>

**As a plain skill**, in Claude Code or any agent that reads `SKILL.md` folders:

```bash
git clone --depth 1 https://github.com/danishfareed/opus-cinema
cp -r opus-cinema/skills/opus-cinema ~/.claude/skills/
```

**For one project only**, copy that folder into the project's `.claude/skills/`.

**By hand**, without an agent: `node skills/opus-cinema/scripts/oc.mjs` prints every command.

</details>

It was built and tested with Claude Opus 5.6. Other strong models that can run commands and open images should manage, but the taste comes from the model, so results will differ.

## What to ask for

> Make me a 15-second reel for my bakery. We open at 6 and sell out by 9.

> Launch video for this repo. Read the code first.

> Explain why the sky is dark at night, with a voice, for people who hated physics.

> Here's a 12-minute talk. Find the best 30 seconds, cut the ums, make it vertical, add captions.

> A perfume bottle, almost dark, one line of light. No text until the end.

> Make something that feels like this video. *(with a file)*

### One sentence in, this film out

<a href="https://danishfareed.github.io/opus-cinema/#flour"><img src="docs/bakery.jpg" width="100%" alt="Six frames of the bakery film: loaves form a 6, shadows of hands take them, the counter turns, and the empty prints form a 9"></a>

A Claude that had never seen this project got the skill, the first sentence above and about two hours. It noticed that a 6 turned half way round is a 9, baked eleven loaves in code, and wrote a tune with one note per loaf. When a loaf is sold, its note goes missing. [Watch it](https://danishfareed.github.io/opus-cinema/#flour).

It's in the library as [`flour`](skills/opus-cinema/styles/flour), with its code tidied and a gap in the 9 closed. The other films took more rounds of notes.

You can say as little or as much as you like. If you give it only a topic, it chooses the idea and tells you which one. Then talk to it like an editor: "slower", "I don't like the middle", "make it feel more expensive".

## The films

Every one of these is made of code. No stock footage, no image or video generators. Each is a style that Claude can start from, mix, or ignore. [Watch them with sound](https://danishfareed.github.io/opus-cinema/).

<!--GRID-->
<table>
<tr>
<td align="center" valign="top" width="20%"><a href="https://danishfareed.github.io/opus-cinema/#billboard"><img src="docs/billboard.webp" width="160" alt="Go outside, a ten-second argument for leaving the house"></a><br><b>billboard</b></td>
<td align="center" valign="top" width="20%"><a href="https://danishfareed.github.io/opus-cinema/#camcorder"><img src="docs/camcorder.webp" width="160" alt="Four birthdays on one tape, and the one person who is never in the picture"></a><br><b>camcorder</b></td>
<td align="center" valign="top" width="20%"><a href="https://danishfareed.github.io/opus-cinema/#clay"><img src="docs/clay.webp" width="160" alt="MON. A clay cup sleeps through Monday, until the sign over its head swings round and says NOW"></a><br><b>clay</b></td>
<td align="center" valign="top" width="20%"><a href="https://danishfareed.github.io/opus-cinema/#departures"><img src="docs/departures.webp" width="160" alt="Stay, a departure board that offers the whole world and then changes its mind"></a><br><b>departures</b></td>
<td align="center" valign="top" width="20%"><a href="https://danishfareed.github.io/opus-cinema/#dossier"><img src="docs/dossier.webp" width="160" alt="The Last Slice, the inquiry into a missing piece of cake, led by the person who ate it"></a><br><b>dossier</b></td>
</tr>
<tr>
<td align="center" valign="top" width="20%"><a href="https://danishfareed.github.io/opus-cinema/#ferro"><img src="docs/ferro.webp" width="160" alt="&quot;Iron Tide&quot; by Low Field, an invented techno track played by a pool of magnetic liquid"></a><br><b>ferro</b></td>
<td align="center" valign="top" width="20%"><a href="https://danishfareed.github.io/opus-cinema/#fieldnotes"><img src="docs/fieldnotes.webp" width="160" alt="When does it land? A common swift, ten months in the air"></a><br><b>fieldnotes</b></td>
<td align="center" valign="top" width="20%"><a href="https://danishfareed.github.io/opus-cinema/#flour"><img src="docs/flour.webp" width="160" alt="Eleven loaves make a 6. The counter turns while hands take them, and what is left is a 9"></a><br><b>flour</b></td>
<td align="center" valign="top" width="20%"><a href="https://danishfareed.github.io/opus-cinema/#lamplight"><img src="docs/lamplight.webp" width="160" alt="Wick, a fictional focus timer that is a burning candle"></a><br><b>lamplight</b></td>
<td align="center" valign="top" width="20%"><a href="https://danishfareed.github.io/opus-cinema/#ledger"><img src="docs/ledger.webp" width="160" alt="How long does a billion take? World population from 1804 to 2022"></a><br><b>ledger</b></td>
</tr>
<tr>
<td align="center" valign="top" width="20%"><a href="https://danishfareed.github.io/opus-cinema/#microcosm"><img src="docs/microcosm.webp" width="160" alt="A cell divides, and one of the two becomes the cell of the first frame"></a><br><b>microcosm</b></td>
<td align="center" valign="top" width="20%"><a href="https://danishfareed.github.io/opus-cinema/#miniature"><img src="docs/miniature.webp" width="160" alt="Unwind. The last train of the evening, and what makes it run"></a><br><b>miniature</b></td>
<td align="center" valign="top" width="20%"><a href="https://danishfareed.github.io/opus-cinema/#nocturne"><img src="docs/nocturne.webp" width="160" alt="Four shots of a perfume bottle that the light has to find."></a><br><b>nocturne</b></td>
<td align="center" valign="top" width="20%"><a href="https://danishfareed.github.io/opus-cinema/#orbit"><img src="docs/orbit.webp" width="160" alt="&quot;This sunrise already happened.&quot; The ride of the light, 8 minutes 20 seconds"></a><br><b>orbit</b></td>
<td align="center" valign="top" width="20%"><a href="https://danishfareed.github.io/opus-cinema/#papertheatre"><img src="docs/papertheatre.webp" width="160" alt="A small ship. A big storm. A small ship"></a><br><b>papertheatre</b></td>
</tr>
<tr>
<td align="center" valign="top" width="20%"><a href="https://danishfareed.github.io/opus-cinema/#phosphor"><img src="docs/phosphor.webp" width="160" alt="A tool called alibi finds the commit that broke it, and then finds you an excuse"></a><br><b>phosphor</b></td>
<td align="center" valign="top" width="20%"><a href="https://danishfareed.github.io/opus-cinema/#pixel"><img src="docs/pixel.webp" width="160" alt="A lost sock breaks out of the washing machine, crosses town, and finds the other one"></a><br><b>pixel</b></td>
<td align="center" valign="top" width="20%"><a href="https://danishfareed.github.io/opus-cinema/#riso"><img src="docs/riso.webp" width="160" alt="Moth Market, a poster for a night market where moths buy light, until the sun comes up"></a><br><b>riso</b></td>
<td align="center" valign="top" width="20%"><a href="https://danishfareed.github.io/opus-cinema/#skylight"><img src="docs/skylight.webp" width="160" alt="A sunset isn't red. It's what's left of blue."></a><br><b>skylight</b></td>
<td align="center" valign="top" width="20%"><a href="https://danishfareed.github.io/opus-cinema/#teardown"><img src="docs/teardown.webp" width="160" alt="Dunnock P4, an invented pocket radio that comes apart beautifully and goes back together almost completely"></a><br><b>teardown</b></td>
</tr>
<tr>
<td align="center" valign="top" width="20%"><a href="https://danishfareed.github.io/opus-cinema/#thread"><img src="docs/thread.webp" width="160" alt="A fictional messenger where silence takes up space. Three winters, one word."></a><br><b>thread</b></td>
<td align="center" valign="top" colspan="4"><a href="https://danishfareed.github.io/opus-cinema/#monolith"><img src="docs/monolith.webp" width="504" alt="The Quiet Year, an invented film. Once a year the sun lines up with a cut in the stone"></a><br><b>monolith</b></td>
</tr>
</table>
<!--/GRID-->

## How it works

**A camera instead of a canvas.** Every frame of a 3D film is the average of many exposures taken across an open shutter and a real aperture, under softboxes with a size, a direction and a colour temperature. That gives true motion blur, true depth of field and soft shadows. Glass and liquid can be path traced.

**A film is a function of time.** Any frame can be drawn at any moment, in any order. So the renderer runs several browsers at once, a single shot can be redone without the rest, and sound can never slip against the picture.

**Sound is composed, not downloaded.** A small synthesiser writes the music and the effects from the same list of cues the picture uses. Say a hit belongs to the reveal, and it lands on that frame. The voice, if there is one, is spoken on your machine.

**Claude can see and hear its work.** Contact sheets, frame strips, both sides of every cut, a phone view with the app's buttons drawn over it, a picture of the sound. A gate measures what eyes miss: contrast, reading time, safe areas, flashing, loudness, frames that don't repeat.

**The knowledge is written down.** Seventeen short guides cover directing, cinematography, light, editing, motion, type, colour, sound, realism, short-form, formats, how great filmmakers decide, the user's footage, generated footage and self-review. They are [plain text](skills/opus-cinema/references), and useful without the skill too.

## Compared with others

[Lemo-Opuscar](https://github.com/lemomo-ai/lemo-opuscar) is the best-known skill of this kind, and it set the bar. It has many more ready styles (99 when this was written) and a beautiful gallery. If you want to browse and pick, start there.

Opus Cinema puts its effort elsewhere:

| | Opus Cinema | Lemo-Opuscar |
|---|---|---|
| Starts from | your subject; styles are optional | a style you choose |
| Default frame | 9:16, with safe areas, hooks and loops built in | 16:9, others on request |
| Your own footage | cuts, reframes, captions, grades | not its purpose |
| Depth of field, motion blur | sampled in the camera, optional path tracing | varies by style |
| To install | Node.js | Node.js, Python and ffmpeg |
| Guides and docs | MIT | CC BY-NC 4.0 |
| Ready styles | <!--N-->22 | 99 |

This table was checked in December 2026. If something in it is wrong or out of date, please open an issue.

## What it can't do

- **Invent convincing people.** Code draws objects, places, letters and light well, and faces badly. For people it uses your footage or, if you ask and pay with your own [fal.ai](https://fal.ai) key, generated clips. It never spends anything without asking. That route is tested against a stand-in server only, so treat it as new.
- **Work instantly.** A type or shader film takes minutes to render. Path-traced glass can take an hour or more.
- **Match a recording studio.** The built-in music is simple and clean. For more, bring a track you have the rights to, and it cuts to the beat.
- **Know what's true.** It's told never to invent facts or reviews, but check claims before you publish them.

## Privacy and cost

Everything runs locally. The network is used to download the tools, fonts from [Fontsource](https://fontsource.org) and the voice models, and for generated footage if you ask for it. Nothing you make is uploaded. The only cost is your normal Claude usage.

A film is a small program. Opening someone else's film folder with `oc` runs its code on your computer, so look through it first, as you would with any script.

## Contributing

New styles are very welcome, and so are bug reports with a film attached. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

[MIT](LICENSE), for the code, the guides and the films. Fonts keep their own open licences ([list](skills/opus-cinema/FONTS.md)), and so do the tools it downloads ([list](THIRD_PARTY.md)). The brands and products in the films are invented.

Not affiliated with Anthropic.
