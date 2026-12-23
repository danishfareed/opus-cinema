// Life under a microscope that sees slopes. Living cells are clear as water, so ordinary light shows almost nothing.
// Relief contrast compares each ray with its neighbour: where the glass gets thicker it is bright, where it gets thinner, dark.
// So this shader only answers one question, how much clear stuff is here, and the light in scene() does the rest.

const LOOSE = /* glsl */ `
  // A small body lying at depth z. In focus it is a bead, out of focus a wide, faint one.
  float bead(float d, float r, float z){ float w = r*(1. + 2.6*abs(z)); d /= w; return d > 1.6 ? 0. : r*exp(-d*d*2.6)/(1. + 2.*abs(z)); }

  // Grains, one or none to a square of a grid. Each walks a small closed circle, whole turns only, so the film can loop.
  float grains(vec2 p, float size, float fill, float seed){
    vec2 s = p/size, id = floor(s); float sum = 0.;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 o = id + vec2(x, y), k = h22(o + seed), m = h22(o + seed + 31.); if (m.x > fill) continue;
      float turn = 6.2832*(uLoop*(m.y > .5 ? 1. : -1.)*(1. + floor(k.x*2.)) + k.y);
      vec2 at = o + .5 + .30*(k - .5) + .22*vec2(cos(turn), sin(turn));
      sum += bead(length(s - at)*size, size*(.12 + .20*m.y*m.y), 1.6*(k.x - .5));
    }
    return sum;
  }
  // Neighbours far out of focus. The layer repeats after uTile along the way the camera goes, and moves on by exactly that.
  float crowd(vec2 p, float r, float fill, float seed){
    float n = floor(uTile/r + .5), sum = 0.; vec2 s = vec2((p.x/uTile + uDrift)*n, p.y/r), id = floor(s);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 o = id + vec2(x, y), who = vec2(mod(o.x, n), o.y) + seed, k = h22(who); if (k.x > fill) continue;
      float size = .30 + .45*h21(who), d = length(s - o - .5 - .5*(k/vec2(fill, 1.) - .5))/size;
      sum += (1. - smoothstep(.3, 1., d))*size;
    }
    return sum*r;
  }`;

const CELL = /* glsl */ `
  float rod(vec2 p, vec2 a, vec2 b){ vec2 k = b - a; p -= a; return length(p - k*sat(dot(p, k)/dot(k, k))); }

  // The halves meet at x = 0. Before they move, whatever each one carries fades out along that line, or it would show as a scratch.
  float waist(vec2 p){ return mix(1., smoothstep(0., .22, abs(p.x)), uWaist); }

  // Outline of the cell, or of the two that it becomes: negative inside. The skin is never quite still.
  float outline(vec2 p){
    float a = length(p + vec2(uApart, 0.)), b = length(p - vec2(uApart, 0.)), d = uNeck > 0. ? smin(a, b, uNeck) : min(a, b);
    float turn = 6.2832*uLoop; vec3 way = .8*vec3(cos(turn), sin(turn), 0.);                    // time as a circle: it comes back
    vec2 q = p - vec2(p.x < 0. ? -uApart : uApart, 0.); float even = sat(d*1.4 - .2)*waist(p);
    d -= .055*uSpring*even*(q.x*q.x - q.y*q.y)/(dot(q, q) + .01);                              // stretched, then let go: it rings
    return d - uSize + (.034*(vnoise(vec3(q*1.7, 0.) + way) - .5) + .010*(vnoise(vec3(q*6., 3.) + way) - .5))*even;
  }
  // Chromosomes. A copied one is an X: two Vs, back to back. Pulled at the bend, each V folds and its arms trail behind.
  float chromosomes(vec2 p){
    float sum = 0.;
    for (float i = 0.; i < 8.; i++) {
      vec2 k = h22(vec2(i, 4.)), m = h22(vec2(i, 9.));
      vec2 loose = .23*vec2(cos(i*2.4), sin(i*2.4))*(.45 + .55*k.x), row = vec2(.03*(k.y - .5), (i - 3.5)*.092 + .03*(m.y - .5));
      vec2 at = mix(loose, row, uLine) + .012*uJostle*vec2(sin(uTime*9. + i*2.), cos(uTime*7. + i*3.));
      float lean = (1. - uLine)*6.28*k.y + 1.1*(m.x - .5), late = sat(uPull*1.3 - .3*m.y), fold = sat(late*3.);
      for (float side = -1.; side <= 1.; side += 2.) {
        vec2 q = p - at*vec2(1., 1. - .5*late) - vec2(side*late*uReach, 0.);
        q *= rot(lean*(1. - .5*late)); q.x *= side;
        float up = q.y > 0. ? 1. : .72, open = mix(1.12, .50, fold), arm = (.075 + .035*m.x)*up;   // one arm is always the longer
        vec2 tip = arm*vec2(mix(cos(open), -cos(open), fold), sin(open)), knee = tip*.5 + vec2(.012*(m.y - .3), 0.);
        q.y = abs(q.y); q.x -= .006;
        float d = min(rod(q, vec2(0.), knee), rod(q, knee, tip)), w = .0135;
        sum = max(sum, sqrt(max(1. - d*d/(w*w), 0.))*w);
      }
    }
    return sum*uCondense;
  }
  // x: how thick the clear stuff is here. y: how much stain, for the colour of the nucleus. z: how much chromosome.
  vec3 specimen(vec2 p){
    float d = outline(p), s = max(-d, 0.), side = p.x < 0. ? -1. : 1., in_ = smoothstep(.02, .16, s);
    float body = sqrt(s*max(2.*uSize - s, 0.))*.27 + .020*exp(-d*d*9000.) + .010*exp(-(d - .045)*(d - .045)*2600.);
    if (d > .02) return vec3(body, 0., 0.);
    vec2 q = p - vec2(side*uApart, 0.); if (side < 0.) q *= rot(uSister);                      // each half carries its own middle along
    float heart = length(q*vec2(1., 1.06)) - .33*(.9 + .1*uNucleus);
    float clear = mix(1., smoothstep(-.02, .10, heart), uNucleus)*waist(p);
    clear *= mix(1., smoothstep(.20, .46, length(p*vec2(.62, 1.1))), uSpindle);
    float inner = in_*clear;
    body += inner*(1.05*grains(q, .150, .50, 1.) + .80*grains(q + 3.7, .075, .62, 2.) + .55*grains(q + 7.1, .034, .75, 3.));
    float n = smoothstep(.012, -.012, heart), lobe = bead(length(q - vec2(.09, .05)), .105, 0.);
    body += uNucleus*(.016*exp(-heart*heart*5000.) - .030*n + n*(1.1*lobe + .010*fbm(q*13., 3)));
    if (uSpindle > 0.) {                                                                       // fibres from two poles to the middle
      vec2 f = vec2(abs(p.x) - .62, p.y); float an = atan(f.y, -f.x), l = length(f);
      body += uSpindle*.008*smoothstep(.35, .75, vnoise(vec2(an*17., side*3.)))*smoothstep(.95, .5, abs(an))*smoothstep(0., .06, abs(p.x))*
        smoothstep(.04, .14, l)*smoothstep(.72, .45, l);
      body += uSpindle*.5*bead(l, .035, 0.);
    }
    float c = uCondense > 0. ? chromosomes(p) : 0.;
    return vec3(body + c*2.2, uNucleus*n*.55, c/.0135);
  }`;

