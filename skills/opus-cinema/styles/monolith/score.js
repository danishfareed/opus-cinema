// Almost nothing, for a long time. One low note and wind; then the light, which is the only thing here that makes a sound.
export const seed = 21,
  master = { glue: 0.35, warmth: 0.35 };
export const silent = ['dark']; // the light goes, and so does the sound
export default (s, { duration, shots, cues }) => {
  const at = Object.fromEntries(shots.map((x) => [x.id, x.start]));
  s.bus('music', { gain: -4, space: 0.5, size: 0.95 }).bus('fx', { gain: -4, space: 0.4, size: 0.9 });
  s.bus('drums', { gain: -4, space: 0.45, size: 0.95 });
  s.bus('bed', { gain: 0 });

  // the plain: wind, water around the legs of a chair, a note too low to have an origin
  s.sfx('wind', -1, { dur: duration + 1, strength: 0.35, gain: -1 }).sfx('waves', 0, {
    dur: at.seam,
    period: 2.6,
    gain: -13,
  });
  s.note('drone', 'D2', -1.6, 7.2, { bright: 0.35, gain: 1 }).note('drone', 'A2', 1.2, 4.2, {
    bright: 0.25,
    gain: -5,
    pan: 0.2,
  });
  s.note('strings', 'D4', at.wait, 2.9, { attack: 1.6, release: 0.3, bright: 0.12, gain: -9 });
  // a half step that should not be there
  s.note('strings', 'Eb4', at.wait + 1.0, 1.9, { attack: 1.5, release: 0.3, bright: 0.16, gain: -11, pan: 0.3 });

  // the cut: everything rises into it, the light falls out of it
  s.sfx('riser', 'seam', { dur: 1.7, from: 'D3', semis: 5, noise: 0.35, gain: -9 }).sfx('swell', 'seam', {
    dur: 1.3,
    gain: -4,
  });
  s.sfx('shimmer', 'seam', { dur: 1.4, root: 'D6', gain: -5 }).hit('boom', 'seam', { tune: 52, gain: -3 });
  s.chord('strings', 'Dsus2', 'seam', 1.4, { octave: 4, attack: 0.05, release: 0.8, bright: 0.7, gain: 4 });
  s.sfx('whoosh', cues.strike - 0.05, { size: 1, dur: 1.1, peak: 0.8, pan: [-0.9, 0.7], gain: 3 });

  // it reaches the chair. The chord opens for the only time in the film
  s.hit('boom', 'strike', { tune: 44, gain: 3 }).sfx('impact', 'strike', { size: 0.9, bright: 0.25, gain: -3 });
  s.chord('strings', 'Dadd9', 'strike', cues.dark - cues.strike, {
    octave: 3,
    attack: 0.12,
    release: 0.22,
    bright: 0.55,
    gain: 5,
  });
  s.chord('pad', 'Dadd9', 'strike', cues.dark - cues.strike, {
    octave: 4,
    attack: 0.2,
    release: 0.2,
    bright: 0.5,
    gain: -2,
  });
  s.note('sub', 'D2', 'strike', 2.2, { gain: -9 });
  // steps in the water
  [0.34, 0.62, 0.95].forEach((d, i) =>
    s.sfx('drop', cues.strike + d, { dur: 0.35, from: 620 + i * 90, to: 210, gain: -21 }),
  );

  // the line lets go: silence, then one note for one letter
  s.hush(cues.dark + 0.12, cues.title - 0.02);
  s.note('piano', 'D3', 'title', 2.2, { vel: 0.75, bright: 0.45, gain: 5 });
  s.note('piano', 'A5', cues.title + 0.02, 2.2, { vel: 0.5, bright: 0.5, gain: 4 });
  s.note('bell', 'E6', cues.title + 0.75, 1.4, { gain: -17, pan: 0.3 });
  s.note('drone', 'D2', cues.title, 2.0, { bright: 0.2, gain: -4 });
  s.ride('music', [
    [0, -1],
    [at.seam - 0.2, -4],
    [at.seam, 0],
    [duration - 0.8, 0],
    [duration, -36],
  ]);
  s.ride('bed', [
    [0, 0],
    [cues.title, -5],
    [duration, -30],
  ]);
};
