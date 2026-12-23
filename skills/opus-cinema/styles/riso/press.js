// A risograph in two parts. Plates: one greyscale drawing per ink, white where the ink goes on full.
// Press: a shader that turns each plate into dots, puts it down a little crooked, and lets the inks multiply on paper.
import { hash } from 'opus';
import { paper } from 'opus/craft.js';

export const INKS = { blue: '#22309a', pink: '#ff4a72', yellow: '#ffd21c' };
const NAMES = Object.keys(INKS);

/** Draw with densities, not colours: { blue: 1, pink: 0.4 }. An ink you leave out is not touched, so it overprints. */
export class Plates {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.ctx = {};
    for (const n of NAMES) {
      const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
      this.ctx[n] = c.getContext('2d', { willReadFrequently: false });
    }
  }
  /** Run the same drawing command on every plate: p.all((c) => c.translate(10, 0)). */
  all(fn) {
    for (const n of NAMES) fn(this.ctx[n]);
    return this;
  }
  clear() {
    return this.all((c) => {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#000';
      c.fillRect(0, 0, this.w, this.h);
    });
  }
  /** Draw inside a moved, scaled, turned copy of the page. */
  at(x, y, scale, turn, fn) {
    const [sx, sy] = Array.isArray(scale) ? scale : [scale, scale];
    this.all((c) => {
      c.save();
      c.translate(x, y);
      c.rotate(turn);
      c.scale(sx, sy);
    });
    fn(this);
    return this.all((c) => c.restore());
  }
  clip(path, fn) {
    this.all((c) => {
      c.save();
      c.clip(path);
    });
    fn(this);
    return this.all((c) => c.restore());
  }
  tone(c, d) {
    // 0..1, or a gradient { from, to, r, stops } / { from, to, stops }
    const grey = (v) => {
      const k = Math.round(255 * Math.min(1, Math.max(0, v)));
      return `rgb(${k},${k},${k})`;
    };
    if (typeof d === 'number') return grey(d);
    const g = d.r
      ? c.createRadialGradient(...d.from, d.r[0], ...(d.to ?? d.from), d.r[1])
      : c.createLinearGradient(...d.from, ...d.to);
    d.stops.forEach(([k, v]) => g.addColorStop(k, grey(v)));
    return g;
  }
  fill(path, inks) {
    for (const n in inks) {
      const c = this.ctx[n];
      c.fillStyle = this.tone(c, inks[n]);
      c.fill(path);
    }
    return this;
  }
  line(path, width, inks) {
    for (const n in inks) {
      const c = this.ctx[n];
      c.strokeStyle = this.tone(c, inks[n]);
      c.lineWidth = width;
      c.lineCap = c.lineJoin = 'round';
      c.stroke(path);
    }
    return this;
  }
  text(str, x, y, px, inks, { align = 'center', family = 'Dela Gothic One', squeeze = 1, track = 0 } = {}) {
    for (const n in inks) {
      const c = this.ctx[n];
      c.save();
      c.translate(x, y);
      c.scale(squeeze, 1);
      c.font = `${px}px "${family}"`;
      c.letterSpacing = `${track}px`;
      c.textAlign = align;
      c.textBaseline = 'alphabetic';
      c.fillStyle = this.tone(c, inks[n]);
      c.fillText(str, 0, 0);
      c.restore();
    }
    return this;
  }
  /** Type size at which this line is exactly `width` wide. */
  fit(str, width, family = 'Dela Gothic One') {
    const c = this.ctx.blue;
    c.save();
    c.font = `100px "${family}"`;
    const w = c.measureText(str).width;
    c.restore();
    return (100 * width) / w;
  }
  /** Lamp light: the night ink thins out and the lamp's ink builds up. */
  glow(x, y, r, { power = 1, night = 'blue', lamp = 'pink' } = {}) {
    const soft = (c, colour, a) => {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      [
        [0, 1],
        [0.25, 0.72],
        [0.5, 0.36],
        [0.75, 0.11],
        [1, 0],
      ].forEach(([k, v]) => g.addColorStop(k, `rgba(${colour},${v * a})`));
      c.fillStyle = g;
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
    };
    soft(this.ctx[night], '0,0,0', power);
    soft(this.ctx[lamp], '255,255,255', 0.62 * power);
    return this;
  }
}

