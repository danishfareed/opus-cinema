// The tape machine. It gets two pictures per frame, a sixtieth of a second apart, and plays them back the way VHS did:
// 480 lines drawn odd and even in turn, sharp-ish brightness, and colour with a tenth of the detail, arriving late.
export const LINES = 480;
export const frag = /* glsl */ `
const float LINES = ${LINES}., PX = 1. / 540.; // one step of the recorded picture

vec3 toYiq(vec3 c){ return vec3(dot(c, vec3(.299, .587, .114)), dot(c, vec3(.596, -.274, -.322)), dot(c, vec3(.211, -.523, .312))); }
vec3 toRgb(vec3 y){ return vec3(y.x + .956*y.y + .621*y.z, y.x - .272*y.y - .647*y.z, y.x - 1.106*y.y + 1.703*y.z); }
vec3 field(vec2 p, float odd){ return toYiq(odd > .5 ? texture2D(tOdd, p).rgb : texture2D(tEven, p).rgb); }

vec3 scene(vec2 uv, vec2 frag){
  vec2 p = frag / uRes; float line = floor((1. - p.y) * LINES), odd = mod(line, 2.), y = 1. - (line + .5) / LINES;
  float x = p.x, frame = floor(uFrame), here = h21(vec2(line, frame)), snow = 0.;

  // no two lines start at exactly the same place
  x += (here - .5) * .0016 + (vnoise(vec2(line * .035, frame * .7)) - .5) * .004;
  // the last lines are read while the heads change over
  float swap = smoothstep(LINES - 9., LINES - 3., line); x += swap * (.05 + .05 * vnoise(vec2(line * .8, frame)));
  snow += swap * .35;
  // the tracking is lost: a torn band that rolls up the picture
  float band = uTrack.y * smoothstep(uTrack.z, uTrack.z * .55, abs((1. - p.y) - uTrack.x + (vnoise(vec2(p.x * 5., frame)) - .5) * .03));
  x += band * (vnoise(vec2(line * .22, frame * 3.)) - .35) * .34; snow += band * .75;
  x += uTrack.y * .035 * sin(line * .021 + frame) * exp(-line / 130.); // and the top of the picture bends

  // brightness: about 3 MHz wide, then "sharpened" by the machine, which leaves a pale ghost right of every edge
  float fine = 0., wide = 0., a = 0., b = 0.;
  for (int i = -6; i <= 6; i++) {
    float k = float(i), w = exp(-k*k / 3.4), v = exp(-(k + 2.5)*(k + 2.5) / 14.), Y = field(vec2(x + k * PX * 1.15, y), odd).x;
    fine += Y * w; a += w; wide += Y * v; b += v;
  }
  float Y = fine / a; Y += clamp(Y - wide / b, -.12, .12) * .85;
  // colour: ten times softer, smeared to the right and one line down
  vec2 C = vec2(0.); a = 0.;
  for (int i = -7; i <= 7; i++) for (int j = 0; j < 2; j++) {
    float k = float(i), w = exp(-k*k / 18.);
    C += field(vec2(x + (k * 2.6 - 7.) * PX, y + (float(j) * 4. + 2.) / LINES), odd).yz * w; a += w;
  }
  C /= a;

  // bright flames leave a thread of light down the whole chip
  Y += texture2D(tSmear, vec2(x, .5)).r * .10;

  // noise on tape is long and thin, because the head runs sideways. The gain lifts it when the room goes dark
  float fizz = vnoise(vec2(x * 210. + here * 90., line * 1.7 + frame * 31.)) - .5;
  float grain = fizz + .6 * (vnoise(vec2(x * 60. + here * 40., line + frame * 17.)) - .5);
  Y = Y * uGain + grain * (.050 + .05 * (uGain - 1.));
  vec2 blotch = vec2(vnoise(vec2(x * 9. + frame * 3.1, line * .16)), vnoise(vec2(x * 9. - frame * 2.3, line * .16 + 40.))) - .5;
  C = C * mix(1., uGain, .6) + blotch * (.060 + .04 * (uGain - 1.));
  float streak = smoothstep(.62, .98, vnoise(vec2(x * 26. + here * 300., line * 3. + frame * 13.))); Y = mix(Y, streak, snow);
  C *= 1. - .9 * snow;
  // drop-outs: a speck of oxide is missing, and the line flashes white and fades
  float lost = step(.9988, h21(vec2(line * 1.3, frame + 7.))), from = h21(vec2(line, frame + 9.));
  Y += lost * step(from, x) * exp(-(x - from) * 22.) * .9;

  Y = .045 + .93 * Y; vec3 c = clamp(toRgb(vec3(Y, C * 1.12)), 0., 1.);
  c *= .93 + .07 * cos((fract((1. - p.y) * LINES) - .5) * 3.); // the lines themselves, just visible
  return pow(c, vec3(2.2));
}`;

/** The recorder: takes the camera's picture for each field, prints the date into it, and hands both to the shader. */
export function recorder(THREE, w, h, k) {
  // k = pixels per recorded pixel: 1, or less in a preview
  const side = () => {
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h }),
      x = c.getContext('2d', { willReadFrequently: true }),
      t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace;
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    return { x, t };
  };
  const even = side(),
    odd = side(),
    smear = side();
  const print = (x, text, px, py, s) => {
    x.save();
    x.scale(k, k); // white letters with a hard black edge, straight from the character chip
    x.font = `${s}px "Jersey 10"`;
    x.letterSpacing = `${s * 0.06}px`;
    x.lineJoin = 'miter';
    x.lineWidth = s * 0.16;
    x.strokeStyle = '#000';
    x.fillStyle = '#f4f4f4';
    x.strokeText(text, px, py);
    x.fillText(text, px, py);
    x.restore();
  };
  return {
    even: even.t,
    odd: odd.t,
    smear: smear.t,
    /** soften = px of extra blur: the lens is out of focus, and a few samples need help to look like one disc */
    record(which, picture, soften, texts) {
      const { x, t } = which ? odd : even;
      x.filter = soften * k > 0.3 ? `blur(${(soften * k).toFixed(2)}px)` : 'none';
      x.drawImage(picture, 0, 0, w, h);
      x.filter = 'none';
      for (const [text, px, py, s] of texts) print(x, text, px, py, s);
      t.needsUpdate = true;
    },
    streaks(list) {
      // [x 0..1, strength 0..1, half width in px]
      const { x, t } = smear;
      x.globalCompositeOperation = 'source-over';
      x.fillStyle = '#000';
      x.fillRect(0, 0, w, h);
      x.globalCompositeOperation = 'lighter';
      for (const [at, bright, wide] of list) {
        const r = wide * k,
          g = x.createLinearGradient(at * w - r, 0, at * w + r, 0);
        g.addColorStop(0, '#000');
        g.addColorStop(0.5, `rgb(${[0, 0, 0].fill(Math.round(Math.min(1, bright) * 255))})`);
        g.addColorStop(1, '#000');
        x.fillStyle = g;
        x.fillRect(at * w - r, 0, r * 2, h);
      }
      t.needsUpdate = true;
    },
  };
}
