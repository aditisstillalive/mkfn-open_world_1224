// Fields round each village: a tilted grid of strips (wheat, plough, green crop or meadow) with hedges on
// their edges, read by the ground colour, the scatter (no trees in a field) and the hedge mesh.
import { PLACES } from '../data/places.js';

const CW = 34, CH = 22, R0 = 62, R1 = 170;
const VILLAGES = PLACES.filter((p) => p.kind === 'village').map((p, n) => ({ p, a: 0.4 + n * 1.13 }));
const CROPS = [null, null, 'wheat', 'wheat', 'plough', 'green', 'green', null];
const hash = (i, j, n) => { const s = Math.sin(i * 127.1 + j * 311.7 + n * 74.7) * 43758.5453; return s - Math.floor(s); };

/** The field cell at (x, z): its crop (null for meadow), where it lies across its rows, and its village. */
export function fieldAt(x, z) {
  for (const [n, { p, a }] of VILLAGES.entries()) {
    const dx = x - p.x, dz = z - p.z, r = Math.hypot(dx, dz);
    if (r < R0 || r > R1) continue;
    const u = (dx * Math.cos(a) - dz * Math.sin(a)) / CW, v = (dx * Math.sin(a) + dz * Math.cos(a)) / CH, i = Math.floor(u), j = Math.floor(v);
    return { crop: CROPS[Math.floor(hash(i, j, n) * CROPS.length)], across: v - j, edge: Math.min(u - i, 1 - u + i, v - j, 1 - v + j) };
  }
  return null;
}

/** Hedge runs as [x0, z0, x1, z1]: the cell edges beside a cropped field, with some gaps. */
export function hedgeRuns() {
  const runs = [];
  for (const [n, { p, a }] of VILLAGES.entries()) {
    const c = Math.cos(a), s = Math.sin(a), at = (u, v) => [p.x + u * CW * c + v * CH * s, p.z - u * CW * s + v * CH * c];
    const crop = (i, j) => { const [x, z] = at(i + 0.5, j + 0.5), r = Math.hypot(x - p.x, z - p.z); return r > R0 && r < R1 && CROPS[Math.floor(hash(i, j, n) * CROPS.length)]; };
    for (let i = -6; i <= 5; i++) for (let j = -9; j <= 8; j++) {
      if ((crop(i, j) || crop(i, j - 1)) && hash(i, j, n + 9) > 0.55) runs.push([...at(i, j), ...at(i + 1, j)]);
      if ((crop(i, j) || crop(i - 1, j)) && hash(i, j, n + 17) > 0.55) runs.push([...at(i, j), ...at(i, j + 1)]);
    }
  }
  return runs;
}
