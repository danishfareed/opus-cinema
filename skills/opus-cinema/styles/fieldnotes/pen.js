// A steel dip nib and its holder. The tip is at the origin and the pen points along +z, so it can be leaned any way.
import { THREE, mesh, lathe, canvasTexture } from 'opus/props.js';
import { mat } from 'opus/materials.js';
import { lerp, noise } from 'opus';

const LONG = 0.46;
const HALF = 0.046;
const width = (u) =>
  u < 0.55
    ? lerp(0.004, HALF, Math.sin(((u / 0.55) * Math.PI) / 2) ** 1.5)
    : lerp(HALF, HALF * 0.92, (u - 0.55) / 0.45);

export function dipPen() {
  const nu = 60;
  const nv = 16;
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= nu; i++)
    for (let j = 0; j <= nv; j++) {
      const u = i / nu;
      const v = (j / nv) * 2 - 1;
      const r = 0.043;
      const a = (v * width(u)) / r; // a strip rolled round the holder
      pos.push(r * Math.sin(a), r * Math.cos(a) - r + 0.004 * u, u * LONG);
      uv.push(j / nv, u);
      if (i && j) {
        const p = i * (nv + 1) + j;
        const q = p - nv - 1;
        idx.push(q - 1, p - 1, p, q - 1, p, q);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // slit, breather hole, and the ink that has climbed the steel
  const map = canvasTexture(256, 1024, (x, w, h) => {
    x.fillStyle = '#c9c6bf';
    x.fillRect(0, 0, w, h);
    x.fillStyle = x.strokeStyle = '#0b0c10';
    x.lineWidth = 5;
    x.beginPath();
    x.moveTo(w / 2, h);
    x.lineTo(w / 2, h * 0.42);
    x.stroke();
    x.beginPath();
    x.ellipse(w / 2, h * 0.41, 30, 34, 0, 0, 7);
    x.fill();
    x.beginPath();
    x.moveTo(0, h);
    for (let i = 0; i <= 40; i++)
      x.lineTo((i / 40) * w, h * (0.8 + 0.04 * noise(i * 0.17, 3) - 0.04 * Math.sin((i / 40) * Math.PI)));
    x.lineTo(w, h);
    x.fill();
  });
  const rough = canvasTexture(4, 256, (x, w, h) => {
    const k = x.createLinearGradient(0, 0, 0, h);
    k.addColorStop(0, 'rgb(0,90,255)');
    k.addColorStop(0.76, 'rgb(0,90,255)');
    k.addColorStop(0.82, 'rgb(0,30,0)');
    k.addColorStop(1, 'rgb(0,26,0)');
    x.fillStyle = k;
    x.fillRect(0, 0, w, h);
  });
  rough.colorSpace = THREE.NoColorSpace;
  const steel = new THREE.MeshPhysicalMaterial({
    map,
    metalness: 1,
    roughness: 1,
    roughnessMap: rough,
    metalnessMap: rough,
    side: THREE.DoubleSide,
  });
  const pen = new THREE.Group();
  const turn = [90, 0, 0];
  pen.add(mesh(g, steel));
  const drop = mesh(new THREE.SphereGeometry(1, 24, 16), mat.gloss('#06070a'), { pos: [0, -0.001, 0.022] });
  drop.scale.set(0.0034, 0.0036, 0.03);
  pen.add(drop); // ink hanging at the tip
  pen.add(
    mesh(
      lathe(
        [
          [0, 0],
          [0.045, 0],
          [0.05, 0.02],
          [0.05, 0.2],
          [0.054, 0.21],
          [0.054, 0.25],
          [0, 0.25],
        ],
        { fillet: 0.004 },
      ),
      mat.metal('gunmetal', { rough: 0.3, wear: 0.6 }),
      { pos: [0, -0.043, LONG - 0.1], rot: turn },
    ),
  );
  pen.add(
    mesh(
      lathe(
        [
          [0, 0],
          [0.052, 0],
          [0.068, 0.22],
          [0.06, 0.7],
          [0.04, 2.1],
          [0, 2.15],
        ],
        { fillet: 0.01 },
      ),
      mat.wood({ seed: 12, dark: '#1d0f0a', light: '#4b2415', varnish: 0.8, rough: 0.4, repeat: [0.3, 1] }),
      { pos: [0, -0.043, LONG + 0.14], rot: turn },
    ),
  );
  return pen;
}
/** Lean the pen so its tip rests on a point. az: where the holder points on the paper, el: how steeply it stands. */
export function hold(pen, tip, az, el) {
  const a = (az * Math.PI) / 180;
  const e = (el * Math.PI) / 180;
  const z = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
  const x = new THREE.Vector3(0, 1, 0).cross(z).normalize();
  const y = z.clone().cross(x);
  pen.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  pen.position.set(...tip);
}
