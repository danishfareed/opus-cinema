// The counter, the flour, the window and the sun. 1 unit = 10 cm; the counter is the plane y = 0; the street is towards -z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, rng, ease, tween, inv, hash, kelvin } from 'opus';
import { studio, blend, dir } from 'opus/light.js';
import { mesh, lampShadow } from 'opus/props.js';
import { boule, long, croissant, seeds, crust, BREAD_NOISE } from './bread.js';
import { loaves } from './counter.js';
import { words, cues } from './timeline.js';

// ------------------------------------------------------------------ the loaves
export function bake(set) {
  const lite = { nu: 170, nv: 240 };
  const plain = crust({ gloss: 0.12 }),
    butter = crust({ gloss: 0.42 });
  const leaf = [{ a: [0.78, 0.1], b: [-0.78, 0.06], w: 0.18, ear: 0.62, bend: -0.12 }];
  for (let i = 0; i < 4; i++)
    for (const s of [-1, 1])
      leaf.push({
        a: [s * 0.04 - 0.05, -0.2 - i * 0.13],
        b: [s * (0.34 - i * 0.03) - 0.05, -0.33 - i * 0.13],
        w: 0.042,
        bend: 0.02 * s,
        ear: 0.25,
      });
  const slash = (n, L, w, ear) =>
    [...Array(n)].map((_, i) => {
      const x = (((i + 0.5) / n) * 2 - 1) * L;
      return { a: [x - 0.4, 0.2], b: [x + 0.4, -0.2], w, ear, bend: 0.03 };
    });
  const make = {
    batard: (o) => long({ L: 2.5, r: 0.62, cuts: slash(3, 0.82, 0.12, 0.9), dust: 0.62, seed: 3, ...o }),
    sesame: (o) =>
      seeds(boule({ R: 0.74, h: 0.92, dust: 0, seed: 4, bake: 0.04, ...o }), { count: 300, size: 0.03, seed: 5 }),
    croissantA: (o) => croissant({ seed: 2, r: 0.6, R: 0.72, arc: 98, ...o }),
    cross: (o) =>
      boule({
        R: 0.95,
        cuts: [
          { a: [-0.66, 0.04], b: [0.66, -0.04], w: 0.15, ear: 0.45 },
          { a: [0.03, -0.66], b: [-0.05, 0.66], w: 0.14, ear: 0.4 },
        ],
        dust: 0.66,
        seed: 6,
        ...o,
      }),
    rollA: (o) =>
      boule({
        R: 0.74,
        h: 0.92,
        cuts: [{ a: [-0.5, 0.1], b: [0.5, -0.12], w: 0.12, ear: 0.6, bend: 0.06 }],
        dust: 0.35,
        seed: 7,
        bake: 0.08,
        ...o,
      }),
    fendu: (o) =>
      long({
        L: 2.1,
        r: 0.7,
        blunt: 2.2,
        cuts: [{ a: [-0.86, 0.1], b: [0.86, 0.02], w: 0.17, ear: 1.1, bend: 0.1 }],
        dust: 0.6,
        seed: 8,
        bake: 0.05,
        nu: 560,
        nv: 420,
        ...o,
      }),
    rings: (o) =>
      boule({
        R: 0.97,
        h: 0.82,
        rings: 7.5,
        cuts: [{ a: [0.74, -0.06], b: [-0.72, 0.14], w: 0.16, ear: 0.5, bend: 0.1 }],
        nu: 400,
        nv: 560,
        dust: 0.6,
        seed: 9,
        ...o,
      }),
    poppy: (o) =>
      seeds(boule({ R: 0.73, h: 0.95, dust: 0, seed: 10, bake: 0.0, ...o }), {
        count: 620,
        size: 0.014,
        long: 1.3,
        color: [1, 0, 5],
        seed: 11,
      }),
    croissantB: (o) => croissant({ seed: 5, wraps: 3.2, bake: 0.04, r: 0.6, R: 0.72, arc: 98, ...o }),
    leaf: (o) => boule({ R: 0.95, cuts: leaf, dust: 0.86, seed: 12, bake: 0.1, nu: 460, nv: 620, ...o }),
    rollB: (o) =>
      boule({
        R: 0.73,
        h: 0.9,
        cuts: [
          { a: [-0.42, 0], b: [0.42, 0.02], w: 0.1, ear: 0.6 },
          { a: [0, -0.42], b: [0.02, 0.42], w: 0.1, ear: 0.6 },
        ],
        dust: 0.5,
        seed: 13,
        bake: 0.02,
        ...o,
      }),
  };
  const hero = ['fendu', 'rings', 'rollA', 'leaf']; // the only ones a macro lens ever holds sharp
  return loaves.map((l) => {
    const far = make[l.kind](l.kind.startsWith('croissant') ? { nu: 340, nv: 150 } : lite),
      near = hero.includes(l.kind) ? make[l.kind]({}) : far;
    const m = set.add(
      mesh(far, l.kind.startsWith('croissant') || l.kind === 'sesame' || l.kind === 'poppy' ? butter : plain),
    );
    m.rotation.order = 'YXZ';
    m.scale.setScalar(l.size);
    m.userData = { far, near };
    return m;
  });
}
/** The side a loaf leaves by: the nearest edge for the outer ones, straight to the street for the rest. */
const away = (l) => {
  const r = hash(l.i, 3) - 0.5,
    side = Math.abs(l.x) > 1.6 ? Math.sign(l.x) : 0;
  return [side ? side * (13 - Math.abs(l.x)) : 3 * r, side ? -5 : -13 - l.z * 0.4];
};
/** Where a loaf is at time T. Everyone reaches over from the street side; a loaf rises, tips and is gone. */
export function carry(m, l, T) {
  const r = hash(l.i, 3) - 0.5,
    [ax, az] = away(l);
  let x = l.x,
    y = 0,
    z = l.z,
    rx = 0,
    rz = 0,
    yaw = l.yaw;
  if (l.kind === 'rollB') {
    // the one that lands at the start
    const q = cues.land - T;
    if (q > 0) {
      const e = q / 0.3;
      y = 3.2 * e * e + 1.1 * e;
      x += 0.5 * e ** 1.5;
      z += 3.0 * e ** 1.5;
      rx = 0.5 * e;
      rz = -0.3 * e;
    } // set down by the baker
    else {
      const u = -q,
        b = Math.max(0, Math.sin(Math.min(u / 0.13, 1) * Math.PI)) * 0.1;
      y = b;
      rz = 0.1 * Math.sin(u * 30) * Math.exp(-u * 14);
    }
  }
  const k = (T - l.gone) / 0.5; // -0.1 .. 1: a small grip first, then away
  if (k > -0.24) {
    const grip = ease.creep(inv(-0.24, 0, k)),
      go = clamp(k),
      e = go * go * (1.6 - 0.6 * go);
    y += 0.1 * grip + 6.5 * Math.sin(Math.min(1, go * 1.1) * 1.45);
    x += ax * e;
    z += az * e;
    rx = -0.12 * grip - 0.9 * e;
    rz = 0.1 * grip * (r > 0 ? 1 : -1) + r * 1.6 * e;
    yaw += r * 1.4 * e;
  }
  m.visible = k < 1;
  m.position.set(x, y, z);
  m.rotation.set(rx, yaw, rz);
}

