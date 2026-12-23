// The Earth's edge as physics: sunlight marched through 100 km of air on a planet 6371 km in radius. Lengths are in km.
const ATMOSPHERE = /* glsl */ `
  const float GROUND = 6371., TOP = 6471., HR = 8.0, HM = 1.25;      // scale heights of air and of dust
  const vec3 RAYLEIGH = vec3(5.8e-3, 13.5e-3, 33.1e-3);              // scattered per km at sea level: blue six times red
  const vec3 OZONE = vec3(.65e-3, 1.88e-3, .085e-3);                 // absorbed per km: takes orange out, keeps twilight blue
  const float DUST = 3.6e-3;

  // Distances at which a ray enters and leaves a sphere around the origin. Written this way to stay exact in 32 bits.
  vec2 sphere(vec3 o, vec3 d, float r){
    float b = dot(o, d); vec3 q = o - d*b; float h = r*r - dot(q, q);
    if (h < 0.) return vec2(1e9, -1e9); h = sqrt(h); return vec2(-b - h, -b + h);
  }
  // Air between a point and the sun, in units of one scale height: Chapman's function, after Schueler.
  float chapman(float X, float h, float c){
    float k = sqrt(X + h); if (c >= 0.) return k/(k*c + 1.)*exp(-h);
    float x0 = sqrt(1. - c*c)*(X + h); return 2.*sqrt(x0)*exp(min(X - x0, 60.)) - k/(1. - k*c)*exp(-h);
  }
  // What is left of sunlight when it reaches height h (km) with the sun at angle c (cosine from straight up).
  vec3 sunlight(float h, float c){
    float air = HR*chapman(GROUND/HR, h/HR, c), dust = HM*chapman(GROUND/HM, h/HM, c);
    float low = c < 0. ? sqrt(1. - c*c)*(GROUND + h) - GROUND : h;   // lowest point of the light's path
    float ozone = 38./max(abs(c), .055)*exp(-pow((max(low, 12.) - 24.)/15., 2.));
    return exp(-min(RAYLEIGH*air + DUST*1.1*dust + OZONE*ozone, vec3(80.)));
  }
  // Light scattered towards the eye between a and b, and in "clear" what survives of whatever lies behind.
  vec3 airlight(vec3 o, vec3 d, float a, float b, vec3 sun, int steps, float jitter, out vec3 clear){
    float mu = dot(d, sun), pr = .0597*(1. + mu*mu), pm = hg(mu, .80); vec3 L = vec3(0.); clear = vec3(1.);
    float middle = clamp(-dot(o, d), a, b);                          // where the path is lowest, and the air thickest
    for (int i = 0; i < 48; i++) {
      if (i >= steps) break;
      float x = (float(i) + jitter)/float(steps)*2. - 1., t = middle + (x < 0. ? middle - a : b - middle)*x*abs(x);
      float dt = (x < 0. ? middle - a : b - middle)*abs(x)*4./float(steps);
      vec3 p = o + d*t; float r = length(p), h = max(r - GROUND, 0.);
      float nr = exp(-h/HR), nm = exp(-h/HM) + .035*exp(-pow((h - 18.)/11., 2.));   // dust below, a thin haze high up
      vec3 lit = sunlight(h, dot(p, sun)/r);
      vec3 gone = exp(-(RAYLEIGH*nr + DUST*1.1*nm)*dt);
      L += clear*lit*(RAYLEIGH*nr*pr + DUST*nm*pm)*dt; clear *= gone;
    }
    return L;
  }
`;

