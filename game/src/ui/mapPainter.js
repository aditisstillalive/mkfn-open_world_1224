// The map, painted from heightfield, wear and mist: relief, water, inked paths, blank mist.
import { PLACES, REGIONS, BRIDGE_SITES, FORDS, WORLD_SIZE } from '../data/places.js';
import { BENT, PATH, ROAD } from '../world/wear.js';

export const MAP_RES = 512;
const PAPER = [233, 220, 188];

/** Relief, water and contours, once, as RGBA bytes. */
export function paintBase(T) {
  const px = new Uint8ClampedArray(MAP_RES * MAP_RES * 4), s = WORLD_SIZE / MAP_RES;
  for (let j = 0; j < MAP_RES; j++) for (let i = 0; i < MAP_RES; i++) {
    const x = (i + 0.5) * s, z = (j + 0.5) * s, h = T.heightAt(x, z);
    const n = T.normalAt(x, z), shade = Math.max(0, Math.min(1, 0.65 + (-n[0] * 0.6 - n[2] * 0.5) * 2.2));
    const reg = REGIONS[T.regionAt(x, z)];
    let c = PAPER.map((v, k) => v * (0.8 + 0.2 * reg.grass[k] / 0.6) * (0.72 + 0.32 * shade));
    if (T.bogAt(x, z) > 0.4) c = c.map((v, k) => v * [0.82, 0.84, 0.74][k]);
    const band = Math.floor(h / 25), hR = T.heightAt(x + s, z), hD = T.heightAt(x, z + s);
    if (Math.floor(hR / 25) !== band || Math.floor(hD / 25) !== band) c = c.map((v) => v * (band % 4 === 0 ? 0.72 : 0.86));
    if (T.waterDepthAt(x, z) > 0.05) c = [118, 152, 168];
    const k = (j * MAP_RES + i) * 4; px.set(c, k); px[k + 3] = 255;
  }
  return px;
}

/** Relief + mist + worn ground into `out` on each refresh. */
const TOP = new Uint8Array(MAP_RES * MAP_RES);
export function compositeMap(base, wear, fog, out, x0 = 0, y0 = 0, x1 = MAP_RES, y1 = MAP_RES) {
  const wr = wear.res / MAP_RES, fr = fog.res / MAP_RES, top = TOP;
  for (let j = Math.max(0, y0 - 1); j < Math.min(MAP_RES, y1 + 1); j++) for (let i = Math.max(0, x0 - 1); i < Math.min(MAP_RES, x1 + 1); i++) {
    let w = 0;
    for (let b = 0; b < wr; b++) for (let a = 0; a < wr; a++) w = Math.max(w, wear.grid[(j * wr + b) * wear.res + i * wr + a]);
    top[j * MAP_RES + i] = w;
  }
  // paths inked a pixel wider each side
  for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
    const k = (j * MAP_RES + i) * 4;
    let w = top[j * MAP_RES + i];
    for (let b = Math.max(0, j - 1); b <= Math.min(MAP_RES - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(MAP_RES - 1, i + 1); a++) { const v = top[b * MAP_RES + a]; if (v >= PATH && v > w) w = v; }
    const seen = fog.grid[Math.floor(j * fr) * fog.res + Math.floor(i * fr)] / 255;
    const ink = w < BENT ? null : w >= ROAD ? [150, 60, 26] : w >= PATH ? [170, 96, 46] : [160, 122, 78], t = w >= PATH ? 1 : 0.6;
    const m = Math.min(1, Math.max(0, (seen - 0.15) / 0.6)), hatch = (i + j) % 6 === 0 ? 0.95 : 1;
    for (let n = 0; n < 3; n++) { let v = base[k + n]; if (ink) v += (ink[n] - v) * t; out[k + n] = v * m + PAPER[n] * hatch * (1 - m); }
    out[k + 3] = 255;
  }
}

const ICONS = { village: '⌂', greattree: '♣', windmill: '✣', stones: '⁘', arch: '∩', belltower: '♜', beacon: '♨', stilthut: '⌂', obelisk: '▲', barrow: '◠', tower: '♜', shrine: '✚', lighthouse: '☀', summit: '▲' };

