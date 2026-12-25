// Draws a frame: sky, LOD terrain, woods, grass, places and what villagers built, travellers, water, glows.
import { mat4 } from '../core/mat4.js';
import { PROGRAMS } from './shaders.js';
import { buildPerson, buildPony, buildOxCart, buildSheep, jointAngle } from './figures.js';
import { fieldFurniture, cropGrid, FIELD_GRID, FIELD_VILLAGES } from '../world/fields.js';
import { scatterMeshes, scatterInstances, grassAround } from './scatter.js';
import { createGL, makeProgram, setUniforms, makeMesh, dropMesh, setInstances, drawMesh, makeByteTexture, updateByteTexture } from './glContext.js';
import { buildTerrainMesh, drawTerrain, buildWaterData } from './terrainMesh.js';
import { MeshBuilder } from './meshBuilder.js';
import { HERO, FOLK } from '../data/folk.js';
import { currentTask } from '../play/tasks.js';
import { PLACES, TARNS, FORDS } from '../data/places.js';
import { WEAR_RES } from '../world/wear.js';
import { FOG_RES } from '../world/fogOfWar.js';
import { CAIRN_STONES, BRIDGE_RISE, bridgeGeometry } from '../world/settlements.js';
import { buildPlace, LANDMARK_SCALE, buildFords, buildCairn, buildLamp, buildBridge, buildMarket, buildCurio } from './landmarkModels.js';

export function createRenderer(canvas, g) {
  const gl = createGL(canvas);
  if (!gl) return null;
  const P = {};
  for (const [k, [vs, fs]] of Object.entries(PROGRAMS)) {
    P[k] = makeProgram(gl, vs, fs, k);
    gl.useProgram(P[k].p); gl.uniform1i(P[k].u.uMist, 1); gl.uniform1i(P[k].u.uHeight, 2);
  }
  const T = g.terrain, sm = scatterMeshes(), si = scatterInstances(T);
  const R = { gl, P, canvas, stats: { tris: 0, draws: 0 }, places: {}, cairnAt: {}, bridges: {}, markets: {}, curios: {}, lampKey: null, grassAt: [-1e9, -1e9] };
  R.terrain = buildTerrainMesh(gl, T);
  R.water = makeMesh(gl, buildWaterData(T, TARNS));
  R.wearTex = makeByteTexture(gl, WEAR_RES, g.wear.grid);
  R.mistTex = makeByteTexture(gl, FOG_RES, g.fog.grid);
  // ground height on an 8 m grid, for mist and shadows
  const hts = new Float32Array(256 * 256);
  for (let k = 0; k < hts.length; k++) hts[k] = T.heightAt((k % 256 + 0.5) * 8, (Math.floor(k / 256) + 0.5) * 8);
  R.heightTex = makeByteTexture(gl, 256, hts, true);
  // the fields' crop grid stays bound on unit 3 for the terrain
  gl.activeTexture(gl.TEXTURE3); makeByteTexture(gl, FIELD_GRID[0] * FIELD_VILLAGES.length, cropGrid(), false, FIELD_GRID[1]);
  gl.useProgram(P.terrain.p); gl.uniform1i(P.terrain.u.uField, 3);
  gl.uniform4fv(P.terrain.u.uVil, FIELD_VILLAGES.flatMap(({ p, a }) => [p.x, p.z, Math.cos(a), Math.sin(a)]));
  gl.activeTexture(gl.TEXTURE0);
  R.fields = fieldFurniture();
  R.sky = makeMesh(gl, new Float32Array([-1, -1, 0, 0, 0, 0, 0, 0, 0, 0, 3, -1, 0, 0, 0, 0, 0, 0, 0, 0, -1, 3, 0, 0, 0, 0, 0, 0, 0, 0]));
  R.scatter = Object.keys(si).map((k) => { const m = makeMesh(gl, sm[k]); m.all = si[k]; setInstances(gl, m, si[k]); return m; });
  R.scatterCount = Object.values(si).reduce((n, a) => n + a.length / 12, 0);
  // tree shadows (the first five kinds): only within 340 m of the eye
  R.treeShade = Object.keys(si).slice(0, 5).map((k) => ({ m: makeMesh(gl, sm[k]), all: si[k] }));
  R.tuft = makeMesh(gl, sm.tuft); R.stone = makeMesh(gl, sm.rock);
  R.dust = makeMesh(gl, new MeshBuilder().sphere(0, 0, 0, 1, [0.88, 0.82, 0.7], 7, 0.8).data());
  const upload = (fig) => ({ ...fig, parts: fig.parts.map((p) => ({ ...p, m: makeMesh(gl, p.mesh) })) });
  R.hero = upload(buildPerson(HERO, true)); R.pony = upload(buildPony()); R.sheep = upload(buildSheep()); R.oxcart = upload(buildOxCart());
  R.folk = Object.fromEntries(FOLK.map((f) => [f.id, upload(buildPerson(f))]));
  R.cairns = [0, 1, 2, 3, 4, 5].map((n) => makeMesh(gl, buildCairn(n)));
  R.lamp = makeMesh(gl, buildLamp());
  R.fords = makeMesh(gl, buildFords(FORDS, T, (f) => bridgeGeometry({ ...f, river: 'wend' })));
  R.hedges = [];
  const sails = new MeshBuilder();
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; sails.at(0, 0, 0, Math.PI / 2, 1, a).box(0, 0.4, 0, 0.25, 9, 0.12, [0.4, 0.3, 0.2]).box(0.75, 2.5, 0, 1.4, 6.5, 0.05, [0.92, 0.9, 0.85]); }
  R.sails = makeMesh(gl, sails.data());
  R.glowBuf = makeMesh(gl, new Float32Array(10));
  R.marker = makeMesh(gl, new MeshBuilder().sphere(0, 0, 0, 1.2, [1, 0.78, 0.3], 4, 1.8, 1.2).data());
  return R;
}

