// The ground as chunks drawn at four levels of detail by distance, skirted to hide seams, coloured per vertex.
import { CELL, GRID } from '../world/terrain.js';
import { REGIONS } from '../data/places.js';
import { fbm, smooth, lerp } from '../core/noise.js';
import { fieldAt } from '../world/fields.js';

export const CHUNK = 32, CHUNKS = (GRID - 1) / CHUNK, LOD_STEPS = [1, 2, 4, 8];
// the four chunk edges (north, south, west, east) that carry skirts, as grid (i, j) along t
const EDGES = [(t) => [t, 0], (t) => [t, CHUNK], (t) => [0, t], (t) => [CHUNK, t]];
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Ground colour at a point: region grass blended across borders, then heather, rock, bog, snow and wet banks. */
export function groundColor(T, x, z) {
  const c = [0, 0, 0], dry = smooth(0.45, 0.7, fbm(x / 160, z / 160, 3, 21));
  for (const [ox, oz] of [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]]) {
    const r = REGIONS[T.regionAt(x + ox, z + oz)];
    for (let k = 0; k < 3; k++) c[k] += lerp(r.grass[k], r.dry[k], dry) / 5;
  }
  const depth = T.waterDepthAt(x, z), heather = REGIONS[T.regionAt(x, z)].id === 'bracken' ? smooth(0.55, 0.7, fbm(x / 60, z / 60, 3, 23)) : 0;
  const h = T.heightAt(x, z), slope = T.slopeAt(x, z), rock = smooth(0.45, 0.85, slope + (fbm(x / 30, z / 30, 2, 25) - 0.5) * 0.3);
  // crags in strata of warm and cold grey, scree fans below them, snow lying on the gentler high ground
  const band = 0.5 + 0.5 * Math.sin(h * 0.11 + fbm(x / 90, z / 90, 2, 29) * 7);
  const crag = lerp3(lerp3([0.5, 0.45, 0.4], [0.4, 0.41, 0.44], smooth(60, 260, h)), [0.64, 0.61, 0.56], band * 0.55);
  const scree = smooth(0.28, 0.45, slope) * (1 - rock) * smooth(70, 130, h) * smooth(0.4, 0.6, fbm(x / 22, z / 22, 2, 31));
  let col = lerp3(lerp3(lerp3(c, [0.45, 0.28, 0.32], heather * 0.6), [0.6, 0.58, 0.54], scree * 0.8), crag, rock);
  col = lerp3(col, [0.27, 0.27, 0.16], smooth(0.2, 0.7, T.bogAt(x, z)));
  // a village's fields in rows: ripe wheat, ploughed earth or green crop
  const f = fieldAt(x, z);
  if (f?.crop && slope < 0.22 && depth === 0) {
    const rows = 0.84 + 0.16 * Math.sin(f.across * Math.PI * 18), crop = { wheat: [0.8, 0.69, 0.36], plough: [0.47, 0.36, 0.25], green: [0.4, 0.55, 0.23] }[f.crop];
    col = lerp3(col, crop.map((v) => v * rows), 0.85 * smooth(0, 0.05, f.edge) * (1 - rock));
  }
  col = lerp3(col, [0.94, 0.95, 0.97], smooth(250, 320, h + fbm(x / 50, z / 50, 2, 27) * 70) * (1 - smooth(0.5, 0.9, slope) * 0.7));
  if (depth > 0) col = lerp3(col, [0.36, 0.33, 0.26], smooth(0, 0.6, depth));
  return [...col, rock];
}

function chunkVertices(T, ci, cj) {
  const n = CHUNK + 1, verts = new Float32Array((n * n + 4 * n) * 10);
  let o = 0;
  const put = (i, j, drop) => {
    const x = (ci * CHUNK + i) * CELL, z = (cj * CHUNK + j) * CELL, k = (cj * CHUNK + j) * T.N + ci * CHUNK + i;
    const nr = T.normalAt(x, z), col = groundColor(T, x, z);
    verts.set([x, T.H[k] - drop, z, nr[0], nr[1], nr[2], col[0], col[1], col[2], col[3]], o); o += 10;
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) put(i, j, 0);
  for (const E of EDGES) for (let t = 0; t < n; t++) put(...E(t), 8);
  return verts;
}

