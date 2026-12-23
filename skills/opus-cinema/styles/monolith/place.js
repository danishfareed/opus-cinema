// One place, seen four ways. The shape is an upside-down mountain whose point hangs just above a flooded plain.
// Its reflection completes it: from the front it is an hourglass. A straight cut runs down through the stone,
// and once a year the sun stands exactly behind that cut.
const PLACE = /* glsl */ `
  const float FAR = 2500.;                    // metres from the chair to the stone
  const float TIP = 26.;                      // height of its point above the water
  const float SLOPE = .085;                   // the sun stands about five degrees high
  const vec3 SUN = normalize(vec3(0., SLOPE, -1.));
  const vec3 DUSK = vec3(.42, .56, .68);      // what the sky gives
  const vec3 VEIL = vec3(.80, .90, .98);      // sun through a year of fog: no colour left
  const vec3 FIRE = vec3(1., .66, .31);       // sun through the cut: the only warm thing in the film

  // Half the width of the stone at a height: narrow neck, wide shoulders.
  float halfWidth(float y){ float h = max(y - TIP, 0.); return .62*h + .00125*h*h; }
  // Metres from the outline, positive in open air. q is a point on the plane of the stone.
  float outside(vec2 q){ return max((abs(q.x) - halfWidth(q.y))*.72, TIP - q.y); }
  // A face so large that its layers are only just visible.
  float strata(vec2 q){ return .25 + .75*fbm(vec2(q.x*.004 + q.y*.003, q.y*.045 + 2.*vnoise(q*.006)), 5); }
`;

// The fog between the eye and whatever stops the ray.
const AIR = /* glsl */ `
  // How much sun reaches a point: x past the outline of the stone, y through the cut.
  // uOpen is the height down to which the cut is lit, uCut its half width in metres.
  vec2 sunAt(vec3 p){
    float gap = p.z + FAR; if (gap < 0.) return vec2(1., 0.);
    vec2 q = p.xy + vec2(0., SLOPE*gap); float soft = 3. + gap*.010;
    float cut = smoothstep(uCut*1.6, uCut*.6, abs(q.x))*smoothstep(uOpen, uOpen + 30., q.y)*step(TIP, q.y);
    return vec2(smoothstep(-soft, soft, outside(q)), cut);
  }
  // Fog lies on the water in slow banks and thins out with height.
  float fogAt(vec3 p){
    float bank = fbm(vec3(p.x*.0030 + uDrift*.05, p.y*.008, p.z*.0011 + uDrift*.02), 3);
    return (.00010*exp(-p.y/420.) + .0013*exp(-p.y/40.))*smoothstep(.25, .72, bank);
  }
  vec3 heaven(vec3 d){
    float mu = dot(d, SUN), cloud = fbm(vec2(d.x*2.2 + uDrift*.006, d.y*7.), 4);
    vec3 far = DUSK*(.030 + .045*exp(-max(d.y, 0.)*9.));
    return far + VEIL*(hg(mu, .90)*.075 + hg(mu, .62)*.10)*(.45 + 1.1*cloud);
  }
  // Steps crowd towards the eye, where the detail is. The jitter turns banding into grain.
  vec3 throughAir(vec3 o, vec3 d, float far, vec3 behind, int steps, float jitter){
    float clear = 1., mu = dot(d, SUN), phase = hg(mu, .84)*.85 + hg(mu, .3)*.22; vec3 glow = vec3(0.);
    for (int i = 0; i < 40; i++) {
      if (i >= steps) break;
      float k = (float(i) + jitter)/float(steps), dt = far*2.*k/float(steps);
      vec3 p = o + d*far*k*k; float held = 1. - exp(-fogAt(p)*dt); vec2 sun = sunAt(p);
      glow += clear*held*(DUSK*.055 + phase*(VEIL*sun.x + FIRE*sun.y*uBlade)); clear *= 1. - held;
    }
    return glow + behind*clear;
  }
  // The stone with the sky behind it. beyond: distance at which the ray ends.
  vec3 stoneAndSky(vec3 o, vec3 d, out float beyond){
    beyond = 6500.; float t = (-FAR - o.z)/d.z; vec2 q = o.xy + d.xy*t;
    if (t < 0. || outside(q) > 0.) return heaven(d);
    beyond = t; float cut = smoothstep(uCut*1.3, uCut*.7, abs(q.x))*smoothstep(uOpen, uOpen + 30., q.y);
    return DUSK*.010*strata(q) + FIRE*cut*uBlade*30.;
  }
  // Water a hand deep: almost a mirror far away, darker at our feet. Returns the slope of the ripples.
  vec3 ripples(vec3 p, float t){
    vec2 w = p.xz*vec2(1.6, .55) + vec2(uDrift*.2, uDrift*.5); float n = fbm(w, 4), calm = exp(-t*.010);
    vec2 g = vec2(n - fbm(w + vec2(.08, 0.), 4), n - fbm(w + vec2(0., .08), 4))*12.;
    return normalize(vec3(g.x*.010, 1., g.y*(.005 + .014*calm)));
  }
`;

