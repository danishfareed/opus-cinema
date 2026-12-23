// A parts list that writes itself: a number and a name in one column on the left, and a hairline to the part it means.
import { THREE } from 'opus/props.js';
import { ease } from 'opus';

const eye = new THREE.PerspectiveCamera();
/** Where a point of the set lands on the page, seen by this camera pose. The same optics as the engine: 36 mm film. */
export function project(point, { pos, look, lens, shift = [0, 0] }, { width, height }) {
  eye.aspect = width / height;
  eye.filmGauge = 36;
  eye.setFocalLength(lens);
  eye.position.set(...pos);
  eye.lookAt(...look);
  eye.updateMatrixWorld();
  const p = new THREE.Vector3(...point).project(eye);
  return [((p.x - shift[0] + 1) / 2) * width, ((1 - p.y + shift[1]) / 2) * height];
}

export function makeLabel(parent, count, name) {
  const row = document.createElement('div');
  row.className = 'part';
  row.innerHTML = `<span class="text"><b>${count}</b>${name}</span><i class="line"></i><i class="end"></i>`;
  parent.append(row);
  const [text, line, end] = row.children,
    column = row.offsetLeft;
  const width = text.offsetWidth;
  /** x, y: the point meant. k: 0 nothing .. 1 all there. The line is drawn first and the word sits down on it. */
  return (x, y, k) => {
    row.style.visibility = k > 0 ? 'visible' : 'hidden';
    row.style.transform = `translateY(${y.toFixed(2)}px)`;
    const drawn = ease.glide(Math.min(1, k * 1.7)),
      from = column + width + 22,
      reach = Math.max(0, x - from);
    line.style.transform = `translateX(${(width + 22 + reach * (1 - drawn)).toFixed(2)}px) scaleX(${(reach * drawn).toFixed(2)})`;
    end.style.transform = `translateX(${(x - column).toFixed(2)}px) scale(${Math.min(1, k * 5)})`;
    const said = ease.arrive(Math.max(0, (k - 0.45) / 0.55));
    text.style.clipPath = `inset(0 0 ${((1 - said) * 100).toFixed(1)}% 0)`;
    text.style.transform = `translateY(${((1 - said) * 40).toFixed(1)}px)`;
  };
}
