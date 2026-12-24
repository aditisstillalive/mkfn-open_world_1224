// The ground as 256 chunks of 128 m, each drawn at one of four levels of detail by distance, with skirts that
// hide the seams between levels. Vertex colours carry each region's grass, rock on steep ground, snow and bog.
import { CELL, GRID } from '../world/terrain.js';
import { REGIONS } from '../data/places.js';
import { fbm, smooth, lerp } from '../core/noise.js';

export const CHUNK = 32, CHUNKS = (GRID - 1) / CHUNK, LOD_STEPS = [1, 2, 4, 8];

/** Ground colour at a point: region grass blended across borders, then rock, snow, bog and wet banks. */
export function groundColor(T, x, z) {
  const c = [0, 0, 0];
  for (const [ox, oz] of [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]]) {
    const r = REGIONS[T.regionAt(x + ox, z + oz)], d = fbm(x / 160, z / 160, 3, 21);
    for (let k = 0; k < 3; k++) c[k] += lerp(r.grass[k], r.dry[k], smooth(0.45, 0.7, d)) / 5;
  }
  const h = T.heightAt(x, z), sl = T.slopeAt(x, z), bog = T.bogAt(x, z), depth = T.waterDepthAt(x, z);
  const heather = REGIONS[T.regionAt(x, z)].id === 'bracken' ? smooth(0.55, 0.7, fbm(x / 60, z / 60, 3, 23)) : 0;
  let col = lerp3(c, [0.45, 0.28, 0.32], heather * 0.6);
  const rock = smooth(0.45, 0.85, sl + (fbm(x / 30, z / 30, 2, 25) - 0.5) * 0.3);
  col = lerp3(col, [0.5, 0.49, 0.47], rock);
  col = lerp3(col, [0.27, 0.27, 0.16], smooth(0.2, 0.7, bog));
  col = lerp3(col, [0.94, 0.95, 0.97], smooth(300, 360, h + fbm(x / 50, z / 50, 2, 27) * 60) * (1 - rock * 0.6));
  if (depth > 0) col = lerp3(col, [0.36, 0.33, 0.26], smooth(0, 0.6, depth));
  return [...col, rock];
}
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

function chunkVertices(T, ci, cj) {
  const n = CHUNK + 1, verts = new Float32Array((n * n + 4 * n) * 10);
  let o = 0;
  const put = (i, j, drop) => {
    const x = (ci * CHUNK + i) * CELL, z = (cj * CHUNK + j) * CELL, k = (cj * CHUNK + j) * T.N + ci * CHUNK + i;
    const nr = T.normalAt(x, z), col = groundColor(T, x, z);
    verts.set([x, T.H[k] - drop, z, nr[0], nr[1], nr[2], col[0], col[1], col[2], col[3]], o); o += 10;
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) put(i, j, 0);
  for (let i = 0; i < n; i++) put(i, 0, 8);         // north skirt
  for (let i = 0; i < n; i++) put(i, CHUNK, 8);     // south skirt
  for (let j = 0; j < n; j++) put(0, j, 8);         // west skirt
  for (let j = 0; j < n; j++) put(CHUNK, j, 8);     // east skirt
  return verts;
}

function lodIndices(step) {
  const n = CHUNK + 1, idx = [], V = (i, j) => j * n + i, S = n * n;
  for (let j = 0; j < CHUNK; j += step) for (let i = 0; i < CHUNK; i += step) {
    const a = V(i, j), b = V(i + step, j), c = V(i, j + step), d = V(i + step, j + step);
    idx.push(a, c, b, b, c, d);
  }
  for (let i = 0; i < CHUNK; i += step) {
    idx.push(V(i, 0), V(i + step, 0), S + i, V(i + step, 0), S + i + step, S + i);
    idx.push(V(i, CHUNK), S + n + i, V(i + step, CHUNK), V(i + step, CHUNK), S + n + i, S + n + i + step);
    idx.push(V(0, i), S + 2 * n + i, V(0, i + step), V(0, i + step), S + 2 * n + i, S + 2 * n + i + step);
    idx.push(V(CHUNK, i), V(CHUNK, i + step), S + 3 * n + i, V(CHUNK, i + step), S + 3 * n + i + step, S + 3 * n + i);
  }
  return new Uint16Array(idx);
}

