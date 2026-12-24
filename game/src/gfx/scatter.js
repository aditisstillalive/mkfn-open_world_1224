// Woods, boulders, gorse, reeds and near grass, instanced per region's data.
import { MeshBuilder } from './meshBuilder.js';
import { CELL } from '../world/terrain.js';
import { makeRng, fbm } from '../core/noise.js';
import { REGIONS, PLACES, FORDS } from '../data/places.js';
import { groundColor } from './terrainMesh.js';
import { fieldAt } from '../world/fields.js';

export function scatterMeshes() {
  const pine = new MeshBuilder().cyl(0, -0.5, 0, 0.35, 0.25, 3, 6, [0.35, 0.25, 0.17]);
  for (let i = 0; i < 4; i++) pine.cyl(0, 2 + i * 2.6, 0, 3.4 - i * 0.75, 0.2, 4 - i * 0.5, 8, [0.2 + i * 0.02, 0.34 + i * 0.02, 0.22]);
  const oak = new MeshBuilder().cyl(0, -0.5, 0, 0.6, 0.4, 4.5, 7, [0.38, 0.28, 0.19])
    .sphere(0, 7, 0, 4.2, [0.3, 0.45, 0.2], 9, 0.85).sphere(2.2, 6, 1, 2.8, [0.33, 0.48, 0.22], 7, 0.85).sphere(-2, 6.4, -1.2, 3, [0.28, 0.42, 0.19], 7, 0.85);
  // a tall narrow fir, and an ash: tall trunk, a high loose crown
  const fir = new MeshBuilder().cyl(0, -0.5, 0, 0.3, 0.15, 4, 5, [0.33, 0.24, 0.16], 0, false);
  for (let i = 0; i < 5; i++) fir.cyl(0, 2.2 + i * 2.3, 0, 2 - i * 0.32, 0, 3.4 - i * 0.3, 7, [0.17 + i * 0.02, 0.3 + i * 0.02, 0.2]);
  const ash = new MeshBuilder().cyl(0, -0.5, 0, 0.45, 0.25, 8, 6, [0.42, 0.36, 0.28], 0, false)
    .sphere(0, 9.5, 0, 2.8, [0.36, 0.5, 0.24], 7, 1.2).sphere(1.6, 7.4, 0.6, 2, [0.33, 0.47, 0.22], 7).sphere(-1.4, 8, -0.8, 2.1, [0.38, 0.52, 0.25], 7);
  const birch = new MeshBuilder().cyl(0, -0.5, 0, 0.25, 0.15, 8, 6, [0.88, 0.86, 0.8]).sphere(0, 8, 0, 2.2, [0.5, 0.62, 0.28], 7, 1.6);
  const rock = new MeshBuilder().sphere(0, 0, 0, 1.2, [0.56, 0.55, 0.52], 6, 0.65).sphere(0.8, 0.1, 0.4, 0.7, [0.5, 0.5, 0.48], 5, 0.7);
  const gorse = new MeshBuilder().sphere(0, 0.3, 0, 1.1, [0.32, 0.4, 0.2], 6, 0.7).sphere(0.6, 0.6, 0.3, 0.4, [0.9, 0.78, 0.2], 4, 0.8).sphere(-0.5, 0.7, -0.2, 0.35, [0.9, 0.8, 0.25], 4, 0.8);
  const reeds = new MeshBuilder();
  for (let i = 0; i < 5; i++) { const a = i * 1.26, r = 0.3 + (i % 3) * 0.25; reeds.at(Math.cos(a) * r, 0, Math.sin(a) * r, a, 1, 0.12 * (i % 2 ? 1 : -1)).cyl(0, 0, 0, 0.04, 0.03, 1.8 + (i % 3) * 0.4, 3, [0.55, 0.52, 0.3], 0, false);
    if (i % 2 < 1) reeds.cyl(0, 1.9, 0, 0.07, 0.05, 0.35, 3, [0.4, 0.28, 0.16], 0, false); reeds.at(); }
  const tuft = new MeshBuilder(), W = [1, 1, 1];
  // thin blades leaning out from a root
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4, r = 0.05 + (i % 3) * 0.05, c = Math.cos(a), sn = Math.sin(a), h = 0.75 + (i % 4) * 0.12, lean = 0.22 + (i % 2) * 0.12;
    tuft.tri([c * r - sn * 0.035, 0, sn * r + c * 0.035], [c * r + sn * 0.035, 0, sn * r - c * 0.035], [c * (r + lean), h, sn * (r + lean)], W);
  }
  // far grass: tussocks, flowers, grazing sheep
  const clump = new MeshBuilder().cyl(0, 0, 0, 0.5, 0, 0.6, 3, [0.55, 0.66, 0.28], 0, false);
  const flowers = new MeshBuilder().cyl(-0.5, 0, 0, 0.18, 0, 0.3, 3, [1, 1, 1], 0.12, false).cyl(0.5, 0, 0.4, 0.18, 0, 0.3, 3, [1, 1, 1], 0.12, false);
  const sheep = new MeshBuilder().sphere(0, 0.75, 0, 0.62, [0.9, 0.88, 0.82], 4, 0.72).cyl(0, 0.25, 0.7, 0.14, 0.22, 0.45, 3, [0.2, 0.18, 0.17], 0, false);
  return Object.fromEntries(Object.entries({ pine, fir, oak, ash, birch, rock, gorse, reeds, tuft, clump, flowers, sheep }).map(([k, b]) => [k, b.data()]));
}

