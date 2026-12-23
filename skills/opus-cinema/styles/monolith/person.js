// The person on the chair, seen from the side, drawn by hand in metres (feet at y = 0, facing left).
// The picture is not the drawing itself but three measurements of it, which the shader lights:
// red = is there a body here, green = does this edge face the light, blue = how pale is the cloth.
const SPAN = 1.6; // the canvas covers 1.6 × 1.6 metres

// A closed shape that flows through the middle of every pair of points.
function shape(points) {
  const p = new Path2D(),
    n = points.length,
    mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  p.moveTo(...mid(points[n - 1], points[0]));
  points.forEach((q, i) => p.quadraticCurveTo(...q, ...mid(q, points[(i + 1) % n])));
  p.closePath();
  return p;
}
function strip(points, width) {
  // a ribbon or a stick with changing width
  const side = (s) =>
    points.map(([x, y], i) => {
      const a = points[Math.max(0, i - 1)],
        b = points[Math.min(points.length - 1, i + 1)];
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        l = Math.hypot(dx, dy) || 1,
        w = (s * width(i / (points.length - 1))) / 2;
      return [x - (dy / l) * w, y + (dx / l) * w];
    });
  const p = new Path2D();
  [...side(1), ...side(-1).reverse()].forEach((q, i) => (i ? p.lineTo(...q) : p.moveTo(...q)));
  p.closePath();
  return p;
}
const stick = (a, b, w0, w1 = w0) => strip([a, b], (k) => w0 + (w1 - w0) * k);

const COAT = shape([
  [-0.035, 1.125],
  [-0.085, 1.04],
  [-0.115, 0.92],
  [-0.12, 0.78],
  [-0.17, 0.685],
  [-0.33, 0.655],
  [-0.475, 0.63],
  [-0.56, 0.555],
  [-0.555, 0.455],
  [-0.52, 0.345],
  [-0.505, 0.275],
  [-0.36, 0.255],
  [-0.3, 0.3],
  [-0.265, 0.4],
  [-0.1, 0.44],
  [0.1, 0.44],
  [0.225, 0.395],
  [0.25, 0.27],
  [0.33, 0.235],
  [0.335, 0.33],
  [0.275, 0.48],
  [0.225, 0.62],
  [0.215, 0.78],
  [0.235, 0.93],
  [0.205, 1.04],
  [0.115, 1.115],
]);
const ARM = shape([
  [0.055, 1.055],
  [-0.02, 0.96],
  [-0.06, 0.84],
  [-0.085, 0.745],
  [-0.17, 0.715],
  [-0.285, 0.7],
  [-0.355, 0.69],
  [-0.37, 0.655],
  [-0.29, 0.628],
  [-0.15, 0.61],
  [0.02, 0.6],
  [0.09, 0.64],
  [0.11, 0.78],
  [0.125, 0.93],
]);
const HAND = shape([
  [-0.33, 0.7],
  [-0.4, 0.685],
  [-0.44, 0.655],
  [-0.425, 0.63],
  [-0.35, 0.632],
  [-0.32, 0.655],
]);
const boot = (x) =>
  shape([
    [x - 0.065, 0.3],
    [x - 0.07, 0.17],
    [x - 0.125, 0.115],
    [x - 0.215, 0.085],
    [x - 0.245, 0.03],
    [x - 0.22, 0.0],
    [x - 0.05, 0.0],
    [x + 0.045, 0.0],
    [x + 0.055, 0.06],
    [x + 0.035, 0.16],
    [x + 0.04, 0.3],
  ]);
