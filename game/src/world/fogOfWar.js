// The upland mist: a 256² grid (8 m cells) of what the player has seen. Walking clears a ring that widens
// with altitude, so climbing is a way to scout; a raised cairn clears its whole hill for good.
import { WORLD_SIZE } from '../data/places.js';

export const FOG_RES = 256;
export const FOG_CELL = WORLD_SIZE / FOG_RES;

export function makeFog() {
  const g = new Uint8Array(FOG_RES * FOG_RES);
  const F = { grid: g, res: FOG_RES, changed: true };
  F.reveal = (x, z, r, strength = 255) => {
    const cx = x / FOG_CELL, cz = z / FOG_CELL, rc = r / FOG_CELL;
    const i0 = Math.max(0, Math.floor(cx - rc)), i1 = Math.min(FOG_RES - 1, Math.ceil(cx + rc));
    const j0 = Math.max(0, Math.floor(cz - rc)), j1 = Math.min(FOG_RES - 1, Math.ceil(cz + rc));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cz) / rc;
      if (d >= 1) continue;
      const v = Math.min(255, Math.round(strength * Math.min(1, (1 - d) * 2.2)));
      const k = j * FOG_RES + i;
      if (v > g[k]) { g[k] = v; F.changed = true; }
    }
  };
  F.at = (x, z) => g[Math.min(FOG_RES - 1, Math.max(0, Math.floor(z / FOG_CELL))) * FOG_RES + Math.min(FOG_RES - 1, Math.max(0, Math.floor(x / FOG_CELL)))] / 255;
  F.share = () => { let n = 0; for (let k = 0; k < g.length; k++) if (g[k] > 128) n++; return n / g.length; };
  return F;
}

/** How far the walker sees through the mist: 46 m on the flat, far more from a summit. */
export const sightRadius = (heightAboveLocal) => 46 + Math.max(0, Math.min(140, heightAboveLocal * 1.4));
