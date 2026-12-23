// Black liquid metal: a pool that grows spikes, a ball that can leave it, and the studio they both mirror.
// The metal has no colour of its own. Everything you see on it is a light, so the lights are the design.

const STUDIO = /* glsl */ `
  // A softbox is a rectangle of cloth: brighter in the middle, soft at the rim. sx and sy are its half sides.
  vec2 onBox(vec3 o, vec3 d, vec3 c, vec3 sx, vec3 sy){
    vec3 n = normalize(cross(sx, sy)); float k = dot(c - o, n)/dot(d, n); vec3 p = o + d*k - c;
    return k < 0. ? vec2(9.) : vec2(dot(p, sx)/dot(sx, sx), dot(p, sy)/dot(sy, sy));
  }
  float softbox(vec3 o, vec3 d, vec3 c, vec3 sx, vec3 sy, float edge){
    vec2 q = abs(onBox(o, d, c, sx, sy));
    return smoothstep(1. + edge, 1. - edge, q.x)*smoothstep(1. + edge, 1. - edge, q.y)*(1.15 - .55*dot(q, q)*.5);
  }
  vec3 studio(vec3 o, vec3 d){
    vec3 WHITE = vec3(1., .985, .96)*uKey, COOL = vec3(.90, .95, 1.)*uKey;
    vec3 c = vec3(.016, .017, .020) + vec3(.030, .033, .040)*exp(-dot(d.xy - vec2(0., .12), d.xy - vec2(0., .12))*5.)*step(d.z, 0.);
    c += WHITE*5.*softbox(o, d, vec3(-1.2, 5.2, -2.2), vec3(2.3, 0., .35), vec3(-.3, .5, 1.7), .10);  // overhead, the big one
    c += COOL*3.4*softbox(o, d, vec3(4.2, 1.9, -.6), vec3(.10, 0., 1.5), vec3(-.4, 1.5, 0.), .22);    // right side
    c += COOL*1.9*softbox(o, d, vec3(-4.6, 1.2, .6), vec3(.05, 0., .6), vec3(0., 1.6, 0.), .3);       // left side, a strip
    c += WHITE*1.1*softbox(o, d, vec3(.8, 4.6, 7.5), vec3(2.6, 0., 0.), vec3(0., 1.3, .6), .4);       // behind the camera, low
    c += uAccent*uHot*softbox(o, d, vec3(1.2, 1.7, -6.), vec3(4.2, 0., 0.), vec3(0., .75, 0.), .35);
    if (uSign > 0.) {                                                                          // the last light is a word
      vec2 q = onBox(o, d, vec3(0., 6., -7.9), vec3(2.6, 0., 0.), -vec3(0., .795, .606)*2.6);    // hung so that the pool shows it upright
      if (max(abs(q.x), abs(q.y)) < 1.) c += vec3(1., .985, .96)*uSign*texture(uWord, q*vec2(.5, .5) + .5).r;
    }
    return c;
  }`;

