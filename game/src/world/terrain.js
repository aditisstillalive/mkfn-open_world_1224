// The heightfield: hills per region, river valleys, tarns, bogs, village greens.
import { fbm, ridged, valueNoise, clamp, lerp, smooth } from '../core/noise.js';
import { WORLD_SIZE, REGIONS, PLACES, RIVERS, TARNS } from '../data/places.js';

export const CELL = 4;
export const GRID = WORLD_SIZE / CELL + 1;
const HILLS = [['highcairn', 210, 170, 0, 0], ['kettle', 95, 120, 70, -10]];
const nearest = (x, z) => clamp(Math.round(z / CELL), 0, GRID - 1) * GRID + clamp(Math.round(x / CELL), 0, GRID - 1);

function nearestOnRiver(river, x, z) {
  let best = 1e9, bt = 0, bi = 0;
  const p = river.pts;
  for (let i = 0; i < p.length - 1; i++) {
    const ax = p[i][0], az = p[i][1], dx = p[i + 1][0] - ax, dz = p[i + 1][1] - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    const ex = ax + dx * t - x, ez = az + dz * t - z, d = ex * ex + ez * ez;
    if (d < best) { best = d; bt = t; bi = i; }
  }
  return { d: Math.sqrt(best), i: bi, t: bt };
}

function regionWeights(x, z, out) {
  const wx = x + (fbm(x / 400, z / 400, 3, 91) - 0.5) * 360, wz = z + (fbm(x / 400, z / 400, 3, 92) - 0.5) * 360;
  let sum = 0;
  for (let i = 0; i < REGIONS.length; i++) {
    const r = REGIONS[i], d2 = ((wx - r.x) ** 2 + (wz - r.z) ** 2) / (380 * 380);
    out[i] = Math.exp(-d2 * 1.6); sum += out[i];
  }
  let top = 0;
  for (let i = 0; i < REGIONS.length; i++) { out[i] /= sum || 1; if (out[i] > out[top]) top = i; }
  return top;
}

function rawHeight(x, z, w) {
  let base = 0, relief = 0, rough = 0;
  for (let i = 0; i < REGIONS.length; i++) { base += REGIONS[i].base * w[i]; relief += REGIONS[i].relief * w[i]; rough += REGIONS[i].rough * w[i]; }
  let h = base + relief * (0.72 * fbm(x / 340, z / 340, 5, 3) + 0.28 * fbm(x / 95, z / 95, 3, 7) - 0.45);
  h += rough * relief * 0.9 * (ridged(x / 210, z / 210, 4, 11) - 0.35);
  // the fells' summit; the Kettle Stones' hill
  for (const [id, rise, r, dx, dz] of HILLS) { const p = PLACES.find((q) => q.id === id); h += rise * Math.exp(-(((x - p.x - dx) ** 2 + (z - p.z - dz) ** 2) / (r * r))); }
  const edge = Math.min(x, z, WORLD_SIZE - x, WORLD_SIZE - z);
  h += 120 * (1 - smooth(0, 120, edge)) * (0.35 + 0.65 * ridged(x / 90, z / 90, 3, 5));
  return h;
}

/** A river's half-width at (x, z): the banks swell and narrow along its course (the water drawn uses it too). */
export const riverHalfWidth = (r, x, z) => r.width * 0.5 * (0.72 + 0.6 * valueNoise(x / 45, z / 45, 21));