/** Instances (x,y,z,yaw, scale,r,g,b, sway,dy1,dy2,dy3) per scatter kind; the first five are trees. dyN: down to
 *  the ground mesh at LOD N; sway in (0, 0.9) gives way to wear, 0.5 (far grass) shows past the near tufts. */
export function scatterInstances(T, seed = 5) {
  const rng = makeRng(seed), r2 = makeRng(seed + 9), out = { pine: [], fir: [], oak: [], ash: [], birch: [], rock: [], gorse: [], reeds: [], clump: [], flowers: [], sheep: [] };
  const clear = (x, z) => PLACES.every((p) => Math.hypot(p.x - x, p.z - z) > (p.kind === 'village' ? 85 : 26)) && FORDS.every((f) => Math.hypot(f.x - x, f.z - z) > 30);
  // each region's woods have their own cast
  const TINT = { commons: [1, 1, 0.95], fen: [1.05, 1.02, 0.75], downs: [1.08, 1.05, 0.85], bracken: [1.35, 0.92, 0.55], tarns: [0.78, 0.95, 1.05], fells: [0.9, 0.94, 0.9] };
  const lodY = (x, z, st) => { const c = CELL * st, u = x / c, w = z / c, i = Math.floor(u), j = Math.floor(w), f = u - i, e = w - j, H = (a, b) => T.heightAt((i + a) * c, (j + b) * c);
    return f + e < 1 ? H(0, 0) + (H(1, 0) - H(0, 0)) * f + (H(0, 1) - H(0, 0)) * e : H(1, 1) + (H(0, 1) - H(1, 1)) * (1 - f) + (H(1, 0) - H(1, 1)) * (1 - e); };
  const add = (kind, x, z, s, sway, sink = 0.2, t = kind === 'rock' ? [1, 1, 1] : TINT[REGIONS[T.regionAt(x, z)].id]) => {
    const g = sway > 0 && sway < 0.9 && kind !== 'gorse' ? r2 : rng, v = 0.85 + g() * 0.3, h = T.heightAt(x, z);
    out[kind].push(x, h - sink * s, z, g() * 6.28, s, v * t[0], v * t[1], v * t[2], sway, lodY(x, z, 2) - h, lodY(x, z, 4) - h, lodY(x, z, 8) - h);
  };
  for (let n = 0; n < 60000; n++) {
    const x = 40 + rng() * 1968, z = 40 + rng() * 1968;
    const reg = REGIONS[T.regionAt(x, z)], slope = T.slopeAt(x, z), h = T.heightAt(x, z);
    if (T.waterDepthAt(x, z) > 0 || !clear(x, z) || fieldAt(x, z)?.crop) continue;
    const wood = fbm(x / 220, z / 220, 3, 61), roll = rng();
    if (T.bogAt(x, z) > 0.35) { if (roll < 0.09) add('reeds', x, z, 1 + rng() * 0.5, 1, 0); continue; }
    if (slope < 0.45 && h < 330 && wood > 0.7 - reg.trees * 0.25 && roll < 0.42) {
      const k = rng(), kind = ['tarns', 'fells', 'bracken'].includes(reg.id) ? (k < 0.45 ? 'pine' : k < 0.8 ? 'fir' : 'birch') : reg.id === 'fen' ? 'birch' : k < 0.5 ? 'oak' : k < 0.75 ? 'ash' : 'birch';
      // saplings among the grown, a few old giants
      add(kind, x, z, rng() < 0.15 ? 0.45 + rng() * 0.25 : 0.75 + rng() * rng() * 0.9, 1, 0.2 + slope);
      continue;
    }
    if ((slope > 0.35 || reg.rough > 0.3 || reg.id === 'downs') && roll < 0.035) { add('rock', x, z, 0.6 + rng() * 1.8, 0, 0.35); continue; }
    if (roll < 0.02 && h < 300) add('gorse', x, z, 0.8 + rng() * 0.6, 0.3, 0.1);
    // open grass: tussocks in damp patches, flowers in drifts, now and then a flock
    else if (slope < 0.7 && h < 260 && roll > 0.035) {
      const patch = fbm(x / 45, z / 45, 2, 71), near = (kind, n, r, ...a) => { for (let k = 0; k < n; k++) { const u = x + (r2() - 0.5) * r, w = z + (r2() - 0.5) * r; if (!T.waterDepthAt(u, w) && !fieldAt(u, w)?.crop) add(kind, u, w, ...a); } };
      if (roll < 0.035 + 0.09 * patch) near('clump', 3, 6, 0.8 + r2() * 0.7, 0.5, 0.1);
      else if (roll > 0.97 && patch > 0.55) near('flowers', 4, 8, 1 + r2(), 0.5, 0, FLOWERS[Math.floor(r2() * 4)]);
      else if (roll > 0.994 && reg.id !== 'fen') near('sheep', 4 + r2() * 4, 22, 1, 0.05, 0, [1, 1, 1]);
    }
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, new Float32Array(v)]));
}

