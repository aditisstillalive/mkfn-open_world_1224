// Draws a frame: sky, LOD terrain with the wear and mist textures, water, woods, near grass, every place and
// what villagers built (cairns, lamps, bridges, markets), the travellers, the walker and Burr, then glows.
import { createGL, makeProgram, makeMesh, dropMesh, setInstances, drawMesh, makeByteTexture, updateByteTexture } from './glContext.js';
import * as SH from './shaders.js';
import { mat4 } from '../core/mat4.js';
import { buildTerrainMesh, drawTerrain, buildWaterData } from './terrainMesh.js';
import { scatterMeshes, scatterInstances, grassAround } from './scatter.js';
import { buildPerson, buildPony, buildOxCart, buildSheep, jointAngle } from './figures.js';
import { buildPlace, LANDMARK_SCALE, buildFords, buildCairn, buildLamp, buildBridge, buildMarket, buildCurio } from './landmarkModels.js';
import { MeshBuilder } from './meshBuilder.js';
import { HERO, FOLK } from '../data/folk.js';
import { PLACES, TARNS, BRIDGE_SITES, FORDS } from '../data/places.js';
import { WEAR_RES } from '../world/wear.js';
import { FOG_RES } from '../world/fogOfWar.js';
import { CAIRN_STONES, BRIDGE_RISE, bridgeGeometry } from '../world/settlements.js';

export function createRenderer(canvas, g) {
  const gl = createGL(canvas);
  if (!gl) return null;
  gl.disable(gl.CULL_FACE);
  const P = {
    terrain: makeProgram(gl, SH.TERRAIN_VS, SH.TERRAIN_FS, 'terrain'), model: makeProgram(gl, SH.MODEL_VS, SH.MODEL_FS, 'model'),
    scatter: makeProgram(gl, SH.SCATTER_VS, SH.SCATTER_FS, 'scatter'), grass: makeProgram(gl, SH.GRASS_VS, SH.GRASS_FS, 'grass'),
    water: makeProgram(gl, SH.WATER_VS, SH.WATER_FS, 'water'), sky: makeProgram(gl, SH.SKY_VS, SH.SKY_FS, 'sky'), glow: makeProgram(gl, SH.GLOW_VS, SH.GLOW_FS, 'glow'),
  };
  const T = g.terrain;
  const R = { gl, P, canvas, stats: { tris: 0, draws: 0 } };
  R.terrain = buildTerrainMesh(gl, T);
  R.water = makeMesh(gl, buildWaterData(T, TARNS));
  R.wearTex = makeByteTexture(gl, WEAR_RES, g.wear.grid);
  R.mistTex = makeByteTexture(gl, FOG_RES, g.fog.grid);
  R.sky = makeMesh(gl, new Float32Array([-1, -1, 0, 0, 0, 0, 0, 0, 0, 0, 3, -1, 0, 0, 0, 0, 0, 0, 0, 0, -1, 3, 0, 0, 0, 0, 0, 0, 0, 0]));
  const sm = scatterMeshes(), si = scatterInstances(T);
  R.scatter = Object.keys(si).map((k) => { const m = makeMesh(gl, sm[k]); setInstances(gl, m, si[k]); return m; });
  R.scatterCount = Object.values(si).reduce((n, a) => n + a.length / 12, 0);
  R.tuft = makeMesh(gl, sm.tuft); R.grassAt = [-1e9, -1e9];
  const upload = (fig) => ({ ...fig, parts: fig.parts.map((p) => ({ ...p, m: makeMesh(gl, p.mesh) })) });
  R.hero = upload(buildPerson(HERO)); R.pony = upload(buildPony()); R.sheep = upload(buildSheep());
  R.folk = Object.fromEntries(FOLK.map((f) => [f.id, upload(buildPerson(f))]));
  R.oxcart = upload(buildOxCart());
  R.places = {}; R.placeLevel = {};
  R.cairns = [0, 1, 2, 3, 4, 5].map((n) => makeMesh(gl, buildCairn(n)));
  R.lamp = makeMesh(gl, buildLamp()); R.lampKey = '';
  R.bridges = {}; R.markets = {};
  R.curios = {};
  R.fords = makeMesh(gl, buildFords(FORDS, g.terrain, (f) => bridgeGeometry({ ...f, river: 'wend' })));
  const sails = new MeshBuilder();
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; sails.at(0, 0, 0, Math.PI / 2, 1, a).box(0, 0.4, 0, 0.25, 9, 0.12, [0.4, 0.3, 0.2]).box(0.75, 2.5, 0, 1.4, 6.5, 0.05, [0.92, 0.9, 0.85]); }
  R.sails = makeMesh(gl, sails.data());
  R.glowBuf = makeMesh(gl, new Float32Array(10));
  return R;
}

