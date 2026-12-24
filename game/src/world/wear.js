// The trodden map: a 1024² grid (2 m cells) of how worn the ground is. Every foot, hoof and wheel adds to it.
// 0 grass · BENT flattened grass · PATH bare earth · ROAD pale packed road. The renderer reads it as a texture.
import { WORLD_SIZE } from '../data/places.js';

export const WEAR_RES = 1024;
export const WEAR_CELL = WORLD_SIZE / WEAR_RES;
export const BENT = 40, PATH = 110, ROAD = 200;
const NET = 256, BLOCK = WEAR_RES / NET;

export function makeWear() {
  const g = new Uint8Array(WEAR_RES * WEAR_RES);
  const acc = new Float32Array(WEAR_RES * WEAR_RES); // fractional wear between whole steps
  const dirty = { x0: WEAR_RES, z0: WEAR_RES, x1: -1, z1: -1 };
  // Kept up to date as cells cross thresholds: the 8 m walked grid the road network floods, its version, and
  // how many cells are path or better (the road length), so nothing ever rescans the million cells.
  const walked = new Uint8Array(NET * NET);
  const W = { grid: g, dirty, res: WEAR_RES, walked, version: 0, pathCells: 0 };
  const note = (k, before, after) => {
    if (before < BENT && after >= BENT) { const c = ((k / WEAR_RES / BLOCK) | 0) * NET + ((k % WEAR_RES) / BLOCK | 0); if (!walked[c]) { walked[c] = 1; W.version++; } }
    if (before < PATH && after >= PATH) W.pathCells++;
  };

  /** Press a soft disc of wear (radius r metres, `amount` per second at the centre) into the ground. */
  W.stamp = (x, z, r, amount, cap = 255) => {
    // never narrower than a cell and a bit, so a line along a cell boundary wears as much as one across it
    const cx = x / WEAR_CELL, cz = z / WEAR_CELL, rc = Math.max(1.1, r / WEAR_CELL);
    const i0 = Math.max(0, Math.floor(cx - rc)), i1 = Math.min(WEAR_RES - 1, Math.ceil(cx + rc));
    const j0 = Math.max(0, Math.floor(cz - rc)), j1 = Math.min(WEAR_RES - 1, Math.ceil(cz + rc));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cz) / rc;
      if (d >= 1) continue;
      const k = j * WEAR_RES + i;
      if (g[k] >= cap) continue;
      acc[k] += amount * (1 - d * d);
      if (acc[k] >= 1) { const step = Math.floor(acc[k]), b = g[k]; acc[k] -= step; g[k] = Math.min(cap, b + step); note(k, b, g[k]); }
    }
    if (i0 < dirty.x0) dirty.x0 = i0; if (j0 < dirty.z0) dirty.z0 = j0;
    if (i1 > dirty.x1) dirty.x1 = i1; if (j1 > dirty.z1) dirty.z1 = j1;
  };
  W.at = (x, z) => {
    const i = Math.min(WEAR_RES - 1, Math.max(0, Math.floor(x / WEAR_CELL))), j = Math.min(WEAR_RES - 1, Math.max(0, Math.floor(z / WEAR_CELL)));
    return g[j * WEAR_RES + i];
  };
  /** Wear the line between two points, one stamp each metre: how a journey is replayed for shots and saves. */
  W.trace = (ax, az, bx, bz, r, amount, cap) => {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)));
    for (let s = 0; s <= n; s++) W.stamp(ax + (bx - ax) * s / n, az + (bz - az) * s / n, r, amount, cap);
  };
  W.clearDirty = () => { dirty.x0 = dirty.z0 = WEAR_RES; dirty.x1 = dirty.z1 = -1; };
  W.lengthOfRoad = () => W.pathCells * WEAR_CELL * WEAR_CELL / 3.2;
  /** Rebuild the walked grid and counts from the raw grid (after a save is loaded). */
  W.reindex = () => {
    walked.fill(0); W.pathCells = 0;
    for (let k = 0; k < g.length; k++) note(k, 0, g[k]);
    W.version++;
    dirty.x0 = dirty.z0 = 0; dirty.x1 = dirty.z1 = WEAR_RES - 1;
  };
  return W;
}

/** What the ground under a point is called, for the HUD and the movement rules. */
export const wearName = (v) => (v >= ROAD ? 'road' : v >= PATH ? 'path' : v >= BENT ? 'trodden grass' : 'grass');
