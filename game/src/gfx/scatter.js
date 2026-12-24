// Woods, boulders, gorse, reeds and near-field grass, drawn instanced and placed by each region's data.
import { MeshBuilder } from './meshBuilder.js';
import { makeRng, fbm } from '../core/noise.js';
import { REGIONS, PLACES, FORDS } from '../data/places.js';
import { groundColor } from './terrainMesh.js';
import { fieldAt } from '../world/fields.js';

export function scatterMeshes() {
  const pine = new MeshBuilder().cyl(0, -0.5, 0, 0.35, 0.25, 3, 6, [0.35, 0.25, 0.17]);
  for (let i = 0; i < 4; i++) pine.cyl(0, 2 + i * 2.6, 0, 3.4 - i * 0.75, 0.2, 4 - i * 0.5, 8, [0.2 + i * 0.02, 0.34 + i * 0.02, 0.22]);
  const oak = new MeshBuilder().cyl(0, -0.5, 0, 0.6, 0.4, 4.5, 7, [0.38, 0.28, 0.19])
    .sphere(0, 7, 0, 4.2, [0.3, 0.45, 0.2], 9, 0.85).sphere(2.2, 6, 1, 2.8, [0.33, 0.48, 0.22], 7, 0.85).sphere(-2, 6.4, -1.2, 3, [0.28, 0.42, 0.19], 7, 0.85);
  const birch = new MeshBuilder().cyl(0, -0.5, 0, 0.25, 0.15, 8, 6, [0.88, 0.86, 0.8]).sphere(0, 8, 0, 2.2, [0.5, 0.62, 0.28], 7, 1.6);
  const rock = new MeshBuilder().sphere(0, 0, 0, 1.2, [0.56, 0.55, 0.52], 6, 0.65).sphere(0.8, 0.1, 0.4, 0.7, [0.5, 0.5, 0.48], 5, 0.7);
  const gorse = new MeshBuilder().sphere(0, 0.3, 0, 1.1, [0.32, 0.4, 0.2], 6, 0.7).sphere(0.6, 0.6, 0.3, 0.4, [0.9, 0.78, 0.2], 4, 0.8).sphere(-0.5, 0.7, -0.2, 0.35, [0.9, 0.8, 0.25], 4, 0.8);
  const reeds = new MeshBuilder();
  for (let i = 0; i < 7; i++) { const a = i * 0.9, r = 0.3 + (i % 3) * 0.25; reeds.at(Math.cos(a) * r, 0, Math.sin(a) * r, a, 1, 0.12 * (i % 2 ? 1 : -1)).box(0, 0, 0, 0.06, 1.8 + (i % 3) * 0.4, 0.06, [0.55, 0.52, 0.3]).box(0, 1.9, 0, 0.12, 0.35, 0.12, [0.4, 0.28, 0.16]).at(); }
  const tuft = new MeshBuilder(), W = [1, 1, 1];
  // a clump of thin blades leaning out from its root, each a narrow sliver (both faces drawn)
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4, r = 0.05 + (i % 3) * 0.05, c = Math.cos(a), sn = Math.sin(a), h = 0.75 + (i % 4) * 0.12, lean = 0.22 + (i % 2) * 0.12;
    tuft.tri([c * r - sn * 0.035, 0, sn * r + c * 0.035], [c * r + sn * 0.035, 0, sn * r - c * 0.035], [c * (r + lean), h, sn * (r + lean)], W);
  }
  return Object.fromEntries(Object.entries({ pine, oak, birch, rock, gorse, reeds, tuft }).map(([k, b]) => [k, b.data()]));
}