function placeModel(R, g, p) {
  const level = p.kind === 'village' ? Object.values(g.S.links).filter((L) => L.a === p.id || L.b === p.id).length : 0;
  if (R.places[p.id] && R.placeLevel[p.id] === level) return R.places[p.id];
  const built = buildPlace(p, level);
  dropMesh(R.gl, R.places[p.id]?.m);
  R.places[p.id] = { m: makeMesh(R.gl, built.mesh), glow: built.glow, height: built.height };
  R.placeLevel[p.id] = level;
  return R.places[p.id];
}

function frustumPlanes(m) {
  const pl = [];
  for (const [s, r] of [[1, 0], [-1, 0], [1, 1], [-1, 1], [1, 2], [-1, 2]]) {
    const a = m[3] + s * m[r], b = m[7] + s * m[4 + r], c = m[11] + s * m[8 + r], d = m[15] + s * m[12 + r], l = Math.hypot(a, b, c);
    pl.push([a / l, b / l, c / l, d / l]);
  }
  return (x, y, z, rad) => pl.every((q) => q[0] * x + q[1] * y + q[2] * z + q[3] > -rad);
}

/** Render one frame of game state `g` from camera `cam`; returns the viewProj for HUD projection. */
export function drawFrame(R, g, cam, w, h) {
  const { gl, P } = R, L = g.light;
  if (R.canvas.width !== w || R.canvas.height !== h) { R.canvas.width = w; R.canvas.height = h; }
  gl.viewport(0, 0, w, h);
  const proj = mat4.perspective(cam.fov, w / h, 0.4, 4200), view = mat4.lookAt(cam.eye, cam.look);
  const vp = mat4.mul(proj, view), inFrustum = frustumPlanes(vp);
  R.stats.draws = 0;
  // data textures: only the worn rectangle since last frame is re-sent
  const d = g.wear.dirty;
  if (d.x1 >= d.x0) { updateByteTexture(gl, R.wearTex, WEAR_RES, g.wear.grid, d.x0, d.z0, d.x1, d.z1); g.wear.clearDirty(); }
  if (g.fog.changed) { updateByteTexture(gl, R.mistTex, FOG_RES, g.fog.grid); g.fog.changed = false; }
  const common = (prog) => {
    gl.useProgram(prog.p); const u = prog.u;
    gl.uniformMatrix4fv(u.uViewProj, false, vp); gl.uniform3fv(u.uCam, cam.eye); gl.uniform3fv(u.uSun, L.sun);
    gl.uniform3fv(u.uSunCol, L.sunColor); gl.uniform3fv(u.uAmb, L.ambient); gl.uniform3fv(u.uFogCol, L.fogColor);
    gl.uniform1f(u.uFogDen, L.fogDensity); gl.uniform1f(u.uTime, g.time); gl.uniform1f(u.uNight, L.night);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.wearTex); gl.uniform1i(u.uWear, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, R.mistTex); gl.uniform1i(u.uMist, 1);
    return u;
  };
  gl.clearColor(...L.fogColor, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  // sky
  gl.depthMask(false);
  gl.useProgram(P.sky.p);
  const inv = invert(vp), su = P.sky.u;
  gl.uniformMatrix4fv(su.uInvViewProj, false, inv); gl.uniform3fv(su.uSun, L.sun); gl.uniform3fv(su.uSunCol, L.sunColor);
  gl.uniform3fv(su.uZenith, L.zenith); gl.uniform3fv(su.uHorizon, L.horizon); gl.uniform3fv(su.uFogCol, L.fogColor);
  gl.uniform1f(su.uCloud, L.cloud); gl.uniform1f(su.uTime, g.time); gl.uniform1f(su.uNight, L.night); gl.uniform1f(su.uDusk, L.dusk);
  drawMesh(gl, R.sky); gl.depthMask(true);
  // terrain
  common(P.terrain);
  R.stats.tris = drawTerrain(gl, R.terrain, cam.eye, inFrustum);
  // scatter
  common(P.scatter);
  for (const m of R.scatter) drawMesh(gl, m);
  // lamps along busy links (instanced through the scatter shader)
  const lampKey = Object.values(g.S.links).map((Lk) => Lk.lamps.length).join(',');
  if (lampKey !== R.lampKey) {
    R.lampKey = lampKey; const inst = [];
    for (const Lk of Object.values(g.S.links)) for (const [x, z] of Lk.lamps) inst.push(x, g.terrain.heightAt(x, z), z, 0, 1, 1, 1, 1, 0, 0, 0, 0);
    setInstances(gl, R.lamp, new Float32Array(inst));
  }
  if (R.lamp.instances) drawMesh(gl, R.lamp);
  // near grass
  const p = g.player;
  if (Math.hypot(p.x - R.grassAt[0], p.z - R.grassAt[1]) > 8) { setInstances(gl, R.tuft, grassAround(g.terrain, p.x, p.z)); R.grassAt = [p.x, p.z]; }
  const gu = common(P.grass); gl.uniform3fv(gu.uPlayer, [p.x, p.y, p.z]); drawMesh(gl, R.tuft);
  // models
  const mu = common(P.model);
  const glow = [];
  const draw = (mesh, M, baseY, tint = [1, 1, 1], mistOff = 0) => {
    gl.uniformMatrix4fv(mu.uModel, false, M); gl.uniform4f(mu.uTint, tint[0], tint[1], tint[2], 1);
    gl.uniform1f(mu.uBaseY, baseY); gl.uniform1f(mu.uMistOff, mistOff); drawMesh(gl, mesh); R.stats.draws++;
  };
  const figure = (fig, x, y, z, heading, phase, amt, over = null) => {
    if (!inFrustum(x, y + 1, z, 4)) return;
    const root = mat4.trs(x, y, z, heading), bob = Math.abs(Math.sin(phase)) * 0.05 * amt;
    for (const part of fig.parts) {
      const ang = over && over[part.joint] !== undefined ? over[part.joint] : jointAngle(part.joint, phase, amt);
      draw(part.m, mat4.mul(root, mat4.trs(part.px, part.py + (part.joint === 'cart' ? 0 : bob), part.pz, 0, ang)), y);
    }
  };
  for (const pl of PLACES) {
    const ground = g.terrain.heightAt(pl.x, pl.z);
    const pm = placeModel(R, g, pl);
    const sc = LANDMARK_SCALE[pl.kind] || 1, mist = g.S.visited[pl.id] ? 0 : 0.75;
    if (inFrustum(pl.x, ground + 10 * sc, pl.z, 60 * sc)) draw(pm.m, mat4.trs(pl.x, ground, pl.z, 0, 0, sc), ground, [1, 1, 1], mist);
    for (const q of pm.glow) glow.push([pl.x + q[0] * sc, ground + q[1] * sc, pl.z + q[2] * sc, q[3], q[4], q[5], q[6] * sc]);
    if (pl.kind === 'windmill') draw(R.sails, mat4.trs(pl.x, ground + 12.9 * sc, pl.z + 3.75 * sc, 0, 0, sc, g.time * 0.7), ground, [1, 1, 1], mist);
    const stones = g.S.cairns[pl.id] || 0;
    const cx = pl.x + (pl.kind === 'village' ? 0 : 9 * sc), cz = pl.z + (pl.kind === 'village' ? 12 : 9 * sc);
    if (g.S.visited[pl.id]) draw(R.cairns[Math.min(CAIRN_STONES, stones)], mat4.trs(cx, g.terrain.heightAt(cx, cz), cz, 0.4), ground);
    if (g.S.markets[pl.id]) {
      if (!R.markets[pl.id]) R.markets[pl.id] = makeMesh(gl, buildMarket(pl.region));
      draw(R.markets[pl.id], mat4.trs(pl.x, ground, pl.z, 0), ground);
    }
  }
  draw(R.fords, mat4.trs(0, 0, 0, 0), 0);
  for (const o of g.bridges.geo) {
    const prog = g.S.bridges[o.site.id];
    if (prog === undefined) continue;
    const step = Math.round(prog * 12);
    if (!R.bridges[o.site.id] || R.bridges[o.site.id].step !== step) { dropMesh(gl, R.bridges[o.site.id]?.m); R.bridges[o.site.id] = { step, m: makeMesh(gl, buildBridge(o.g.half, step / 12, o.endA - o.deck, o.endB - o.deck, BRIDGE_RISE)) }; }
    draw(R.bridges[o.site.id].m, mat4.trs(o.g.x, o.deck, o.g.z, Math.atan2(o.g.ax, o.g.az)), o.deck - 3);
    if (prog < 1) figure(R.folk.mason, o.g.x + o.g.ax * (o.g.half + 3), g.terrain.heightAt(o.g.x + o.g.ax * (o.g.half + 3), o.g.z + o.g.az * (o.g.half + 3)), o.g.z + o.g.az * (o.g.half + 3), Math.atan2(-o.g.ax, -o.g.az), g.time * 3, 0.4);
  }
  for (const c of g.curios) {
    if (g.found[c.id] || Math.hypot(c.x - p.x, c.z - p.z) > 60) continue;
    const key = c.color.join(); if (!R.curios[key]) R.curios[key] = makeMesh(gl, buildCurio(c.color));
    const y = g.terrain.heightAt(c.x, c.z) + 0.2 + Math.sin(g.time * 2) * 0.1;
    draw(R.curios[key], mat4.trs(c.x, y, c.z, g.time), y);
    glow.push([c.x, y + 0.5, c.z, 1, 0.95, 0.7, 1.2 + 0.4 * Math.sin(g.time * 5)]);
  }
  for (const tr of g.TR.list) {
    const ty = g.terrain.heightAt(tr.x, tr.z), b = g.bridgeAt(tr.x, tr.z), y = b ? b.deck : ty, amt = tr.pause > 0 ? 0 : 1;
    if (tr.type.companion === 'oxcart') {
      figure(R.oxcart, tr.x, y, tr.z, tr.heading, tr.stride * 1.6, amt);
      const sx = tr.x + Math.cos(tr.heading) * 1.7, sz = tr.z - Math.sin(tr.heading) * 1.7;
      figure(R.folk.carter, sx, y, sz, tr.heading, tr.stride * 2.3, amt);
    } else figure(R.folk[tr.type.id], tr.x, y, tr.z, tr.heading, tr.stride * 2.3, amt);
    if (tr.flock) for (const s of tr.flock) figure(R.sheep, s.x, g.terrain.heightAt(s.x, s.z), s.z, s.h, 0, 0);
    if (tr.type.prop === 'lantern') glow.push([tr.x + Math.cos(tr.heading) * 0.3, y + 1.0, tr.z - Math.sin(tr.heading) * 0.3, 1, 0.8, 0.45, 2]);
  }
  for (const v of g.villagers) figure(R.folk[v.type.id], v.x, g.terrain.heightAt(v.x, v.z), v.z, v.heading + Math.sin(g.time * 0.3 + v.x) * 0.6, g.time * 1.5, 0.15);
  // the walker and Burr
  const q = p.pony;
  figure(R.pony, q.x, q.y, q.z, q.heading, q.stride * 1.15, Math.min(1, q.speed / 4));
  if (p.mounted) figure(R.hero, p.x, p.y + 0.62, p.z, p.heading, 0, 0, { legL: -1.25, legR: -1.25, armL: -0.5, armR: -0.5 });
  else figure(R.hero, p.x, p.y, p.z, p.heading, p.stride * 2.3, Math.min(1, p.speed / 3.5) * (p.gait === 'run' ? 1.3 : 1));
  // water, then glows
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  const wu = common(P.water); gl.uniform3fv(wu.uZenith, L.zenith); gl.uniform3fv(wu.uHorizon, L.horizon);
  drawMesh(gl, R.water);
  for (const Lk of Object.values(g.S.links)) for (const [x, z] of Lk.lamps) glow.push([x + 0.6, g.terrain.heightAt(x, z) + 2.38, z, 1, 0.78, 0.42, 3.2]);
  if (glow.length) {
    const data = new Float32Array(glow.length * 10);
    glow.forEach((v, i) => data.set([v[0], v[1], v[2], 0, 0, 0, v[3], v[4], v[5], v[6]], i * 10));
    gl.bindBuffer(gl.ARRAY_BUFFER, R.glowBuf.vb); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    gl.useProgram(P.glow.p); gl.uniformMatrix4fv(P.glow.u.uViewProj, false, vp); gl.uniform1f(P.glow.u.uScreenH, h);
    gl.uniform3fv(P.glow.u.uCam, cam.eye); gl.uniform1f(P.glow.u.uNight, L.night);
    gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    gl.bindVertexArray(R.glowBuf.vao); gl.drawArrays(gl.POINTS, 0, glow.length);
    gl.depthMask(true);
  }
  gl.disable(gl.BLEND);
  return vp;
}

function invert(m) {
  const o = new Float32Array(16), [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = m;
  const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11;
  const b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30;
  const b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
  const det = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
  o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det; o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
  o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det; o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
  o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det; o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
  o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det; o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
  o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det; o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
  o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det; o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
  o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det; o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
  o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det; o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
  return o;
}