// ------------------------------------------------------------------ the customers: never seen, only their shadows on the counter
const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const limb = (a, b, r) => {
  // a capsule between two points
  const A = new THREE.Vector3(...a),
    B = new THREE.Vector3(...b),
    d = B.clone().sub(A),
    g = new THREE.CapsuleGeometry(r, d.length(), 6, 14);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate(...A.add(B).multiplyScalar(0.5).toArray());
  return g;
};
const ball = (at, s) => {
  const g = new THREE.SphereGeometry(1, 24, 16);
  g.scale(...s);
  g.translate(...at);
  return g;
};
function reach() {
  // a hand over a loaf at the origin, the arm coming in along -z
  const g = [
    ball([0, 1.32, -0.45], [0.6, 0.26, 0.68]),
    limb([0, 1.35, -0.9], [0, 2.5, -3.6], 0.34),
    limb([0, 2.5, -3.4], [0.1, 6.5, -12], 0.72),
  ];
  [-0.45, -0.16, 0.14, 0.42].forEach((x, i) => {
    const l = [0.72, 0.9, 0.86, 0.66][i];
    g.push(
      limb([x, 1.34, 0.05], [x * 1.25, 1.36, 0.1 + l * 0.75], 0.125),
      limb([x * 1.25, 1.36, 0.1 + l * 0.75], [x * 1.3, 0.85, 0.15 + l * 1.15], 0.115),
    );
  });
  g.push(limb([0.5, 1.25, -0.55], [0.98, 1.1, -0.1], 0.14), limb([0.98, 1.1, -0.1], [1.08, 0.72, 0.28], 0.125));
  return mergeGeometries(
    g.map((x) => {
      x.deleteAttribute('uv');
      return x;
    }),
  );
}
export function people(set) {
  const cast = (g) => {
    const m = lampShadow(mesh(g, unseen, { receive: false }));
    m.visible = false;
    m.renderOrder = -1;
    return set.add(m);
  };
  const hand = reach(),
    arms = loaves.map(() => cast(hand)),
    rival = cast(hand);
  const bust = () =>
    cast(
      mergeGeometries([
        ball([0, 0, 0], [0.98, 1.28, 1.08]),
        limb([0, -1, 0], [0, -2.2, 0], 0.52),
        ball([0, -3.1, 0], [2.5, 1.05, 1.1]),
        ball([0, -5.4, 0], [2.2, 3, 1]),
      ]),
    );
  const early = bust(),
    late = bust(),
    last = loaves.find((l) => l.gone === cues.gone);
  /** Put a head so that its shadow falls on (x, z) of the counter. */
  const shade = (m, h, x, z, tall, turn = 0) => {
    const d = sunDir(h);
    m.position.set(x + (d[0] / d[1]) * tall, tall, z + (d[2] / d[1]) * tall);
    m.rotation.y = turn;
  };
  return (T) => {
    const h = morning(T);
    loaves.forEach((l, i) => {
      const a = arms[i],
        [ax, az] = away(l),
        n = Math.hypot(ax, az),
        slow = l === last,
        before = slow ? 0.5 : 0.36,
        k = (T - l.gone) / 0.5;
      a.visible = T > l.gone - before && k < 1;
      if (!a.visible) return;
      const off = 13 * (1 - ease.arrive(inv(-before, -0.03, T - l.gone))),
        go = clamp(k),
        e = go * go * (1.6 - 0.6 * go);
      a.position.set(
        l.x + (ax / n) * off + ax * e,
        0.25 * (off > 0 ? 1 : 0) + 6.5 * Math.sin(Math.min(1, go * 1.1) * 1.45),
        l.z + (az / n) * off + az * e,
      );
      a.rotation.y = Math.atan2(-ax, -az);
    });
    {
      // the other customer: was there first, thought about it, and closes on nothing
      const t = T - cues.last,
        inn = ease.dolly(inv(0.35, 1.15, t)),
        out = ease.glide(inv(cues.gone - cues.last + 0.12, 2.3, t)),
        dirx = -0.93,
        dirz = -0.36,
        off = 12 * (1 - inn) + 0.5 + 0.14 * Math.sin(t * 4.2) * inn - 0.95 * out;
      rival.visible = t > 0.3 && t < 2.5 + 1e-6;
      rival.position.set(last.x + dirx * off, 1.05 + 0.08 * Math.sin(t * 5.1), last.z + dirz * off);
      rival.rotation.y = Math.atan2(-dirx, -dirz);
    }
    early.visible = T > 0.6 && T < 2.5;
    if (early.visible) {
      const k = ease.dolly(inv(0.7, 2.3, T));
      shade(early, h, lerp(-10, -3.5, k), lerp(-12, -4.3, k) + 0.12 * Math.sin(T * 7) * (1 - k), 8.5, 0.6);
    }
    late.visible = T > cues.nine;
    if (late.visible) {
      const t = T - cues.nine,
        k = ease.dolly(inv(0.75, 1.75, t));
      shade(late, h, lerp(-5.5, -2.1, k) + 0.1 * Math.sin(t * 6) * (1 - k), lerp(-14, -4.7, k), 8.2, 0.25);
    }
  };
}

