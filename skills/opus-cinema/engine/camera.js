// A film camera, not a game camera. One frame is the average of many samples taken across the open shutter,
// the lens aperture, the pixel and the lights. That average is what gives real motion blur, real depth of field,
// clean edges and soft shadows, all at once and in linear light. Then the image goes through the "lab":
// halation, bloom, lens character and a filmic tone curve.
import * as THREE from 'three';
import { hooks, clamp, lerp } from './film.js';
import { halton, shuffled, setups, dir } from './light.js';
import { NOISE, CAMERA } from './glsl.js';
import { kelvin as kelvinRGB } from './motion.js';

// Diffuse sky light comes from sampled, shadowed lights instead of the unshadowed environment lookup,
// and those lights must not add a second highlight on top of the reflected softbox.
const C = THREE.ShaderChunk;
C.envmap_physical_pars_fragment = swap(
  C.envmap_physical_pars_fragment,
  'return PI * envMapColor.rgb * envMapIntensity;',
  'return vec3( 0.0 );',
);
C.lights_fragment_begin = swap(
  swap(
    C.lights_fragment_begin,
    'DirectionalLight directionalLight;',
    'DirectionalLight directionalLight; vec3 ocSpec = reflectedLight.directSpecular;',
  ),
  /(directionalLightShadow = directionalLightShadows[\s\S]*?#pragma unroll_loop_end)/,
  '$1\n\treflectedLight.directSpecular = ocSpec;\n#ifdef USE_CLEARCOAT\n\tclearcoatSpecularDirect = vec3( 0.0 );\n#endif\n',
);
// Lamps inside a set are sampled as moving points. On glossy surfaces each point would show as its own dot,
// so highlights from lamps get a minimum width.
C.lights_physical_pars_fragment = [
  [
    /(void RE_Direct_Physical\([^{]*\{)/,
    '$1\n\tPhysicalMaterial ocSoft = material; ocSoft.roughness = max( ocSoft.roughness, 0.36 );\n#ifdef USE_CLEARCOAT\n\tocSoft.clearcoatRoughness = max( ocSoft.clearcoatRoughness, 0.36 );\n#endif\n',
  ],
  [
    /BRDF_GGX_Clearcoat\( directLight\.direction, geometryViewDir, geometryClearcoatNormal, material \)/,
    'BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, ocSoft )',
  ],
  [
    /BRDF_GGX\( directLight\.direction, geometryViewDir, geometryNormal, material \)/,
    'BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, ocSoft )',
  ],
].reduce((src, [a, b]) => swap(src, a, b), C.lights_physical_pars_fragment);
function swap(src, a, b) {
  const out = src.replace(a, b);
  if (out === src) throw new Error('three.js shader layout changed; use the pinned version (oc setup)');
  return out;
}

const V = (a) => new THREE.Vector3(...a);
/** Shadow numbers for a lamp D away from a set of radius R. */
const distant = (l, D, R) => {
  const n = D * 0.55;
  l.shadow.camera.near = n;
  l.shadow.camera.far = D + R * 6;
  l.shadow.bias = (-0.0012 * R * n) / (D * D);
  l.shadow.normalBias = 0.0011 * R;
  l.shadow.camera.updateProjectionMatrix();
};
const QUAD = new THREE.PlaneGeometry(2, 2),
  FLAT = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

export const LAB = {
  ev: 0,
  tone: 'agx',
  contrast: 1,
  saturation: 1,
  bloom: 0.05,
  halation: 0.12,
  vignette: 0.25,
  fringe: 0.0012,
  distort: 0,
  flare: 0,
  weave: 0,
};

/** Create the camera body for the film. One per film; make a set() for each scene. */
export async function cinema({
  film = document.querySelector('#film'),
  width,
  height,
  samples = 24,
  shutter = window.film?.shutter ?? 180,
  fps = window.film?.fps ?? 30,
  scale = window.__OC_RENDER__?.scale ?? 1,
  lab = {},
} = {}) {
  const root = film ?? document.body.appendChild(Object.assign(document.createElement('main'), { id: 'film' }));
  const canvas = document.createElement('canvas');
  canvas.className = 'stage';
  root.prepend(canvas);
  const q = window.__OC_RENDER__ ?? {};
  // Drafts take a share of the samples, but never so few that a softbox stops being soft. The browser preview takes a handful.
  const live = !window.__OC_RENDER__ && !window.__OC_FULL__;
  const takes = (n, least, preview) =>
    live ? Math.min(n, preview) : Math.max(Math.min(n, least), Math.round(n * (q.samples || 1)));
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: true,
    premultipliedAlpha: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.debug.checkShaderErrors = true;
  renderer.autoClear = false;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  canvas.addEventListener('webglcontextlost', () => {
    window.__ocLost = true;
  });
  const { lost, dark, finished } = makeWatch(renderer);
  const W = Math.round(width * scale),
    H = Math.round(height * scale);
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);

  const rt = (w, h, type = THREE.HalfFloatType, depth = false) =>
    new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), {
      type,
      depthBuffer: depth,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });
  const shot = rt(W, H, THREE.HalfFloatType, true),
    sum = rt(W, H, THREE.FloatType);
  const pass = (fragmentShader, uniforms, extra = {}) => {
    const m = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader,
      uniforms,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      ...extra,
    });
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(QUAD, m));
    return (target, set = {}) => {
      for (const k in set) uniforms[k].value = set[k];
      renderer.setRenderTarget(target);
      renderer.render(s, FLAT);
    };
  };
  const add = pass(
    'varying vec2 vUv; uniform sampler2D t; uniform float w; void main(){ vec3 c = texture2D(t, vUv).rgb; c = any(isnan(c)) || any(isinf(c)) ? vec3(0.) : min(c, vec3(200.)); gl_FragColor = vec4(c * w, w); }',
    { t: { value: null }, w: { value: 1 } },
    {
      transparent: true,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneFactor,
    },
  );
  const levels = [...Array(6)].map((_, i) => ({
    d: rt(W >> (i + 1), H >> (i + 1)),
    u: rt(W >> (i + 1), H >> (i + 1)),
  }));
  const down = pass(
    `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.);
    c += texture2D(t, vUv).rgb * .125; for(int i=0;i<4;i++){ vec2 o = vec2(i%2==0?-1.:1., i<2?-1.:1.); c += texture2D(t, vUv + o*px).rgb * .125; c += texture2D(t, vUv + o*px*2.).rgb * .03125; }
    c += (texture2D(t, vUv+vec2(2,0)*px).rgb + texture2D(t, vUv-vec2(2,0)*px).rgb + texture2D(t, vUv+vec2(0,2)*px).rgb + texture2D(t, vUv-vec2(0,2)*px).rgb) * .0625; gl_FragColor = vec4(c, 1.); }`,
    { t: { value: null }, px: { value: new THREE.Vector2() } },
  );
  const up = pass(
    `varying vec2 vUv; uniform sampler2D t, b; uniform vec2 px; uniform float k; void main(){ vec3 c = vec3(0.); for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) c += texture2D(t, vUv + vec2(x,y)*px).rgb * (x==0?2.:1.) * (y==0?2.:1.) / 16.; gl_FragColor = vec4(mix(texture2D(b, vUv).rgb, c, k), 1.); }`,
    { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 0.6 } },
  );
  const TONES = {
    agx: 'AgXToneMapping',
    aces: 'ACESFilmicToneMapping',
    neutral: 'NeutralToneMapping',
    soft: 'CineonToneMapping',
    none: 'LinearToneMapping',
  };
  const labs = {};
  const develop = (o, opacity) => {
    const L = { ...LAB, ...lab, ...o };
    labs[L.tone] ??= pass(
      `varying vec2 vUv; uniform sampler2D t, glow; uniform vec2 res; uniform float ev, contrast, sat, bloom, halation, vignette, fringe, distort, opacity, seed;
      ${C.tonemapping_pars_fragment}
      vec2 lens(vec2 p, float k){ vec2 d = (p - .5) * vec2(res.x/res.y, 1.); float r2 = dot(d, d) * 2.; return .5 + (p - .5) * (1. + k * r2) / (1. + max(k, 0.) * .5); }
      float tri(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031 + seed); q += dot(q, q.yzx + 33.33); float a = fract((q.x+q.y)*q.z), b = fract((q.y+q.z)*q.x); return a + b - 1.; }
      void main(){
        vec2 u = lens(vUv, distort); vec2 c = u - .5; vec3 s;
        s.r = texture2D(t, .5 + c*(1.+fringe)).r; s.g = texture2D(t, u).g; s.b = texture2D(t, .5 + c*(1.-fringe)).b;
        vec3 g = texture2D(glow, u).rgb; s = mix(s, g, bloom);
        s += max(g - .55, 0.) * vec3(1., .22, .05) * halation;                       // light that bounced off the film base
        vec2 v = (vUv - .5) * vec2(res.x/res.y, 1.) / length(vec2(res.x/res.y, 1.)) * 2.; float f = 1. / (1. + dot(v, v) * .6); s *= mix(1., f*f, vignette);
        s *= exp2(ev); float l = dot(s, vec3(.2126,.7152,.0722)); s = max(mix(vec3(l), s, sat), 0.); s = .18 * pow(s / .18 + 1e-6, vec3(contrast));
        s = ${TONES[L.tone] ?? TONES.agx}(s);
        s = mix(s * 12.92, 1.055 * pow(max(s, 0.), vec3(1./2.4)) - .055, step(.0031308, s)); s += tri(gl_FragCoord.xy) / 255.;
        gl_FragColor = vec4(clamp(s, 0., 1.) * opacity, opacity); }`,
      {
        t: { value: null },
        glow: { value: null },
        res: { value: new THREE.Vector2(W, H) },
        ev: { value: 0 },
        contrast: { value: 1 },
        sat: { value: 1 },
        bloom: { value: 0 },
        halation: { value: 0 },
        vignette: { value: 0 },
        fringe: { value: 0 },
        distort: { value: 0 },
        opacity: { value: 1 },
        seed: { value: 0 },
        toneMappingExposure: { value: 1 },
      },
      {
        transparent: true,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.OneFactor,
        blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      },
    );
    let src = sum;
    for (const l of levels) {
      down(l.d, { t: src.texture, px: new THREE.Vector2(1 / src.width, 1 / src.height) });
      src = l.d;
    }
    for (let i = levels.length - 2; i >= 0; i--) {
      const from = i === levels.length - 2 ? levels[i + 1].d : levels[i + 1].u;
      up(levels[i].u, {
        t: from.texture,
        b: levels[i].d.texture,
        px: new THREE.Vector2(1 / from.width, 1 / from.height),
        k: 0.62,
      });
    }
    renderer.toneMappingExposure = 1;
    labs[L.tone](null, {
      t: sum.texture,
      glow: levels[0].u.texture,
      ev: L.ev,
      contrast: L.contrast,
      sat: L.saturation,
      bloom: L.bloom,
      halation: L.halation,
      vignette: L.vignette,
      fringe: L.fringe,
      distort: L.distort,
      opacity,
      seed,
    });
    lost();
  };

  let used = false,
    seed = 0;
  hooks.push({
    begin: (T) => {
      used = false;
      seed = (T * 7.31) % 1;
    },
    end: async () => {
      canvas.style.display = used ? '' : 'none';
      if (used && window.__OC_RENDER__) await finished();
    },
  });
  const open = () => {
    if (!used) {
      renderer.setRenderTarget(null);
      renderer.setClearColor(0, 0);
      renderer.clear();
    }
    used = true;
    renderer.setRenderTarget(sum);
    renderer.setClearColor(0, 0);
    renderer.clear();
  };
  const exposure = (i, n) => (((i + 0.5) / n) * (shutter / 360)) / fps;
  const pmrem = new THREE.PMREMGenerator(renderer);

  const body = { canvas, renderer, width: W, height: H, samples, THREE };

  /** A set: a scene with its own light plot and camera. shoot() films it. */
  body.set = ({
    env = setups.beauty(),
    background = '#0b0b0d',
    reach = 3,
    center = [0, 0, 0],
    shadow = 1536,
    bias = 0.0006,
    lab: setLab = {},
    samples: n = samples,
  } = {}) => {
    const scene = new THREE.Scene(),
      cam = new THREE.PerspectiveCamera(30, W / H, 0.01, 500);
    cam.filmGauge = 36;
    const eq = new THREE.DataTexture(env.data, env.width, env.height, THREE.RGBAFormat, THREE.FloatType);
    eq.mapping = THREE.EquirectangularReflectionMapping;
    eq.minFilter = eq.magFilter = THREE.LinearFilter;
    eq.generateMipmaps = false;
    eq.needsUpdate = true;
    scene.environment = pmrem.fromEquirectangular(eq).texture;
    scene.background = background == null ? null : background.isTexture ? background : new THREE.Color(background);
    const sky = new THREE.DirectionalLight('#fff', 1);
    sky.castShadow = true;
    sky.shadow.mapSize.set(shadow, shadow);
    sky.shadow.bias = -bias * reach;
    sky.shadow.normalBias = 0.004 * reach;
    sky.shadow.radius = 1.5;
    Object.assign(sky.shadow.camera, {
      left: -reach,
      right: reach,
      top: reach,
      bottom: -reach,
      near: 0.01,
      far: reach * 6,
    });
    sky.shadow.camera.updateProjectionMatrix();
    scene.add(sky, sky.target);
    sky.target.position.set(...center);
    const area = []; // practicals inside the set: point or spot lights with a physical radius
    const REST = () => ({
        pos: [0, 0, 5],
        look: [0, 0, 0],
        roll: 0,
        lens: 50,
        stop: 4,
        focus: null,
        blades: 0,
        squeeze: 1,
        shift: [0, 0],
        shake: null,
      }),
      pose = REST(); // every shot starts from here, so none inherits another's roll or shake
    const aim = () => {
      const p = V(pose.pos),
        l = V(pose.look);
      cam.position.copy(p);
      cam.up.set(0, 1, 0);
      if (Math.abs(l.clone().sub(p).normalize().y) > 0.999) cam.up.set(0, 0, -1);
      cam.lookAt(l);
      if (pose.shake) {
        cam.rotateY((-pose.shake.x * Math.PI) / 180);
        cam.rotateX((pose.shake.y * Math.PI) / 180);
      }
      cam.rotateZ((-(pose.roll + (pose.shake?.roll ?? 0)) * Math.PI) / 180);
      cam.setFocalLength(pose.lens);
      cam.updateMatrixWorld();
      const f = pose.focus ?? pose.look; // focus: a distance in metres, or a point to hold sharp
      return Array.isArray(f) ? Math.max(0.02, V(f).sub(p).dot(cam.getWorldDirection(new THREE.Vector3()))) : f;
    };
    const lens = (i, N, focus) => {
      // shift the eye across the aperture while the focus plane stays put
      const r0 = Math.sqrt((i + 0.5) / N);
      let a = i * 2.399963229728653,
        r = r0;
      if (pose.blades) {
        const seg = (2 * Math.PI) / pose.blades,
          m = (((a % seg) + seg) % seg) - seg / 2;
        r *= Math.cos(seg / 2) / Math.cos(m);
      }
      const R = pose.lens / 1000 / pose.stop / 2,
        dx = (Math.cos(a) * r * R) / pose.squeeze,
        dy = Math.sin(a) * r * R;
      cam.translateX(dx);
      cam.translateY(dy);
      cam.updateMatrixWorld();
      const nr = cam.near,
        h = Math.tan((cam.fov * Math.PI) / 360) * nr,
        w = h * cam.aspect;
      const jx = (((halton(i, 5) - 0.5) * 2) / W + pose.shift[0]) * w,
        jy = (((halton(i, 7) - 0.5) * 2) / H + pose.shift[1]) * h,
        sx = (-dx * nr) / focus + jx,
        sy = (-dy * nr) / focus + jy;
      cam.projectionMatrix.makePerspective(-w + sx, w + sx, h + sy, -h + sy, nr, cam.far);
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    };
    const set = {
      scene,
      cam: pose,
      camera: cam,
      env,
      add: (...o) => {
        scene.add(...o);
        return o[0];
      },
      /** A light that exists inside the scene: lamp, screen, candle. size = radius in metres; tube = [x, y, z] stretches it into a strip light that long. */
      practical({
        pos,
        target = null,
        kelvin: K = 3200,
        color,
        watts = 20,
        size = 0.05,
        angle = 40,
        soft = 0.6,
        shadow: sh = true,
        tube = null,
      }) {
        const l = target
          ? new THREE.SpotLight(color ?? '#fff', watts, 0, (angle * Math.PI) / 360, soft, 2)
          : new THREE.PointLight(color ?? '#fff', watts, 0, 2);
        if (!color) l.color.setRGB(...kelvinRGB(K));
        l.position.set(...pos);
        if (target) {
          l.target.position.set(...target);
          scene.add(l.target);
        }
        l.castShadow = sh;
        l.shadow.mapSize.set(1024, 1024);
        l.shadow.bias = -0.0008;
        l.shadow.normalBias = 0.01;
        l.shadow.camera.near = 0.02;
        const far = target ? Math.hypot(...pos.map((v, i) => v - target[i])) : 0;
        if (far > 12) distant(l, far, far / 6); // depth is measured finely near the lamp and coarsely far away, so a far lamp needs its own numbers
        scene.add(l);
        area.push({ l, size, tube, base: l.position.clone() });
        l.userData.set = area.at(-1);
        l.moveTo = (p) => {
          l.userData.set.base.set(...p);
          return l;
        };
        return l;
      },
      /** The sun: hard, far away, moving over the whole set. az and el as in studio(); power = how bright it is on the set; size = its radius in degrees (0.27 is a clear sky, 1.5 a hazy one).
       *  Inside shoot: sun.aim(az, el) moves it, sun.level(power) dims it. */
      sun({ az = -50, el = 30, kelvin: K = 4600, color, power = 5, size = 0.4, reach: R = reach, map = 3072 } = {}) {
        const D = R * 6,
          at = (a, e) => dir(a, e).map((v, i) => center[i] + v * D);
        const l = set.practical({
          pos: at(az, el),
          target: center,
          kelvin: K,
          color,
          watts: power * D * D,
          size: D * Math.tan((size * Math.PI) / 180),
          angle: 30,
          soft: 0.05,
        });
        distant(l, D, R);
        l.shadow.mapSize.set(map, map);
        l.aim = (a, e) => l.moveTo(at(a, e));
        l.level = (p) => {
          l.intensity = p * D * D;
          return l;
        };
        return l;
      },
      /** Where a point of the set lands on the page, in film pixels: [x, y, distance]. Give it the same pose the shot uses; for labels and lines that stick to things. */
      project(point, o = {}) {
        const keep = { ...pose };
        Object.assign(pose, REST(), o);
        aim();
        const p = V(point).applyMatrix4(cam.matrixWorldInverse),
          far = -p.z;
        p.applyMatrix4(cam.projectionMatrix);
        const at = [((p.x - pose.shift[0] + 1) / 2) * width, ((1 - p.y + pose.shift[1]) / 2) * height, far]; // the page is laid out in film pixels at any --scale
        Object.assign(pose, keep);
        return at;
      },
      /** Film the set at time t. update(ts, cam) must pose everything from ts alone. */
      shoot(t, update, { lab: o = {}, opacity = 1, samples: N = n } = {}) {
        Object.assign(pose, REST());
        open();
        sky.visible = true;
        N = takes(N, 8, 8);
        const order = shuffled(N, 11),
          cast = area.map((a) => a.l.castShadow); // a lamp that is out needs no shadows
        for (let i = 0; i < N; i++) {
          update?.(t + exposure(order[i], N), pose);
          const focus = aim();
          lens(i, N, focus);
          const s = env.sample((shuffleCache(N, 23)[i] + 0.5) / N, halton(i, 3));
          sky.position.set(
            center[0] + s.dir[0] * reach * 3,
            center[1] + s.dir[1] * reach * 3,
            center[2] + s.dir[2] * reach * 3,
          );
          sky.color.r = s.rgb[0];
          sky.color.g = s.rgb[1];
          sky.color.b = s.rgb[2];
          sky.intensity = 1;
          for (const [j, a] of area.entries()) {
            a.l.castShadow = cast[j] && a.l.intensity > 0;
            const along = a.tube ? halton(i, 5) - 0.5 : 0,
              z = halton(i, 2) * 2 - 1,
              ph = halton(i, 3) * 6.2832 + j,
              q = Math.sqrt(1 - z * z);
            a.l.position.set(
              a.base.x + q * Math.cos(ph) * a.size,
              a.base.y + z * a.size,
              a.base.z + q * Math.sin(ph) * a.size,
            );
            if (a.tube) a.l.position.add(V(a.tube).multiplyScalar(along));
          }
          renderer.setRenderTarget(shot);
          renderer.setClearColor(0, 1);
          renderer.clear();
          renderer.render(scene, cam);
          add(sum, { t: shot.texture, w: 1 / N });
        }
        area.forEach((a, j) => {
          a.l.castShadow = cast[j];
        });
        develop({ ...setLab, ...o }, opacity);
      },
      /** The same shot, path traced: real glass, caustic glow, objects reflecting each other. Slow; for hero shots.
       *  spp = light samples per pixel, res = fraction of full resolution to trace at, steps = positions across the shutter (1 = no motion blur), still = nothing moves but the camera */
      async trace(
        t,
        update,
        { lab: o = {}, opacity = 1, spp = 96, steps = 1, bounces = 8, still = false, denoise = 0.6, res = 0.72 } = {},
      ) {
        const { WebGLPathTracer, PhysicalCamera } = await import('three-gpu-pathtracer');
        const q2 = window.__OC_RENDER__;
        if (q2?.samples) spp = Math.max(8, Math.round(spp * q2.samples));
        else if (!q2 && !window.__OC_FULL__) return set.shoot(t, update, { lab: o, opacity });
        if (!body.pt) {
          const p = (body.pt = new WebGLPathTracer(renderer));
          p.renderToCanvas = false;
          p.minSamples = 0;
          p.fadeDuration = 0;
          p.renderDelay = 0;
          p.rasterizeScene = false;
          p.dynamicLowRes = false;
          p.synchronizeRenderSize = false;
          p.tiles.set(2, 2);
          p.filterGlossyFactor = 0.4;
          p.stableNoise = true;
          p.textureSize.set(1024, 1024);
          const pm = p._pathTracer.material;
          mendGlass(pm);
          if (pm.textures) pm.textures.type = THREE.HalfFloatType;
          /* 8-bit linear textures band in the dark */ body.pc = new PhysicalCamera(30, W / H, 0.01, 500);
          body.pc.filmGauge = 36;
        }
        Object.assign(pose, REST());
        const p = body.pt,
          pc = body.pc;
        p.bounces = bounces;
        p.transmissiveBounces = bounces + 4;
        p.renderScale = res;
        const envNow = scene.environment;
        open();
        sky.visible = false;
        p._pathTracer?.setSize?.(W, H);
        for (let i = 0; i < steps; i++) {
          update?.(t + (steps > 1 ? exposure(i, steps) : 0), pose);
          const focus = aim();
          pc.position.copy(cam.position);
          pc.quaternion.copy(cam.quaternion);
          pc.near = cam.near;
          pc.far = cam.far;
          pc.setFocalLength(pose.lens);
          pc.fStop = pose.stop;
          pc.focusDistance = focus;
          pc.apertureBlades = pose.blades;
          pc.anamorphicRatio = pose.squeeze;
          pc.updateProjectionMatrix();
          pc.updateMatrixWorld();
          scene.environment = eq;
          scene.updateMatrixWorld(true);
          if (body.traced !== set || !still) {
            p.setScene(scene, pc);
            body.traced = set;
          } else p.setCamera(pc);
          p.reset();
          const goal = Math.ceil(spp / steps);
          let guard = 0;
          while (p.samples < goal && guard++ < goal * 160) {
            p.renderSample();
            if (lost()) return;
            if (p.isCompiling || guard % 8 === 0) await new Promise((r) => setTimeout(r));
          }
          scene.environment = envNow;
          if (lost() || (dark(p.target) && !(window.__ocTry > 3))) {
            window.__ocLost = true;
            return;
          }
          (denoise > 0 ? smoothPass : add)(
            sum,
            denoise > 0
              ? {
                  t: p.target.texture,
                  w: 1 / steps,
                  k: denoise,
                  px: new THREE.Vector2(1 / p.target.width, 1 / p.target.height),
                }
              : { t: p.target.texture, w: 1 / steps },
          );
        }
        sky.visible = true;
        develop({ ...setLab, ...o }, opacity);
      },
    };
    return set;
  };
  // Edge-aware clean-up for leftover path-tracing noise: works on compressed luminance so highlights keep their shape.
  const smoothPass = pass(
    `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float w, k; vec3 f(vec2 o){ vec3 c = texture2D(t, vUv + o*px).rgb; return any(isnan(c)) || any(isinf(c)) ? vec3(0.) : min(c, vec3(60.)); }
    void main(){ vec3 c = f(vec2(0)), lc = log(1. + c*4.), s = vec3(0.), m = vec3(0.); float n = 0.; for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){ m += log(1.+f(vec2(x,y))*4.)/9.; } vec3 g = mix(lc, m, .6);
    for(int x=-3;x<=3;x++) for(int y=-3;y<=3;y++){ vec2 o = vec2(x,y); vec3 q = f(o), lq = log(1.+q*4.); vec3 d = lq - g; float a = exp(-dot(o,o)/8. - dot(d,d)/(.02 + .06*k)); s += q*a; n += a; } gl_FragColor = vec4(mix(c, s/n, clamp(k,0.,1.)) * w, w); }`,
    { t: { value: null }, px: { value: new THREE.Vector2(1 / W, 1 / H) }, w: { value: 1 }, k: { value: 0.5 } },
    {
      transparent: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneFactor,
    },
  );

  /** A GLSL world. frag defines `vec3 scene(vec2 uv, vec2 frag)` in linear light and may use everything in glsl.js. */
  body.world = ({ frag, uniforms = {}, samples: n = Math.min(samples, 12), lab: wl = {} }) => {
    const u = {
      uTime: { value: 0 },
      uRes: { value: new THREE.Vector2(W, H) },
      uLens: { value: new THREE.Vector2() },
      uSeed: { value: 0 },
      uSpin: { value: 0 },
      uJit: { value: new THREE.Vector2() },
      ...Object.fromEntries(
        Object.entries(uniforms).map(([k, v]) => [
          k,
          {
            value: Array.isArray(v)
              ? [0, 0, new THREE.Vector2(), new THREE.Vector3(), new THREE.Vector4()][v.length].fromArray(v)
              : v,
          },
        ]),
      ),
    };
    const rest = Object.entries(uniforms).filter(([, v]) => !v?.isTexture); // a shot must never inherit another shot's settings
    const run = pass(
      `precision highp float; uniform float uTime, uSeed, uSpin; uniform vec2 uRes, uLens, uJit; ${Object.entries(
        uniforms,
      )
        .map(([k, v]) => `uniform ${v?.isTexture ? 'sampler2D' : Array.isArray(v) ? 'vec' + v.length : 'float'} ${k};`)
        .join(
          ' ',
        )}\n${NOISE}\n${CAMERA}\n${frag.replace(/^[ \t]*uniform\s[^;]*;/gm, '')}\nvoid main(){ vec2 p = gl_FragCoord.xy + uJit; vec2 uv = (p - .5*uRes) / min(uRes.x, uRes.y) * 2.; gl_FragColor = vec4(max(scene(uv, p), 0.), 1.); }`,
      u,
    );
    return {
      uniforms: u,
      shoot(t, update, { lab: o = {}, opacity = 1, samples: N = n } = {}) {
        open();
        N = takes(N, 3, 3);
        u.uSpin.value = halton(1 + (Math.round(t * 1000) % 997), 7);
        const order = shuffled(N, 5),
          put = (k, v) => (Array.isArray(v) ? u[k].value.fromArray(v) : (u[k].value = v));
        for (const [k, v] of rest) put(k, v);
        for (let i = 0; i < N; i++) {
          const ts = t + exposure(order[i], N),
            set = update?.(ts) ?? {},
            r = Math.sqrt((i + 0.5) / N),
            a = i * 2.399963;
          for (const k in set) {
            if (!u[k]) throw new Error(`world: no uniform "${k}"; declare it in uniforms: { ${k}: 0 }`);
            put(k, set[k]);
          }
          run(shot, {
            uTime: ts,
            uSeed: halton(i, 11),
            uLens: new THREE.Vector2(r * Math.cos(a), r * Math.sin(a)),
            uJit: new THREE.Vector2(halton(i, 2) - 0.5, halton(i, 3) - 0.5),
          });
          add(sum, { t: shot.texture, w: 1 / N });
        }
        develop({ ...wl, ...o }, opacity);
      },
    };
  };
  return body;
}
// The tracer raises negative numbers to a power when light leaves glass. GLSL leaves that undefined and many GPUs answer
// NaN, which turns solid glass black. Refracted rays also saw only the backdrop; a real lens sees the softboxes through the glass.
const GLASS = [
  [
    'pow( ( 1.0 - eta ) / ( 1.0 + eta ), 2.0 )',
    '( ( 1.0 - eta ) / ( 1.0 + eta ) ) * ( ( 1.0 - eta ) / ( 1.0 + eta ) )',
  ],
  ['pow( 1.0 - cosine, 5.0 )', 'pow( clamp( 1.0 - cosine, 0.0, 1.0 ), 5.0 )'],
  [
    'float sinTheta = sqrt( 1.0 - cosTheta * cosTheta );',
    'float sinTheta = sqrt( max( 0.0, 1.0 - cosTheta * cosTheta ) );',
  ],
  [
    'gl_FragColor.rgb += sampleBackground( ray.direction, rand2( 2 ) ) * state.throughputColor;',
    'vec3 beyond = sampleBackground( ray.direction, rand2( 2 ) ); if ( ! state.firstRay ) beyond = max( beyond, environmentIntensity * sampleEquirectColor( envMapInfo.map, envRotation3x3 * ray.direction ) ); gl_FragColor.rgb += beyond * state.throughputColor;',
  ],
  [
    'isDirectionValid( envDirection, surf.normal, surf.faceNormal )',
    'dot( envDirection, surf.faceNormal ) > 0.0 && isDirectionValid( envDirection, surf.normal, surf.faceNormal )',
  ],
  [
    'gl_FragColor.a *= opacity;',
    'gl_FragColor.rgb = min( gl_FragColor.rgb, vec3( 16.0 ) ); gl_FragColor.a *= opacity;',
  ], // one lucky ray must not leave a sparkle
];
function mendGlass(material) {
  for (const [from, to] of GLASS) {
    if (!material.fragmentShader.includes(from))
      console.warn('opus-cinema: path tracer changed, glass patch not applied: ' + from.slice(0, 40));
    material.fragmentShader = material.fragmentShader.replaceAll(from, to);
  }
}
const cache = {};
/** A reset graphics card draws nothing and says so late. A traced frame with no light anywhere in it is treated the same way. */
const makeWatch = (renderer) => {
  const gl = renderer.getContext(),
    row = {},
    pixel = new Uint8Array(4);
  return {
    /** An overloaded card drops a frame and admits it later, so wait until it has really drawn everything. */
    finished: async () => {
      renderer.setRenderTarget(null);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      await new Promise((done) => setTimeout(done));
      if (gl.isContextLost()) window.__ocLost = true;
    },
    lost: () => (gl.isContextLost() ? (window.__ocLost = true) : !!window.__ocLost),
    dark: (T) => {
      const n = T.width,
        b = (row[n] ??= new Float32Array(n * 4));
      let sum = 0;
      for (let i = 1; i < 12; i++) {
        renderer.readRenderTargetPixels(T, 0, Math.floor((i / 12) * T.height), n, 1, b);
        for (let j = 0; j < b.length; j++) if (j % 4 !== 3 && b[j] > 0) sum += b[j];
      }
      return sum === 0;
    },
  };
};
const shuffleCache = (n, s) => (cache[n + ':' + s] ??= shuffled(n, s));

// ------------------------------------------------------------------ camera moves: poses as functions of 0..1
const RAD = Math.PI / 180;
/** Position on a sphere around a point: azimuth 0 = front, positive = camera moves to its right. */
export const orbit = (target, dist, az, el = 0) => [
  target[0] + dist * Math.sin(az * RAD) * Math.cos(el * RAD),
  target[1] + dist * Math.sin(el * RAD),
  target[2] + dist * Math.cos(az * RAD) * Math.cos(el * RAD),
];
/** Dolly zoom: keep the subject the same size while the lens changes. Returns the distance for a lens. */
export const dollyZoom = (lens, refLens, refDist) => (refDist * lens) / refLens;
/** Distance at which `height` metres of subject fills `fill` of the frame height. */
export const frameDistance = (height, lens, aspect = 9 / 16, fill = 0.8) =>
  ((height / fill) * lens) / (36 / Math.max(aspect, 1));
export { clamp, lerp };
