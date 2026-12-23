// A picture tube, from the outside in: a dark room with a blind at the window, a plastic case, thick curved glass, and behind it
// stripes of red, green and blue phosphor lit by a beam. World units: the picture is 1 wide and 1.33 tall, facing +z.
export const frag = /* glsl */ `
const vec2 RASTER = vec2(168., 224.), PIC = vec2(.455, .607); // dots of the raster, and half the size of the picture on the glass
const float BEND = 2.3;                                       // radius of the faceplate

// The window is up to the left. Its blind cuts the light into slats, and a passing car moves them.
const vec3 SUN = vec3(-.52, .50, .69);
float blind(vec3 p){
  vec3 r = normalize(cross(vec3(0., 1., 0.), SUN)), u = cross(SUN, r); vec2 q = vec2(dot(p, r), dot(p, u)) - uSlide;
  float s = abs(fract(q.y * 5.2 + .1 * q.x) - .5) * 2., edge = .10 + .05 * abs(p.z);
  float frame = smoothstep(1.5, 1.3, abs(q.x)) * smoothstep(1.45, 1.25, abs(q.y)), cord = smoothstep(.012, .03, abs(q.x - .05));
  return smoothstep(.58 + edge, .58 - edge, s) * frame * cord;
}
vec3 room(vec3 d){ // what the glass can see of the room behind the camera
  vec3 c = vec3(.004, .005, .008); if (d.z < .02) return c;
  vec2 q = d.xy / d.z - vec2(-.62, .60) - uSlide * .6; float s = abs(fract(q.y * 7.) - .5) * 2.;
  float win = smoothstep(.36, .33, abs(q.x)) * smoothstep(.52, .49, abs(q.y)) * smoothstep(.008, .02, abs(q.x));
  return c + vec3(.42, .60, 1.) * uCar * 3.2 * win * smoothstep(.66, .52, s);
}

// Energy of one dot of the raster. x: fresh heat, y: gold, z: afterglow.
vec3 dotAt(vec2 i){
  vec2 on = step(vec2(0.), i) * step(i, RASTER - 1.); return texture2D(tText, (i + .5) / RASTER).rgb * on.x * on.y;
}

// The beam writes round spots that run together along a line and leave a gap between lines. Bright spots swell.
vec3 beam(vec2 q, float soft){
  vec2 i = floor(q), f = fract(q) - .5; vec3 s = vec3(0.); float sx = sqrt(.150 + soft * soft), sy = sqrt(.062 + soft * soft);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 e = dotAt(i + vec2(x, y)); vec2 d = vec2(x, y) - f; float w = sy * (1. + .30 * e.x);
    s += e * exp(-d.x*d.x / (2.*sx*sx) - d.y*d.y / (2.*w*w)) * (.62 / sx * .39) * (.25 / sy);
  }
  return s;
}

vec3 phosphor(vec2 p, float gap){
  vec2 q = (p / PIC * .5 + .5) * RASTER, uv = q / RASTER; float dotSize = PIC.x * 2. / RASTER.x;
  vec3 e = beam(q, gap / dotSize * .6), far = texture2D(tGlow, uv).rgb;
  e += far * .11; // light that wandered through the glass
  float grain = .82 + .36 * vnoise(p * 2600.) ; e *= mix(grain, 1., sat(gap * 900.));
  vec3 light = e.y * vec3(1.02, .56, .115) + e.x * vec3(.62, 1.05, 2.4) + e.z * vec3(.34, .30, .03);
  // three stripes of phosphor for every dot and a half, broken into slots, black between them
  float T = 1.5, fw = fwidth(q.x) * T + gap / dotSize * T; vec2 g = vec2(q.x * T, q.y * .75); g.y += step(.5, fract(g.x * .5)) * .5;
  vec3 at = abs(fract(g.x - vec3(.1667, .5, .8333) + .5) - .5);
  vec3 slot = smoothstep(.150, .105, at) * smoothstep(.0, .07, .46 - abs(fract(g.y) - .5));
  float seen = smoothstep(.55, .16, fw); vec3 lit = light * uBeam * mix(vec3(1.), slot * 3.4, seen);
  // unlit phosphor is dark grey, never black
  float powder = dot(slot, vec3(.33)); return lit + vec3(.0035, .0037, .0040) * mix(1., .4 + powder, seen);
}

float roundBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
// The case: a deep box with a sloping funnel cut down to the glass.
float shell(vec3 p){
  float bow = .012 * (1. - p.x*p.x) , outer = sdBox(p - vec3(0., -.03, -.34), vec3(.66, .86, .42 + bow), .045);
  float hole = roundBox(p.xy, vec2(.505, .665) + max(p.z + .02, 0.) * .62, .075); hole = max(hole * .85, -(p.z + .24));
  return max(outer, -hole);
}
vec3 shellNormal(vec3 p){
  vec2 e = vec2(.0012, 0.);
  return normalize(vec3(shell(p+e.xyy) - shell(p-e.xyy), shell(p+e.yxy) - shell(p-e.yxy), shell(p+e.yyx) - shell(p-e.yyx)));
}
vec3 plastic(vec3 p, vec3 n, vec3 v){
  float tex = .85 + .3 * vnoise(p * 210.); vec3 base = vec3(.30, .285, .25) * tex, L = SUN, h = normalize(L + v);
  vec2 near = clamp(p.xy, -PIC, PIC); vec3 glow = texture2D(tGlow, near / PIC * .5 + .5).rgb; vec3 to = vec3(near, -.03) - p;
  float d2 = dot(to, to) + .004;
  vec3 spill = (glow.y * vec3(1., .55, .12) + glow.x * vec3(.6, 1., 2.2)) * sat(dot(n, normalize(to)) + .25) * .010 / d2;
  vec3 c = base * (vec3(.42, .60, 1.) * uCar * 1.5 * blind(p) * sat(dot(n, L)) + vec3(.010, .012, .018) * (1. + n.y) + spill * 1.6);
  return c + vec3(.5, .7, 1.) * uCar * .22 * blind(p) * pow(sat(dot(n, h)), 40.) * tex;
}

vec3 scene(vec2 uv, vec2 frag){
  Ray r = lensRay(uv, uPos, uAt, uRoll, uGlass.x, uGlass.y, uGlass.z); vec3 fwd = normalize(uAt - uPos); vec3 col = vec3(0.);
  // glass first: the front of a large sphere, inside the opening
  vec3 oc = r.o - vec3(0., 0., -BEND); float b = dot(oc, r.d), h = b*b - dot(oc, oc) + BEND*BEND, tg = h > 0. ? -b - sqrt(h) : 1e3;
  vec3 g = r.o + r.d * tg;
  bool inside = tg < 1e3 && tg > 0. && roundBox(g.xy, vec2(.505, .665), .075) < 0.;
  float t = 0., hit = 0.; // then the case, which may stand in front of it
  if (uMacro < .5) { t = max(0., (.12 - r.o.z) / r.d.z);
    for (int i = 0; i < 70; i++) {
      float d = shell(r.o + r.d * t); if (d < .0006) { hit = 1.; break; }
      t += d * .9; if (t > 9.) break;
    }
  }
  if (inside && (hit < .5 || tg < t + .02)) {
    vec3 n = normalize(g - vec3(0., 0., -BEND)), v = -r.d; float c = sat(dot(n, v)), fres = .04 + .96 * pow(1. - c, 5.);
    vec3 q = g + refract(r.d, n, 1. / 1.5) * .030; // the picture is painted on the far side of the glass
    float depth = dot(q - uPos, fwd), gap = 2. * (uGlass.x / 1000. / uGlass.y * .5) * abs(depth - uGlass.z) / uGlass.z / 4.9;
    float smear = smoothstep(.5, .85, fbm(rot(-.6) * g.xy * vec2(3., 11.), 4));
    vec2 wob = (vec2(fbm(g.xy * 7., 2), fbm(g.xy * 7. + 9., 2)) - .5) * .008;
    vec3 rf = room(reflect(r.d, normalize(n + vec3(wob, 0.))));
    col = phosphor(q.xy, gap) * (.9 + .1 * c) + rf * fres * (1. - .4 * smear) + vec3(.4, .6, 1.) * uCar * blind(g) * (.0035 + .010 * smear);
    col *= smoothstep(0., .035, -roundBox(g.xy, vec2(.505, .665), .075)); // the case shades the rim
    vec2 dq = g.xy * 38., id = floor(dq); float s = h21(id + 3.); // dust on the outside
    if (s > .82) {
      float speck = smoothstep(.07 * s, 0., length(fract(dq) - .2 - h22(id) * .6)), behind = texture2D(tGlow, q.xy / PIC * .5 + .5).y;
      col += vec3(.5, .55, .6) * (.012 + .10 * uCar * blind(g) + .03 * behind) * speck;
    }
  } else if (hit > .5) { vec3 p = r.o + r.d * t; col = plastic(p, shellNormal(p), -r.d); }
  else if (uMacro < .5) { // the wall, and the desk
    float tw = (-1.5 - r.o.z) / r.d.z, td = (-.90 - r.o.y) / r.d.y; vec3 p;
    if (td > 0. && td < tw) { p = r.o + r.d * td; vec3 m = vec3(reflect(r.d, vec3(0., 1., 0.)));
      float under = exp(-max(0., roundBox(p.xz - vec2(0., -.34), vec2(.66, .42), .05)) * 5.);
      vec2 look = clamp(vec2(p.x + m.x * .5, -.60 + (p.z - .1) * .9) , -PIC, PIC);
      vec3 sheen = texture2D(tGlow, look / PIC * .5 + .5).rgb;
      vec3 wood = vec3(.055, .040, .030) * (.7 + .6 * fbm(p.xz * vec2(3., 40.), 4));
      col = wood * (vec3(.42, .60, 1.) * uCar * 1.2 * blind(p) * (1. - under * .8) * SUN.y + .012);
      col += step(.08, p.z) * sheen.y * vec3(1., .55, .12) * .16 * exp(-(p.z - .1) * 1.6); // the text, lying on the varnish
      }
    // the case throws its shadow on the wall
    else { p = r.o + r.d * tw; float shade = smoothstep(-.12, .10, roundBox(p.xy - vec2(.95, -1.05), vec2(.66, .86), .2));
      vec3 plaster = vec3(.115, .120, .135) * (.9 + .2 * fbm(p.xy * 6., 3));
      col = plaster * (vec3(.42, .60, 1.) * uCar * 2.6 * blind(p * vec3(1., 1., .5)) * mix(.12, 1., shade) + .015);
      }
  }
  return col;
}`;