// ------------------------------------------------------------------ the flour: a stencil of everything that was in the way when it fell
const SPAN = [15, 25.8]; // units covered by the stencil, around the middle of the numeral
export function stencil(cam, set, meshes) {
  const W = 2200,
    H = Math.round((W * SPAN[1]) / SPAN[0]),
    r = cam.renderer;
  const top = new THREE.OrthographicCamera(-SPAN[0] / 2, SPAN[0] / 2, SPAN[1] / 2, -SPAN[1] / 2, 0.1, 60);
  top.position.set(0, 40, 0);
  top.up.set(0, 0, -1);
  top.lookAt(0, 0, 0);
  const scene = new THREE.Scene(),
    white = new THREE.MeshBasicMaterial({ color: '#fff', side: THREE.DoubleSide });
  loaves.forEach((l, i) => {
    const m = new THREE.Mesh(meshes[i].geometry, white);
    m.position.set(l.x, 0, l.z);
    m.rotation.set(0, l.yaw, 0);
    m.scale.setScalar(l.size * 0.972);
    scene.add(m);
  }); // a loaf hides the edge of its own print
  const rt = new THREE.WebGLRenderTarget(W, H),
    px = new Uint8Array(W * H * 4);
  r.setRenderTarget(rt);
  r.setClearColor(0, 1);
  r.clear();
  r.render(scene, top);
  r.readRenderTargetPixels(rt, 0, 0, W, H, px);
  r.setRenderTarget(null);
  rt.dispose();
  const raw = new OffscreenCanvas(W, H),
    rc = raw.getContext('2d'),
    im = rc.createImageData(W, H);
  for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
  rc.putImageData(im, 0, 0);
  const c = new OffscreenCanvas(W, H),
    g = c.getContext('2d'),
    u = W / SPAN[0];
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);
  g.filter = 'blur(4px)';
  g.drawImage(raw, 0, 0);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.filter = 'blur(2.5px)';
  const say = (text, z, turned, h) => {
    g.save();
    g.translate(W / 2, H / 2);
    if (turned) g.rotate(Math.PI);
    g.font = `400 ${h * u}px Caprasimo`;
    g.letterSpacing = `${-0.012 * h * u}px`;
    g.fillText(text, 0, z * u);
    g.restore();
  };
  say(words.six, -6.35, false, 1.5);
  say(words.nine, -6.35, true, 1.5);
  if (words.name) {
    g.font = `400 ${0.7 * u}px Caprasimo`;
    say(words.name, -1.8, true, Math.min(0.7, (0.7 * 3.3 * u) / g.measureText(words.name).width));
  } // as large as the bowl of the 9 allows
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 16;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}
export function counterTop(map) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: 0.9, specularIntensity: 0.5 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uSten = { value: map };
    s.uniforms.uSpan = { value: new THREE.Vector2(...SPAN) };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vAt; uniform sampler2D uSten; uniform vec2 uSpan; float gFl, gH;\n${BREAD_NOISE}`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        { vec3 p = vec3(vAt.x, 0., vAt.z); vec2 uv = vec2(p.x, -p.z) / uSpan + .5;
          float bare = (uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.) ? 0. : texture2D(uSten, uv).r;
          float g1 = bn(p*36.), g2 = bn(p*88.), g3 = bn(p*190.), grain = g1*.45 + g2*.35 + g3*.2;
          // sifted by hand: thinner in clouds, gone towards the edges of the board
          float cloud = bf(p*.62 + 4.), wisp = bn(vec3(p.x*.5 + p.z*.22, 3., p.z*2.4 - p.x*.7));
          vec2 q = p.xz / vec2(5.6, 10.); float far = pow(pow(abs(q.x), 3.) + pow(abs(q.y), 3.), 1./3.) + (cloud-.5)*.26 + (wisp-.5)*.10;
          float amount = 1.04 - 1.10*smoothstep(.70, 1.20, far) - .16*smoothstep(.45,.75,cloud)*wisp;
          float t = amount*(1. - smoothstep(.18,.82,bare)*1.05);
          gFl = smoothstep(.34, .60, t + (grain-.5)*mix(1.5, .95, smoothstep(.75,.95,amount)));
          float dusting = smoothstep(.74,.86, g2*.6 + g3*.4 + .10*cloud) * .2; gFl = max(gFl, dusting);
          // boards of dark wood running along x
          float plank = floor((p.z + 40.) / 3.7), seam = abs(fract((p.z + 40.) / 3.7) - .5) * 3.7; float o = bh(vec3(plank, 2., 5.)) * 40.;
          float ring = bn(vec3(p.x*.35 + o, 1., p.z*4.2 + bn(vec3(p.x*.6+o,0.,p.z*1.2))*3.)), pore = bn(vec3(p.x*3. + o, 2., p.z*70.));
          vec3 wood = mix(vec3(.016,.008,.005), vec3(.058,.026,.0125), ring*.85 + pore*.16) * (.8 + .4*bh(vec3(plank,1.,1.)));
          float gap = smoothstep(1.85, 1.80, seam); wood *= mix(.25, 1., gap);
          vec3 flour = mix(vec3(.80,.755,.685), vec3(.90,.87,.815), grain);
          diffuseColor.rgb = mix(wood, flour, gFl*.96);
          gH = gFl*(.010 + .012*grain) + .006*cloud*gFl + (1.-gFl)*(pore*.0025 - (1.-gap)*.02); }`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.62, 1., gFl);')
      .replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\n normal = bump3(-vViewPosition, normal, gH);',
      )
      .replace(
        '#include <lights_physical_fragment>',
        '#include <lights_physical_fragment>\n material.specularColor *= .55 * (1. - gFl*.7);',
      );
  };
  const t = mesh(new THREE.PlaneGeometry(90, 90), m, { rot: [-90, 0, 0], cast: false });
  return t;
}