// The person, drawn as an outline in metres with the feet at y = 0. Against the light an outline is all there is.
const PERSON = /* glsl */ `
  // A limb: a line from a to b whose thickness goes from ra to rb.
  float limb(vec2 p, vec2 a, vec2 b, float ra, float rb){
    vec2 q = b - a; float h = sat(dot(p - a, q)/dot(q, q)); return length(p - a - q*h) - mix(ra, rb, h);
  }
  float plank(vec2 p, vec2 at, vec2 size){ vec2 q = abs(p - at) - size; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }

  // From behind. up: 0 sitting, 1 standing.
  float fromBehind(vec2 p, float up){
    float seat = mix(.50, .92, up), top = seat + .52;
    float d = limb(p, vec2(0., seat - .02), vec2(0., top), .20, .155);
    d = smin(d, limb(p, vec2(-.13, top - .03), vec2(.13, top - .03), .075, .075), .06);
    d = smin(d, limb(p, vec2(0., top + .13), vec2(0., top + .22), .095, .10), .07);
    d = smin(d, limb(p, vec2(0., mix(.42, .34, up)), vec2(0., seat), .175, .19), .05);   // a coat to the calves
    d = min(d, limb(p, vec2(-.09, 0.), vec2(-.09, .4), .05, .06));
    d = min(d, limb(p, vec2(.09, 0.), vec2(.09, .4), .05, .06));
    vec2 q = p - vec2(.62*up, 0.); // standing, they have stepped away from the chair
    float chair = min(plank(q, vec2(-.21, .46), vec2(.017, .46)), plank(q, vec2(.21, .46), vec2(.017, .46)));
    chair = min(chair, min(plank(q, vec2(0., .87), vec2(.21, .045)), plank(q, vec2(0., .45), vec2(.22, .022))));
    return min(d, chair);
  }
`;

// Shots 1 and 5: the hourglass.
export const wide =
  PLACE +
  AIR +
  PERSON +
  /* glsl */ `
  bool person(vec3 o, vec3 d){
    float t = (uMan - o.z)/d.z; vec2 m = o.xy + d.xy*t;
    return t > 0. && abs(m.x) < 1.4 && m.y > 0. && m.y < 2.2 && fromBehind(m, uUp) < 0. && uGone < .5;
  }
  vec3 look(vec3 o, vec3 d, int steps, float jitter){
    if (person(o, d)) return DUSK*.005;
    float far; vec3 behind = stoneAndSky(o, d, far); return throughAir(o, d, far, behind, steps, jitter);
  }
  vec3 scene(vec2 uv, vec2 frag){
    Ray r = lensRay(uv, uEye, uEye + vec3(0., .03, -1.), 0., 40., 8., 90.);
    float jitter = fract(h21(frag) + uSeed); vec3 c;
    if (r.d.y > 0. || person(r.o, r.d)) c = look(r.o, r.d, 26, jitter);
    else {
      float t = -r.o.y/r.d.y; vec3 p = r.o + r.d*t, d = reflect(r.d, ripples(p, t)); d.y = abs(d.y) + .0004;
      float mirror = .03 + .97*pow(1. - sat(-r.d.y), 5.);
      c = look(vec3(p.x, .001, p.z), d, 12, jitter)*mirror + DUSK*.004*(1. - mirror);
    }
    // At the end the line of light lets go of the stone and shrinks into the letter I.
    float tall = smoothstep(.004, -.004, abs(uv.y - uLetter.x) - uLetter.y);
    float wideness = smoothstep(uLetter.z + .0025, uLetter.z - .0025, abs(uv.x));
    return c*uWorld + vec3(1., .84, .62)*tall*wideness*uLetter.w;
  }`;

