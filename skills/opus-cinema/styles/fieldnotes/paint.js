// Watercolour on real paper. Each sheet is painted once on the graphics card, then only its wetness changes with time.
import { THREE, canvasTexture } from 'opus/props.js';
import { NOISE } from 'opus/glsl.js';
import { bump, maps } from 'opus/materials.js';
import { paper } from 'opus/craft.js';
import { clamp } from 'opus';

export const MONTHS = ['Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May'];
export const SHEET = { w: 2.1, h: 2.4, pitch: 2.62 }; // the route is one long painting cut into sheets
const HAND = '"La Belle Aurore"';

// rgb: how much light the dried paint lets through (paint is a filter, white paper is the lamp).
// a: when the water reaches this spot, 0 first, 1 last. Ink lines go to a second texture.
const PAINT = /* glsl */ `
  varying vec2 vUv; uniform float uPage, uInk; uniform vec3 uSheet; uniform sampler2D uWord;
  ${NOISE}
  vec3 T = vec3(1.); float A = 1., I = 0., M = 1.;          // M: distance inside the masked border
  const vec3 PRUSSIAN = vec3(.10,.34,.50), INDIGO = vec3(.09,.14,.28), SAP = vec3(.33,.46,.13), PINE = vec3(.10,.27,.17),
             SIENNA = vec3(.84,.56,.22), BURNT = vec3(.64,.27,.12), PAYNE = vec3(.24,.30,.38), TILE = vec3(.72,.30,.17);
  float n5(vec2 p){ return fbm(p, 5) - .48; }
  /** s: distance inside the shape. Pigment is carried to the rim as water dries, so rims are dark. */
  void wash(vec2 p, float s, vec3 pigment, float load, float when){
    s = min(s, M) + .05*n5(p*5.) + .012*n5(p*28.); if (s <= 0.) return;
    float pool = .55 + 1.1*fbm(p*2.3 + load*9., 4), rim = .75*exp(-s/.011) + .22*exp(-s/.06);
    float back = smoothstep(.035, .0, abs(n5(p*1.7 + 4.) - .06)) * .28;               // a backrun: where wet met drying
    T *= pow(pigment, vec3(load*(pool*.62 + rim*.7 + back)));
    A = min(A, clamp(when + .30*(1. - sat(s*2.4)) + .5*fbm(p*3.1, 4), 0., 1.));
  }
  void line(vec2 p, float d, float w){ if (M < -.01) return; w *= .55 + .9*fbm(p*4., 3);
    I = max(I, smoothstep(w, w*.35, abs(d)) * smoothstep(.24, .34, fbm(p*3. + 9., 3))); }
  float ridge(vec2 p){ return p.y*1.0 + .55*n5(p*vec2(.9, .5)) + .14*sin(p.x*2.6 + p.y); }

  void fields(vec2 p){
    vec2 q = rot(.42)*p + .12*vec2(n5(p*1.3), n5(p*1.3 + 5.)); q /= vec2(.62, .44); q.x += .5*mod(floor(q.y), 2.);
      vec2 c = floor(q), f = fract(q); float r = h21(c);
    float s = min(min(f.x, 1. - f.x)*.62, min(f.y, 1. - f.y)*.44) - .018;
    if (r < .88) wash(p + c, s, r < .3 ? SIENNA : r < .62 ? SAP : r < .8 ? mix(SAP, PINE, .5) : BURNT,
      .45 + .6*h21(c + 3.), .25*h21(c + 7.));
    line(p, s + .012, .009); if (h21(c + 5.) > .55) line(p, fract(f.x*9.) - .5 + .1*n5(p*9.), .05*step(0., s - .02));
  }
  void coast(vec2 p, float side){                                                      // land on one side, sea on the other
    float s = side*p.x + .55*n5(p*vec2(.8)) + .16*n5(p*4.) - .08;
    wash(p, -s - .05, PRUSSIAN, .95, 0.); wash(p, -s - .34, INDIGO, .55, .2); wash(p, s, SIENNA, .75, .15);
      wash(p + 3., s - .28, side > 0. ? SAP : PINE, .8, .3);
    line(p, s, .012); line(p, s + .055, .006); line(p, s + .1, .004);
  }
  void dunes(vec2 p){
    wash(p, 1., SIENNA, .8, 0.); float r = ridge(p)*3.1, k = fract(r); wash(p, (.34 - k)*.30, BURNT, .7, .25);
    line(p, (k > .5 ? k - 1. : k)*.3, .011); line(p, (k - .55)*.3, .004);
  }
  float river(vec2 p){ return abs(p.x + .55*sin(p.y*1.15) + .5*n5(p*.8)) - .10 - .07*sin(p.y*.9 + 2.); }
  void forest(vec2 p, float lush){
    float r = river(p); wash(p, r - .02, mix(SAP, SIENNA, .5 - .5*lush), .9, .1);
      wash(p, r - .06 + .5*n5(p*1.6), PINE, 1.0*lush + .15, .25); wash(p, -r - .015, PRUSSIAN, .28, .4);
    float crown = (.016 + .034*fbm(p*2. + 3., 3)) - voronoi(p*11.)/11.;
      if (r > .07) { wash(p + 9., crown, PINE, .75, .4); line(p, crown + .004, .005); }
    line(p, r, .010);
  }
  void storm(vec2 p){
    wash(p, 1., PAYNE, .55, 0.); float c = n5(p*1.1 + 3.)*1.6 + .2; wash(p, c, PAYNE, 1.2, .1);
      wash(p, c - .16, INDIGO, 1.3, .3);
    vec2 q = rot(-.3)*p*vec2(16., 1.6); float h = h21(floor(q));
      if (h > .5) line(p, (fract(q.x) - .5)/16., .006*step(.15, fract(q.y))*step(fract(q.y), .8));
  }
  // salt dropped in a wet wash leaves stars
  void night(vec2 p){
    float salt = voronoi(p*5.5); wash(p, 1., PRUSSIAN, .9, 0.); wash(p, 1., INDIGO, 1.5*smoothstep(.02, .3, salt), .1);
    float w = abs(fract(p.y*2.4 + .5*n5(p*1.4)) - .5)/2.4; line(p, w, .005);
  }
  void roofs(vec2 p){
    vec2 q = rot(-.2)*p; float row = floor(q.y/.23), x = q.x/.17 + .5*mod(row, 2.), k = fract(x), y = fract(q.y/.23);
      vec2 c = vec2(floor(x), row);
    float s = min(min(k, 1. - k)*.17, y*.23 - .23*.35*(4.*(k - .5)*(k - .5))) - .006;
      wash(p + c, s, h21(c) > .3 ? TILE : BURNT, .9 + .8*h21(c + 2.), .35*h21(c + 8.)); line(p, s, .012);
  }
  void main(){
    vec2 q = (vUv - .5)*uSheet.xy, p = vec2(q.x, q.y + uPage*uSheet.z);
    // a corner stays dry for the name
    M = min(min(q.x + .95, .95 - q.x), min(q.y + 1.09, 1.09 - q.y)); vec2 v = q + vec2(.10, .70);
      M = min(M, length(max(v, 0.)) + min(max(v.x, v.y), 0.)) + .03*n5(p*3.);
    int i = int(uPage + .5);
    if (i == 0) fields(p); else if (i == 1) coast(p, 1.); else if (i == 2) dunes(p); else if (i == 3) forest(p, .35);
      else if (i == 4) forest(p, .8);
    else if (i == 5) forest(p, 1.); else if (i == 6) storm(p); else if (i == 7) coast(p, -1.);
      else if (i == 8) night(p); else roofs(p);
    I = max(I, texture2D(uWord, vUv).r);
    gl_FragColor = uInk > .5 ? vec4(vec3(I), 1.) : vec4(T, A);
  }`;

