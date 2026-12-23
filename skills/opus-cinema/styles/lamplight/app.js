// The app's one screen, drawn from numbers: burn 0..1 is how much candle has gone, flame 0..1 how alive it is.
import { noise, clamp, lerp } from 'opus';
export const W = 780,
  H = 1632;
export function screen(x, { t, burn, flame, smoke = 0, task = 1 }) {
  const glow = flame * (0.93 + 0.07 * noise(t * 9, 3)),
    top = lerp(560, 1190, burn),
    cx = W / 2;
  x.fillStyle = '#0a0504';
  x.fillRect(0, 0, W, H);
  const halo = (y, r, c, a) => {
    const g = x.createRadialGradient(cx, y, 0, cx, y, r);
    g.addColorStop(0, c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = a;
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    x.globalAlpha = 1;
  };
  x.globalCompositeOperation = 'lighter';
  halo(top - 120, 900, 'rgba(190,74,12,.62)', glow);
  halo(top - 90, 420, 'rgba(255,132,34,.6)', glow);
  x.globalCompositeOperation = 'source-over';
  // candle: wax that glows from inside near the flame
  const w = 230,
    l = cx - w / 2,
    base = 1290,
    wax = x.createLinearGradient(0, top, 0, base);
  wax.addColorStop(0, `rgb(${lerp(58, 255, glow)},${lerp(44, 198, glow)},${lerp(36, 128, glow)})`);
  wax.addColorStop(
    clamp(150 / Math.max(160, base - top)),
    `rgb(${lerp(48, 226, glow)},${lerp(37, 140, glow)},${lerp(31, 74, glow)})`,
  );
  wax.addColorStop(1, `rgb(${lerp(26, 96, glow)},${lerp(20, 48, glow)},${lerp(17, 26, glow)})`);
  x.fillStyle = wax;
  x.beginPath();
  x.moveTo(l, base);
  x.lineTo(l, top + 16);
  x.quadraticCurveTo(l, top, l + 22, top + 4);
  x.quadraticCurveTo(cx, top + 30, l + w - 22, top + 2);
  x.quadraticCurveTo(l + w, top, l + w, top + 18);
  x.lineTo(l + w, base);
  x.closePath();
  x.fill();
  const side = x.createLinearGradient(l, 0, l + w, 0);
  side.addColorStop(0, 'rgba(0,0,0,.42)');
  side.addColorStop(0.3, 'rgba(0,0,0,0)');
  side.addColorStop(0.72, 'rgba(0,0,0,0)');
  side.addColorStop(1, 'rgba(0,0,0,.5)');
  x.fillStyle = side;
  x.fillRect(l, top, w, base - top);
  x.strokeStyle = '#1b0d08';
  x.lineWidth = 7;
  x.lineCap = 'round';
  x.beginPath();
  x.moveTo(cx, top + 14);
  x.quadraticCurveTo(cx + 3, top - 10, cx + 7, top - 32);
  x.stroke();
  if (glow > 0.01) {
    // flame: three nested bodies, leaning with one slow and one quick breath
    const lean = (n) => 22 * noise(t * 1.7, 5) * n + 7 * noise(t * 6.5, 6) * n,
      hgt = 268 * glow * (0.94 + 0.06 * noise(t * 5, 8));
    const body = (s, col, blur) => {
      x.save();
      x.filter = `blur(${blur}px)`;
      x.fillStyle = col;
      const y = top - 12,
        hh = hgt * s,
        ww = 52 * s * Math.sqrt(glow),
        d = lean(s);
      x.beginPath();
      x.moveTo(cx, y);
      x.bezierCurveTo(cx - ww * 1.25, y - hh * 0.18, cx - ww * 0.72 + d * 0.4, y - hh * 0.58, cx + d, y - hh);
      x.bezierCurveTo(cx + ww * 0.72 + d * 0.4, y - hh * 0.58, cx + ww * 1.25, y - hh * 0.18, cx, y);
      x.fill();
      x.restore();
    };
    x.globalCompositeOperation = 'lighter';
    body(1.12, 'rgba(255,92,10,.55)', 16);
    body(1, 'rgba(255,160,40,.9)', 6);
    body(0.72, 'rgba(255,232,160,1)', 5);
    x.globalCompositeOperation = 'source-over';
    body(0.26, 'rgba(60,80,190,.55)', 6);
  }
  if (smoke > 0)
    for (let i = 0; i < 60; i++) {
      const u = i / 60,
        y = top - 40 - u * 620 * smoke,
        a = 0.1 * (1 - u) * clamp(smoke * 3 - u * 1.5);
      x.fillStyle = `rgba(214,206,200,${a})`;
      x.beginPath();
      x.arc(cx + 8 + 70 * u * noise(u * 3.2 - t * 1.1, 12), y, 7 + 30 * u, 0, 7);
      x.fill();
    }
  const s = Math.round(1500 * (1 - burn)),
    clock = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  x.textAlign = 'center';
  x.fillStyle = `rgba(255,226,190,${0.35 + 0.6 * flame})`;
  x.font = '400 128px "Hedvig Letters Serif"';
  x.fontVariantCaps = 'normal';
  x.fillText(clock, cx, 1500);
  x.fillStyle = `rgba(255,214,170,${0.5 * task * (0.3 + 0.7 * flame)})`;
  x.font = '400 36px "Hedvig Letters Serif"';
  x.fillText('Write the chapter', cx, 250);
}