// a village's model is rebuilt when its number of links changes
function placeModel(R, g, p) {
  const level = p.kind === 'village' ? Object.values(g.S.links).filter((L) => L.a === p.id || L.b === p.id).length : 0;
  const old = R.places[p.id];
  if (old?.level === level) return old;
  const built = buildPlace(p, level);
  dropMesh(R.gl, old?.m);
  return (R.places[p.id] = { m: makeMesh(R.gl, built.mesh), glow: built.glow, h: built.height, level });
}

function frustumPlanes(m) {
  const pl = [[1, 0], [-1, 0], [1, 1], [-1, 1], [1, 2], [-1, 2]].map(([s, r]) => {
    const a = m[3] + s * m[r], b = m[7] + s * m[4 + r], c = m[11] + s * m[8 + r], d = m[15] + s * m[12 + r], l = Math.hypot(a, b, c);
    return [a / l, b / l, c / l, d / l];
  });
  return (x, y, z, rad) => pl.every((q) => q[0] * x + q[1] * y + q[2] * z + q[3] > -rad);
}

/** Render one frame of game state `g` from camera `cam`; returns the viewProj for HUD projection. */
// the drawn tarn disc reaches 8% past the water (terrainMesh's rim): stacks and sheep keep `pad` metres beyond it
const clearOfTarns = (x, z, pad) => TARNS.every((t) => Math.hypot(x - t.x, z - t.z) > t.r * 1.08 + pad);