const FLOWERS = [[1.25, 1.22, 1.1], [1.3, 1.05, 0.3], [0.85, 0.55, 1.05], [1.2, 0.5, 0.4]];

/** Near ground cover on a stable jittered grid within `radius` (rebuilt as the walker moves): grass, crops,
 *  heather and flowers, and [stones]. */
export function grassAround(T, cx, cz, radius = 42) {
  const out = [], stones = [], step = 1.15, i0 = Math.floor((cx - radius) / step), i1 = Math.ceil((cx + radius) / step);
  const j0 = Math.floor((cz - radius) / step), j1 = Math.ceil((cz + radius) / step);
  const frac = (v) => v - Math.floor(v);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const jx = frac(Math.sin(i * 12.9898 + j * 78.233) * 43758.5453), jz = frac(Math.sin(i * 39.34 + j * 11.13) * 24634.6345);
    const x = (i + jx) * step, z = (j + jz) * step;
    const r = Math.hypot(x - cx, z - cz);
    if (r > radius || T.waterDepthAt(x, z) > 0) continue;
    const col = groundColor(T, x, z), y = T.heightAt(x, z), k = frac(Math.sin(i * 7.13 + j * 3.71) * 9631.17);
    // rocky ground breaks into stones with grass between
    if (col[3] > 0.5 || T.slopeAt(x, z) > 0.6) {
      if (k < 0.4) stones.push(x, y - 0.2, z, jx * 6.28, 0.25 + jz * 0.55, 0.9, 0.88, 0.85, 0, 0, 0, 0);
      else for (let m = 0; m < 4; m++) {
        const fl = m === 0 && k > 0.9, gc = fl ? FLOWERS[Math.floor(jz * 4)] : [0.34 + jz * 0.1, 0.46 + jx * 0.08, 0.2];
        out.push(x + (m % 2 - 0.5) * 0.6, T.heightAt(x + (m % 2 - 0.5) * 0.6, z + (m >> 1) * 0.5) - 0.05, z + (m >> 1) * 0.5, jx * 6.28 + m, fl ? 0.2 : 0.22 + 0.1 * ((m + i) % 3), ...gc, 0, 0, 0, 0);
      }
      continue;
    }
    // fields: wheat, bare plough, short green
    const crop = fieldAt(x, z)?.crop;
    if (crop) {
      if (crop !== 'plough') out.push(x, y - 0.05, z, jx * 6.28, crop === 'wheat' ? 0.5 + jz * 0.15 : 0.22, ...(crop === 'wheat' ? [0.86, 0.72, 0.36] : [0.42, 0.6, 0.24]), 0, 0, 0, 0);
      continue;
    }
    const tall = fbm(x / 9, z / 9, 2, 4), dry = fbm(x / 23, z / 23, 2, 8), heath = fbm(x / 17, z / 17, 2, 12);
    let s = (0.2 + jz * 0.2) * (0.55 + 1.1 * tall), c = [col[0] * 1.15, col[1] * 1.15, col[2]];
    const d = Math.max(0, Math.min(1, (dry - 0.45) * 2.5)) * 0.6;
    c = c.map((v, n) => v + ([0.86, 0.76, 0.44][n] - v) * d);
    if (heath > 0.68) { c = [0.5, 0.3, 0.42].map((v) => v * (0.85 + k * 0.4)); s *= 0.65; }
    if (k < 0.07) { c = FLOWERS[Math.floor(jx * 4)]; s = 0.17 + jz * 0.06; } else if (k > (r < 25 ? 0.95 : 0.985)) stones.push(x + 0.4, y - 0.05, z, jx * 6.28, 0.08 + jz * 0.15, 0.74, 0.72, 0.68, 0, 0, 0, 0);
    // tall stems gone to seed, pale heads over the green
    else if (k > 0.82 && k < 0.9) { c = [0.82, 0.76, 0.52]; s *= 1.7; }
    out.push(x, y - 0.05, z, jx * 6.28, r < 3 ? s * 0.6 : s, c[0], c[1], c[2], 0, 0, 0, 0);
    // close by, a second, uneven tuft in each cell
    if (r < 25 && k > 0.3) out.push(x + 0.55 - jz, y - 0.05, z + 0.5 - jx, jz * 6.28, s * (0.6 + k * 0.7), c[0] * 0.9, c[1] * 0.95, c[2], 0, 0, 0, 0);
  }
  return [new Float32Array(out), new Float32Array(stones)];
}
