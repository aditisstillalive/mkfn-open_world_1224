// Which places your trodden ground joins: a coarse 256² grid (8 m) of walked cells, searched breadth-first
// from each place. A link is a real path on the ground that travellers can then follow, cell by cell.
import { WEAR_RES, BENT } from './wear.js';
import { WORLD_SIZE } from '../data/places.js';

export const NET_RES = 256;
export const NET_CELL = WORLD_SIZE / NET_RES;
const BLOCK = WEAR_RES / NET_RES;

/** Mark each 8 m cell walked when any 2 m cell in it is at least `min` worn. Bridges count as walked. */
export function buildWalkedGrid(wear, min = BENT, extra = []) {
  const out = new Uint8Array(NET_RES * NET_RES), g = wear.grid;
  for (let j = 0; j < NET_RES; j++) for (let i = 0; i < NET_RES; i++) {
    let m = 0;
    for (let b = 0; b < BLOCK && !m; b++) for (let a = 0; a < BLOCK; a++) if (g[(j * BLOCK + b) * WEAR_RES + i * BLOCK + a] >= min) { m = 1; break; }
    out[j * NET_RES + i] = m;
  }
  for (const [x, z] of extra) out[cellOf(z) * NET_RES + cellOf(x)] = 1;
  return out;
}

export const cellOf = (v) => Math.max(0, Math.min(NET_RES - 1, Math.floor(v / NET_CELL)));
export const cellCentre = (c) => (c + 0.5) * NET_CELL;

/** Breadth-first search over walked cells from the cells within `r` metres of (x,z). Returns parents (-1 unseen). */
export function floodFrom(walked, x, z, r = 40) {
  const parent = new Int32Array(NET_RES * NET_RES).fill(-1), q = new Int32Array(NET_RES * NET_RES);
  let head = 0, tail = 0;
  const rc = Math.ceil(r / NET_CELL), ci = cellOf(x), cj = cellOf(z);
  for (let j = cj - rc; j <= cj + rc; j++) for (let i = ci - rc; i <= ci + rc; i++) {
    if (i < 0 || j < 0 || i >= NET_RES || j >= NET_RES) continue;
    if (Math.hypot(cellCentre(i) - x, cellCentre(j) - z) > r) continue;
    const k = j * NET_RES + i; parent[k] = k; q[tail++] = k; // the place's own ground counts, walked or not
  }
  while (head < tail) {
    const k = q[head++], i = k % NET_RES, j = (k / NET_RES) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ni = i + di, nj = j + dj;
      if ((!di && !dj) || ni < 0 || nj < 0 || ni >= NET_RES || nj >= NET_RES) continue;
      const nk = nj * NET_RES + ni;
      if (parent[nk] !== -1 || !walked[nk]) continue;
      parent[nk] = k; q[tail++] = nk;
    }
  }
  return parent;
}

/** The first reached cell within `r` metres of (x,z), or -1. */
export function reachedNear(parent, x, z, r = 40) {
  const rc = Math.ceil(r / NET_CELL), ci = cellOf(x), cj = cellOf(z);
  let best = -1, bd = 1e9;
  for (let j = cj - rc; j <= cj + rc; j++) for (let i = ci - rc; i <= ci + rc; i++) {
    if (i < 0 || j < 0 || i >= NET_RES || j >= NET_RES) continue;
    const k = j * NET_RES + i, d = Math.hypot(cellCentre(i) - x, cellCentre(j) - z);
    if (parent[k] !== -1 && d <= r && d < bd) { bd = d; best = k; }
  }
  return best;
}

/** Walk parents back from cell `k` to the flood's source, as smoothed world waypoints [x,z][]. */
export function pathTo(parent, k) {
  const cells = [];
  for (let guard = 0; k !== -1 && guard < 70000; guard++) { cells.push(k); if (parent[k] === k) break; k = parent[k]; }
  cells.reverse();
  const pts = cells.map((c) => [cellCentre(c % NET_RES), cellCentre((c / NET_RES) | 0)]);
  return smoothPath(pts, 2);
}

export function smoothPath(pts, passes) {
  let p = pts;
  for (let s = 0; s < passes; s++) p = p.map((v, i) => (i === 0 || i === p.length - 1 ? v
    : [(p[i - 1][0] + v[0] * 2 + p[i + 1][0]) / 4, (p[i - 1][1] + v[1] * 2 + p[i + 1][1]) / 4]));
  return p;
}

export const pathLength = (p) => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; };