/** Ink places, bridges, fords, regions and the walker at `scale`. */
export function drawMapMarks(ctx, g, ox, oy, scale, opts = {}) {
  const S = (v) => v * scale, I = opts.labels ? 1.5 : 1, N = opts.labels ? 1.25 : 1; // the full map: icons 1.5x, names larger
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  // a label tries spots round its mark, else drops (unless `must`)
  const taken = [];
  // names sit on a soft paper-coloured halo so they read over relief and roads
  const ink = (text, x, y, hh) => { ctx.save(); ctx.strokeStyle = 'rgba(246,236,212,0.8)'; ctx.lineWidth = Math.max(2, hh * 0.22); ctx.lineJoin = 'round'; ctx.strokeText(text, x, y); ctx.restore(); ctx.fillText(text, x, y); };
  const place = (text, x, y, spots, must) => {
    const w = ctx.measureText(text).width + 6, hh = parseFloat(ctx.font.match(/(\d+(\.\d+)?)px/)[1]) + 2;
    for (const [dx, dy] of spots) {
      const r = [x + dx - w / 2, y + dy - hh / 2, w, hh];
      if (r[0] < ox + 6 || r[0] + r[2] > ox + S(2048) - 6 || taken.some((q) => r[0] < q[0] + q[2] && q[0] < r[0] + r[2] && r[1] < q[1] + q[3] && q[1] < r[1] + r[3])) continue;
      taken.push(r); ink(text, x + dx, y + dy, hh); return;
    }
    if (must) ink(text, Math.min(ox + S(2048) - w / 2 - 6, Math.max(ox + w / 2 + 6, x + spots[0][0])), y + spots[0][1], hh);
  };
  for (const p of PLACES) { const m = Math.max(10, S(30 * I)); taken.push([ox + S(p.x) - m / 2, oy + S(p.z) - m / 2, m, m]); }
  if (opts.regions) {
    ctx.font = `italic ${Math.max(10, S(34))}px Georgia, serif`; ctx.fillStyle = 'rgba(80,55,30,0.55)';
    for (const r of REGIONS) place(r.name.toUpperCase(), ox + S(r.x), oy + S(r.z - 150), [[0, 0], [0, -S(60)], [0, S(60)], [S(90), 0], [-S(90), 0]]);
  }
  for (const s of BRIDGE_SITES) {
    const v = g.S.bridges[s.id];
    if (v === undefined) continue;
    ctx.strokeStyle = v >= 1 ? '#5a3a1c' : 'rgba(90,58,28,0.5)'; ctx.lineWidth = Math.max(2, S(9));
    ctx.beginPath(); ctx.moveTo(ox + S(s.x), oy + S(s.z - 22)); ctx.lineTo(ox + S(s.x), oy + S(s.z + 22)); ctx.stroke();
  }
  for (const p of PLACES) {
    const seen = g.fog.at(p.x, p.z) > 0.4 || g.S.visited[p.id], x = ox + S(p.x), y = oy + S(p.z), big = p.kind === 'village';
    ctx.font = `${big ? 'bold ' : ''}${Math.max(big ? 12 : 10, S(big ? 46 : 36) * I * N)}px Georgia, serif`;
    ctx.fillStyle = g.S.visited[p.id] ? '#3a2412' : seen ? 'rgba(58,36,18,0.75)' : 'rgba(58,36,18,0.4)';
    ctx.fillText(seen || opts.all ? ICONS[p.kind] || '•' : '?', x, y);
    if ((g.S.cairns[p.id] || 0) >= 5) { ctx.fillStyle = '#9a2a18'; ctx.beginPath(); ctx.arc(x + Math.max(6, S(24 * I)), y - Math.max(5, S(18 * I)), Math.max(2.5, S(8 * I)), 0, 7); ctx.fill(); }
  }
  if (opts.labels) for (const big of [true, false]) for (const p of PLACES) {
    if ((p.kind === 'village') !== big || !(opts.all || g.S.visited[p.id] || g.fog.at(p.x, p.z) > 0.4)) continue;
    // the ending names only villages and your cairns, larger
    if (opts.all && !big && (g.S.cairns[p.id] || 0) < 5) continue;
    const d = Math.max(11, S(40 * I)), k = opts.all ? 1.75 : 1.4;
    ctx.font = `${big ? 'bold ' : 'italic '}${Math.max(11, S((big ? 32 : 25) * k) * N)}px Georgia, serif`;
    ctx.fillStyle = g.S.visited[p.id] ? '#3a2412' : 'rgba(58,36,18,0.7)';
    const side = ctx.measureText(p.name).width / 2 + d * 0.7;
    place(p.name, ox + S(p.x), oy + S(p.z), [[0, d], [0, -d], [side, 0], [-side, 0]], big);
  }
  if (opts.labels && !opts.all) {
    ctx.font = `${Math.max(8, S(20))}px Georgia, serif`; ctx.fillStyle = 'rgba(40,70,90,0.8)';
    for (const f of FORDS) place(`≈ ${f.name}`, ox + S(f.x), oy + S(f.z + 34), [[0, 0], [0, -S(68)]]);
  }
  const t = opts.task;
  if (t) { ctx.strokeStyle = '#b8321c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ox + S(t.x), oy + S(t.z), Math.max(7, S(40)), 0, 7); ctx.stroke(); }
  const p = g.player;
  ctx.translate(ox + S(p.x), oy + S(p.z)); ctx.rotate(-p.heading + Math.PI);
  ctx.fillStyle = '#b8321c'; ctx.strokeStyle = '#fff4dc'; ctx.lineWidth = 1.5;
  const a = Math.max(6, S(26));
  ctx.beginPath(); ctx.moveTo(0, -a); ctx.lineTo(a * 0.6, a * 0.7); ctx.lineTo(0, a * 0.35); ctx.lineTo(-a * 0.6, a * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