// Shot 2: the person, from the side, with the edge of the stone behind them.
export const wait =
  PLACE +
  AIR +
  PERSON +
  /* glsl */ `
  const float MAN = -8.6;
  // The drawing from person.js stands upright in the water. Light arrives from the left and catches the edges it marked.
  bool person(vec3 o, vec3 d, out vec3 c){
    float t = (MAN - o.z)/d.z; vec2 m = o.xy + d.xy*t - vec2(uSeat, 0.);
    if (t < 0. || abs(m.x) > .8 || m.y > 1.6 || m.y < 0.) return false;
    vec3 k = texture2D(uPerson, vec2(m.x + .8, m.y)/1.6).rgb; if (k.r < .5) return false;
    float wool = .55 + .9*fbm(m*vec2(30., 11.), 4);
    c = DUSK*(.002 + .016*k.b*wool) + VEIL*.05*k.g*wool + FIRE*(k.g*1.7 + .035*k.b*wool)*uGlow; return true;
  }
  vec3 look(vec3 o, vec3 d, int steps, float jitter){
    vec3 c; if (person(o, d, c)) return c;
    float far; vec3 behind = stoneAndSky(o, d, far);
    return throughAir(o, d, far, behind, steps, jitter) + FIRE*uGlow*.05*exp(-(d.x + .36)*(d.x + .36)*9.);
  }
  vec3 scene(vec2 uv, vec2 frag){
    vec3 eye = vec3(0., .42, 0.);
    Ray r = lensRay(uv, eye, eye + vec3(.235 + uPush*.01, .045, -1.), 0., 60. + uPush*3., 1.4, 8.6);
    float jitter = fract(h21(frag) + uSeed);
    vec3 c; if (person(r.o, r.d, c)) return c;
    if (r.d.y > 0.) return look(r.o, r.d, 22, jitter);
    float t = -r.o.y/r.d.y; vec3 p = r.o + r.d*t, n = ripples(p*vec3(1.6, 1., 1.6), t);
    // rings around the boots and the legs of the chair
    float ring = length((p.xz - vec2(uSeat - .1, MAN))*vec2(1., .8)); n.x += .010*sin(ring*26. - uDrift*5.)*exp(-ring*1.1);
    vec3 d = reflect(r.d, normalize(n)); d.y = abs(d.y) + .0004; float mirror = .03 + .97*pow(1. - sat(-r.d.y), 5.);
    return look(vec3(p.x, .001, p.z), d, 10, jitter)*mirror*.9;
  }`;

// Shot 3: standing under it, looking up, as the light falls down the cut and hangs in the fog like a curtain.
export const seam =
  PLACE +
  /* glsl */ `
  vec3 scene(vec2 uv, vec2 frag){
    Ray r = lensRay(uv, uEye, vec3(-14., 150., 0.), uRoll, 24., 8., 200.);
    float t = -r.o.z/r.d.z; vec2 q = r.o.xy + r.d.xy*t; bool stone = t > 0. && outside(q) < 0.;
    float mist = fbm(r.d.xy*3. + uDrift*.05, 4);
    vec3 c = VEIL*(.02 + .20*mist*exp(-max(r.d.y, 0.)*2.2));
    float lit = smoothstep(uOpen - 4., uOpen + 40., q.y);
    if (stone) {
      c = DUSK*(.004 + .010*strata(q)*exp(-q.y*.002));
      c += FIRE*.34*strata(q*1.7)*lit/(1. + abs(q.x)*.45);                          // the walls near the cut glow
      c = mix(c, DUSK*.05, 1. - exp(-t*.0006));
      c += FIRE*60.*lit*smoothstep(uCut*1.2, uCut*.8, abs(q.x));
    }
    // The curtain is a flat sheet of lit fog standing in the plane x = 0, so each ray meets it once.
    float s = -r.o.x/r.d.x; vec3 p = r.o + r.d*s;
    if (s > 0. && p.z > 0. && (t < 0. || s < t || !stone)) {
      float from = p.y + SLOPE*p.z;                                                 // where this light left the stone
      float smoke = fbm(vec2(from*.050, p.z*.010 - uDrift*.35) + 3.*fbm(p.yz*.012 + uDrift*.05, 3), 5);
      float shafts = .55 + .75*vnoise(vec2(from*.22, 3.));                          // uneven stone, uneven light
      float sheet = smoothstep(uOpen - 6., uOpen + 14., from)*step(TIP, from)*exp(-p.z*.006);
      c += FIRE*sheet*shafts*(.03 + 1.7*pow(smoothstep(.28, .85, smoke), 1.7))*min(1./abs(r.d.x), 6.)*.42;
    }
    return c;
  }`;