/** Hedges, haystacks and oaks, not on worn ground: a mesh per village (or `only`), its pieces kept to reopen. */
function buildHedges(R, g, only = -1) {
  const T = g.terrain, { runs, stacks } = R.fields, worn = (x, z) => g.wear.at(x, z) > 30, hs = (a) => { const s = Math.sin(a) * 43758.5; return s - Math.floor(s); };
  const SEC = [[-1, 0, -0.95, 0.3], [-0.6, 0.92, -0.55, 0.83], [0, 1.1, 0, 1], [0.6, 0.92, 0.55, 0.83], [1, 0, 0.95, 0.3]], GATE = [0.45, 0.34, 0.22], HC = [0.22, 0.34, 0.14];
  PLACES.filter((p) => p.kind === 'village').forEach((v, vi) => {
    if (only >= 0 && vi !== only) return;
    const b = new MeshBuilder(), kept = [];
    runs.forEach(([x0, z0, x1, z1], i) => {
      if (Math.hypot((x0 + x1) / 2 - v.x, (z0 + z1) / 2 - v.z) > 200) return;
      // each run reaches a little past its ends, so neighbouring runs meet at the corners
      let l = Math.hypot(x1 - x0, z1 - z0); const ux = (x1 - x0) / l, uz = (z1 - z0) / l, r = hs(i), ry = Math.atan2(ux, uz);
      x0 -= ux * 0.9; z0 -= uz * 0.9; x1 += ux * 0.9; z1 += uz * 0.9; l += 1.8;
      // a gated gap in one run in eight, a tree standing in some
      const n = 2 * Math.ceil(l / 6), gap = r < 0.125 ? 2 * Math.floor(n * (0.1 + hs(i + 0.5) * 0.3)) : -1, at = (t) => [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t];
      const on = [...Array(n)].map((_, k) => { const [x, z] = at((k + 0.5) / n);
        // no hedge where a used trail runs, anywhere across its width or length
        const clear = [[0, 0], [2.2, 0], [-2.2, 0], [0, 1.4], [0, -1.4]].every(([a, c]) => !worn(x + ux * a + uz * c, z + uz * a - ux * c));
        return [k >> 1 !== gap >> 1 && T.waterDepthAt(x, z) <= 0 && T.slopeAt(x, z) <= 0.3 && clear, clear, x, z]; })
        // and no lone end piece left standing beside one
        .map(([ok, , x, z], k, a) => ok && !(a[k - 1] && !a[k - 1][1]) && !(a[k + 1] && !a[k + 1][1]) && kept.push(x, z) > 0);
      // joints on a gently wandering line (true at the corners), softly swelling; every stretch end capped
      const sp = l / n, J = [...Array(n + 1)].map((_, k) => {
        const w = k % n ? (hs(i * 7 + k) - 0.5) * 0.25 : 0, [ax, az] = at(k / n), x = ax + uz * w, z = az - ux * w, e = k && !on[k - 1] || k < n && !on[k], f = e ? 0.8 : 1;
        return [x, T.heightAt(x, z) - 0.3, z, (1.7 + hs(x + z * 3) * 0.3) * f, (1.05 + hs(x * 3 + z) * 0.2) * f];
      });
      J.forEach((q, k) => q.push(((J[k + 1] || q)[3] - (J[k - 1] || q)[3]) / sp / 2));
      // leafy: every vertex pushed in or out a little (the same push wherever it is shared), most on the top
      const P = ([x, y, z, h, w], [sx, sy]) => { const px = x + uz * w * sx, pz = z - ux * w * sx, j = hs(px * 12.9 + pz * 78.2) - 0.5, e = hs(pz * 9.7 + px * 31.4) - 0.5; return [px + uz * e * 0.45 * sy, y + h * sy + j * 0.55 * sy, pz - ux * e * 0.45 * sy]; }, N = (q, [, , nx, ny]) => [uz * nx - ux * q[5] * ny, ny, -ux * nx - uz * q[5] * ny];
      const cap = (q, d) => { const nm = [ux * d, 0.6, uz * d], v = SEC.map((c) => P(q, c)); for (let m = 1; m < v.length - 1; m++) b.triN(v[0], v[m], v[m + 1], nm, nm, nm, HC); };
      for (let k = 0; k < n; k++) if (on[k]) {
        const A = J[k], B = J[k + 1];
        for (let m = 0; m < SEC.length - 1; m++) {
          const s0 = SEC[m], s1 = SEC[m + 1], c = HC.map((q) => q * (0.9 + hs(k + i) * 0.2));
          b.triN(P(A, s0), P(B, s0), P(B, s1), N(A, s0), N(B, s0), N(B, s1), c).triN(P(A, s0), P(B, s1), P(A, s1), N(A, s0), N(B, s1), N(A, s1), c);
        }
        if (!k || !on[k - 1]) cap(A, -1); if (k === n - 1 || !on[k + 1]) cap(B, 1);
      }
      if (gap >= 0) {
        const [gx, gz] = at((gap + 1) / n), y = T.heightAt(gx, gz);
        for (const d of [-1.9, 1.9]) b.box(gx + ux * d, y - 0.3, gz + uz * d, 0.22, 1.8, 0.22, GATE);
        for (const h of [0.45, 0.85, 1.25]) b.box(gx, y + h, gz, 0.07, 0.12, 3.7, GATE, 0, ry);
      }
      const k = n >> 1, [tx, ty, tz] = J[k], sc = 0.7 + (r - 0.88) * 6;
      if (r > 0.88 && on[k] && on[k - 1]) b.cyl(tx, ty - 0.2, tz, 0.45 * sc, 0.3 * sc, 5 * sc, 5, [0.38, 0.28, 0.19], 0, false).sphere(tx, ty + 6.5 * sc, tz, 3 * sc, [0.3, 0.44, 0.2], 6, 0.6 + r);
    });
    for (const [x, z] of stacks) if (Math.hypot(x - v.x, z - v.z) < 200 && !worn(x, z) && T.waterDepthAt(x, z) <= 0 && clearOfTarns(x, z, 1.5)) b.cyl(x, T.heightAt(x, z) - 0.2, z, 1.1, 1, 1.4, 5, [0.78, 0.66, 0.34], 0, false).cyl(x, T.heightAt(x, z) + 1.2, z, 1, 0, 1, 5, [0.72, 0.6, 0.3], 0, false);
    if (R.hedges[vi]) dropMesh(R.gl, R.hedges[vi].m);
    R.hedges[vi] = { m: makeMesh(R.gl, b.data()), x: v.x, y: T.heightAt(v.x, v.z), z: v.z, kept };
  });
}