function lodIndices(step) {
  const n = CHUNK + 1, idx = [], V = (i, j) => j * n + i;
  for (let j = 0; j < CHUNK; j += step) for (let i = 0; i < CHUNK; i += step) {
    const a = V(i, j), b = V(i + step, j), c = V(i, j + step), d = V(i + step, j + step);
    idx.push(a, c, b, b, c, d);
  }
  // each skirt quad joins two edge vertices to the dropped copies after the grid; south and west wind the other way
  for (let i = 0; i < CHUNK; i += step) EDGES.forEach((E, k) => {
    const a = V(...E(i)), b = V(...E(i + step)), p = n * n + k * n + i, q = p + step;
    idx.push(...(k === 1 || k === 2 ? [a, p, b, b, p, q] : [a, b, p, b, q, p]));
  });
  return new Uint16Array(idx);
}

export function buildTerrainMesh(gl, T) {
  const lods = LOD_STEPS.map((s) => { const ib = gl.createBuffer(), data = lodIndices(s); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data, gl.STATIC_DRAW); return { ib, count: data.length }; });
  const chunks = [];
  for (let cj = 0; cj < CHUNKS; cj++) for (let ci = 0; ci < CHUNKS; ci++) {
    const vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, chunkVertices(T, ci, cj), gl.STATIC_DRAW);
    const vaos = lods.map((l) => {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      for (const [a, n, off] of [[0, 3, 0], [1, 3, 12], [2, 4, 24]]) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, n, gl.FLOAT, false, 40, off); }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, l.ib);
      gl.bindVertexArray(null);
      return vao;
    });
    let hmax = -1e9, hmin = 1e9;
    for (let j = 0; j <= CHUNK; j += 4) for (let i = 0; i <= CHUNK; i += 4) { const h = T.H[(cj * CHUNK + j) * T.N + ci * CHUNK + i]; hmax = Math.max(hmax, h); hmin = Math.min(hmin, h); }
    chunks.push({ vaos, cx: (ci + 0.5) * CHUNK * CELL, cz: (cj + 0.5) * CHUNK * CELL, cy: (hmax + hmin) / 2, r: CHUNK * CELL * 0.75 + (hmax - hmin) / 2 });
  }
  return { chunks, lods };
}

/** Which detail step a chunk gets at a distance. */
export const lodFor = (d) => (d < 230 ? 0 : d < 520 ? 1 : d < 1000 ? 2 : 3);

export function drawTerrain(gl, tm, cam, frustumTest) {
  let tris = 0;
  for (const c of tm.chunks) {
    if (!frustumTest(c.cx, c.cy, c.cz, c.r)) continue;
    const lod = lodFor(Math.hypot(c.cx - cam[0], c.cz - cam[2])), count = tm.lods[lod].count;
    gl.bindVertexArray(c.vaos[lod]);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    tris += count / 3;
  }
  return tris;
}

/** River ribbons at their surface height and flat tarn discs; alpha 1 marks flow. */
export function buildWaterData(T, tarns) {
  const v = [], put = (x, y, z, flow) => v.push(x, y, z, 0, 1, 0, 0.2, 0.3, 0.35, flow);
  for (const r of T.rivers) {
    const pts = [];
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 8);
      for (let s = 0; s < n; s++) pts.push([ax + (bx - ax) * s / n, az + (bz - az) * s / n, lerp(r.surf[i], r.surf[i + 1], s / n)]);
    }
    const last = r.pts[r.pts.length - 1]; pts.push([last[0], last[1], r.surf[r.surf.length - 1]]);
    const hw = r.width * 0.5 + 3;
    for (let i = 0; i < pts.length - 1; i++) {
      // a steep stretch narrows to a white cascade instead of a tilted sheet of sky
      const [ax, az, ay] = pts[i], [bx, bz, by] = pts[i + 1], l = Math.hypot(bx - ax, bz - az) || 1, steep = Math.min(1, Math.max(0, ((ay - by) / l - 0.2) / 0.12));
      const k = hw * (1 - 0.75 * steep), nx = -(bz - az) / l * k, nz = (bx - ax) / l * k;
      const q = [[ax + nx, ay, az + nz], [bx - nx, by, bz - nz], [bx + nx, by, bz + nz], [ax - nx, ay, az - nz]];
      for (const j of [0, 1, 2, 0, 3, 1]) put(...q[j], 1 + steep * 2);
    }
  }
  for (const t of tarns) {
    const y = T.waterLevelAt(t.x, t.z), R = t.r * 1.08, rim = (i) => { const a = (i / 28) * Math.PI * 2; put(t.x + Math.cos(a) * R, y, t.z + Math.sin(a) * R, 0.1); };
    for (let i = 0; i < 28; i++) { put(t.x, y, t.z, 0.1); rim(i + 1); rim(i); }
  }
  return new Float32Array(v);
}