// Shot 4: straight down. The light runs along the ground from left to right and finds the only thing standing there.
export const blade =
  PLACE +
  PERSON +
  /* glsl */ `
  const float LOW = .15;    // a slightly higher sun than in the wide shots, or the shadow would be too thin to be somebody
  vec3 scene(vec2 uv, vec2 frag){
    vec2 g = uv*uScale + vec2(uSlide, 0.);                      // metres on the ground, the person at the origin
    float ring = length(g), wave = 0.;                          // standing up in water sends out rings
    for (int i = 0; i < 3; i++) {
      float age = uRing - float(i)*.22; if (age < 0.) continue;
      float d = ring - age*3.4; wave += cos(d*7.)*exp(-d*d*2.2)*exp(-age*1.1);
    }
    vec2 slope = normalize(g + 1e-4)*wave*.5;
    slope += vec2(vnoise(g*1.1 + uDrift) - .5, vnoise(g*1.1 - uDrift + 9.) - .5)*.6;
    vec2 bed = g + slope*.05;                                   // the bottom, seen through moving water
    // Dried salt under a hand of water: plates with raised, crumbling rims.
    vec2 warp = bed*.8 + .55*vec2(fbm(bed*1.3, 4), fbm(bed*1.3 + 7., 4)); vec2 id = floor(warp), f = fract(warp); float a = 9., b = 9.;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(x, y); float d = length(o + h22(id + o) - f); if (d < a) { b = a; a = d; } else b = min(b, d);
    }
    float crumb = fbm(bed*7., 4), rim = smoothstep(.13*crumb + .02, .0, b - a);
    float salt = .30 + .34*fbm(bed*2.3, 5) + .10*h22(id).x + .42*rim*smoothstep(.25, .7, crumb);
    // The shadow is the outline of the person stretched by the height of the sun. It grows as they stand up.
    float reach = max(g.x, 0.), man = fromBehind(vec2(g.y, g.x*LOW), uUp);
    float shade = g.x > 0. ? smoothstep(-.012, .012 + reach*.002, man) : 1.;
    float width = 1.75 + .05*fbm(vec2(g.x*.5, 1.), 3), band = smoothstep(width + .16, width - .16, abs(g.y));
    float light = band*smoothstep(uFront, uFront - 2.5, g.x)*shade;
    // Moving water gathers the light into thin bright threads.
    float net = 1. - abs(2.*fbm(vec2(g.x*.9 - uDrift*.25, g.y*1.5) + slope*.6, 4) - 1.), threads = pow(net, 26.);
    vec3 c = DUSK*salt*.020 + FIRE*light*(salt*(.95 + 2.6*slope.x + 1.8*max(wave, 0.)) + 1.5*threads);
    // fog between us and the ground, lit where the blade cuts through it
    float mist = smoothstep(.35, .85, fbm(g*.16 + vec2(uDrift*.35, 1.), 5));
    c = mix(c, DUSK*.05, mist*.55) + FIRE*band*smoothstep(uFront + 1., uFront - 4., g.x)*mist*.38*mix(1., shade, .6);
    // The person from above: shoulders, hat, and the chair they have stopped needing.
    vec2 s = g + vec2(.05 + .16*uUp, 0.), k = g - vec2(.30, .62*uUp);
    float seat = min(plank(k + vec2(.18, 0.), vec2(0.), vec2(.20, .21)), plank(k, vec2(.06, 0.), vec2(.022, .22)));
    float coat = length(s*vec2(1.5, 1.)) - .27; coat = smin(coat, limb(s, vec2(0.), vec2(-.42*(1. - uUp), .0), .19, .15), .08);
    float hat = length(s + vec2(.02, 0.)) - .115, sun = smoothstep(uFront, uFront - 2.5, 0.);
    if (seat < 0.) c = DUSK*.012 + FIRE*sun*.35*smoothstep(-.05, 0., seat)*step(k.x, -.1);
    if (coat < 0.) c = DUSK*.010 + FIRE*sun*1.6*smoothstep(-.07, 0., coat)*sat(-s.x*4.);
    if (hat < 0.) c = DUSK*.018 + FIRE*sun*2.2*smoothstep(-.09, 0., hat)*sat(-s.x*9.);
    return c;
  }`;