/** Once a second: rebuild hedges the walker wore through. */
function hedgesFollowWear(R, g) {
  if ((R.hedgeClock = (R.hedgeClock || 0) + 1) % 60) return;
  const p = g.player;
  R.hedges.forEach((h, vi) => {
    if (Math.hypot(h.x - p.x, h.z - p.z) > 210) return;
    for (let k = 0; k < h.kept.length; k += 2) if (Math.hypot(h.kept[k] - p.x, h.kept[k + 1] - p.z) < 5 && g.wear.at(h.kept[k], h.kept[k + 1]) > 30) return buildHedges(R, g, vi);
  });
}

const CAIRN_TURN = 0.05;
// the look-out's pose: left arm raised to the side, the body turned this far right of the mark
const POINT = { armL: -1.7, armR: 0.4, look: 0.35 }, POINT_TURN = 1.82;

export function drawFrame(R, g, cam, w, h) {
  const { gl, P } = R, L = g.light, T = g.terrain, links = Object.values(g.S.links);
  if (R.canvas.width !== w || R.canvas.height !== h) { R.canvas.width = w; R.canvas.height = h; }
  gl.viewport(0, 0, w, h);
  // camera axes (rolled in a gallop) for the sky
  const f = cam.look.map((v, i) => v - cam.eye[i]), fl = Math.hypot(...f), ty = Math.tan(cam.fov / 2), cr = Math.cos(cam.roll || 0), sr = Math.sin(cam.roll || 0);
  const fw = f.map((v) => v / fl), rl = Math.hypot(fw[0], fw[2]), rh = [-fw[2] / rl, 0, fw[0] / rl], uh = [rh[1] * fw[2] - rh[2] * fw[1], rh[2] * fw[0] - rh[0] * fw[2], rh[0] * fw[1] - rh[1] * fw[0]];
  const rt = rh.map((v, i) => v * cr - uh[i] * sr), up = uh.map((v, i) => v * cr + rh[i] * sr);
  const vp = mat4.mul(mat4.perspective(cam.fov, w / h, 0.4, 4200), mat4.lookAt(cam.eye, cam.look, [rh[0] * sr, cr, rh[2] * sr])), inFrustum = frustumPlanes(vp);
  R.stats.draws = 0;
  // re-send only the newly worn rectangle
  const d = g.wear.dirty;
  if (d.x1 >= d.x0) { updateByteTexture(gl, R.wearTex, WEAR_RES, g.wear.grid, d.x0, d.z0, d.x1, d.z1); g.wear.clearDirty(); }
  if (g.fog.changed) { updateByteTexture(gl, R.mistTex, FOG_RES, g.fog.grid); g.fog.changed = false; }
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.wearTex);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, R.mistTex);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, R.heightTex);
  const common = (prog, extra) => {
    gl.useProgram(prog.p);
    setUniforms(gl, prog.u, { uViewProj: vp, uCam: cam.eye, uSun: L.sun, uSunCol: L.sunColor, uAmb: L.ambient, uFogCol: L.fogColor,
      uFogDen: L.fogDensity, uTime: g.time, uNight: L.night, ...extra });
    return prog.u;
  };
  gl.clearColor(...L.fogColor, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.depthMask(false);
  common(P.sky, { uFwd: fw, uRight: rt.map((v) => v * ty * w / h), uUp: up.map((v) => v * ty), uZenith: L.zenith, uHorizon: L.horizon, uCloud: L.cloud, uDusk: L.dusk });
  drawMesh(gl, R.sky); gl.depthMask(true);
  common(P.terrain, { uPool: R.pools || new Float32Array(48) });
  R.stats.tris = drawTerrain(gl, R.terrain, cam.eye, inFrustum);
  common(P.scatter);
  // only scatter within 1400 m in a cone a little wider than the view is sent, refreshed as the eye moves or turns
  const yaw = Math.atan2(cam.look[0] - cam.eye[0], cam.look[2] - cam.eye[2]), sa = R.scatterAt, turn = (a) => Math.abs(Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw)));
  if (!sa || Math.hypot(cam.eye[0] - sa[0], cam.eye[2] - sa[1]) > 25 || turn(sa[2]) > 0.3) {
    R.scatterAt = [cam.eye[0], cam.eye[2], yaw];
    const half = Math.atan(Math.tan(cam.fov / 2) * w / h) + 0.4;
    for (const m of R.scatter) {
      const a = m.all, out = [];
      for (let i = 0; i < a.length; i += 12) {
        const dx = a[i] - cam.eye[0], dz = a[i + 2] - cam.eye[2], d = Math.hypot(dx, dz);
        if (d < 40 || (d < 1400 && turn(Math.atan2(dx, dz)) < half)) for (let j = i; j < i + 12; j++) out.push(a[j]);
      }
      setInstances(gl, m, new Float32Array(out));
    }
  }
  for (const m of R.scatter) drawMesh(gl, m);
  // lamps on busy links, through the scatter shader
  const lampKey = links.map((Lk) => Lk.lamps.length).join(',');
  if (lampKey !== R.lampKey) {
    R.lampKey = lampKey; buildHedges(R, g); const inst = [];
    for (const Lk of links) for (const [x, z] of Lk.lamps) inst.push(x, T.heightAt(x, z), z, 0, 1, 1, 1, 1, 0, 0, 0, 0);
    setInstances(gl, R.lamp, new Float32Array(inst));
  }
  hedgesFollowWear(R, g);
  if (R.lamp.instances) drawMesh(gl, R.lamp);
  const p = g.player;
  if (Math.hypot(p.x - R.grassAt[0], p.z - R.grassAt[1]) > 8) {
    const [tufts, stones] = grassAround(T, p.x, p.z);
    setInstances(gl, R.tuft, tufts); setInstances(gl, R.stone, stones); R.grassAt = [p.x, p.z];
  }
  if (R.stone.instances) drawMesh(gl, R.stone);
  common(P.grass, { uPlayer: [p.x, p.y, p.z] }); drawMesh(gl, R.tuft);
  // models; glows gather as (x,y,z, 0,0,0, r,g,b, size)
  const mu = common(P.model, { uPool: R.pools || new Float32Array(48) }), glow = [], land = [];
  const addGlow = (x, y, z, r, gr, b, s) => glow.push(x, y, z, 0, 0, 0, r, gr, b, s);
  const draw = (mesh, M, baseY, mistOff = 0, rim = 0) => {
    setUniforms(gl, mu, { uModel: M, uBaseY: baseY, uMistOff: mistOff, uRim: rim }); drawMesh(gl, mesh); R.stats.draws++;
  };
  // figures near the eye cast a shadow along the sun under their feet
  const shadows = [], sunUp = Math.max(0.14, L.sun[1]), sx = L.sun[0] / sunUp, sz = L.sun[2] / sunUp;
  const figure = (fig, x, y, z, heading, phase, amt, over) => {
    if (!inFrustum(x, y + 1, z, 4)) return;
    const root = mat4.trs(x, y, z, heading), bob = Math.abs(Math.sin(phase)) * 0.05 * amt, far = Math.hypot(x - cam.eye[0], z - cam.eye[2]), near = far < 60;
    const flat = near && new Float32Array([1, 0, 0, 0, -sx, 0, -sz, 0, 0, 0, 1, 0, sx * y, y + 0.04, sz * y, 1]);
    const Ms = {};
    for (const part of fig.parts) {
      if (far > 30 && part.joint === 'scarf') continue;
      const ang = over?.[part.joint] ?? jointAngle(part.joint, phase, amt, g.time + x), y0 = part.py + (part.on || part.joint === 'cart' ? 0 : bob);
      // a head turns about its neck; every other part swings about its joint, carried by the part it hangs from
      const M = Ms[part.joint] = mat4.mul(part.on ? Ms[part.on] : root, part.joint === 'look' ? mat4.trs(part.px, y0, part.pz, ang) : mat4.trs(part.px, y0, part.pz, 0, ang));
      draw(part.m, M, y, 0, 1);
      if (near) shadows.push(part.m, mat4.mul(flat, M), y);
    }
  };
  // the task stands clear of the mist under a gold marker
  const task = currentTask(g.tasks, g); cam.vp = vp; cam.markerAt = null;
  for (const pl of PLACES) {
    const ground = T.heightAt(pl.x, pl.z), pm = placeModel(R, g, pl), aim = task && task.kind !== 'curio' && Math.hypot(task.x - pl.x, task.z - pl.z) < 30;
    const sc = LANDMARK_SCALE[pl.kind] || 1, mist = g.S.visited[pl.id] ? 0 : 0.75, village = pl.kind === 'village';
    if (inFrustum(pl.x, ground + 10 * sc, pl.z, 60 * sc)) { const M = mat4.trs(pl.x, ground, pl.z, 0, 0, sc); draw(pm.m, M, ground, aim ? 1 : mist); land.push(pm.m, M); }
    if (aim) { const d = Math.hypot(pl.x - cam.eye[0], pl.z - cam.eye[2]), y = ground + pm.h * sc + 4 + d * 0.02; cam.markerAt = [pl.x, y + Math.max(0.8, d / 260) * 1.6, pl.z]; draw(R.marker, mat4.trs(pl.x, y, pl.z, g.time, 0, Math.max(0.8, d / 260)), -1e4, 1); }
    for (const q of pm.glow) addGlow(pl.x + q[0] * sc, ground + q[1] * sc, pl.z + q[2] * sc, q[3], q[4], q[5], q[6] * sc);
    if (pl.kind === 'windmill') draw(R.sails, mat4.trs(pl.x, ground + 12.9 * sc, pl.z + 3.75 * sc, 0, 0, sc, g.time * 0.7), ground, mist);
    // a landmark's cairn faces the nearest village
    const [cx, cz] = R.cairnAt[pl.id] ||= village ? [pl.x, pl.z + 12] : (() => {
      const v = PLACES.filter((q) => q.kind === 'village').sort((a, b) => Math.hypot(a.x - pl.x, a.z - pl.z) - Math.hypot(b.x - pl.x, b.z - pl.z))[0], l = Math.hypot(v.x - pl.x, v.z - pl.z);
      // a ring's cairn stands at its brow, just aside of the way down
      const r = (pl.kind === 'stones' ? 19.5 : 9) * sc, a = Math.atan2(v.x - pl.x, v.z - pl.z) + (pl.kind === 'stones' ? CAIRN_TURN : 0);
      return [pl.x + Math.sin(a) * r, pl.z + Math.cos(a) * r];
    })();
    if (g.S.visited[pl.id]) draw(R.cairns[Math.min(CAIRN_STONES, g.S.cairns[pl.id] || 0)], mat4.trs(cx, T.heightAt(cx, cz), cz, 0.4), ground);
    if (g.S.markets[pl.id]) {
      R.markets[pl.id] ||= makeMesh(gl, buildMarket(pl.region));
      draw(R.markets[pl.id], mat4.trs(pl.x, ground, pl.z, 0), ground);
    }
  }
  draw(R.fords, mat4.trs(0, 0, 0, 0), 0);
  // unseen mist covers hedges whole
  const I = mat4.trs(0, 0, 0, 0);
  for (const h of R.hedges) if (inFrustum(h.x, h.y, h.z, 200) && Math.hypot(h.x - cam.eye[0], h.z - cam.eye[2]) < 700) { draw(h.m, I, 1e4); land.push(h.m, I); }
  for (const o of g.bridges.geo) {
    const done = g.S.bridges[o.site.id], id = o.site.id, G = o.g;
    if (done === undefined) continue;
    const step = Math.round(done * 12);
    if (R.bridges[id]?.step !== step) { dropMesh(gl, R.bridges[id]?.m); R.bridges[id] = { step, m: makeMesh(gl, buildBridge(G.half, step / 12, o.endA - o.deck, o.endB - o.deck, BRIDGE_RISE)) }; }
    draw(R.bridges[id].m, mat4.trs(G.x, o.deck, G.z, Math.atan2(G.ax, G.az)), o.deck - 3);
    const mx = G.x + G.ax * (G.half + 3), mz = G.z + G.az * (G.half + 3);
    if (done < 1) figure(R.folk.mason, mx, T.heightAt(mx, mz), mz, Math.atan2(-G.ax, -G.az), g.time * 3, 0.4);
  }
  for (const c of g.curios) {
    if (g.found[c.id] || Math.hypot(c.x - p.x, c.z - p.z) > 60) continue;
    const key = c.color.join(), y = T.heightAt(c.x, c.z) + 0.2 + Math.sin(g.time * 2) * 0.1;
    R.curios[key] ||= makeMesh(gl, buildCurio(c.color));
    draw(R.curios[key], mat4.trs(c.x, y, c.z, g.time), y);
    addGlow(c.x, y + 0.5, c.z, 1, 0.95, 0.7, 1.2 + 0.4 * Math.sin(g.time * 5));
  }
  for (const tr of g.TR.list) {
    const b = g.bridgeAt(tr.x, tr.z), y = b ? b.deck : T.heightAt(tr.x, tr.z), amt = tr.pause > 0 ? 0 : 1;
    if (tr.type.companion === 'oxcart') {
      figure(R.oxcart, tr.x, y, tr.z, tr.heading, tr.stride * 1.6, amt);
      figure(R.folk.carter, tr.x + Math.cos(tr.heading) * 1.7, y, tr.z - Math.sin(tr.heading) * 1.7, tr.heading, tr.stride * 2.3, amt);
    } else figure(R.folk[tr.type.id], tr.x, y, tr.z, tr.heading, tr.stride * 2.3, amt);
    if (tr.flock) for (const s of tr.flock) figure(R.sheep, s.x, g.bridgeAt(s.x, s.z)?.deck ?? T.heightAt(s.x, s.z), s.z, s.h, 0, 0);
    if (tr.type.prop === 'lantern') addGlow(tr.x + Math.cos(tr.heading) * 0.3, y + 1.0, tr.z - Math.sin(tr.heading) * 0.3, 1, 0.8, 0.45, 2);
  }
  // up to ten sheep graze the meadows in sight
  let flock = 0;
  for (const [x, z, h] of R.fields.sheep) if (flock < 10 && Math.hypot(x - cam.eye[0], z - cam.eye[2]) < 120 && inFrustum(x, T.heightAt(x, z), z, 2) && g.wear.at(x, z) < 30 && T.waterDepthAt(x, z) <= 0 && clearOfTarns(x, z, 1) && ++flock) figure(R.sheep, x, T.heightAt(x, z), z, h + Math.sin(g.time * 0.2 + x) * 0.4, 0, 0);
  for (const v of g.villagers) figure(R.folk[v.type.id], v.x, T.heightAt(v.x, v.z), v.z, v.heading + Math.sin(g.time * 0.3 + v.x) * 0.6, g.time * 1.5, 0.15);
  const q = p.pony;
  figure(R.pony, q.x, q.y, q.z, q.heading, q.stride * 1.15, Math.min(1, q.speed / 4));
  // the stretch that has just become road: a bright line of dust runs back along both its edges for 1.5 s
  const rf = g.flash, fa = rf ? g.time - rf.t : 9;
  if (fa < 1.5) for (let k = 0; k < 26; k++) for (const sd of [-1.3, 1.3]) {
    const d = k * 0.5, on = Math.max(0, 1 - Math.abs(d / 12 - fa / 1.2) * 1.6) * (1 - fa / 1.5), x = rf.x - Math.sin(rf.h) * d + Math.cos(rf.h) * sd, z = rf.z - Math.cos(rf.h) * d - Math.sin(rf.h) * sd, y = T.heightAt(x, z) + 0.03;
    if (on > 0.05) addGlow(x, y + 0.15, z, 2.6 * on, 2 * on, 0.95 * on, 0.6 + on * 0.8);
  }
  // a fast pony kicks up dust on worn ground
  const wet = T.waterDepthAt(q.x, q.z) > 0.05;
  if (q.speed > 4 && !wet && g.wear.at(q.x, q.z) > 90) {
    const sh = Math.sin(q.heading), ch = Math.cos(q.heading), y0 = q.y, at = (back, side) => [q.x - sh * back + ch * side, q.z - ch * back - sh * side];
    // soft pale puffs that swell, rise and fade as they age
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    for (let i = 0; i < 10; i++) {
      const ph = (g.time * 1.4 + i / 10) % 1, side = (((i * 7) % 10) / 10 - 0.5) * (1 + ph * 1.6);
      const [x, z] = at((i % 2 ? 0.7 : -0.6) + ph * 3, side), y = y0 + 0.2 + ph * 1.1;
      const r = (0.14 + ph * 0.38) * (1 - ph * 0.35);
      setUniforms(gl, mu, { uFade: 0.72 + 0.27 * ph, uPuff: [x, y, z, r] }); draw(R.dust, mat4.trs(x, y, z, i, 0, r), y);
    }
    setUniforms(gl, mu, { uFade: 0 }); gl.depthMask(true); gl.disable(gl.BLEND);
  }
  if (p.mounted) figure(R.hero, p.x, p.y + 0.62, p.z, p.heading, 0, 0, { legL: -1.25, legR: -1.25, shinL: 1.2, shinR: 1.2, armL: -0.5, armR: -0.5 });
  else if (g.lookout) {
    // at a look-out the walker points: at the task if in view, else where the eye looks
    const view = Math.atan2(cam.look[0] - cam.eye[0], cam.look[2] - cam.eye[2]), to = task ? Math.atan2(task.x - p.x, task.z - p.z) : view;
    const mark = Math.abs(Math.atan2(Math.sin(to - view), Math.cos(to - view))) < 0.6 ? to : view;
    figure(R.hero, p.x, p.y, p.z, mark + POINT_TURN, 0, 0, POINT);
  } else figure(R.hero, p.x, p.y, p.z, p.heading, p.stride * 2.3, Math.min(1, p.speed / 3.5) * (p.gait === 'run' ? 1.3 : 1));
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  // shadows: the stencil stops overlaps darkening twice
  const shade = 0.42 * Math.min(1, Math.max(...L.sunColor)) * (1 - L.night);
  // a low sun throws the land's shadows long
  const lands = 0.3 * Math.min(1, Math.max(0, (L.elev + 0.06) * 12));
  if (lands > 0.03) {
    gl.depthMask(false); gl.enable(gl.STENCIL_TEST); gl.clear(gl.STENCIL_BUFFER_BIT);
    gl.stencilFunc(gl.EQUAL, 0, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -2);
    // the land's shadows first (hedges, houses, landmarks), then the woods
    setUniforms(gl, mu, { uShadow: lands, uDrop: 1 });
    for (let i = 0; i < land.length; i += 2) { setUniforms(gl, mu, { uModel: land[i + 1] }); drawMesh(gl, land[i]); }
    setUniforms(gl, common(P.scatter, { uShadow: lands * 0.9, uDrop: 1 }), {});
    if (!R.shadeAt || Math.hypot(cam.eye[0] - R.shadeAt[0], cam.eye[2] - R.shadeAt[1]) > 40) {
      R.shadeAt = [cam.eye[0], cam.eye[2]];
      for (const t of R.treeShade) { const a = t.all, out = [];
        for (let i = 0; i < a.length; i += 12) if (Math.hypot(a[i] - cam.eye[0], a[i + 2] - cam.eye[2]) < 340) for (let j = i; j < i + 12; j++) out.push(a[j]);
        setInstances(gl, t.m, new Float32Array(out)); }
    }
    for (const t of R.treeShade) drawMesh(gl, t.m);
    setUniforms(gl, common(P.scatter, { uShadow: 0, uDrop: 0 }), {});
    gl.useProgram(P.model.p);
    setUniforms(gl, mu, { uShadow: Math.max(shade, lands), uDrop: 0 });
    for (let i = 0; i < shadows.length; i += 3) draw(shadows[i], shadows[i + 1], shadows[i + 2]);
    setUniforms(gl, mu, { uShadow: 0 });
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.STENCIL_TEST); gl.depthMask(true);
  }
  const wade = q.speed > 4 && T.waterDepthAt(q.x, q.z) > 0.05;
  common(P.water, { uZenith: L.zenith, uHorizon: L.horizon, uSplash: [q.x, q.z, q.heading, wade ? Math.min(1, (q.speed - 4) / 3) : 0] });
  drawMesh(gl, R.water);
  for (const Lk of links) for (const [x, z] of Lk.lamps) addGlow(x + 0.6, T.heightAt(x, z) + 2.38, z, 1, 0.78, 0.42, 3.2);
  // the 12 nearest lights pool on the ground next frame
  const near = [];
  for (let k = 0; k < glow.length; k += 10) if (glow[k + 9] > 1.8) near.push([Math.hypot(glow[k] - cam.eye[0], glow[k + 2] - cam.eye[2]), k]);
  near.sort((a, b) => a[0] - b[0]);
  R.pools = new Float32Array(48).fill(-1e5);
  near.slice(0, 12).forEach(([, k], i) => R.pools.set([glow[k], glow[k + 1] - 1.5, glow[k + 2], Math.min(7, glow[k + 9] * 1.6)], i * 4));
  if (glow.length) {
    gl.bindBuffer(gl.ARRAY_BUFFER, R.glowBuf.vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(glow), gl.DYNAMIC_DRAW);
    common(P.glow, { uScreenH: h });
    gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    gl.bindVertexArray(R.glowBuf.vao); gl.drawArrays(gl.POINTS, 0, glow.length / 10);
    gl.depthMask(true);
  }
  gl.disable(gl.BLEND);
  return vp;
}
