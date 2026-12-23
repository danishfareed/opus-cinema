// Five small pieces of physics, written as light. Everything returns linear-light colour; the camera does the rest.
const SPECTRUM = `
  // seven strands, violet to red: wavelength in nm and its colour
  const float WL[7] = float[7](405., 445., 480., 520., 570., 600., 660.);
  const vec3 CL[7] = vec3[7](vec3(.42,.10,1.), vec3(.05,.22,1.), vec3(.02,.55,1.), vec3(.08,1.,.28), vec3(1.,.82,.05), vec3(1.,.38,.03), vec3(1.,.06,.04));
  // Rayleigh: how strongly each strand is scattered compared with red
  float rayleigh(float nm){ return pow(660./nm, 4.); }
  float line(float d, float w){ return exp(-d*d/(w*w)) + .12*exp(-abs(d)/(w*5.)); }
`;

export const sky =
  SPECTRUM +
  `
  uniform float uSun, uDrift, uPitch, uDeep;
  vec3 sunDir(){ return normalize(vec3(.10, sin(uSun), -cos(uSun))); }
  vec3 sunLight(vec3 s){ return exp(-vec3(.18,.42,1.)*(.45/(max(s.y,0.)+.07))); }
  vec3 heavens(vec3 d, vec3 s){
    vec3 L = sunLight(s), c = skyColor(d, s, .7*(1.-uDeep));
    // high sun: the scattered blue the whole film is about
    vec3 blue = mix(vec3(.15,.42,.95), vec3(.012,.10,.55), pow(sat(d.y*1.7), .55)); c = mix(c, blue*.62 + L*vec3(1.,.95,.85)*hg(dot(d,s),.86)*.13, uDeep);
    float h = max(d.y, .0); vec2 q = d.xz / (h + .10);
    float n = fbm(q*vec2(.55,1.5) + vec2(uDrift, 3.), 6), m = smoothstep(.47,.80,n)*smoothstep(.015,.10,h)*smoothstep(.75,.25,h);
    float edge = smoothstep(.47,.62,n) - smoothstep(.62,.85,n);
    vec3 cloud = L*(.35 + 1.5*edge*pow(sat(dot(d,s)),3.)) + vec3(.04,.05,.09); cloud = mix(cloud, vec3(.80,.86,.95)*(.62+.5*edge), uDeep);
    return mix(c, cloud, m*.75);
  }
  vec3 scene(vec2 uv, vec2 frag){
    vec3 s = sunDir(); Ray r = lensRay(uv, vec3(0.,1.6,0.), vec3(0., 1.6 + uPitch, -4.), 0., 42., 8., 60.);
    if (r.d.y > 0.) return heavens(r.d, s) + sunDisc(r.d, s)*.5;
    float t = -r.o.y / r.d.y; vec3 p = r.o + r.d*t; float fade = exp(-t*.012);
    vec2 w = p.xz; float e = .02 + t*.004; vec2 g = vec2(0.);
    float a = 1.; vec2 k = vec2(.35,.9); for(int i=0;i<5;i++){ vec2 o = vec2(uTime*.35, uTime*.6)*float(i+1)*.4; float n0 = vnoise(w*k+o); g += a*vec2(vnoise((w+vec2(e,0.))*k+o)-n0, vnoise((w+vec2(0.,e))*k+o)-n0)/e; k *= 1.9; a *= .46; }
    vec3 n = normalize(vec3(-g.x*.10, 1., -g.y*.22)); n = normalize(mix(vec3(0.,1.,0.), n, .35 + .65*fade));
    vec3 q = reflect(r.d, n); q.y = abs(q.y) + .002; float F = .02 + .98*pow(1. - sat(dot(n, -r.d)), 5.);
    vec3 up = heavens(q, s) + min(sunDisc(q, s), vec3(9.))*1.2;
    return mix(vec3(.004,.014,.022)*(.3 + sunLight(s)), up, F);
  }`;

export const strands =
  SPECTRUM +
  `
  uniform float uOpen, uTravel, uLoss, uGain;
  vec3 scene(vec2 uv, vec2 frag){
    vec3 c = vec3(.0012,.0016,.0034);
    for(int i=0;i<7;i++){
      float f = float(i) - 3., nm = WL[i], x0 = f*.215*uOpen;
      // the drawn wavelength is proportional to the real one
      float k = 2.*PI / (nm/660.*.62), amp = .058*uOpen;
      float x = x0 + amp*sin(k*(uv.y + uTravel));
      float slope = amp*k*cos(k*(uv.y + uTravel)), d = (uv.x - x)/sqrt(1.+slope*slope);
      // Beer-Lambert: what is left of this colour after the air above this height
      float depth = (1.78 - uv.y)/3.56, left = exp(-uLoss*depth*rayleigh(nm)*.34);
      c += CL[i]*line(d, .0085)*left*uGain*(.75 + .25*sin(uv.y*3. + uTravel*2. + f));
      // the scattered light does not vanish: it leaves sideways
      float lost = uLoss*rayleigh(nm)*.34*left; float spray = fbm(vec2((uv.x-x)*5. + f*7., uv.y*6. - uTravel*1.5), 4);
      c += CL[i]*lost*.05*pow(spray,2.)*exp(-abs(uv.x-x)*3.2);
    }
    return c;
  }`;

