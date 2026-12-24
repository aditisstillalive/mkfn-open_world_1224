// Fields round each village: a tilted grid of strips (wheat, plough, green crop or meadow) closed by hedges,
// read by the terrain shader (as a crop grid), the scatter, the hedge mesh and the grazing sheep.
import { PLACES } from '../data/places.js';

export const FIELD_CELL = [34, 22], FIELD_GRID = [16, 20], CROPS = ['', 'wheat', 'plough', 'green'];
const [CW, CH] = FIELD_CELL, R0 = 62, R1 = 170;
export const FIELD_VILLAGES = PLACES.filter((p) => p.kind === 'village').map((p, n) => ({ p, a: 0.4 + n * 1.13 }));
const hash = (i, j, n) => { const s = Math.sin(i * 127.1 + j * 311.7 + n * 74.7) * 43758.5453; return s - Math.floor(s); };
const at = (n, u, v) => { const { p, a } = FIELD_VILLAGES[n], c = Math.cos(a), s = Math.sin(a); return [p.x + u * CW * c + v * CH * s, p.z - u * CW * s + v * CH * c]; };

/** Crop index (0 meadow, 1 wheat, 2 plough, 3 green) of cell (i, j) round village n; 0 outside the ring. */
export function cropOf(n, i, j) {
  const [x, z] = at(n, i + 0.5, j + 0.5), { p } = FIELD_VILLAGES[n], r = Math.hypot(x - p.x, z - p.z);
  return r > R0 && r < R1 ? [0, 0, 1, 1, 2, 3, 3, 0][Math.floor(hash(i, j, n) * 8)] : 0;
}

/** The field at (x, z): its crop name ('' for meadow), or null outside every village's ring. */
export function fieldAt(x, z) {
  for (const [n, { p, a }] of FIELD_VILLAGES.entries()) {
    const dx = x - p.x, dz = z - p.z, r = Math.hypot(dx, dz);
    if (r < R0 || r > R1) continue;
    return { crop: CROPS[cropOf(n, Math.floor((dx * Math.cos(a) - dz * Math.sin(a)) / CW), Math.floor((dx * Math.sin(a) + dz * Math.cos(a)) / CH))] };
  }
  return null;
}

/** Crop grid for the shader: FIELD_GRID cells per village side by side, one byte each. */
export function cropGrid() {
  const [gw, gh] = FIELD_GRID, out = new Uint8Array(gw * FIELD_VILLAGES.length * gh);
  for (let n = 0; n < FIELD_VILLAGES.length; n++) for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) out[j * gw * FIELD_VILLAGES.length + n * gw + i] = cropOf(n, i - gw / 2, j - gh / 2) * 60;
  return out;
}

/** What stands in the fields: hedge runs [x0, z0, x1, z1] closing every cropped field, haystacks in the wheat,
 *  sheep [x, z, heading] in the meadows. */
export function fieldFurniture() {
  const runs = [], stacks = [], sheep = [];
  FIELD_VILLAGES.forEach((_, n) => {
    for (let i = -7; i <= 6; i++) for (let j = -9; j <= 8; j++) {
      const c = cropOf(n, i, j);
      if (c || cropOf(n, i, j - 1)) runs.push([...at(n, i, j), ...at(n, i + 1, j)]);
      if (c || cropOf(n, i - 1, j)) runs.push([...at(n, i, j), ...at(n, i, j + 1)]);
      if (c === 1) for (let k = 0; k < 3; k++) stacks.push(at(n, i + 0.25 + k * 0.25, j + 0.3 + hash(i, k, n) * 0.4));
      const [mx, mz] = at(n, i + 0.5, j + 0.5), { p } = FIELD_VILLAGES[n], r = Math.hypot(mx - p.x, mz - p.z);
      if (!c && r > R0 + 20 && r < R1 && hash(i, j, n + 3) < 0.3) for (let k = 0; k < 6; k++) sheep.push([...at(n, i + 0.2 + hash(k, j, n) * 0.6, j + 0.2 + hash(i, k, n) * 0.6), k * 1.7]);
    }
  });
  return { runs, stacks, sheep };
}