// ------------------------------------------------------------------ what a loaf leaves behind
export function crumbs() {
  const r = rng(21),
    out = [];
  for (const l of loaves) {
    const flaky = l.kind.startsWith('croissant'),
      seedy = { sesame: 3, poppy: 5 }[l.kind] ?? 0;
    for (let i = 0; i < (flaky ? 26 : seedy ? 22 : 11); i++) {
      const a = r() * 6.28,
        d = (flaky ? 0.8 : seedy ? 0.62 : 0.5) * Math.sqrt(r()),
        seed = seedy && i > 5;
      const s = seed ? (seedy === 3 ? 0.03 : 0.014) : flaky ? 0.016 + 0.042 * r() ** 2 : 0.01 + 0.026 * r() ** 3;
      const g = new THREE.IcosahedronGeometry(s, seed ? 2 : 1),
        P = g.attributes.position;
      for (let k = 0; k < P.count; k++) {
        const h = seed
          ? 1
          : 0.65 + 0.7 * hash(Math.round((P.getX(k) * 91 + P.getY(k) * 57 + P.getZ(k) * 33) / s) + i * 17, l.i);
        P.setXYZ(k, P.getX(k) * h * (seed ? 1.7 : 1.5), P.getY(k) * h * (flaky && !seed ? 0.22 : 0.6), P.getZ(k) * h);
      }
      g.rotateY(r() * 6.28);
      if (flaky) g.rotateX((r() - 0.5) * 0.7);
      g.translate(l.x + Math.cos(a) * d, s * (flaky ? 0.3 : 0.42), l.z + Math.sin(a) * d);
      g.deleteAttribute('uv');
      const c = new Float32Array(P.count * 3),
        b = flaky ? 0.5 + r() * 0.45 : 0.6 + r() * 0.45;
      for (let k = 0; k < c.length; k += 3) {
        c[k] = seed ? r() : b;
        c[k + 2] = seed ? seedy : 0;
      }
      g.setAttribute('coat', new THREE.BufferAttribute(c, 3));
      out.push(g);
    }
  }
  const g = mergeGeometries(out);
  g.computeVertexNormals();
  return g;
}