// head and hat, around the top of the neck
const HEAD = shape([
  [-0.03, 0.0],
  [-0.045, 0.045],
  [-0.09, 0.04],
  [-0.108, 0.062],
  [-0.1, 0.085],
  [-0.11, 0.1],
  [-0.103, 0.117],
  [-0.142, 0.124],
  [-0.128, 0.152],
  [-0.108, 0.176],
  [-0.11, 0.205],
  [-0.09, 0.25],
  [0.0, 0.285],
  [0.085, 0.25],
  [0.108, 0.17],
  [0.088, 0.09],
  [0.075, 0.0],
  [0.07, -0.06],
  [-0.02, -0.06],
]);
const HAT = shape([
  [-0.128, 0.198],
  [-0.132, 0.235],
  [-0.112, 0.262],
  [-0.085, 0.305],
  [-0.02, 0.342],
  [0.06, 0.322],
  [0.112, 0.262],
  [0.13, 0.205],
  [0.14, 0.165],
  [0.12, 0.128],
  [0.095, 0.13],
  [0.01, 0.172],
  [-0.08, 0.194],
]);

/** gaze: 0 looks ahead, 1 looks up. wind: seconds, for the scarf. */
export function drawPerson(ctx, { gaze, wind }) {
  const size = ctx.canvas.width,
    k = size / SPAN;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  ctx.setTransform(k, 0, 0, -k, size / 2, size);
  // Fill a part, then light the band that would be uncovered if the part moved away from the lamp.
  const part = (path, cloth, rim = 1, depth = 0.011) => {
    ctx.fillStyle = `rgb(255 0 ${cloth})`;
    ctx.fill(path);
    ctx.save();
    ctx.clip(path);
    ctx.filter = `blur(${(size * 0.0035).toFixed(1)}px)`;
    const band = new Path2D();
    band.rect(-2, -2, 4, 4);
    band.addPath(path, new DOMMatrix([1, 0, 0, 1, depth, -depth * 0.25]));
    ctx.fillStyle = `rgb(255 ${Math.round(255 * rim)} ${cloth})`;
    ctx.fill(band, 'evenodd');
    ctx.restore();
  };
  // the far side of the chair, then the far boot
  part(stick([-0.17, 0.43], [-0.18, 0.0], 0.024, 0.018), 20, 0.5, 0.008);
  part(stick([0.17, 0.43], [0.23, 0.0], 0.026, 0.02), 20, 0.5, 0.008);
  part(boot(-0.33), 40, 0.5);
  part(stick([0.225, 0.42], [0.33, 0.93], 0.034, 0.028), 34, 0.8, 0.008);
  part(stick([-0.245, 0.432], [0.255, 0.432], 0.036), 46, 0.9, 0.008);
  part(boot(-0.44), 60, 0.9);
  part(COAT, 80);
  part(HAND, 170, 0.5, 0.01);
  part(ARM, 90, 0.14, 0.01);
  part(stick([-0.215, 0.43], [-0.235, 0.0], 0.028, 0.02), 46, 1, 0.008);
  part(stick([0.215, 0.43], [0.29, 0.0], 0.03, 0.022), 46, 1, 0.008);
  part(stick([-0.226, 0.2], [0.25, 0.2], 0.017), 40, 0.8, 0.006);

  // the loose end of the scarf: a wave that runs outward and grows
  const tail = Array.from({ length: 24 }, (_, i) => {
    const q = i / 23;
    return [
      0.13 + 0.47 * q,
      1.115 - 0.1 * q + 0.012 * Math.sin(wind * 2.1) + 0.07 * q * Math.sin(7.5 * q - wind * 6.2),
    ];
  });
  part(
    strip(tail, (q) => 0.078 * (1 - q * q * 0.72)),
    105,
    0.3,
    0.01,
  );

  ctx.save();
  ctx.translate(0.045, 1.135);
  ctx.rotate(-0.1 - 0.42 * gaze);
  part(HEAD, 190, 1, 0.01);
  part(HAT, 100, 0.5, 0.01);
  ctx.restore();
  part(
    shape([
      [-0.085, 1.105],
      [-0.07, 1.165],
      [0.02, 1.18],
      [0.12, 1.185],
      [0.165, 1.14],
      [0.15, 1.08],
      [0.04, 1.055],
      [-0.06, 1.065],
    ]),
    115,
    0.5,
    0.01,
  );
}