export const scatter =
  SPECTRUM +
  `
  uniform float uClock, uBlue;
  float seg(vec2 p, vec2 a, vec2 b, float w){ vec2 q = b-a; float h = sat(dot(p-a,q)/max(dot(q,q),1e-6)); return line(length(p-a-q*h), w)*mix(.08, 1., h); }
  vec3 scene(vec2 uv, vec2 frag){
    vec3 c = mix(vec3(.0014,.0022,.005), vec3(.035,.16,.62)*(.55+.45*sat(uv.y*.4+.6)), uBlue);
    // air: a loose lattice of molecules, slightly alive
    vec2 g = uv*4.2, id = floor(g); vec2 o = h22(id+3.)*.7+.15; o += .06*vec2(sin(uClock*2.+id.x*3.), cos(uClock*1.7+id.y*5.)); float m = length(fract(g)-o);
    c += vec3(.10,.17,.32)*exp(-m*m*230.)*.55*(1.-uBlue*.6);
    for(int i=0;i<64;i++){
      float fi = float(i), r1 = h11(fi+1.7), r2 = h11(fi*2.3+9.1), r3 = h11(fi*3.1+4.4), r4 = h11(fi*5.7+2.2);
      bool blue = i % 2 == 0; float born = fi*.062 - 1.1, age = uClock - born; if(age < 0. || age > 2.6) continue;
      float speed = 2.35, x = mix(-.92,.92,r1); vec2 a = vec2(x, 1.95);
      // blue is 4.4 times as likely as red to be turned aside on the way down
      float chance = blue ? .88 : .20; bool hits = r2 < chance; float yHit = mix(1.15,-1.0,r3), tHit = (1.95-yHit)/speed;
      vec3 k = blue ? vec3(.04,.26,1.)*1.25 : vec3(1.,.09,.05)*1.15; float len = .30;
      if(!hits || age < tHit){ float y = 1.95 - speed*age; c += k*seg(uv, vec2(x, y+len), vec2(x, y), .0105); }
      else { float s = (age-tHit)*speed, an = r4*2.*PI; vec2 h = vec2(x,yHit), dir = vec2(cos(an), sin(an)); float fade = exp(-s*.75);
        c += k*seg(uv, h + dir*max(s-len,0.), h + dir*s, .0105)*fade; float ring = length(uv-h) - s*.16; c += k*exp(-ring*ring*9000.)*exp(-s*5.)*.6; c += k*exp(-dot(uv-h,uv-h)*900.)*exp(-s*4.)*2.; }
    }
    return c;
  }`;

export const planet =
  SPECTRUM +
  `
  uniform float uTurn, uZoom;  // quarter turns from noon to sunset; frame units per atmosphere thickness
  const float RH = 758.;       // Earth's radius measured in thicknesses of its air (6371 km / 8.4 km)
  vec3 scene(vec2 uv, vec2 frag){
    vec2 you = vec2(-.36, -.80); float a = uTurn*PI*.5;
    vec2 down = vec2(-sin(a), -cos(a)); vec2 p = (uv - you)/uZoom;   // in air-thicknesses, you at the origin
    vec2 q = p - down*RH; float h = length(q) - RH;                   // height above the ground
    float px = 1./uZoom; vec3 c = vec3(.0012,.0016,.0036);
    vec2 cell = floor(uv*38.); float st = h21(cell); if(st>.982 && h>1.) c += vec3(.5,.6,.9)*exp(-dot(fract(uv*38.)-.5,fract(uv*38.)-.5)*60.)*(st-.982)*22.;
    if(h > 0.) c += vec3(.05,.19,.62)*exp(-h*1.15)*.75 + vec3(.10,.34,.9)*exp(-h*4.)*.35;
    // the ray: straight down from the sun to you. Its colour is computed from the air it has crossed so far
    float along = p.y, z = cos(a);
    if(along > 0.){
      vec2 top = vec2(0., along); float od = 0.; float far = (sqrt(z*z*RH*RH + 2.*RH + 1.) - RH*z)*2.2;
      for(int i=0;i<18;i++){ float s = mix(along, max(far,along+.01), (float(i)+.5)/18.); float hh = length(vec2(0.,s) - down*RH) - RH; od += exp(-max(hh,0.)*1.0)*(max(far,along+.01)-along)/18.; }
      vec3 left = exp(-vec3(.022,.058,.205)*od*.95); float d = abs(p.x)*uZoom;
      c += left*(line(d, .012)*1.9 + .04*exp(-d*9.)*smoothstep(0., .5, along*uZoom))*smoothstep(0., .02, along*uZoom);
    }
    if(h < 0.){ float lit = exp(h*uZoom*2.2); vec2 land = rot(-a)*(p*uZoom); float relief = fbm(land*3.5 + 20., 5); c = vec3(.007,.012,.020) + vec3(.03,.075,.11)*lit*(.35+relief); float rim = exp(-abs(h)*uZoom*120.); c += vec3(.12,.30,.55)*rim*.6; }
    float y = length(uv-you); c += vec3(1.,.96,.9)*(1.-smoothstep(.017,.021,y))*2.2 + vec3(1.,.9,.8)*exp(-abs(y-.052)*260.)*.8;
    return c;
  }`;