/** Flour thrown up by a loaf that lands or leaves: real grains on real arcs, slowed by the air. */
export function puffs(set, events) {
  const N = 90,
    r = rng(5),
    all = [];
  for (const e of events)
    for (let i = 0; i < N; i++) {
      const a = r() * 6.283,
        up = e.up * (0.25 + r()),
        out = e.out * (0.3 + 0.9 * r());
      all.push({
        t: e.t,
        x: e.x + Math.cos(a) * e.r * (0.75 + 0.3 * r()),
        z: e.z + Math.sin(a) * e.r * (0.75 + 0.3 * r()),
        vx: Math.cos(a) * out,
        vz: Math.sin(a) * out - (e.wind ?? 0),
        vy: up,
        k: 3 + 3 * r(),
        s: 0.01 + 0.022 * r() ** 2,
      });
    }
  const m = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshStandardMaterial({ color: '#f2eadc', roughness: 1 }),
    all.length,
  );
  m.castShadow = true;
  m.receiveShadow = true;
  m.frustumCulled = false;
  set.add(m);
  const M = new THREE.Matrix4();
  return (T) => {
    m.visible = events.some((e) => T > e.t && T < e.t + 1.6);
    if (!m.visible) return;
    all.forEach((p, i) => {
      const t = T - p.t;
      let s = p.s,
        y = 0,
        d = 0;
      if (t <= 0 || t > 1.6) s = 0;
      else {
        d = (1 - Math.exp(-p.k * t)) / p.k;
        y = (p.vy + 5 / p.k) * d - (5 / p.k) * t;
        if (y < 0) {
          y = 0;
          s *= clamp(1 - (t - 0.3) * 1.2);
        }
      }
      M.makeScale(s, s, s).setPosition(p.x + p.vx * d * 2, y + s * 0.6, p.z + p.vz * d * 2);
      m.setMatrixAt(i, M);
    });
    m.instanceMatrix.needsUpdate = true;
  };
}