export const limb =
  ATMOSPHERE +
  /* glsl */ `
  float clouds(vec3 n){
    vec3 q = n*13. + vec3(uDrift*.02, 0., 3.); q += .9*vec3(fbm(q*.7, 4), fbm(q*.7 + 5., 4), fbm(q*.7 + 9., 4));
    float broad = fbm(q, 4), fine = fbm(q*9. + 2.*broad, 4); return smoothstep(.44, .74, broad*.72 + fine*.36);
  }
  // Tops of the clouds in km. Along the horizon they stand against the light.
  float tops(vec3 n){ return 13.*smoothstep(.40, .80, fbm(n*70. + 2., 5))*smoothstep(.35, .6, fbm(n*16., 3)) + 1.2*fbm(n*400., 3); }
  // Towns at night: small knots on a faint net, only on land.
  vec3 towns(vec3 n){
    float land = smoothstep(.45, .47, fbm(n*6. + 21., 7)), crowd = smoothstep(.42, .80, fbm(n*36. + 4., 4)); vec3 q = n*900.;
    float city = pow(vnoise(q*.13), 6.)*(.02 + pow(vnoise(q*1.1), 4.))*17., village = pow(vnoise(q*1.7 + 8.), 14.)*4.;
    return kelvin(mix(2900., 5600., vnoise(q*.1)))*land*crowd*(city + village);
  }
  vec3 scene(vec2 uv, vec2 frag){
    // The camera sits uHigh km up and looks along the horizon, uAim radians above it, with the sun uSun radians above it.
    float high = GROUND + uHigh, dip = acos(GROUND/high);
    vec3 eye = vec3(0., high, 0.), at = eye + vec3(sin(uTurn), sin(uAim - dip), -cos(uAim - dip));
    Ray r = lensRay(uv, eye, at, uRoll, uLensMm, 8., 1.e5); r.o = eye;
    vec3 sun = normalize(vec3(uSide, sin(uSun - dip), -cos(uSun - dip)));

    vec2 air = sphere(eye, r.d, TOP), rock = sphere(eye, r.d, GROUND); bool ground = rock.x < 1e8 && rock.x > 0.;
    float mid = -dot(eye, r.d); vec3 low = eye + r.d*mid; float h = length(low) - GROUND;    // where this ray comes closest to the ground
    bool cloud = !ground && mid > 0. && h < 15. && h < tops(low/length(low));
    // Glare: a little of the sun is scattered inside the lens, over everything.
    vec3 seen = normalize(vec3(uSide, sin(uSeen - dip), -cos(uSeen - dip)));
    float away = acos(min(dot(r.d, seen), 1.)); vec3 arrives = sunlight(uHigh, sin(uSeen - dip));
    float jitter = fract(h21(frag) + uSeed); vec3 c = vec3(0.), clear = vec3(1.);
    if (!ground && !cloud) {
      // stars: rare, small, not all white
      vec2 s = r.d.xy/max(-r.d.z, .1)*260.; vec2 id = floor(s); float k = h21(id); vec2 o = fract(s) - .2 - .6*h22(id);
      if (k > .965) c += mix(vec3(1., .82, .66), vec3(.75, .86, 1.), h21(id + 7.))*exp(-dot(o, o)*260.)*pow(h21(id + 3.), 4.)*uStars;
      // Air bends light, so the sun is seen before it is there, and squashed while it is still low.
      vec3 bent = normalize(r.d - low/length(low)*.0195*exp(-max(h, 0.)/7.2)); 
      float disc = smoothstep(.00466*1.03, .00466*.97, acos(min(dot(bent, sun), 1.))); c += vec3(1., .97, .93)*disc*uFlare;
      if (uGlow > 0.) {
        vec3 green = vec3(.035, .070, .040)*exp(-pow((h - 92.)/4., 2.)), red = vec3(.005, .0024, .0022)*exp(-pow((h - 170.)/50., 2.));
        c += (green + red)*uGlow;
      }
    }
    if (air.x < 1e8) {
      float a = max(air.x, 0.), b = ground ? rock.x : cloud ? mid : air.y;
      vec3 L = airlight(eye, r.d, a, b, sun, ground ? 22 : 34, jitter, clear);
      if (ground) {
        vec3 p = eye + r.d*rock.x, n = normalize(p); float up = dot(n, sun), w = clouds(n);
        // relief: a cloud is bright on the side that climbs towards the light
        float slope = w - clouds(normalize(n + sun*.0032)); vec3 day = sunlight(6., up);
        float lit = max(up + .012, 0.)*(1. - .3*w) + max(slope, 0.)*.55*smoothstep(-.03, .05, up);
        vec3 half_ = normalize(sun - r.d);
        float glint = pow(sat(dot(n, half_)), 170.)*(1. - w)*(1. - w)*(.3 + 1.6*fbm(n*vec3(240., 240., 60.), 4));
        c = day*(mix(vec3(.012, .030, .055), vec3(.85), w)*lit*.32 + glint*vec3(1., .86, .66)*.17)*uGain;
        c += vec3(.0060, .0082, .0115)*(.10 + 1.8*w)*uGlow;                   // moonlight
        vec3 k = n - normalize(uStorm); float near = dot(k, k);            // lightning inside a cloud
        c += vec3(.62, .72, 1.)*uBolt*(.15 + w)*fbm(n*160., 4)*(1.6*exp(-near*9000.) + .22*exp(-near*1100.));
        c += towns(n)*(1. - w*.92)*smoothstep(.02, -.10, up)*uTowns;
      }
      c = c*clear + L*uGain;
    }
    // Six faint rays: the blades of the aperture, as in every photograph with the sun in it.
    vec3 right = normalize(cross(seen, vec3(0., 1., 0.))); vec2 turn = vec2(dot(r.d, right), dot(r.d, cross(right, seen)));
    float an = atan(turn.y, turn.x) + .35, ray = pow(abs(cos(an*3.)), 90.)*exp(-away*13.)*.00042/(away + .004);
    float risen = smoothstep(2., 11., high*cos(dip - uSeen) - GROUND);
    return c + arrives*risen*uFlare*uGlare*vec3(1., .9, .78)*(4.5e-7/(away*away + 9.e-6) + ray*.055);
  }`;