export const cells =
  LOOSE +
  CELL +
  /* glsl */ `
  vec3 scene(vec2 uv, vec2 frag){
    // Shallow focus: every sample looks from another point of the lens. The rim of the picture is always a little soft.
    vec2 lens = rot(6.28*h21(frag + uSeed*57.))*uLens*(uSoft + .014*smoothstep(.7, 2., length(uv)));
    vec2 far = rot(uTilt)*(uv + lens), p = far/uZoom + vec2(uAlong, 0.);
    vec2 light = rot(uTilt)*vec2(.64, .77), e = light*.0045/sqrt(uZoom);                       // it always comes from the top right
    vec3 a = specimen(p + e), b = specimen(p - e), here = (a + b)*.5;
    float slope = (a.x - b.x)/length(e)*.7, inside = smoothstep(0., .25, here.x);
    slope += (crowd(far + light*.036, 1.1, .34, 5.) - crowd(far - light*.036, 1.1, .34, 5.))*1.7*(1. - .5*inside);      // neighbours
    slope += (crowd(far + light*.004, .09, .035, 9.) - crowd(far - light*.004, .09, .035, 9.))*30.*(1. - inside);         // motes
    vec3 low = vec3(.003, .022, .040), mid = vec3(.036, .150, .180), high = vec3(2.10, 1.22, .52);
    float g = .5 + .5*slope/(.75 + abs(slope));                                               // like film: never quite black or white
    // max() because some graphics chips give no number at all for pow(0, y), and that shows as black patches
    vec3 c = g < .5 ? mix(low, mid, smoothstep(0., .5, g)) : mix(mid, high, pow(max(g*2. - 1., 1e-4), 1.35));
    c *= exp(-here.y*vec3(.10, .75, .42)) * exp(-min(here.x, 1.)*vec3(.35, .25, .75));         // stain, and a little of its own colour
    c = mix(c, c*vec3(.85, .16, .62) + vec3(.13, .0, .08)*sat(slope + .5), sat(here.z)*.7);
    vec2 lamp = (uv - vec2(-.25, -.35))*vec2(.62, .46);                                      // the lamp sits a little low and left
    return c*(1.45*exp(-dot(lamp, lamp)*1.5) + .10);
  }`;
