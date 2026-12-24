// Which places your trodden ground joins: a flood over the walked grid; touching territories link.
import { WORLD_SIZE } from '../data/places.js';

export const NET_RES = 256;
export const NET_CELL = WORLD_SIZE / NET_RES;
const N = NET_RES, NN = N * N;

export const cellOf = (v) => Math.max(0, Math.min(N - 1, Math.floor(v / NET_CELL)));
export const cellCentre = (c) => (c + 0.5) * NET_CELL;

export function makeFloodScratch() {
  return { owner: new Int16Array(NN), parent: new Int32Array(NN), dist: new Int32Array(NN), queue: new Int32Array(NN) };
}

/** fn(i, j) for each cell within r of (x,z), until it returns true. */
function cellsNear(x, z, r, fn) {
  const rc = Math.ceil(r / NET_CELL), ci = cellOf(x), cj = cellOf(z);
  for (let j = Math.max(0, cj - rc); j <= Math.min(N - 1, cj + rc); j++) for (let i = Math.max(0, ci - rc); i <= Math.min(N - 1, ci + rc); i++) {
    if (Math.hypot(cellCentre(i) - x, cellCentre(j) - z) <= r && fn(i, j)) return true;
  }
  return false;
}

/** Flood walked (or extra) cells from all seeds {x, z, r} into F.owner, parent, dist. */
export function floodTerritories(walked, extra, seeds, F) {
  const { owner, parent, dist, queue } = F;
  owner.fill(-1);
  let head = 0, tail = 0;
  seeds.forEach((s, id) => cellsNear(s.x, s.z, s.r, (i, j) => {
    const k = j * N + i;
    if (owner[k] === -1) { owner[k] = id; parent[k] = k; dist[k] = 0; queue[tail++] = k; }
  }));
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

/** Per touching pair of territories, the contact with the shortest way between seeds. */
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

function trail(parent, k) {
  const out = [];
  for (let guard = 0; guard < NN; guard++) { out.push([cellCentre(k % N), cellCentre((k / N) | 0)]); if (parent[k] === k) break; k = parent[k]; }
  return out;
}

export function contactPath(F, c) {
  return smoothPath([...trail(F.parent, c.ka).reverse(), ...trail(F.parent, c.kb)], 2);
}

export function ownerNear(F, x, z, r) {
  let o = -1;
  cellsNear(x, z, r, (i, j) => (o = F.owner[j * N + i]) >= 0);
  return o;
}

function smoothPath(pts, passes) {
  let p = pts;
  for (let s = 0; s < passes; s++) p = p.map((v, i) => (i === 0 || i === p.length - 1 ? v
    : [(p[i - 1][0] + v[0] * 2 + p[i + 1][0]) / 4, (p[i - 1][1] + v[1] * 2 + p[i + 1][1]) / 4]));
  return p;
}

export const pathLength = (p) => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; };

/** (a, b) => are a and b joined by any chain of links? */
export function linkedGroups(links) {
  const up = {};
  const find = (x) => { while (up[x] && up[x] !== x) x = up[x] = up[up[x]] || up[x]; return x; };
  for (const L of Object.values(links)) { up[L.a] ??= L.a; up[L.b] ??= L.b; up[find(L.a)] = find(L.b); }
  return (a, b) => a === b || (up[a] !== undefined && up[b] !== undefined && find(a) === find(b));
}
