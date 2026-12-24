// Small finds: 8 per region, set in hollows and behind rises, away from the straight lines between places,
// so they reward the walker who leaves the obvious line. They glint when you are within 30 m.
import { makeRng } from '../core/noise.js';
import { PLACES, REGIONS } from '../data/places.js';
import { CURIO_KINDS } from '../data/folk.js';

export const CURIOS_PER_REGION = 8;

function distToSegment(x, z, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
  return Math.hypot(a.x + dx * t - x, a.z + dz * t - z);
}

export function placeCurios(terrain, seed = 1224) {
  const rng = makeRng(seed), out = [];
  const lines = [];
  for (const a of PLACES) for (const b of PLACES) if (a.id < b.id && a.region === b.region) lines.push([a, b]);
  REGIONS.forEach((reg, ri) => {
    let tries = 0, n = 0;
    while (n < CURIOS_PER_REGION && tries++ < 4000) {
      const x = reg.x + rng.range(-330, 330), z = reg.z + rng.range(-330, 330);
      if (x < 80 || z < 80 || x > 1968 || z > 1968 || terrain.regionAt(x, z) !== ri) continue;
      if (terrain.waterDepthAt(x, z) > 0 || terrain.bogAt(x, z) > 0.3 || terrain.slopeAt(x, z) > 0.6) continue;
      const h = terrain.heightAt(x, z);
      let around = 0; for (let k = 0; k < 8; k++) around += terrain.heightAt(x + Math.cos(k) * 40, z + Math.sin(k) * 40);
      const hollow = around / 8 - h;
      const offLine = Math.min(...lines.map(([a, b]) => distToSegment(x, z, a, b)));
      if (hollow < 0.6 && tries < 3000) continue;
      if (offLine < 70 && tries < 3500) continue;
      if (out.some((c) => Math.hypot(c.x - x, c.z - z) < 90)) continue;
      const [name, color] = CURIO_KINDS[(ri * 5 + n * 7) % CURIO_KINDS.length];
      out.push({ id: `c${ri}_${n}`, region: reg.id, x, z, name, color });
      n++;
    }
  });
  return out;
}