// The edge of the Sun, set exactly where the edge of the Earth was, so that the cut rhymes.
// Seen from space the Sun is white. It is golden here, as solar photographs usually are, so that nobody takes it for a planet.
export const surface = /* glsl */ `
  const vec2 SECOND = vec2(.86, .30);                                              // from the first spot to the other
  // Two spots of opposite polarity. x runs along the magnetic field between them, y counts the field lines.
  vec2 field(vec2 p){
    vec2 a = p - uSpot, b = p - uSpot - SECOND;
    return vec2(log(length(a) + .02) - log(length(b) + .02), atan(a.y, a.x) - atan(b.y, b.x));
  }
  float heatAt(vec2 p){
    vec2 w = p + .16*vec2(fbm(p*2.4 + uTime*.08, 4), fbm(p*2.4 + 9., 4));
    float grain = fbm(w*16. + vec2(0., uTime*.2), 5), plage = fbm(w*2.6 + 4., 4);     // boiling, and brighter in patches
    float heat = .02 + .62*grain*grain*2. + .55*(plage - .42);
    vec2 f = field(p + .05*(w - p)); float a = length(p - uSpot), b = length(p - uSpot - SECOND);
    float hold = exp(-min(a, b)*1.25);                                             // how firmly the field combs the gas
    float line = fbm(vec2(f.x*2.2 - uTime*.35, sin(f.y)*9. + cos(f.y)*7.), 5);      // sin and cos hide the seam of atan
    heat = mix(heat, .02 + 1.15*line*line*1.7, sat(hold*1.25));
    heat += .55*exp(-abs(a - .62)*5.)*smoothstep(.45, .7, line) + .5*exp(-abs(b - .5)*6.)*smoothstep(.45, .7, line);
    heat *= smoothstep(.10, .26, a + .10*(line - .5))*smoothstep(.06, .19, b + .08*(line - .5));
    return heat;
  }
  vec3 fire(float heat){                                                           // red, orange, gold, white
    vec3 c = mix(vec3(.10, .004, .0), vec3(.95, .17, .012), smoothstep(.0, .38, heat));
    c = mix(c, vec3(1.5, .62, .11), smoothstep(.30, .62, heat));
    return mix(c, vec3(2.6, 1.9, 1.05), smoothstep(.60, 1.15, heat));
  }
  // Gas held up by the field above the edge: a few arches, each a bundle of threads.
  float arch(vec2 q, float at, float wide, float high){
    vec2 k = vec2((q.x - at)/wide, q.y/high); float r = length(k), an = atan(k.y, k.x);
    float thread = fbm(vec2(an*1.6 - uTime*.25, r*15. + at*9.), 5);
    return exp(-abs(r - 1. + .25*(thread - .5))*(9. - 3.*sin(an)))*smoothstep(.30, .75, thread)*step(0., q.y);
  }
  vec3 scene(vec2 uv, vec2 frag){
    vec2 p = uv*uAway - vec2(3.236, -4.337); float R = 5.247, r = length(p), up = r - R, along = (2.26 - atan(p.y, p.x))*R;
    vec3 glow = vec3(1., .16, .02)*(.34*exp(-max(up, 0.)*20.) + .05*exp(-max(up, 0.)*2.6));
    if (up > 0.) {
      vec2 q = vec2(along, up); q += .07*(vec2(fbm(q*6. + uTime*.1, 4), fbm(q*6. + 7., 4)) - .5);
      float gas = arch(q, .0, .27, .46) + .8*arch(q, .10, .17, .27) + .55*arch(q, -.62, .13, .12) + .5*arch(q, 1.35, .16, .10);
      float grass = exp(-max(up - .03*fbm(vec2(along*70. + up*22., uTime*.6), 3), 0.)*90.);        // a lawn of jets all along the edge
      return (glow + fire(.42)*grass*.6 + fire(.30 + .3*sat(gas))*sat(gas)*1.15)*uGain;
    }
    float mu = sqrt(max(1. - r*r/(R*R), 0.));                                      // 1 facing us, 0 at the edge
    vec2 ground = vec2(along + uTurn, asin(r/R)*R - 5.7);                     // measured on the ball, so the edge foreshortens
    return (fire(heatAt(ground)*(.50 + .62*mu))*(.55 + .75*mu) + vec3(.9, .16, .02)*.5*pow(1. - mu, 7.))*uGain;
  }`;

