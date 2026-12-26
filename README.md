<div align="center">

<a href="https://danishfareed.github.io/opus-cinema/"><img src="docs/the-call.webp" width="100%" alt="Three shots from The Call: a lit payphone on a wet street at night, its receiver shaking as it rings, and a shadow behind a curtain who is on the phone"></a>

# Opus Cinema

**A film studio for Claude. Say what you want to see. Get a film with a story in it.**

[**Watch the films**](https://danishfareed.github.io/opus-cinema/) · [Install](#install) · [What to ask for](#what-to-ask-for) · [How it works](#how-it-works) · [What it costs](#what-it-costs)

</div>

The pictures above are from _The Call_, 11 seconds long. Claude wrote it, built the street, lit it, filmed it and made every sound, on a laptop, for free. No footage, no image or video generator. [Watch it with sound](https://danishfareed.github.io/opus-cinema/#the-call): the ending is something you hear.

## Three cameras

Most video skills have one trick. A film needs the right camera for each shot, and one hand that cuts, grades and scores them together.

| Camera                                                                                                                                                                                        | For                               | Cost                                                                                                    |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------- |
| **The AI camera.** Claude stages the scene in 3D first: who stands where, when they turn, how the lens moves. The best video models then turn that draft into real people, animals and places | anything alive                    | your own account with a video service, about a dollar per 5-second shot. You always see the price first |
| **The set.** Blender with scanned real objects, real lenses and real light                                                                                                                    | streets, rooms, weather, products | free                                                                                                    |
| **Your footage.** Cut, reframed, captioned, graded                                                                                                                                            | what you already filmed           | free                                                                                                    |

Titles, charts, maps and app screens are drawn in code, sharp at any size.

## Story first

A beautiful clip is forgotten in a minute. So before any camera, Claude writes five lines: who it is about, what they want, what is in the way, what they decide, and what is different at the end. A six-second reel has them, a product film too.

Then it tests the story on someone who doesn't know it. `oc audience` turns the film into plain pictures without names or notes, and a fresh Claude that has never heard of it says what it saw. This is what that did to _The Keeper_, a film about a lighthouse:

|     | The film                                                                                               | The stranger said                                                         |
| --- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| 1   | A keeper steps out into a storm and a giant whale leaps over the lighthouse                            | "a spectacle with a witness more than a story about someone"              |
| 2   | He has a suitcase now, and pulls a lever: the light goes out. Something calls. The light comes back on | he is leaving, "probably for good", but "the decision happens off screen" |
| 3   | He drops the suitcase and goes back, and stands under the whale at the end                             | "I'm not leaving", and at the end "they are no longer alone"                                                                 |

<a href="https://danishfareed.github.io/opus-cinema/#keeper"><img src="docs/keeper.jpg" width="100%" alt="Six moments of the 3D draft of The Keeper: he pulls the lever, listens, leaves the suitcase, the light comes on, the whale rises, he looks up at it"></a>

The stranger also thought he was standing _on_ the suitcase in the last picture, so the camera moved half a metre. All of that happened with coloured figures, before a cent was spent. That is what a draft is for.

## Install

In [Claude Code](https://code.claude.com/docs/en/overview):

```bash
claude plugin marketplace add danishfareed/opus-cinema
claude plugin install opus-cinema@opus-cinema
```

Start a new session and ask for a video. Claude downloads what a film needs, the first time it needs it: the basic tools (about 110 MB), Blender for the set and the drafts (about 350 MB), a voice (about 600 MB). Everything goes into one folder, and nothing on your system changes.

You need [Node.js 20 or newer](https://nodejs.org) and Chrome or Edge. Without a browser it downloads one.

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

It was built and tested with Claude Opus 5.6. Directing a scene in 3D and judging pictures asks a lot of a model, so results with others will differ.

## What to ask for

> A 15-second film for my bakery. We open at 6 and sell out by 9.

> An old man teaches his dog to wait. The dog is better at it.

> A perfume bottle, almost dark, one line of light. No text until the end.

> Launch video for this repo. Read the code first.

> Here's a 12-minute talk. Find the best 30 seconds, cut the ums, make it vertical, add captions.

> Make something that feels like this video. _(with a file)_

Say as little or as much as you like. With only a topic, it finds the story and tells you which one. Then talk to it like an editor: "slower", "I don't like the middle", "what if she doesn't open the door?"

## How it works

```
story  →  3D draft or set  →  watch it with music  →  your yes to the price  →  takes  →  dailies  →  cut, grade, mix
free       free                free                                               paid      free       free
```

**You direct, the model performs.** Asked in words, a video model invents its own framing, timing and people, different every time. Shown a draft, it follows. Claude has a small theatre for this: people who walk with planted feet, sit, look, reach, drop things and speak, animals, creatures, cars, crowds, sea. The brief that goes with the draft is written from the same file.

**The film plays before it is paid for.** Every shot starts as its draft, in the real edit, with the real music. You judge the story, the cuts and the rhythm first. Then you see the price, and nothing is ordered above what you agree to.

**Dailies.** Every take is laid under its draft. The studio measures how closely it follows, how late it is and which cuts are wrong, and Claude looks for what numbers miss: hands, eyes, weight, light. Bad takes are thrown away.

**A set, not a render.** Lamps have a temperature and a size, lenses have an f-number, air has mist in it, wet ground doubles every light. The objects are scans of real ones from [Poly Haven](https://polyhaven.com), free for any use. The set continues where it stopped if you close the laptop.

**Sound is composed, not downloaded.** A small synthesiser writes the music and the effects from the same list of cues the picture uses. Say a hit belongs to the reveal, and it lands on that frame.

**It checks itself.** Contact sheets, both sides of every cut, a phone view with the app's buttons over it, a picture of the sound, and a gate that measures contrast, reading time, safe areas, flashing and loudness.

**The knowledge is written down.** Twenty short guides, from [story](skills/opus-cinema/references/story.md) and [staging](skills/opus-cinema/references/draft.md) to [light](skills/opus-cinema/references/lighting.md), [editing](skills/opus-cinema/references/editing.md) and [how great filmmakers decide](skills/opus-cinema/references/masters.md). They are plain text, and useful without the skill too.

Both films come with their complete source: [`the-call`](skills/opus-cinema/films/the-call) and [`keeper`](skills/opus-cinema/films/keeper).

## What it costs

The skill is free. The set, the drafts, the sound, the edit and the grade run on your computer. Your normal Claude usage applies.

The AI camera is the one thing that costs money, and it goes to the video service, not to us. In December 2026 a 5-second shot at 720p, draft included, was $0.80 with Muse Video 2, $0.94 with Kling 4 and about $2.80 with Seedance 2.5. Two takes of all 18 seconds of _The Keeper_ would be about $5.80. Claude reads today's prices from the model's own page, tells you the total and waits for your yes. If it can't be sure of a price, it says so and orders nothing. You can use a [fal.ai](https://fal.ai) key, a video connector in Claude, or the website you already pay for.

## Drawn films

Not everything should look filmed. There are also <!--N-->22 drawn styles, made of code from the first to the last frame: type, paper, pixels, ink, liquid metal, clay. Each is a small finished film to start from. [Watch them](https://danishfareed.github.io/opus-cinema/#drawn).

<details>
<summary>See all of them</summary>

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

</details>

<a href="https://danishfareed.github.io/opus-cinema/#flour"><img src="docs/bakery.jpg" width="100%" alt="Six frames of the bakery film: loaves form a 6, shadows of hands take them, the counter turns, and the empty prints form a 9"></a>

A Claude that had never seen this project got the skill, the first sentence above and about two hours. It noticed that a 6 turned half way round is a 9, baked eleven loaves in code, and wrote a tune with one note per loaf. When a loaf is sold, its note goes missing. [Watch it](https://danishfareed.github.io/opus-cinema/#flour).

## Compared with others

[Lemo-Opuscar](https://github.com/lemomo-ai/lemo-opuscar) is the best-known video skill for Claude, and it set the bar for films drawn in code. It has 99 ready styles and a beautiful gallery. For designed motion graphics, start there.

Opus Cinema is for films that should look filmed: people, places and stories, with a director's control over framing and timing, and no payment without a yes. If something here is wrong or out of date, please open an issue.

## What it can't do yet

- **Promise you the AI camera's result.** The route is tested up to the moment of payment: live prices, a stand-in server, invented takes. No paid film has been made with it yet, so there is none in the gallery. The first one will go there, good or bad.
- **Film people for free.** On the set, people are shadows, silhouettes and hands out of focus. Faces need the AI camera or your own footage.
- **Work instantly.** A draft takes a few minutes. _The Call_ took an hour and a half on a MacBook with an M4 Pro that was busy with other work.
- **Match a recording studio.** The built-in music is simple and clean. For more, bring a track you have the rights to, and it cuts to the beat.
- **Know what's true.** It's told never to invent facts or reviews, but check claims before you publish them.

## Privacy

Everything runs locally unless you use the AI camera. Then the draft, the brief and the pictures of the cast go to the service you chose, without their real file names. The network is also used to download the tools, scanned objects from Poly Haven, fonts from [Fontsource](https://fontsource.org) and the voice models.

A film is a small program. Opening someone else's film folder with `oc` runs its code on your computer, so look through it first, as you would with any script.

## Contributing

Films that went wrong, new stories, new sets and corrections are all welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

[MIT](LICENSE), for the code, the guides and the films. Fonts keep their own open licences ([list](skills/opus-cinema/FONTS.md)), and so do the tools it downloads ([list](THIRD_PARTY.md)). The brands, products and people in the films are invented.

Not affiliated with Anthropic.