export function buildTerrainMesh(gl, T) {
  const lods = LOD_STEPS.map((s) => { const ib = gl.createBuffer(); const data = lodIndices(s); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data, gl.STATIC_DRAW); return { ib, count: data.length }; });
  const chunks = [];
  for (let cj = 0; cj < CHUNKS; cj++) for (let ci = 0; ci < CHUNKS; ci++) {
    const vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, chunkVertices(T, ci, cj), gl.STATIC_DRAW);
    const vaos = lods.map((l) => {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 40, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 40, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 40, 24);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, l.ib);
      gl.bindVertexArray(null);
      return vao;
    });
    const cx = (ci + 0.5) * CHUNK * CELL, cz = (cj + 0.5) * CHUNK * CELL;
    let hmax = -1e9, hmin = 1e9;
    for (let j = 0; j <= CHUNK; j += 4) for (let i = 0; i <= CHUNK; i += 4) { const h = T.H[(cj * CHUNK + j) * T.N + ci * CHUNK + i]; hmax = Math.max(hmax, h); hmin = Math.min(hmin, h); }
    chunks.push({ vaos, cx, cz, cy: (hmax + hmin) / 2, r: CHUNK * CELL * 0.75 + (hmax - hmin) / 2 });
  }
  return { chunks, lods };
}

/** Which detail step a chunk gets at a distance: full detail near the walker, 1/8 at the horizon. */
export const lodFor = (d) => (d < 230 ? 0 : d < 520 ? 1 : d < 1000 ? 2 : 3);

export function drawTerrain(gl, tm, cam, frustumTest) {
  let tris = 0;
  for (const c of tm.chunks) {
    if (!frustumTest(c.cx, c.cy, c.cz, c.r)) continue;
    const lod = lodFor(Math.hypot(c.cx - cam[0], c.cz - cam[2]));
    gl.bindVertexArray(c.vaos[lod]);
    gl.drawElements(gl.TRIANGLES, tm.lods[lod].count, gl.UNSIGNED_SHORT, 0);
    tris += tm.lods[lod].count / 3;
  }
  return tris;
}

/** River ribbons along each river line at its surface height, and flat tarn discs; alpha 1 marks flow. */
export function buildWaterData(T, tarns) {
  const v = [];
  const put = (x, y, z, flow) => v.push(x, y, z, 0, 1, 0, 0.2, 0.3, 0.35, flow);
  for (const r of T.rivers) {
    const pts = [];
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 8);
      for (let s = 0; s < n; s++) pts.push([ax + (bx - ax) * s / n, az + (bz - az) * s / n, lerp(r.surf[i], r.surf[i + 1], s / n)]);
    }
    const last = r.pts[r.pts.length - 1]; pts.push([last[0], last[1], r.surf[r.surf.length - 1]]);
    const hw = r.width * 0.5 + 3;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az, ay] = pts[i], [bx, bz, by] = pts[i + 1], l = Math.hypot(bx - ax, bz - az) || 1;
      const nx = -(bz - az) / l * hw, nz = (bx - ax) / l * hw;
      put(ax + nx, ay, az + nz, 1); put(bx - nx, by, bz - nz, 1); put(bx + nx, by, bz + nz, 1);
      put(ax + nx, ay, az + nz, 1); put(ax - nx, ay, az - nz, 1); put(bx - nx, by, bz - nz, 1);
    }
  }
  for (const t of tarns) {
    const y = T.waterLevelAt(t.x, t.z), seg = 28, R = t.r * 1.08;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      put(t.x, y, t.z, 0.1); put(t.x + Math.cos(a1) * R, y, t.z + Math.sin(a1) * R, 0.1); put(t.x + Math.cos(a0) * R, y, t.z + Math.sin(a0) * R, 0.1);
    }
  }
  return new Float32Array(v);
}