/** Handwriting that is written, not faded in: a slanted edge follows the pen through each letter. */
export function write(x, text, px, py, size, k = 1, { ink = '#fff', slant = 0.32 } = {}) {
  x.font = `${size}px ${HAND}`;
  x.textBaseline = 'alphabetic';
  x.fillStyle = x.strokeStyle = ink;
  x.lineWidth = size * 0.012;
  x.lineJoin = 'round';
  const w = x.measureText(text).width;
  const e = px - size * 0.2 + (w + size * 0.6) * clamp(k);
  x.save();
  x.beginPath();
  x.moveTo(px - size, py + size);
  x.lineTo(px - size, py - size * 1.2);
  x.lineTo(e + size * 1.2 * slant, py - size * 1.2);
  x.lineTo(e - size * slant, py + size);
  x.closePath();
  x.clip();
  x.fillText(text, px, py);
  x.strokeText(text, px, py);
  x.restore();
  return w;
}
/** White writing on black: a mask that says where ink goes. */
export const inkMask = (w, h, paint) =>
  canvasTexture(w, h, (x) => {
    x.fillStyle = '#000';
    x.fillRect(0, 0, w, h);
    paint?.(x, w, h);
  });

const FULL = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
/** Paint every sheet of the route. Returns [{ paint, ink }]. */
export function paintRoute(renderer) {
  const u = {
    uPage: { value: 0 },
    uInk: { value: 0 },
    uSheet: { value: new THREE.Vector3(SHEET.w, SHEET.h, SHEET.pitch) },
    uWord: { value: null },
  };
  const scene = new THREE.Scene();
  const cam = new THREE.Camera();
  scene.add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        vertexShader: FULL,
        fragmentShader: PAINT,
        uniforms: u,
        blending: THREE.NoBlending,
        depthTest: false,
      }),
    ),
  );
  return MONTHS.map((name, i) => {
    u.uWord.value = inkMask(1024, 1170, (x, w, h) => write(x, name, w * 0.085, h * 0.915, 230));
    u.uPage.value = i;
    const [paint, ink] = [0, 1].map((k) => {
      const t = new THREE.WebGLRenderTarget(1024, 1170, {
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        anisotropy: 8,
        depthBuffer: false,
      });
      u.uInk.value = k;
      renderer.setRenderTarget(t);
      renderer.render(scene, cam);
      return t.texture;
    });
    u.uWord.value.dispose();
    return { paint, ink };
  });
}