export function makeTerrain() {
  const N = GRID, H = new Float32Array(N * N), W = new Float32Array(N * N).fill(-1e4);
  const bog = new Uint8Array(N * N), region = new Uint8Array(N * N), w = new Float64Array(REGIONS.length);
  const each = (fn) => { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) fn(i * CELL, j * CELL, j * N + i); };
  each((x, z, k) => {
    region[k] = regionWeights(x, z, w);
    H[k] = rawHeight(x, z, w);
    let wet = 0; for (let r = 0; r < REGIONS.length; r++) wet += REGIONS[r].wet * w[r];
    const b = smooth(0.62 - wet * 0.35, 0.7 - wet * 0.35, fbm(x / 140, z / 140, 4, 41));
    if (b > 0) { bog[k] = Math.round(b * 255); H[k] = lerp(H[k], H[k] * 0.92 - 1.2, b); }
  });
  const T = { N, H, W, bog, region, rivers: [] };
  const sample = (x, z) => H[nearest(x, z)];
  // rivers: a valley over a surface that only falls downstream, a channel below
  for (const r of RIVERS) {
    const surf = []; let prev = 1e9;
    for (const [x, z] of r.pts) { const s = Math.min(prev - (r.rapids ? 0.15 : 0.6), sample(x, z) - (r.rapids ? 4 : 3)); surf.push(s); prev = s; }
    T.rivers.push({ ...r, surf });
    each((x, z, k) => {
      // the banks wander: the stream's half-width swells and narrows along its course
      const n = nearestOnRiver(r, x, z), hw = riverHalfWidth(r, x, z), valley = hw + r.valley;
      if (n.d > valley) return;
      const s = lerp(surf[n.i], surf[n.i + 1], n.t), depth = lerp(r.pts[n.i][2], r.pts[n.i + 1][2], n.t);
      const bankT = smooth(hw, valley, n.d);
      H[k] = Math.min(H[k], lerp(s + 1.2, H[k], bankT * (0.75 + 0.25 * valueNoise(x / 30, z / 30, 9))));
      if (n.d < hw + 3) {
        const q = n.d / (hw + 3);
        H[k] = Math.min(H[k], s - depth * (1 - q * q) + 0.3);
        W[k] = s; bog[k] = 0;
      }
    });
  }
  // greens and footings flat at the mean of centre and ring
  for (const p of PLACES) {
    const R = p.kind === 'village' ? 62 : 24, E = p.kind === 'village' ? 2.6 : 2.2;
    let lvl = sample(p.x, p.z) * 2; for (let a = 0; a < 8; a++) lvl += sample(p.x + Math.cos(a) * R * 1.6, p.z + Math.sin(a) * R * 1.6);
    lvl /= 10;
    for (let j = Math.max(0, Math.floor((p.z - R * E) / CELL)); j <= Math.min(N - 1, Math.ceil((p.z + R * E) / CELL)); j++)
      for (let i = Math.max(0, Math.floor((p.x - R * E) / CELL)); i <= Math.min(N - 1, Math.ceil((p.x + R * E) / CELL)); i++) {
        const k = j * N + i, d = Math.hypot(i * CELL - p.x, j * CELL - p.z);
        H[k] = lerp(lvl, H[k], smooth(R, R * E, d)); if (d < R) bog[k] = 0;
      }
  }
  // tarns last, so one may lie beside a village green
  for (const t of TARNS) {
    const lvl = sample(t.x, t.z) - 1.5;
    each((x, z, k) => {
      const d = Math.hypot(x - t.x, z - t.z) * (1 + 0.12 * (valueNoise(x / 25, z / 25, 13) - 0.5));
      if (d > t.r * 1.9) return;
      H[k] = Math.min(H[k], lerp(lvl + 1, H[k], smooth(t.r, t.r * 1.9, d)));
      if (d < t.r) { H[k] = Math.min(H[k], lvl - 3.5 * (1 - (d / t.r) ** 2) + 0.2); W[k] = Math.max(W[k], lvl); }
    });
  }
  return attachQueries(T);
}

function attachQueries(T) {
  const { N, H, W, bog, region } = T;
  const bil = (arr, x, z) => {
    const gx = clamp(x / CELL, 0, N - 1.001), gz = clamp(z / CELL, 0, N - 1.001);
    const i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j, k = j * N + i;
    return lerp(lerp(arr[k], arr[k + 1], fx), lerp(arr[k + N], arr[k + N + 1], fx), fz);
  };
  T.heightAt = (x, z) => bil(H, x, z);
  T.waterLevelAt = (x, z) => W[nearest(x, z)];
  T.waterDepthAt = (x, z) => Math.max(0, T.waterLevelAt(x, z) - T.heightAt(x, z));
  T.bogAt = (x, z) => bil(bog, x, z) / 255;
  T.regionAt = (x, z) => region[nearest(x, z)];
  T.slopeAt = (x, z) => { const e = 2; return Math.hypot(T.heightAt(x + e, z) - T.heightAt(x - e, z), T.heightAt(x, z + e) - T.heightAt(x, z - e)) / (2 * e); };
  T.normalAt = (x, z) => {
    const e = CELL, dx = T.heightAt(x + e, z) - T.heightAt(x - e, z), dz = T.heightAt(x, z + e) - T.heightAt(x, z - e);
    const l = Math.hypot(dx, 2 * e, dz); return [-dx / l, 2 * e / l, -dz / l];
  };
  return T;
}