/** Instance lists (x,y,z,yaw, scale,r,g,b, sway,0,0,0) for each scatter kind across the whole upland. */
export function scatterInstances(T, seed = 5) {
  const rng = makeRng(seed), out = { pine: [], oak: [], birch: [], rock: [], gorse: [], reeds: [] };
  const clear = (x, z) => PLACES.every((p) => Math.hypot(p.x - x, p.z - z) > (p.kind === 'village' ? 85 : 26)) && FORDS.every((f) => Math.hypot(f.x - x, f.z - z) > 30);
  // each region's woods have their own cast: green oaks on the commons, rusting birch on the moor, blue pines by the tarns
  const TINT = { commons: [1, 1, 0.95], fen: [1.05, 1.02, 0.75], downs: [1.08, 1.05, 0.85], bracken: [1.35, 0.92, 0.55], tarns: [0.78, 0.95, 1.05], fells: [0.9, 0.94, 0.9] };
  const add = (kind, x, z, s, sway, sink = 0.2) => {
    const v = 0.85 + rng() * 0.3, t = kind === 'rock' ? [1, 1, 1] : TINT[REGIONS[T.regionAt(x, z)].id];
    out[kind].push(x, T.heightAt(x, z) - sink * s, z, rng() * 6.28, s, v * t[0], v * t[1], v * t[2], sway, 0, 0, 0);
  };
  for (let n = 0; n < 60000; n++) {
    const x = 40 + rng() * 1968, z = 40 + rng() * 1968;
    const reg = REGIONS[T.regionAt(x, z)], slope = T.slopeAt(x, z), h = T.heightAt(x, z);
    if (T.waterDepthAt(x, z) > 0 || !clear(x, z) || fieldAt(x, z)?.crop) continue;
    const wood = fbm(x / 220, z / 220, 3, 61), roll = rng();
    if (T.bogAt(x, z) > 0.35) { if (roll < 0.09) add('reeds', x, z, 1 + rng() * 0.5, 1, 0); continue; }
    if (slope < 0.45 && h < 330 && wood > 0.7 - reg.trees * 0.25 && roll < 0.42) {
      const kind = ['tarns', 'fells', 'bracken'].includes(reg.id) ? (rng() < 0.8 ? 'pine' : 'birch') : reg.id === 'fen' ? 'birch' : rng() < 0.75 ? 'oak' : 'birch';
      add(kind, x, z, 0.8 + rng() * 0.7, 1);
      continue;
    }
    if ((slope > 0.35 || reg.rough > 0.3 || reg.id === 'downs') && roll < 0.035) { add('rock', x, z, 0.6 + rng() * 1.8, 0, 0.35); continue; }
    if (roll < 0.02 && h < 300) add('gorse', x, z, 0.8 + rng() * 0.6, 0.3, 0.1);
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, new Float32Array(v)]));
}

const FLOWERS = [[1.25, 1.22, 1.1], [1.3, 1.05, 0.3], [0.85, 0.55, 1.05], [1.2, 0.5, 0.4]];

/** Near-field ground cover on a stable jittered grid within `radius` of a point (rebuilt as the walker moves):
 *  grass tufts of varied height and colour, heather patches and flowers, and [stones] for the scatter pass. */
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
    // steep or rocky ground breaks into angular rocks with grass between them
    if (col[3] > 0.5 || T.slopeAt(x, z) > 0.6) {
      if (k < 0.4) stones.push(x, y - 0.2, z, jx * 6.28, 0.25 + jz * 0.55, 0.9, 0.88, 0.85, 0, 0, 0, 0);
      else for (let m = 0; m < 4; m++) {
        const fl = m === 0 && k > 0.9, gc = fl ? FLOWERS[Math.floor(jz * 4)] : [0.34 + jz * 0.1, 0.46 + jx * 0.08, 0.2];
        out.push(x + (m % 2 - 0.5) * 0.6, T.heightAt(x + (m % 2 - 0.5) * 0.6, z + (m >> 1) * 0.5) - 0.05, z + (m >> 1) * 0.5, jx * 6.28 + m, fl ? 0.2 : 0.22 + 0.1 * ((m + i) % 3), ...gc, 0, 0, 0, 0);
      }
      continue;
    }
    // in a field: stalks of wheat, bare plough, short green crop
    const crop = fieldAt(x, z)?.crop;
    if (crop) {
      if (crop !== 'plough') out.push(x, y - 0.05, z, jx * 6.28, crop === 'wheat' ? 0.5 + jz * 0.15 : 0.22, ...(crop === 'wheat' ? [0.86, 0.72, 0.36] : [0.42, 0.6, 0.24]), 0, 0, 0, 0);
      continue;
    }
    // close by, short grass grows dense
    if (r < 14) for (const o of [0.5]) out.push(x + o * step * (jz - 0.5) * 2, y - 0.05, z + o * step, jx * 9 + o, 0.14 + o * 0.12, col[0] * 1.1, col[1] * 1.15, col[2], 0, 0, 0, 0);
    const tall = fbm(x / 9, z / 9, 2, 4), dry = fbm(x / 23, z / 23, 2, 8), heath = fbm(x / 17, z / 17, 2, 12);
    let s = (0.2 + jz * 0.2) * (0.55 + 1.1 * tall), c = [col[0] * 1.15, col[1] * 1.15, col[2]];
    const d = Math.max(0, Math.min(1, (dry - 0.45) * 2.5)) * 0.6;
    c = c.map((v, n) => v + ([0.86, 0.76, 0.44][n] - v) * d);
    if (heath > 0.68) { c = [0.5, 0.3, 0.42].map((v) => v * (0.85 + k * 0.4)); s *= 0.65; }
    if (k < 0.05) { c = FLOWERS[Math.floor(jx * 4)]; s = 0.17 + jz * 0.06; } else if (k > 0.985) stones.push(x + 0.4, y - 0.05, z, jx * 6.28, 0.12 + jz * 0.2, 1, 1, 1, 0, 0, 0, 0);
    out.push(x, y - 0.05, z, jx * 6.28, r < 14 ? s * 0.6 : s, c[0], c[1], c[2], 0, 0, 0, 0);
  }
  return [new Float32Array(out), new Float32Array(stones)];
}
