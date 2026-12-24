// Which places your trodden ground joins. The wear grid keeps a coarse 256² map (8 m cells) of walked ground;
// one breadth-first flood from every reached place at once gives each walked cell to its nearest place, and
// two places are directly linked where their territories touch. One flood, reused arrays, no rescans.
import { WORLD_SIZE } from '../data/places.js';

export const NET_RES = 256;
export const NET_CELL = WORLD_SIZE / NET_RES;
const N = NET_RES, NN = N * N;

export const cellOf = (v) => Math.max(0, Math.min(N - 1, Math.floor(v / NET_CELL)));
export const cellCentre = (c) => (c + 0.5) * NET_CELL;

/** Scratch arrays for floods, made once and reused. */
export function makeFloodScratch() {
  return { owner: new Int16Array(NN), parent: new Int32Array(NN), dist: new Int32Array(NN), queue: new Int32Array(NN) };
}

/**
 * Flood walked ground (walked[k] or extra[k]) from every seed place at once. seeds: [{x, z, r}] — each seed's own
 * ground within r metres counts as its territory, walked or not. Fills scratch.owner (-1 none), parent, dist.
 */
export function floodTerritories(walked, extra, seeds, F) {
  const { owner, parent, dist, queue } = F;
  owner.fill(-1);
  let head = 0, tail = 0;
  seeds.forEach((s, id) => {
    const rc = Math.ceil(s.r / NET_CELL), ci = cellOf(s.x), cj = cellOf(s.z);
    for (let j = Math.max(0, cj - rc); j <= Math.min(N - 1, cj + rc); j++) for (let i = Math.max(0, ci - rc); i <= Math.min(N - 1, ci + rc); i++) {
      const k = j * N + i;
      if (owner[k] !== -1 || Math.hypot(cellCentre(i) - s.x, cellCentre(j) - s.z) > s.r) continue;
      owner[k] = id; parent[k] = k; dist[k] = 0; queue[tail++] = k;
    }
  });
  while (head < tail) {
    const k = queue[head++], i = k % N, j = (k / N) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ni = i + di, nj = j + dj;
      if ((!di && !dj) || ni < 0 || nj < 0 || ni >= N || nj >= N) continue;
      const nk = nj * N + ni;
      if (owner[nk] !== -1 || !(walked[nk] || (extra && extra[nk]))) continue;
      owner[nk] = owner[k]; parent[nk] = k; dist[nk] = dist[k] + 1; queue[tail++] = nk;
    }
  }
  return F;
}

/** Where territories touch: for each pair of seeds, the touching edge with the shortest way between them. */
export function territoryContacts(F) {
  const { owner, dist } = F, best = new Map();
  for (let k = 0; k < NN; k++) {
    const a = owner[k];
    if (a < 0) continue;
    const i = k % N, j = (k / N) | 0;
    for (const [di, dj] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj >= N || ni >= N) continue;
      const nk = nj * N + ni, b = owner[nk];
      if (b < 0 || b === a) continue;
      const key = a < b ? a * 1000 + b : b * 1000 + a, d = dist[k] + dist[nk];
      const cur = best.get(key);
      if (!cur || d < cur.d) best.set(key, a < b ? { a, b, ka: k, kb: nk, d } : { a: b, b: a, ka: nk, kb: k, d });
    }
  }
  return [...best.values()];
}

/** Cells from a seed's ground out to cell k, as world points. */
function trail(parent, k) {
  const out = [];
  for (let guard = 0; guard < NN; guard++) { out.push([cellCentre(k % N), cellCentre((k / N) | 0)]); if (parent[k] === k) break; k = parent[k]; }
  return out;
}

/** The way between two touching territories: seed a → touching edge → seed b, smoothed. */
export function contactPath(F, c) {
  return smoothPath([...trail(F.parent, c.ka).reverse(), ...trail(F.parent, c.kb)], 2);
}

/** Is a seed's territory present within r metres of (x,z)? Returns the owner id or -1. */
export function ownerNear(F, x, z, r) {
  const rc = Math.ceil(r / NET_CELL), ci = cellOf(x), cj = cellOf(z);
  for (let j = Math.max(0, cj - rc); j <= Math.min(N - 1, cj + rc); j++) for (let i = Math.max(0, ci - rc); i <= Math.min(N - 1, ci + rc); i++) {
    const o = F.owner[j * N + i];
    if (o >= 0 && Math.hypot(cellCentre(i) - x, cellCentre(j) - z) <= r) return o;
  }
  return -1;
}

export function smoothPath(pts, passes) {
  let p = pts;
  for (let s = 0; s < passes; s++) p = p.map((v, i) => (i === 0 || i === p.length - 1 ? v
    : [(p[i - 1][0] + v[0] * 2 + p[i + 1][0]) / 4, (p[i - 1][1] + v[1] * 2 + p[i + 1][1]) / 4]));
  return p;
}

export const pathLength = (p) => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; };

/** Places joined through the link graph (any chain of direct links). */
export function linkedGroups(links) {
  const up = {};
  const find = (x) => { while (up[x] && up[x] !== x) x = up[x] = up[up[x]] || up[x]; return x; };
  for (const L of Object.values(links)) { up[L.a] ??= L.a; up[L.b] ??= L.b; up[find(L.a)] = find(L.b); }
  return (a, b) => a === b || (up[a] !== undefined && up[b] !== undefined && find(a) === find(b));
}