/** The far ground: one thin sky-blue wash with the clouds left as bare paper. */
export function paintAir(renderer) {
  const t = new THREE.WebGLRenderTarget(1536, 1536, {
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    depthBuffer: false,
  });
  const scene = new THREE.Scene();
  const fragmentShader = `varying vec2 vUv; ${NOISE} void main(){ vec2 p = vUv*vec2(5., 7.);
    float c = fbm(p*.8 + 1.4*fbm(p*.6, 4), 6), s = .60 - c, on = smoothstep(-.012, .012, s);
    float load = on*(.55 + .9*fbm(p*1.3 + 5., 5) + .5*exp(-max(s, 0.)/.018));
      gl_FragColor = vec4(mix(vec3(.90,.89,.85), vec3(1.), on)*pow(vec3(.22,.45,.60), vec3(load*.95))*.96, 1.); }`;
  scene.add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader, depthTest: false }),
    ),
  );
  renderer.setRenderTarget(t);
  renderer.render(scene, new THREE.Camera());
  return t.texture;
}

let tooth, stock;
/** Paper that can be painted. Animate material.userData.wet (0..1, the water spreading) and .dry (0..1). */
export function sheet({ paint = null, ink = null, repeat = [4, 4.6], relief = 0.3 } = {}) {
  stock ??= canvasTexture(1024, 1170, (x, w, h) =>
    x.drawImage(paper(w, h, { color: [250, 247, 240], tooth: 7, fibres: 900, seed: 4 }), 0, 0),
  );
  tooth ??= bump((u, v) => 0.7 * maps.grain(3)(u, v) + 0.3 * maps.grain(8)(v, u), { strength: 1 });
  const normalMap = tooth.clone();
  normalMap.repeat.set(...repeat);
  normalMap.needsUpdate = true;
  const m = new THREE.MeshPhysicalMaterial({
    map: stock,
    roughness: 0.94,
    specularIntensity: 0.12,
    normalMap,
    normalScale: new THREE.Vector2(relief, relief),
    side: THREE.DoubleSide,
  });
  const u = (m.userData = {
    wet: { value: 0 },
    dry: { value: 1 },
    paint: { value: paint },
    ink: { value: ink },
    painted: { value: paint ? 1 : 0 },
  });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uWet: u.wet, uDry: u.dry, uPaint: u.paint, uInkMap: u.ink, uPainted: u.painted });
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <map_pars_fragment>',
        `#include <map_pars_fragment>
      uniform float uWet, uDry, uPainted; uniform sampler2D uPaint, uInkMap; float ocWet = 0.;`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `#include <map_fragment>
      { vec4 wc = uPainted > .5 ? texture2D(uPaint, vMapUv) : vec4(1.);
      float age = uWet*1.3 - wc.a, on = uPainted*smoothstep(0., .035, age), front = exp(-max(age, 0.)*16.)*(1. - uDry);
        ocWet = on*(1. - uDry);
        diffuseColor.rgb *= mix(vec3(1.), pow(max(wc.rgb, vec3(.003)), vec3(1. + .3*ocWet + .7*front)), on);
        diffuseColor.rgb *= mix(vec3(1.), vec3(.012, .013, .020), texture2D(uInkMap, vMapUv).r); }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .2, ocWet*.8);',
      );
  };
  return m;
}