const METAL = /* glsl */ `
  // How high a kick stands a moment after it. It shoots up in two frames, sinks, and shivers a little on the way.
  float kick(float age){ return age < 0. ? 0. : (1. - exp(-age*34.))*exp(-age*5.2)*(1. + .22*cos(age*46.)*exp(-age*6.)); }
  float smear;                                                                                 // see scene()
  float kicks(float wait){                                                                     // the four most recent ones, added up
    vec4 a = uAge - wait + smear; return dot(uForce, vec4(kick(a.x), kick(a.y), kick(a.z), kick(a.w)));
  }
  // The outline of a spike: x is the way from its middle, 0 to .5, the result 0 to 1. Hollow at the foot, almost a point on top.
  float spike(float x){ float k = 1. - 2.*sqrt(x*x + .0006); return k <= 0. ? 0. : k*k*mix(1., k*k, .55); }
  float girth(float y){ return .5 - .5*sqrt((sqrt(.2025 + 2.2*sat(y)) - .45)/1.1); }               // the same outline, read from the side
  // How far a point is from a spike. The outline is hollow, so the straight line between the point below us and the
  // point beside us always lies outside the metal: safe to step to, and close. That is what keeps the tips sharp.
  float toSpike(float x, float y, float tall, float cell){
    float below = tall*spike(x); if (y <= below) return (y - below)*.3;
    vec2 p = vec2(x*cell, y), a = vec2(x*cell, below), b = y < tall ? vec2(min(girth(y/tall), x)*cell, y) : vec2(0., tall);
    vec2 ab = b - a, ap = p - a; return length(ap - ab*sat(dot(ap, ab)/max(dot(ab, ab), 1e-6)));
  }

  float pool(vec3 p){
    float r = length(p.xz), h = uMound*exp(-r*r*1.4) + uSway*(vnoise(p.xz*2.2 + uTime*vec2(.5, .3)) - .5);
    vec4 a = max(uAge, 0.);                                                                    // every kick also sends out a ring
    vec4 ring = uForce*exp(-pow(r - a*2.4, vec4(2.))*9.)*exp(-a*1.6)*step(vec4(0.), uAge);
    h += uRipple*dot(ring, sin(r*17. - a*38.));
    if (uTall == 0.) return p.y - h;
    vec2 w = rot(uFlow)*p.xz, s = vec2(1., 1.732)*uCell;                                        // the pattern turns with the flow
    w += .10*vec2(vnoise(w*.9 + 3.), vnoise(w*.9 + 8.));                                        // a little off the grid, as in life
    vec2 g = mod(w, s) - .5*s, k = mod(w + .5*s, s) - .5*s; if (dot(k, k) < dot(g, g)) g = k;
    vec2 middle = w - g; float far = length(middle), x = length(g)/uCell;
    float tall = uTall*exp(-far*far*uReach)*(uHold + kicks(far*.085))*(.86 + .28*h21(floor(middle/s*2. + .5)));
    return min(toSpike(x, p.y - h, tall, uCell), max(.62 - x, .12)*uCell);                      // never step past the neighbour
  }
  // Spikes on a ball stand in rings, like seats in a theatre. Three rings are near enough to matter.
  float urchin(vec3 q, float y, float r){
    float N = uRings, d = 9., th = acos(clamp(q.y, -1., 1.)), i0 = floor(th/PI*N), cell = r*PI/N;
    for (float k = -1.; k <= 1.; k++) {
      float i = i0 + k; if (i < 0. || i >= N) continue;
      float t = (i + .5)*PI/N, m = max(1., floor(2.*N*sin(t) + .5)), seat = floor(atan(q.z, q.x)/(2.*PI)*m + i*.5);
      float a = (seat + .5 - i*.5)/m*2.*PI; vec3 tip = vec3(sin(t)*cos(a), cos(t), sin(t)*sin(a));
      float tall = r*uBall.w*(uHold + kicks(t*.035))*(.8 + .4*h21(vec2(i, mod(seat, m))));
      d = min(d, toSpike(length(q - tip)*N/PI, y, tall, cell));
    }
    return min(d, .5*cell + max(y - r, 0.));
  }
  float ball(vec3 p){
    vec3 q = p - vec3(0., uBall.y, 0.); float l = length(q);
    if (uBall.w > 0. && l > uBall.x*2.1) return l - uBall.x*1.9;                               // far from the tips a plain ball will do
    float wobble = uBall.z*uBall.x*(q.y*q.y/(l*l) - .4);                                       // it swings between egg and lens
    q.xz *= rot(uFlow*2.); q.xy *= rot(uFlow*.7);
    float y = l - uBall.x - wobble; return uBall.w > 0. ? urchin(q/l, y, uBall.x) : y;
  }
  float map(vec3 p){
    float d = pool(p); if (uBall.x > 0.) d = smin(d, ball(p), uNeck); return d;
  }
  vec3 normal(vec3 p, float e){
    vec2 k = vec2(1., -1.);
    return normalize(k.xyy*map(p + k.xyy*e) + k.yyx*map(p + k.yyx*e) + k.yxy*map(p + k.yxy*e) + k.xxx*map(p + k.xxx*e));
  }
  float march(vec3 o, vec3 d, float t, int steps, float far){
    for (int i = 0; i < steps; i++) {
      float k = map(o + d*t); if (k < .0006*t) return t;
      t += k*.9; if (t > far) return -1.;
    }
    return -1.;
  }`;

export const metal =
  STUDIO +
  METAL +
  /* glsl */ `
  float fresnel(float c){ return mix(.17, 1., pow(1. - sat(c), 5.)); }                         // black, but it takes a polish
  vec3 scene(vec2 uv, vec2 frag){
    // The camera takes ten samples a frame, each with its own moment and its own point on the lens. On thin bright tips
    // that shows as a comb, so every pixel gets its own small shift in time and its own turn of the lens.
    smear = (h21(frag + uSeed*91.) - .5)*.0017;
    Ray r = lensRay(uv, uFrom, uAt, uRoll, uLensMm, 1e6, uFocus);                              // a pinhole; the lens follows here
    vec3 side = normalize(cross(r.d, vec3(0., 1., 0.))), over = cross(side, r.d), sharp = r.o + r.d*uFocus;
    vec2 lens = rot(6.28*h21(frag + uSeed*57.))*uLens*uAperture;
    r.o += side*lens.x + over*lens.y; r.d = normalize(sharp - r.o);
    float top = (uTop - r.o.y)/r.d.y, t = r.o.y > uTop && r.d.y < 0. ? top : .05;               // nothing is higher than uTop
    t = march(r.o, r.d, t, 150, 16.);
    vec3 wall = studio(r.o, r.d); if (t < 0.) return wall;
    vec3 p = r.o + r.d*t, n = normal(p, .0011*t); float f = fresnel(-dot(n, r.d));
    vec3 d = reflect(r.d, n), seen; float t2 = march(p + n*.01, d, .02, 40, 5.);               // spikes mirror each other, once
    if (t2 > 0.) {
      vec3 p2 = p + n*.01 + d*t2, n2 = normal(p2, .004); seen = studio(p2, reflect(d, n2))*fresnel(-dot(n2, d));
    } else seen = studio(p, d);
    return mix(seen*f, wall, smoothstep(9., 16., t));
  }`;