const FRAG = /* glsl */ `#version 300 es
precision highp float; out vec4 o;
uniform sampler2D plate[3], stock; uniform vec2 res, off[3]; uniform vec3 ink[3];
uniform float turn[3], skew[3], from[3], to[3], pitch, drawing, unit;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y);
}
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
// How much ink number i leaves at page position p (0..1080 wide, y down).
float coat(int i, float density, vec2 p){
  // each ink has its own screen angle, or the dots line up and moire
  vec2 s = rot(turn[i]) * p / pitch * 6.28318;
  float spot = .5 + .25 * (cos(s.x) + cos(s.y)), soft = 1.9 / (pitch * unit);
  float dots = density > .985 ? 1. : smoothstep(-soft, soft, density * 1.02 - .02 - spot);
  // the page is only printed as far as the drum has rolled
  float edge = p.y + 5. * (n(vec2(p.x * .05, float(i) * 9.)) - .5);
  dots *= step(from[i], edge) * step(edge, to[i]);
  float uneven = .84 + .16 * n(p * vec2(.012, .004) + drawing * 3.1 + float(i) * 40.);     // long pale streaks along the feed
  // specks the ink skipped
  float holes = smoothstep(.0, .5, n(p * .42 + drawing * 7.7 + float(i) * 17.) * 1.6 - .1 + .5 * n(p * .03 + float(i) * 5.));
  return dots * uneven * mix(.72, 1., holes);
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) / unit; vec3 c = texture(stock, p / vec2(1080., res.y / unit)).rgb;
  for (int i = 0; i < 3; i++){
    vec2 q = p + off[i] + vec2(-1., 1.) * (p.yx - 960.) * skew[i], uv = q * unit / res; float d;   // crooked: shifted and turned by a hair
    if (i == 0) d = texture(plate[0], uv).r; else if (i == 1) d = texture(plate[1], uv).r; else d = texture(plate[2], uv).r;
    c *= mix(vec3(1.), ink[i], coat(i, d, p));
  }
  o = vec4(c, 1.);
}`;

/** The machine. print(plates, options) puts one finished sheet on the canvas. */
export function press(width, height, scale = 1) {
  const W = Math.round(width * scale),
    H = Math.round(height * scale);
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H, className: 'stage' });
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false });
  if (!gl) throw new Error('No WebGL context: the graphics card is busy');
  const prog = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, '#version 300 es\nin vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }'],
    [gl.FRAGMENT_SHADER, FRAG],
  ]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(prog, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  }
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.viewport(0, 0, W, H);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(prog, 0, 'a');
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const u = (name) => gl.getUniformLocation(prog, name);
  const textures = [0, 1, 2, 3].map(() => gl.createTexture());
  const upload = (i, source) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, textures[i]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  };
  upload(3, paper(width, height, { color: [244, 238, 224], tooth: 16, fibres: 1400, seed: 4 }));
  gl.uniform1iv(u('plate'), [0, 1, 2]);
  gl.uniform1i(u('stock'), 3);
  gl.uniform2f(u('res'), W, H);
  gl.uniform1f(u('unit'), scale);
  gl.uniform3fv(
    u('ink'),
    NAMES.flatMap((k) => [1, 3, 5].map((i) => parseInt(INKS[k].slice(i, i + 2), 16) / 255)),
  );
  gl.uniform1fv(
    u('turn'),
    [45, 75, 0].map((a) => (a * Math.PI) / 180),
  );

  /** drawing: number of this drawing, so that every sheet lies a little differently. pitch: size of a dot in px.
   *  rolled: { blue: [from, to] } the part of the page, in px from the top, that the drum has already passed. */
  const print = (plates, { drawing = 0, pitch = 13, rolled = {}, slip = 1 } = {}) => {
    const j = (i, k) => (hash(drawing, i * 7 + k) - 0.5) * 2,
      home = [
        [0, 0],
        [5, -4],
        [-4, 3],
      ]; // where each drum sits, before it shakes
    NAMES.forEach((k, i) => upload(i, plates.ctx[k].canvas));
    gl.uniform2fv(
      u('off'),
      home.flatMap(([x, y], i) => [slip * (x + 1.6 * j(i, 1)), slip * (y + 1.6 * j(i, 2))]),
    );
    gl.uniform1fv(
      u('skew'),
      [0, 0.0016, -0.0012].map((a, i) => slip * (a + 0.0005 * j(i, 3))),
    );
    gl.uniform1fv(
      u('from'),
      NAMES.map((k) => rolled[k]?.[0] ?? -99),
    );
    gl.uniform1fv(
      u('to'),
      NAMES.map((k) => rolled[k]?.[1] ?? 9999),
    );
    gl.uniform1f(u('pitch'), pitch);
    gl.uniform1f(u('drawing'), drawing % 64);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.finish();
    // a busy graphics card may drop us, and then every sheet is black. Say so: the renderer starts again on these words
    if (gl.isContextLost()) throw new Error('WebGL context lost');
  };
  return { canvas, print };
}
