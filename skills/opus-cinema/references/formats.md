# Formats: the kinds of film people ask for

Each entry gives the shape that works, the usual failure, and where to look for the craft. Every one of them still needs somebody who wants something: `story.md`. Use it to start, then break one thing on purpose.

## Product film (6 to 30 s)
**Shape:** detail, detail, use, whole, name. The whole object appears once, late, like an entrance.
**Do:** find the one thing the maker is proudest of and spend a third of the time there. Light the edges first. Real materials.
**Fails when:** it opens on the whole product spinning on a gradient.
**Method:** `set.shoot` or `set.trace`, 70 to 100 mm, `edge` or `tabletop` light. Example: `styles/nocturne`.

## App or software promo (10 to 40 s)
**Shape:** the annoyance (2 s), the one gesture that ends it, what life looks like after, name.
**Do:** rebuild the interface large and simple. Show one feature. A finger or cursor that hesitates like a person.
**Fails when:** it is a tour of screens, or the interface floats in purple space.
**Method:** real UI in canvas or DOM, on a 3D `phone` when the object matters, full frame when the action matters. Ask for screenshots, or read the codebase and copy the real components, colours and words. Example: `styles/lamplight`.

## Explainer (20 to 60 s)
**Shape:** a wrong belief, why it's wrong, the mechanism in three pictures, the belief turned round.
**Do:** one visual model for the whole film, transformed step by step. Say numbers with something to compare them to. Check every fact and keep the sources in `TREATMENT.md`.
**Fails when:** the pictures illustrate the words instead of explaining them.
**Method:** the script first. With the user's voice, `oc captions` gives the times and those drive the cuts (`--kind voice`). Without one, short lines on the picture carry it: `styles/skylight`.

## Story time and faceless narration (30 to 90 s)
**Shape:** start at the worst moment, go back, three complications, the turn, one line after.
**Do:** write for speech. Change place, not only picture. Give each character a colour or an object.
**Fails when:** stock pictures match nouns.

## Talking head, podcast clip (15 to 90 s)
**Shape:** the strongest sentence first, then its context, then the second strongest at the end.
**Do:** cut fillers and air, reframe so eyes stay at one height, punch in on key words, cover jumps with something relevant, captions.
**Fails when:** zooms happen on a timer. See `footage.md`.

## Ad (6, 15, 30 s)
**Shape:** 6 s: one image and one line. 15 s: problem, turn, product. 30 s: a small story in which the product is the turn.
**Do:** one claim, provable. Brand visible by second 3 without a logo: colour, object, sound. A clear next step.
**Fails when:** it lists features, or the claim isn't true. Never invent reviews, numbers, awards or customers.

## Data story (15 to 45 s)
**Shape:** the expected line, the real line, the reason.
**Do:** one chart for the whole film, and move the camera inside it. Label directly. Start axes at zero for bars. Show the source on screen.
**Fails when:** charts change every shot.

## Kinetic type, quote, manifesto (8 to 40 s)
**Shape:** sentences that get shorter. One word alone at the peak. Silence.
**Do:** typeset like a poster on every pause. See `typography.md`.

## Music, lyric, visualiser
**Shape:** follow the track: `oc beats` for tempo and lifts. Verse is close and small, chorus is wide and bright.
**Do:** one object per instrument. Hold back until the first chorus. Lyrics only from the user, or their own song.

## Trailer, teaser, title sequence (20 to 90 s)
**Shape:** world, disturbance, promise, montage that accelerates, black, name, one last beat.
**Do:** cut the audio first. At most three title cards. Hide the ending.

## Event, launch, countdown
**Shape:** what, why it matters to you, when. The date is the biggest thing in the film.
**Do:** hold the date for two seconds. Check spelling, time zone and place with the user.

## Local business: café, bakery, salon, workshop (8 to 20 s)
**Shape:** one fact people can act on (hours, a day, a price, a place), one object that proves it, end on the fact.
**Do:** find an idea inside the fact itself, not next to it. Show the thing being made, taken or used. Sounds of the place lead: bell, steam, scissors.
**Fails when:** it lists everything on the menu, or could be any other shop in the street.
**Missing the name, address or price?** Leave a slot for it and say so. Never invent one. Example: `styles/flour`, made from "We open at 6 and sell out by 9."

## Recipe, how-to, craft
**Shape:** result (1 s), hands, steps as verbs, result again but better.
**Do:** match every action to its sound. One step per shot, always from the same side.

## Place, travel, property
**Shape:** arrive, walk through, one human detail, leave as the light changes.
**Do:** one continuous direction. Windows are the light source. Don't show rooms or views that don't exist in a real listing.

## Comedy, meme
**Shape:** set-up, set-up, break. Cut one frame after the joke.
**Do:** play it completely straight, with expensive light. Silence before, never a "funny" sound after.

## Repo, changelog, developer tool
**Shape:** the pain in one line of terminal, the command, the result, the name.
**Do:** read the repository first. Use its real commands and real output. Monospace, but directed: size, focus, pauses.

## Invitation, thank you, birthday
**Shape:** one memory, one line, one date.
**Do:** ask for a photo or a true detail. The specific detail is the whole gift.

## Loop, ambient, background
**Shape:** one system in motion that returns to its first frame. No type.
**Do:** use periods that divide the length: `sin(2π t / dur)`, sampling noise on a circle.