// Earth and Moon from the direction of the Sun. Sizes and distance are true to each other: thirty Earths fit in between.
export const between = /* glsl */ `
  const float EARTH = .034;                                        // radius in frame units
  float globe(vec2 p, float r, out vec3 n){
    n = vec3(p, sqrt(max(r*r - dot(p, p), 0.)))/r;
    return smoothstep(-.0012, .0012, r - length(p));
  }
  vec3 scene(vec2 uv, vec2 frag){
    vec2 dir = normalize(vec2(-.40, -1.)), e = vec2(.42, .72)*uClose; vec2 m = e + dir*EARTH*60.3*uClose; vec3 n, c = vec3(0.);
    vec2 s = uv*15., id = floor(s), o = fract(s) - .2 - .6*h22(id);
    if (h21(id) > .80) c += mix(vec3(1., .85, .7), vec3(.75, .86, 1.), h21(id + 7.))*exp(-dot(o, o)*900.)*pow(h21(id + 3.), 5.)*1.3;
    vec3 sun = normalize(vec3(.62, .38, .68)); float r = EARTH*uClose;
    float k = globe(uv - e, r, n); vec3 q = n*2.3 + vec3(uTime*.05, 0., 4.);
    float cloud = smoothstep(.46, .66, fbm(q*1.6 + 1.5*fbm(q, 4), 5)), land = smoothstep(.50, .56, fbm(q*.9 + 9., 5));
    float day = sat(dot(n, sun)*1.1 + .04);
    vec3 earth = mix(mix(vec3(.016, .06, .17), vec3(.13, .12, .06), land), vec3(.78, .82, .88), cloud)*day;
    earth += vec3(.08, .20, .45)*pow(1. - n.z, 2.5)*day;
    c = mix(c, earth*2.6, k);
    vec2 out_ = uv - e; float air = exp(-max(length(out_) - r, 0.)/r*9.)*(1. - k);
    c += vec3(.10, .28, .75)*air*.35*sat(dot(normalize(out_), sun.xy) + .55);
    k = globe(uv - m, r*.2727, n); c = mix(c, vec3(1.3, 1.26, 1.18)*(.55 + .7*fbm(n*5., 4))*sat(dot(n, sun)*1.1), k);
    return c;
  }`;
