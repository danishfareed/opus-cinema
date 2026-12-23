// Shader building blocks for GLSL worlds. All of it is original or standard published maths.
export const NOISE = /* glsl */ `
#ifndef PI
#define PI 3.14159265359
#endif
#define sat(x) clamp(x, 0., 1.)
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float vnoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h31(i), h31(i+vec3(1,0,0)), f.x), mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y), mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x), mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec2 p, int o){ float s = 0., a = .5; for(int i=0;i<8;i++){ if(i>=o) break; s += a*vnoise(p); p = mat2(1.6,1.2,-1.2,1.6)*p + 7.1; a *= .5; } return s; }
float fbm(vec3 p, int o){ float s = 0., a = .5; for(int i=0;i<8;i++){ if(i>=o) break; s += a*vnoise(p); p = mat3(0.,1.6,1.2,-1.6,.72,-.96,-1.2,-.96,1.28)*p + 3.7; a *= .5; } return s; }
float voronoi(vec2 p){ vec2 i = floor(p), f = fract(p); float d = 8.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g = vec2(x,y), o = h22(i+g); d = min(d, length(g+o-f)); } return d; }
float sdBox(vec3 p, vec3 b, float r){ vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
float sdCyl(vec3 p, float r, float h){ vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h); return min(max(d.x, d.y), 0.) + length(max(d, 0.)); }
float smin(float a, float b, float k){ float h = max(k - abs(a-b), 0.)/k; return min(a, b) - h*h*k*.25; }
vec3 kelvin(float K){ float t = K/100.; vec3 c = vec3(t<=66.?1.:1.2929*pow(t-60.,-.1332), t<=66.?.39008*log(t)-.63184:1.12989*pow(t-60.,-.0755), t>=66.?1.:.54321*log(max(t-10.,1.))-1.19625); return pow(sat(c.x)>0.?clamp(c,0.,1.):c, vec3(2.2)); }
float hg(float c, float g){ return (1.-g*g) / (4.*PI*pow(1.+g*g-2.*g*c, 1.5)); }
`;
export const CAMERA = /* glsl */ `
struct Ray { vec3 o; vec3 d; };
// Lens in mm on the same 36 mm frame as the 3D camera; stop and focus give real depth of field through uLens.
Ray lensRay(vec2 uv, vec3 from, vec3 at, float roll, float mm, float stop, float focus){
  vec3 f = normalize(at - from), r = normalize(cross(f, abs(f.y) > .9999 ? vec3(0.,0.,sign(f.y)) : vec3(0.,1.,0.))), u = cross(r, f); mat2 m = rot(roll); vec3 r2 = r*m[0][0] + u*m[1][0], u2 = r*m[0][1] + u*m[1][1];
  float longSide = max(uRes.x, uRes.y) / min(uRes.x, uRes.y); vec3 d = normalize(f*mm/18.*longSide + uv.x*r2 + uv.y*u2);
  // every pixel turns the lens pattern its own way, so a blurred highlight becomes smooth grain instead of separate copies
  vec2 L = rot(2.*PI*fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uSpin))*uLens;
  float a = mm / 1000. / stop * .5; vec3 o = from + (r2*L.x + u2*L.y)*a; vec3 p = from + d*(focus / dot(d, f)); return Ray(o, normalize(p - o));
}
// The focus to give lensRay so that point p is sharp: distance along the lens axis, not straight to the point.
float focusOn(vec3 from, vec3 at, vec3 p){ return dot(p - from, normalize(at - from)); }
// Clear-sky colour for a view ray and sun direction. Physically motivated, tuned by eye; linear light.
vec3 skyColor(vec3 d, vec3 sun, float haze){
  float mu = dot(d, sun), h = max(d.y, 0.), sh = sat(sun.y*2.+.12); float air = 1. / (h + .12*exp(-h*6.) + .025);
  vec3 ray = vec3(.18,.42,1.), ext = exp(-ray*(.09*air)), sunExt = exp(-ray*(.45/(max(sun.y,0.)+.07)));
  vec3 c = (1.-ext)*(.75+.75*mu*mu)*mix(sunExt*1.6, vec3(1.), .25+.6*sh)*(.12+sh);
  c += sunExt*vec3(1.,.72,.42)*(hg(mu, .76)*.55*(1.+haze) + hg(mu,.35)*.35*haze)*(.2+sh)*2.; return c;
}
vec3 sunDisc(vec3 d, vec3 sun){ float m = dot(d, sun); return exp(-vec3(.18,.42,1.)*(.45/(max(sun.y,0.)+.07)))*(smoothstep(.99996,.99999,m)*400. + pow(sat(m), 1800.)*8.); }
`;
