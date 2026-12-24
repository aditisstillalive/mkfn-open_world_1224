// Woods, boulders, gorse, reeds and near-field grass, drawn instanced. Placement follows each region's data:
// pine knolls in the Tarnlands, oaks on the Commons, reeds in the fen, boulders on the downs and fells.
import { MeshBuilder } from './meshBuilder.js';
import { makeRng, fbm } from '../core/noise.js';
import { REGIONS, PLACES } from '../data/places.js';
import { groundColor } from './terrainMesh.js';

export function scatterMeshes() {
  const pine = new MeshBuilder().cyl(0, -0.5, 0, 0.35, 0.25, 3, 6, [0.35, 0.25, 0.17]);
  for (let i = 0; i < 4; i++) pine.cyl(0, 2 + i * 2.6, 0, 3.4 - i * 0.75, 0.2, 4 - i * 0.5, 8, [0.2 + i * 0.02, 0.34 + i * 0.02, 0.22]);
  const oak = new MeshBuilder().cyl(0, -0.5, 0, 0.6, 0.4, 4.5, 7, [0.38, 0.28, 0.19]);
  oak.sphere(0, 7, 0, 4.2, [0.3, 0.45, 0.2], 9, 0.85).sphere(2.2, 6, 1, 2.8, [0.33, 0.48, 0.22], 7, 0.85).sphere(-2, 6.4, -1.2, 3, [0.28, 0.42, 0.19], 7, 0.85);
  const birch = new MeshBuilder().cyl(0, -0.5, 0, 0.25, 0.15, 8, 6, [0.88, 0.86, 0.8]);
  birch.sphere(0, 8, 0, 2.2, [0.5, 0.62, 0.28], 7, 1.6);
  const rock = new MeshBuilder().sphere(0, 0, 0, 1.2, [0.56, 0.55, 0.52], 6, 0.65).sphere(0.8, 0.1, 0.4, 0.7, [0.5, 0.5, 0.48], 5, 0.7);
  const gorse = new MeshBuilder().sphere(0, 0.3, 0, 1.1, [0.32, 0.4, 0.2], 6, 0.7).sphere(0.6, 0.6, 0.3, 0.4, [0.9, 0.78, 0.2], 4, 0.8).sphere(-0.5, 0.7, -0.2, 0.35, [0.9, 0.8, 0.25], 4, 0.8);
  const reeds = new MeshBuilder();
  for (let i = 0; i < 7; i++) { const a = i * 0.9, r = 0.3 + (i % 3) * 0.25; reeds.at(Math.cos(a) * r, 0, Math.sin(a) * r, a, 1, 0.12 * (i % 2 ? 1 : -1)).box(0, 0, 0, 0.06, 1.8 + (i % 3) * 0.4, 0.06, [0.55, 0.52, 0.3]).box(0, 1.9, 0, 0.12, 0.35, 0.12, [0.4, 0.28, 0.16]).at(); }
  const tuft = new MeshBuilder();
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; const c = Math.cos(a) * 0.32, s = Math.sin(a) * 0.32; tuft.tri([-c, 0, -s], [c, 0, s], [0, 1, 0], [1, 1, 1]); tuft.tri([-c * 0.5, 0, -s * 0.5 + 0.1], [c * 0.6, 0, s * 0.6 + 0.1], [c * 0.3, 0.75, s * 0.3 + 0.12], [1, 1, 1]); }
  return { pine: pine.data(), oak: oak.data(), birch: birch.data(), rock: rock.data(), gorse: gorse.data(), reeds: reeds.data(), tuft: tuft.data() };
}

/** Instance lists (x,y,z,yaw, scale,r,g,b, sway,0,0,0) for each scatter kind across the whole upland. */
export function scatterInstances(T, seed = 5) {
  const rng = makeRng(seed), out = { pine: [], oak: [], birch: [], rock: [], gorse: [], reeds: [] };
  const clear = (x, z) => PLACES.every((p) => Math.hypot(p.x - x, p.z - z) > (p.kind === 'village' ? 85 : 26));
  const add = (kind, x, z, s, tint, sway, sink = 0.2) => {
    const v = 0.85 + rng() * 0.3;
    out[kind].push(x, T.heightAt(x, z) - sink * s, z, rng() * 6.28, s, tint[0] * v, tint[1] * v, tint[2] * v, sway, 0, 0, 0);
  };
  for (let n = 0; n < 60000; n++) {
    const x = 40 + rng() * 1968, z = 40 + rng() * 1968;
    const reg = REGIONS[T.regionAt(x, z)], depth = T.waterDepthAt(x, z), slope = T.slopeAt(x, z), bog = T.bogAt(x, z), h = T.heightAt(x, z);
    if (depth > 0 || !clear(x, z)) continue;
    const wood = fbm(x / 220, z / 220, 3, 61);
    const roll = rng();
    if (bog > 0.35) { if (roll < 0.09) add('reeds', x, z, 1 + rng() * 0.5, [1, 1, 1], 1, 0); continue; }
    if (slope < 0.75 && h < 330 && wood > 0.7 - reg.trees * 0.25 && roll < 0.42) {
      const kind = reg.id === 'tarns' || reg.id === 'fells' || reg.id === 'bracken' ? (rng() < 0.8 ? 'pine' : 'birch') : reg.id === 'fen' ? 'birch' : rng() < 0.75 ? 'oak' : 'birch';
      add(kind, x, z, 0.8 + rng() * 0.7, [1, 1, 1], 1);
      continue;
    }
    if ((slope > 0.35 || reg.rough > 0.3 || reg.id === 'downs') && roll < 0.035) { add('rock', x, z, 0.6 + rng() * 1.8, [1, 1, 1], 0, 0.35); continue; }
    if (roll < 0.02 && h < 300) add('gorse', x, z, 0.8 + rng() * 0.6, [1, 1, 1], 0.3, 0.1);
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, new Float32Array(v)]));
}

/** Grass tufts on a stable 1.7 m jittered grid within `radius` of a point (rebuilt as the walker moves). */
export function grassAround(T, cx, cz, radius = 42) {
  const out = [], step = 1.15, i0 = Math.floor((cx - radius) / step), i1 = Math.ceil((cx + radius) / step);
  const j0 = Math.floor((cz - radius) / step), j1 = Math.ceil((cz + radius) / step);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const hx = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453, jx = hx - Math.floor(hx), hz = Math.sin(i * 39.34 + j * 11.13) * 24634.6345, jz = hz - Math.floor(hz);
    const x = (i + jx) * step, z = (j + jz) * step;
    if (Math.hypot(x - cx, z - cz) > radius || T.waterDepthAt(x, z) > 0 || T.slopeAt(x, z) > 0.8) continue;
    const col = groundColor(T, x, z);
    if (col[3] > 0.5) continue;
    out.push(x, T.heightAt(x, z) - 0.05, z, jx * 6.28, 0.26 + jz * 0.22, col[0] * 1.15, col[1] * 1.15, col[2], 0, 0, 0, 0);
  }
  return new Float32Array(out);
}