// ------------------------------------------------------------------ light: one sun, one window, one morning
/** The whole morning as a number 0 (six) … 1 (nine). */
export const morning = (T) => tween(T, 0, cues.gone, 0, 1, (k) => 0.12 * k + 0.88 * ease.creep(k));
/** Where the sun stands, as in studio(): degrees round the counter, degrees up. */
const sunAt = (h) => [lerp(238, 158, h), lerp(27, 46, h)];
const sunDir = (h) => dir(...sunAt(h));
export function dayDome() {
  const at6 = studio(
    [
      { az: 180, el: 34, w: 130, h: 50, color: '#b2bfdd', stops: -0.8, soft: 0.9 },
      { az: 150, el: 26, w: 16, h: 50, color: '#ffc9a0', stops: -1.4, soft: 0.4 },
      { az: -20, el: 45, w: 90, h: 60, kelvin: 3400, stops: -2.0, soft: 1 },
    ],
    { ambient: { top: '#a3a6c0', bottom: '#dcc0a2', stops: -3.0 } },
  ); // the flour throws light back up under the loaves
  const at9 = studio(
    [
      { az: 180, el: 40, w: 130, h: 60, color: '#cfe0ff', stops: -0.5, soft: 0.9 },
      { az: 0, el: 50, w: 100, h: 60, kelvin: 4800, stops: -1.8, soft: 1 },
    ],
    { ambient: { top: '#dfe6f2', bottom: '#efe0cc', stops: -2.6 } },
  );
  return blend(at6, at9); // the sky brightens while the shutter is open, like everything else
}
export function sunlight(set) {
  const sun = set.sun({ kelvin: 4000, size: 0.46 });
  // the shop window: bars that the morning drags across the counter
  const bars = [],
    g = (w, h, d, x, y) => {
      const b = new THREE.BoxGeometry(w, h, d);
      b.translate(x, y, 0);
      bars.push(b);
    };
  for (let x = -40; x <= 40; x += 6.4) g(0.42, 40, 0.42, x + 1.2, 18);
  for (let y = 2; y <= 40; y += 8.6) g(90, 0.42, 0.42, 0, y + 2.4);
  set.add(
    mesh(mergeGeometries(bars), new THREE.MeshStandardMaterial({ color: '#1b1512', roughness: 0.8 }), {
      pos: [0, 0, -19],
    }),
  );
  const sky = set.add(
    mesh(new THREE.PlaneGeometry(120, 60), new THREE.MeshBasicMaterial({ color: '#fff' }), {
      pos: [0, 24, -24],
      cast: false,
    }),
  );
  return (T) => {
    const h = morning(T);
    sky.material.color.setRGB(lerp(1.5, 2.2, h), lerp(1.35, 2.3, h), lerp(1.45, 2.4, h));
    sun.aim(...sunAt(h)).level(lerp(4.9, 5.5, h));
    sun.color.setRGB(1, lerp(0.7, 0.9, h), lerp(0.46, 0.78, h));
    return h;
  };
}
