// Replace assets/clips/talk with your own: oc clip talk.mov . --name talk && oc tighten talk.mov --out edit.json. For captions see references/footage.md
import cut from './edit.json' with { type: 'json' };

export const size = '9:16';
export const fps = 30;
export const duration = cut.duration;
export const shots = [{ id: 'talk', dur: duration }];
export const cues = {};
