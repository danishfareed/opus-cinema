// The Keeper. His last night: the light is switched off for good. Then somebody out there complains.
export const size = '9:16',
  fps = 24;

export const ai = { model: 'meta/muse-video-2/video-to-video', takes: 2 };

export const cast = {
  keeper: {
    draft: 'the yellow figure',
    is: 'a lighthouse keeper of about seventy, a broad man with a short white beard, deep lines around pale eyes, a worn yellow oilskin coat and a matching sou’wester hat, both dark with rain',
    pictures: 'assets/cast/keeper.jpg',
  },
  case: {
    draft: 'the pink box',
    is: 'the keeper’s small old brown leather suitcase with a strap around it, packed for leaving',
  },
  tower: {
    draft: 'the white tower with the red roof, and the green lever on its wall',
    is: 'an old lighthouse on a rock in the open sea, whitewash worn off by a century of storms, a black iron gallery, a glass lamp room, and on its wall a heavy iron switch lever polished by his hand',
    pictures: 'assets/cast/tower.jpg',
  },
  whale: {
    draft: 'the huge blue shape',
    is: 'a blue whale far bigger than any that ever lived, about 200 metres long, slate grey skin with pale scars, barnacles and long throat grooves, water pouring off it in sheets',
    pictures: 'assets/cast/whale.jpg',
  },
};

export const world = {
  place:
    'the open Atlantic at night, forty kilometres from land, at the end of a winter storm: long black swells, spray, thin rain and low cloud',
  light:
    'almost dark. The only strong light is the lighthouse itself: two warm shafts that turn slowly and light up rain and spray. When he pulls the lever they die, and what is left is a cold blue rest of moonlight behind the clouds that gives edges to things',
  film: '35 mm film pushed one stop, anamorphic lens, deep blacks, fine grain, rain on the front glass now and then',
  sound:
    'wind, thin rain on iron, deep surf far below. One heavy clunk when the lever comes down. Later a very low, long, lonely whale call from the dark, and at the end the same call again, close and enormous',
};

export const shots = [
  {
    id: 'lever',
    dur: 4.6,
    by: 'ai',
    roll: 'keeper',
    with: ['keeper', 'case', 'tower'],
    does: 'His suitcase already in one hand, the keeper looks up at the light one last time. Then he looks at the lever and pulls it down. The turning shafts of light go out. He stands in the dark for a moment, lets go of the lever, and walks away along the gallery',
    feels: 'Forty years, ended by one small movement. He does it gently',
  },
  {
    id: 'listen',
    dur: 4.8,
    by: 'ai',
    roll: 'keeper',
    with: ['keeper', 'case', 'tower'],
    does: 'He comes towards us, leaving. A call from the sea stops him. He turns his head to the black water and listens, then looks up at the dead lamp, and understands. The suitcase drops from his hand and stays standing on the iron floor. He walks back the way he came, and we stay with the suitcase',
    feels: 'Tired first, then puzzled, then something opens in his face. No smile. Water runs from the brim of the hat',
  },
  {
    id: 'answer',
    dur: 5.4,
    by: 'ai',
    roll: 'keeper',
    with: ['whale', 'tower'],
    does: 'Far away and small stands the dark lighthouse on a black sea, the keeper a yellow speck on its gallery. The light comes on again and begins to turn. In the light the whale breaks out of the water beside it and rises, slowly because it is so big, behind and above the tower',
    feels: 'Enormous weight, no hurry, and joy',
  },
  {
    id: 'together',
    dur: 3.2,
    by: 'ai',
    roll: 'keeper',
    with: ['keeper', 'case', 'whale', 'tower'],
    does: 'Low on the gallery, behind the forgotten suitcase. The keeper stands at the rail with his head far back and looks up. The whale passes over him, filling the sky, lit from below by the turning light. Water rains down on both of them',
    feels: 'Two very old animals who have known each other for forty years and never met',
  },
];
export const cues = {
  pull: 2.2,
  dark: 2.5,
  leave: 3.2,
  call: 5.5,
  stop: 6.0,
  lamp: 7.2,
  drop: 8.1,
  on: 10.4,
  rise: 10.9,
  over: 15.0,
};
