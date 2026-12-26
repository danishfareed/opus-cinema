# Contributing

Thank you for thinking about it. The most useful things, in order:

1. **A film that went wrong.** Open an issue with what you asked for, what you got (a still is enough), and the output of `oc doctor`.
2. **A film with a story**, for the AI camera or the set. A take you paid for, good or bad, with its draft: nobody can learn this alone.
3. **A new drawn style.**
4. **A correction** to a guide, especially if you do that job for a living.

## Adding a film

A film in `skills/opus-cinema/films` is there to learn from. It needs `FILM.md`, `timeline.js`, `film.html`, `score.js` and a `draft.py` or `stage.py`. `FILM.md` has the five lines of the story and says what the earlier versions got wrong.

Before you open a pull request, show it to somebody who knows nothing (`oc audience`) and paste their answers, also the unkind ones. Only things that are yours or free for any use (CC0). No real people, no brands. Attach a small MP4; don't commit videos or props.

## Adding a drawn style

A style is a small finished film that teaches one way of seeing. Copy the closest one in `skills/opus-cinema/styles`, or start with `oc new`.

It needs `STYLE.md`, `film.html`, `timeline.js` and `score.js`, plus `fonts/` if it sets any type. Look at [lamplight](skills/opus-cinema/styles/lamplight) for the shape of `STYLE.md`.

Before you open a pull request:

- The idea can be said in one sentence, and it isn't the first idea everyone has.
- 6 to 20 seconds, with sound. `oc check` has no FAIL.
- Everything is yours or openly licensed. Invented brands. No real people, no copied shots, no artist's name as a label.
- Attach a contact sheet (`oc sheet`) and a small MP4 to the pull request. Don't commit videos.

## Working on the engine

```bash
npm test               # seconds, no downloads
npm run test:render    # real films through a real browser; run `oc setup` first
npm run format
```

Three rules keep it working: a film takes everything from time, tool versions are pinned (the voice model is the exception: its library always loads the newest), and every new function gets a line in `references/engine.md` and a test.
