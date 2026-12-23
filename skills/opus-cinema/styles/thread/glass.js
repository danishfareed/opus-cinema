// The phone as a camera sees it: a lit picture under a sheet of glass, on a table, in a kitchen at night.
// World units are phone widths. The screen is the plane z = 0; the conversation runs down it along -y, and is as long as it needs to be.
export const frag = /* glsl */ `
const float X0 = -.36, THICK = .021, MONTH = .40;
const vec3 WARM = vec3(.165,.058,.010);

// The ground is the time of year. Only the hue turns; the brightness stays, so seasons pass without flashing.
vec3 season(float y){
  vec3 spring = vec3(.010,.066,.050), summer = vec3(.094,.056,.008), autumn = vec3(.130,.022,.012), winter = vec3(.014,.038,.120);
  float s = fract(y / (MONTH * 12.)) * 4.; vec3 c = mix(spring, summer, smoothstep(.2, 1., s));
  c = mix(c, autumn, smoothstep(1.2, 2., s)); c = mix(c, winter, smoothstep(2.2, 3., s));
  return mix(c, spring, smoothstep(3.2, 4., s));
}

// Out of focus, the lens samples land apart from each other and would show as copies. Each one is softened to fill its gap.
// 4.9 = the root of 24 samples
float gapOf(float depth){ return 2. * (uGlass.x / 1000. / uGlass.y * .5) * abs(depth - uGlass.z) / uGlass.z / 4.9; }

// What the screen shows at a point: x across, y down the conversation, both in phone widths.
vec3 screen(vec2 p, float gap){
  float blur = max(0., log2(gap * 1500.));
  bool top = p.y < 1.3, low = p.y > uEnd - .47; vec4 m = vec4(0.);
  vec2 uv = vec2(p.x + .5, 1. - (p.y + .5) / 1.8), dn = vec2(.006, -.007);
  if (low) uv.y = 1. - (p.y - uEnd + .5) / 1.8;
  float shade = 0.;
  if (top) { m = texture2D(tAsk, uv, blur); shade = textureLod(tAsk, uv - dn, 4.2).g; }
  else if (low) { m = texture2D(tEnd, uv, blur); shade = textureLod(tEnd, uv - dn, 4.2).g; }
  else { // nobody is speaking: one straight thread, a stitch for every month
    float d = abs(p.x - X0) / (THICK * .5), f = fwidth(d) + .02 + gap / THICK; m.g = 1. - smoothstep(1. - f, 1. + f, d);
    m.b = sqrt(max(1. - d*d, 0.));
    float ply = fract(p.y / (THICK * .62) + (p.x - X0) / THICK * 1.4);
    m.b *= mix(1., .55 + .45 * smoothstep(0., .5, abs(ply - .5) * 2.), exp(-uRush * 60.));
    shade = exp(-pow((p.x - X0 - .006) / .014, 2.)) * .8;
  }
  if (!top) { // months are stitches; winters are painted on the road, stretched the way road lettering is
    float q = (fract(p.y / MONTH) - .5) * MONTH, w = .007 + uRush + gap * .5;
    float tick = (1. - smoothstep(w * .7, w * 1.3 + .001, abs(q))) * .007 / w;
    m.r = max(m.r, tick * step(abs(p.x - X0), .062) * step(p.y, uEnd - .45) * .8);
    for (int i = 0; i < 3; i++) {
      vec2 a = vec2((p.x + .27) / .68, (p.y - uYear - MONTH * 12. * float(i)) / .56), in01 = step(abs(a - vec2(.5, 0.)), vec2(.5));
      m.r = max(m.r, texture2D(tYears, vec2(a.x, 1. - (float(i) + clamp(a.y, -.45, .45) + .5) / 3.), blur).r * in01.x * in01.y * uMarks);
    }
  }
  vec3 g = mix(season(p.y), WARM, uWarm); g *= 1.05 - .35 * abs(p.x) * 2.; g *= 1. - .55 * shade * (1. - m.g);
  vec3 cord = mix(vec3(.42,.035,.030), vec3(1.25,.30,.20), m.b * m.b); // coral, darker where it turns away
  g = mix(g, cord, m.g * (low ? 1. : uPast)); return mix(g, vec3(1.02,.96,.86), m.r);
}

// What the glass reflects: a window with a cross in it, and, when someone gets up, the kitchen lamp.
float pane(vec2 q, vec2 b, float s){
  vec2 d = abs(q) - b, bars = smoothstep(vec2(.012), vec2(.012 + s), abs(q + vec2(0., .06)));
  return smoothstep(s, -s, max(d.x, d.y)) * bars.x * bars.y;
}
vec3 kitchen(vec3 r){
  vec3 c = vec3(.010,.013,.022) * (1. + r.y);
  if (r.y > .05) { vec2 q = vec2(r.x, r.z) / r.y; c += vec3(.30,.46,.95) * 1.5 * pane(q - uWindow.xy, vec2(.17,.24), .035); }
  if (r.z > .05) { vec2 q = r.xy / r.z - uLampAt; float d = length(q);
    vec2 curl = vec2(q.x * 7. + sin(q.y * 5. + uTime) * .5, q.y * 3. - uTime * 1.3);
    float steam = smoothstep(.35, .75, fbm(curl, 4)) * exp(-pow((q.x + .16) / .2, 2.));
    c += vec3(1.,.50,.17) * uLamp * (9. * smoothstep(.17, .13, d) + .55 * exp(-d * 2.2) + 2.2 * steam); }
  return c;
}

vec3 scene(vec2 uv, vec2 frag){
  Ray r = lensRay(uv, uPos, uAt, uRoll, uGlass.x, uGlass.y, uGlass.z);
  if (r.d.z > -.002) return kitchen(r.d);
  float k = -r.o.z / r.d.z; vec3 h = r.o + r.d * k; vec2 p = vec2(h.x, -h.y); float side = abs(p.x), cosv = -r.d.z;
  vec3 spill = season(p.y) * mix(1., .6, uWarm) + WARM * uWarm, c;
  if (side > .555) { // the table: dark wood, lit only by the phone and the lamp
    float grain = fbm(vec2(p.x * 26., p.y * 2.2), 4);
    c = vec3(.30,.17,.10) * (.35 + grain) * (spill * 1.6 * exp(-(side - .55) * 4.5) + vec3(.010,.011,.016) + vec3(.10,.045,.014) * uLamp);
  } else {
    float e = smoothstep(.5005, .4995, side), rim = smoothstep(.535, .537, side);
    c = screen(p, gapOf(k * dot(r.d, normalize(uAt - uPos)))) * e;
    if (uGrid > 0.) { // close enough to see that the light is made of dots
      vec2 g = p * uGrid; vec3 bar = .5 + .5 * cos((g.x - vec3(.17,.5,.83)) * 2. * PI);
      float gap = smoothstep(.02, .2, abs(fract(g.y) - .5) * 2. < .84 ? 1. : 0.);
      c *= mix(vec3(1.), bar * 1.75 * mix(.35, 1.06, gap), .5);
    }
    float smear = smoothstep(.45, .85, fbm(rot(.5) * p * vec2(3.2, 9.) + 4., 4)) , fres = .035 + .965 * pow(1. - cosv, 5.);
    vec3 n = normalize(vec3((fbm(p * 5., 2) - .5) * .012, (fbm(p * 5. + 9., 2) - .5) * .012, 1.)), rf = kitchen(reflect(r.d, n));
    c += rf * fres * (1. - .45 * smear) + (vec3(.10,.15,.30) * .05 + vec3(1.,.5,.2) * .05 * uLamp) * smear * (.3 + 2. * pow(1. - cosv, 2.));
    c = mix(c, vec3(.22,.21,.20) * (rf + spill * 1.2 + .02), rim);
    // dust: a few specks sit on top of the glass, a hair above the picture
    vec2 dq = (p + r.d.xy * .004) * 26., id = floor(dq), o = h22(id + floor(p.y) * 7.); float s = h21(id * 1.7 + 3.);
    if (s > .86) c += vec3(.55,.62,.75) * .16 * smoothstep(.05 * s, .0, length(fract(dq) - .15 - o * .7)) * (.6 + 2. * uLamp);
  }
  return mix(c, vec3(.006,.010,.022), 1. - exp(-max(k - 1.2, 0.) * uHaze));
}`;
