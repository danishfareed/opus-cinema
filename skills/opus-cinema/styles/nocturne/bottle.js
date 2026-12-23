import { THREE, mesh, slab, block, lathe, canvasTexture } from 'opus/props.js';
import { mat, maps } from 'opus/materials.js';

// Modelled in decimetres so the lens numbers stay sensible: the bottle is about 1.1 units tall.
export function bottle() {
  const g = new THREE.Group(),
    W = 0.78,
    H = 0.92,
    D = 0.34;
  const glass = mat.glass({ ior: 1.52, tint: '#f4efe6', depth: 3.2, thickness: 0.3 });
  g.add(mesh(slab(W, H, D, 0.09, 0.028), glass, { pos: [0, H / 2, 0] }));
  // The liquid sits in a thick-walled cavity: that heavy base is what reads as expensive.
  const juice = mat.liquid({ color: '#d9791a', depth: 0.42, ior: 1.36 }),
    top = 0.68;
  g.add(mesh(slab(W - 0.13, top - 0.17, D - 0.13, 0.05, 0.02), juice, { pos: [0, 0.17 + (top - 0.17) / 2, 0] }));
  g.add(
    mesh(
      lathe(
        [
          [0, 0],
          [0.012, 0],
          [0.012, 0.6],
          [0, 0.6],
        ],
        { fillet: 0 },
      ),
      mat.glass({ tint: '#ffffff', depth: 2 }),
      { pos: [0, 0.22, 0], cast: false },
    ),
  ); // dip tube
  const brass = mat.metal('brass', { rough: 0.3, wear: 0.35, brushed: true, seed: 4 });
  brass.roughnessMap.repeat.set(1, 1);
  g.add(
    mesh(
      lathe(
        [
          [0, 0],
          [0.135, 0],
          [0.135, 0.05],
          [0.118, 0.055],
          [0.118, 0.085],
          [0, 0.085],
        ],
        { fillet: 0.008 },
      ),
      mat.metal('brass', { rough: 0.16, wear: 0.3 }),
      { pos: [0, H, 0] },
    ),
  );
  g.add(
    mesh(
      lathe(
        [
          [0, 0],
          [0.17, 0],
          [0.17, 0.3],
          [0, 0.3],
        ],
        { fillet: 0.022 },
      ),
      brass,
      { pos: [0, H + 0.085, 0] },
    ),
  );
  // Small applied plate, letterpressed. Text is a texture so it lives in the light like everything else.
  const label = canvasTexture(1024, 512, (x, w, h) => {
    x.fillStyle = '#11100e';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#d8b56c';
    x.textAlign = 'center';
    x.font = '500 118px "Cormorant Garamond"';
    x.letterSpacing = '26px';
    x.fillText('NOCTURNE', w / 2 + 13, 262);
    x.font = '500 46px "Cormorant Garamond"';
    x.letterSpacing = '16px';
    x.fillText('EAU DE PARFUM', w / 2 + 8, 356);
    x.strokeStyle = '#d8b56c';
    x.lineWidth = 3;
    x.strokeRect(34, 34, w - 68, h - 68);
  });
  const plate = new THREE.MeshPhysicalMaterial({ map: label, roughness: 0.34, metalness: 0.55, clearcoat: 0.3 });
  const face = new THREE.PlaneGeometry(0.4, 0.2);
  g.add(
    mesh(slab(0.41, 0.21, 0.012, 0.008, 0.002), mat.metal('brass', { rough: 0.3 }), { pos: [0, 0.42, D / 2 + 0.006] }),
  );
  g.add(mesh(face, plate, { pos: [0, 0.42, D / 2 + 0.0135], cast: false }));
  return g;
}
export function slate() {
  // wet black stone
  const m = mat.stone({ seed: 12, wet: 0.85, dark: '#08090a', light: '#24272a', repeat: [3, 3] });
  m.clearcoat = 0.6;
  m.clearcoatRoughness = 0.12;
  return mesh(new THREE.CylinderGeometry(5, 5, 0.1, 96), m, { pos: [0, -0.05, 0], cast: false });
}
