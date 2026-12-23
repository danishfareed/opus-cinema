// Replace assets/clips/talk with your own: oc clip talk.mov . --name talk && oc transcribe talk.mov && oc tighten talk.words.json --out edit.json
import cut from './edit.json' with { type: 'json' };

export const size = '9:16';
export const fps = 30;
export const duration = cut.duration;
export const shots = [{ id: 'talk', dur: duration }];
export const cues = {};
