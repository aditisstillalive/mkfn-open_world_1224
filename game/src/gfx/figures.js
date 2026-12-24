// Jointed bodies for hero, travellers, pony, ox cart and sheep: smooth lathed forms on swinging joints.
import { MeshBuilder, corners } from './meshBuilder.js';

const dark = (c, k = 0.7) => c.map((v) => v * k), M = () => new MeshBuilder();
const part = (b, joint, px = 0, py = 0, pz = 0, on) => ({ mesh: b.data(), px, py, pz, joint, on });
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// tube profiles: rounded at a (and b unless e=0); a band; a roll
const rnd = (r1, r2, m, e = 1) => [[0, 0, -r1], [r1 * 0.72, 0, -r1 * 0.7], [r1, 0], ...(m ? [[m, 0.5]] : []), [r2, 1], ...(e ? [[r2 * 0.72, 1, r2 * 0.7], [0, 1, r2]] : [])];
const band = (r) => [[r, 0], [r, 1]], roll = (r) => [[0, 0, -0.03], [r, 0], [r, 1], [0, 1, 0.03]], OPEN = { cap: false };
const EYE = [0.08, 0.06, 0.05], ROLL = [0.45, 0.55, 0.62], BOOT = [0.2, 0.13, 0.08], MUZZLE = [0.12, 0.1, 0.1];

function head(b, s, y) {
  const sk = s.skin, ch = dark(sk, 0.93), hr = s.hair, hc = s.hatColor, top = y + 0.15;
  // nose, brows and chin read in profile
  b.sphere(0, y + 0.01, -0.01, 0.14, sk, 10, 1.08).sphere(0, y - 0.055, 0.03, 0.105, sk, 10, 0.85).sphere(0, y - 0.108, 0.082, 0.045, sk, 6, 0.75)
    .tube([0, y + 0.045, 0.118], [0, y - 0.035, 0.178], [[0.014, 0], [0.02, 0.5], [0.026, 0.85], [0, 1, 0.014]], 6, ch).box(0, y - 0.07, 0.128, 0.05, 0.012, 0.02, [0.55, 0.28, 0.24]);
  for (const x of [-1, 1]) b.sphere(x * 0.05, y + 0.02, 0.1, 0.022, [1, 1, 0.92], 5, 0.75).sphere(x * 0.051, y + 0.02, 0.113, 0.012, EYE, 4)
    .tube([x * 0.02, y + 0.052, 0.13], [x * 0.085, y + 0.058, 0.105], rnd(0.013, 0.011, 0, 0), 3, dark(hr, 0.75)).sphere(x * 0.135, y, -0.012, 0.033, ch, 5, 1.35);
  if (s.hat !== 'hood') b.sphere(0, y + 0.035, -0.04, 0.145, hr, 8).sphere(0, y - 0.045, -0.07, 0.11, hr, 6, 1.05);
  if (s.beard) b.sphere(0, y - 0.09, 0.055, 0.1, hr, 8, 0.95).tube([-0.05, y - 0.055, 0.14], [0.05, y - 0.055, 0.14], rnd(0.016, 0.016, 0.022), 4, hr);
  const brim = (r, h, n) => b.lathe(0, top - 0.075, 0, [[r, 0], [r - 0.01, 0.012], [0.175, 0.022], [0.165, h * 0.6], [0.12, h * 0.95], [0, h]], n, hc, { folds: 2, hem: 0.03 })
    .lathe(0, top - 0.05, 0, [[0.169, 0], [0.169, 0.04]], n, dark(hc, 0.55), OPEN);
  switch (s.hat) {
    case 'brim': brim(0.35, 0.19, 12); break;
    case 'feather': brim(0.27, 0.15, 10).tube([0.12, top - 0.04, -0.05], [0.16, top + 0.32, -0.18], rnd(0.01, 0.005, 0.035), 4, [0.85, 0.15, 0.15], { sx: 0.3 }); break;
    case 'tall': brim(0.25, 0.4, 10); break;
    case 'hood': b.sphere(0, y + 0.025, -0.06, 0.175, hc, 10, 1.1).tube([0, y + 0.1, -0.17], [0, y - 0.06, -0.32], rnd(0.06, 0.01), 5, hc)
      .lathe(0, y - 0.2, -0.03, [[0.26, 0], [0.21, 0.06], [0.13, 0.13]], 15, hc, { folds: 5, fold: 0.1, base: true, cap: false }); break;
    case 'cap': b.sphere(0, top - 0.045, -0.005, 0.158, hc, 10, 0.5).sphere(0, top - 0.06, 0.13, 0.1, dark(hc, 0.8), 6, 0.15); break;
    case 'kerchief': b.sphere(0, y + 0.05, -0.012, 0.155, hc, 10, 0.88).sphere(0, y - 0.03, -0.15, 0.045, hc, 5); break;
  }
}

/** A person from a folk spec, feet at y=0: thighs carry shins, the torso arms, scarf and head (a part if it `turns`). */
export function buildPerson(spec, turns) {
  const { height, build: W, coat, propColor: pc, skin: sk, scarf: sc, prop } = spec, k = height / 1.8, sl = dark(coat, 0.92);
  const hip = 0.86 * k, sy = 1.42 * k, sh = sy - hip, len = 0.12 + spec.coatLen * 0.72 * k, neck = sy + 0.06;
  const body = M(), hd = M(), skirt = M(), tail = M(), back = -0.13 * W - 0.02, bz = back - 0.13, ry = hip + 0.66;
  body.lathe(0, hip - 0.06, 0, [[0.15 * W, 0], [0.165 * W, 0.2 * k], [0.205 * W, sh - 0.16], [0.212 * W, sh - 0.08], [0.18 * W, sh], [0.1, sh + 0.05], [0.055, sh + 0.09]], 12, coat, { sx: 1.12, sz: 0.7 })
    .lathe(0, hip - 0.02, 0, [[0.163 * W, 0], [0.167 * W, 0.035], [0.163 * W, 0.07]], 10, dark(coat, 0.45), { sx: 1.1, sz: 0.74, cap: false })
    .box(0, hip - 0.01, 0.12 * W, 0.06, 0.05, 0.02, [0.75, 0.65, 0.35]).tube([0, sy - 0.04, 0], [0, neck + 0.04, 0.01], band(0.053), 7, sk, OPEN);
  // a pleated skirt with a wavering hem the wind lifts
  const flare = 0.2 * W + spec.coatLen * 0.1, fold = (r, n) => ({ sx: 1.08, sz: 0.8, folds: n, fold: r, base: true, hem: 0.025, cap: false });
  skirt.lathe(0, 0.04 - len, 0, [[flare, 0], [flare * 0.93, len * 0.35], [0.185 * W, len * 0.8], [0.168 * W, len]], 21, dark(coat, 0.94), fold(0.13, 7));
  if (spec.capelet) body.lathe(0, sy - 0.24, -0.01, [[0.3 * W, 0], [0.3 * W, 0.1], [0.25 * W, 0.19], [0.12, 0.27]], 18, spec.capelet, fold(0.1, 6));
  head(turns ? hd : body, spec, 1.62 * k - (turns ? neck : 0));
  if (sc) {
    body.lathe(0, sy - 0.02, 0, [[0.1, 0], [0.135, 0.04], [0.125, 0.1], [0.085, 0.13]], 10, sc, { sz: 0.85, cap: false })
      .tube([0.07, sy + 0.03, 0.1], [0.11, sy - 0.3, 0.14], band(0.04), 5, sc, { sx: 0.45 });
    tail.tube([0, 0, 0], [0.05, -0.13, -0.2], rnd(0.05, 0.045), 5, sc, { sx: 0.5 }).tube([0.05, -0.13, -0.2], [0.1, -0.3, -0.36], band(0.04), 5, sc, { sx: 0.45 });
  }
  switch (prop) {
    case 'pack': body.lathe(0, hip + 0.08, bz, [[0.15, 0], [0.2, 0.06], [0.215, 0.25], [0.2, 0.44], [0.13, 0.52], [0, 0.54]], 10, pc, { sz: 0.6 })
      .sphere(0, hip + 0.52, bz, 0.19, dark(pc, 0.8), 6, 0.35).tube([-0.27, ry, bz], [0.27, ry, bz], roll(0.1), 9, ROLL).tube([0.2, hip + 0.06, back - 0.2], [0.2, hip + 0.3, back - 0.2], rnd(0.04, 0.03, 0, 0), 5, ROLL);
      for (const x of [-0.15, 0.15]) body.tube([x, ry, bz], [x + 0.03, ry, bz], band(0.104), 9, BOOT, OPEN).tube([x * 0.7, hip + 0.5, back - 0.05], [x * 0.8, sy + 0.03, -0.02], band(0.02), 4, BOOT, OPEN);
      break;
    case 'tallpack': body.lathe(0, hip - 0.05, back - 0.2, [[0.17, 0], [0.19, 0.06], [0.19, 0.98], [0.16, 1.05], [0, 1.06]], 8, pc, { sx: 1.4, sz: 0.95 })
      .tube([-0.3, hip + 1.04, back - 0.2], [0.3, hip + 1.04, back - 0.2], roll(0.08), 8, [0.62, 0.2, 0.18]);
      for (let i = 0; i < 4; i++) body.sphere(-0.28 + i * 0.18, hip + 0.4 - (i % 2) * 0.3, back - 0.4, 0.08, i % 2 ? [0.7, 0.45, 0.25] : [0.55, 0.55, 0.6], 6);
      break;
    case 'ladder': body.at(0.05, sy + 0.05, back - 0.04, 0, 1, -1.2);
      for (const x of [-0.2, 0.2]) body.box(x, -1.3, 0, 0.05, 2.6, 0.05, pc);
      for (let i = 0; i < 7; i++) body.box(0, -1.2 + i * 0.38, 0, 0.42, 0.04, 0.04, pc);
      break;
    case 'hod': body.at(0.24, sy + 0.05, back + 0.02, 0, 1, -0.4).box(0, 0, -0.1, 0.32, 0.26, 0.4, pc);
      for (let i = 0; i < 3; i++) body.sphere(-0.07 + i * 0.07, 0.3, -0.1 + (i - 1) * 0.1, 0.1, [0.62, 0.62, 0.6], 6);
      break;
    case 'satchel': body.tube([0.24 * W, hip - 0.28, 0.02], [0.24 * W, hip - 0.02, 0.02], roll(0.15), 6, pc, { sx: 0.35 })
      .tube([-0.17 * W, sy - 0.02, 0.1], [0.22 * W, hip - 0.05, 0.12], band(0.02), 4, pc, OPEN); break;
    case 'lute': body.at(0, hip + 0.25, back - 0.08, 0, 1, 0.35).sphere(0, 0, 0, 0.2, pc, 8, 1.3).box(0, 0.2, 0, 0.06, 0.55, 0.04, dark(pc, 0.6)); break;
    case 'tripod': body.at(0.12, sy + 0.1, back - 0.02, 0, 1, -0.3).box(0, 0.62, 0, 0.16, 0.12, 0.2, [0.7, 0.6, 0.25]);
      for (let i = 0; i < 3; i++) body.box(-0.05 + i * 0.05, -1, 0, 0.035, 1.7, 0.035, pc);
      break;
    case 'basket': body.lathe(0, hip + 0.1, back - 0.16, [[0.17, 0], [0.24, 0.26], [0.25, 0.3]], 10, pc).sphere(0, hip + 0.4, back - 0.16, 0.18, [0.35, 0.6, 0.3], 6, 0.5); break;
  }
  body.at();
  for (let i = 1; i < body.v.length; i += 10) body.v[i] -= hip;
  const kn = 0.44 * k, K = hip - kn, r = 0.078 * W, parts = [part(body, 'torso', 0, hip), part(skirt, 'cape', 0, hip)];
  for (const j of 'LR') {
    const a = M().tube([0, 0.06, 0], [0, -kn, 0.02], rnd(r * 1.1, r * 0.8, 0, 0), 7, spec.legs);
    const c = M().tube([0, 0, 0], [0, -K + 0.22, 0], rnd(r * 0.8, r * 0.62, r * 0.76, 0), 7, spec.legs).tube([0, -K + 0.06, 0], [0, -K + 0.3 * k, 0], [[0.07, 0], [0.074, 0.6], [0.079, 1]], 7, BOOT)
      .tube([0, -K + 0.05, -0.02], [0, -K + 0.05, 0.13], rnd(0.06, 0.045), 6, BOOT, { sz: 0.72 });
    parts.push(part(a, 'leg' + j, (j > 'L' ? 0.1 : -0.1) * W, hip), part(c, 'shin' + j, 0, -kn, 0.02, 'leg' + j));
  }
  // cuffed sleeves, mitten hands
  for (const s of [-1, 1]) {
    const b = M(), al = sh + 0.06, E = [0, -al * 0.47, 0.02], Wr = [0, -al + 0.07, 0.13], F = [0, -al - 0.09, 0.19], T = mix(Wr, F, 0.15), h = mix(Wr, F, 0.45)[2];
    b.tube([0, -0.035, 0], E, rnd(0.082 * W, 0.058, 0, 0), 6, sl).tube(E, Wr, rnd(0.058, 0.072, 0.056, 0), 6, sl)
      .tube(mix(E, Wr, 0.9), mix(E, Wr, 1.03), band(0.078), 6, dark(coat, 0.6), OPEN)
      .tube(mix(E, Wr, 0.9), F, [[0.032, 0], [0.046, 0.3], [0.052, 0.6], [0.042, 0.88], [0, 1, 0.014]], 6, sk, { sx: 0.6 })
      .tube(T, [T[0] - s * 0.025, T[1] - 0.06, T[2] + 0.06], [[0.02, 0], [0.018, 0.7], [0, 1, 0.012]], 4, sk);
    if (s > 0) {
      if (spec.staff) b.tube([0, -al - 0.95, h], [0, -al + 1.1, h], rnd(0.022, 0.026), 5, [0.42, 0.3, 0.16]);
      if (prop === 'crook') b.box(0, -al - 0.95, 0.15, 0.045, 2.2, 0.045, pc).box(0, -al + 1.22, 0.23, 0.04, 0.04, 0.2, pc).box(0, -al + 1.11, 0.33, 0.04, 0.16, 0.04, pc);
      if (prop === 'lantern') b.box(0, -al - 0.25, 0.17, 0.02, 0.24, 0.02, [0.2, 0.2, 0.2]).box(0, -al - 0.45, 0.17, 0.16, 0.2, 0.16, pc, 1.4);
      if (prop === 'whip') b.at(0, -al + 0.05, 0.15, 0, 1, 0.9).box(0, 0, 0, 0.03, 1.5, 0.03, pc);
    }
    parts.push(part(b, s < 0 ? 'armL' : 'armR', s * (0.24 * W + 0.03), sy - 0.04 - hip, 0, 'torso'));
  }
  if (turns) parts.push(part(hd, 'look', 0, neck - hip, 0, 'torso'));
  if (sc) parts.push(part(tail, 'scarf', 0, sy + 0.02 - hip, -0.08, 'torso'));
  return { parts };
}

/** A four-legged animal: the pony, or with horns the ox. */
function quadruped({ len, high, girth: g, col, mane, headCol: hc, horns, saddle, headLen: hl = 0.5, neck = 0.6 }) {
  const body = M(), hz = len / 2, low = horns ? col : dark(col, 0.72);
  body.at(0, high + 0.05, -hz - g * 0.35, 0, 1, Math.PI / 2)
    .lathe(0, 0, 0, [[0, -0.04 * g], [0.35 * g, 0], [0.82 * g, 0.12 * len], [0.98 * g, 0.36 * len], [g, 0.62 * len], [0.95 * g, 0.85 * len], [0.7 * g, len + 0.5 * g], [0.2 * g, len + 0.7 * g]], 12, col, { sz: 1.08 }).at();
  const chest = [0, high + 0.3 * g, hz + 0.1 * g], poll = [0, high + g + neck * 0.75, hz + g * 0.4 + neck * 0.5];
  body.sphere(0, high + 0.12 * g, hz - 0.1 * g, g * 0.98, col, 10, 1.05).tube(chest, poll, [[0.62 * g, 0], [0.64 * g, 0.15], [0.48 * g, 0.5], [0.36 * g, 0.85], [0.3 * g, 1], [0, 1, 0.3 * g]], 10, col, { sx: 0.75, sz: 1.2 });
  for (const sx of [-1, 1]) body.sphere(sx * g * 0.42, high + 0.12 * g, -hz + 0.15 * g, g * 0.72, col, 8, 1.15);
  const tl = [0, high + 0.6 * g, -hz - g * 0.6];
  // tail and yoke, or withers, mane and tail
  if (horns) body.tube(tl, [0.03, high - 0.5 * g, -hz - g * 0.9], rnd(0.05, 0.03), 5, col).sphere(0.03, high - 0.55 * g, -hz - g * 0.9, 0.07, mane, 6, 1.4).box(0, high + g * 1.05, hz + g * 0.2, g * 2.4, 0.12, 0.14, [0.45, 0.32, 0.18]);
  else body.sphere(0, high + 0.72 * g, hz - 0.2 * g, g * 0.45, col, 8, 0.8)
    .tube([0.03, chest[1] + 0.4 * g, chest[2] - 0.58 * g], [0.03, poll[1] + 0.18 * g, poll[2] - 0.31 * g], [[0, 0, -0.03], ...[12, 15, 12, 16, 12, 15, 11, 12, 7].map((r, i) => [r * g * 0.026, (i + 0.5) / 9]), [0, 1, 0.03]], 5, mane, { sx: 0.45, folds: 3, fold: 0.3 })
    .tube(tl, [0.04, high - 1.15 * g, -hz - g * 1.05], [[0, 0, -0.02], [0.07, 0.04], [0.1, 0.2], [0.13, 0.6], [0.14, 0.88], [0, 1, 0.04]], 7, mane, { sx: 0.7, folds: 5, fold: 0.3 });
  if (saddle) {
    // blanket, seat, panniers, bedroll
    const by = high + g + 0.02;
    body.tube([0, high + 0.05, -0.5], [0, high + 0.05, 0.3], [[0.9 * g, 0], [1.07 * g, 0.08], [1.08 * g, 0.92], [0.9 * g, 1]], 10, saddle, { sz: 1.1, cap: false, arc: [3.4, 6.03] })
      .lathe(0, high + g * 0.95, -0.05, [[0.42 * g, 0], [0.45 * g, 0.08], [0.3 * g, 0.16]], 10, [0.36, 0.22, 0.12], { sx: 1.2, sz: 1.4 }).tube([-g * 0.75, by, -0.5], [g * 0.75, by, -0.5], roll(0.11), 8, ROLL);
    for (const sx of [-1, 1]) body.lathe(sx * g * 1.02, high - 0.26, -0.3, [[0, 0], [0.18, 0.03], [0.21, 0.2], [0.18, 0.4], [0, 0.44]], 8, [0.34, 0.2, 0.1], { sx: 0.42, sz: 1.15 })
      .sphere(sx * g * 1.1, high + 0.12, -0.3, 0.17, [0.45, 0.3, 0.16], 6, 0.45).tube([sx * 0.12, by, -0.5], [sx * 0.15, by, -0.5], band(0.115), 8, BOOT, OPEN);
  }
  // the head pivots at the poll
  const head = M(), mz = [0, -hl * 0.62, hl * 0.78], sk = [0, 0.05, -0.06];
  head.tube(sk, mz, [[0, 0, -0.02], [0.28 * g, 0.03], [0.36 * g, 0.18], [0.32 * g, 0.42], [0.25 * g, 0.75], [0.27 * g, 0.92], [0.19 * g, 1], [0, 1, 0.12 * g]], 9, hc, { sx: 0.72 })
    .tube([0, -hl * 0.08, 0], [0, -hl * 0.36, hl * 0.2], rnd(0.3 * g, 0.24 * g, 0, 0), 7, hc, { sx: 0.8 }).tube(mix(sk, mz, 0.84), mz, rnd(0.25 * g, 0.2 * g), 7, dark(hc, 0.8), { sx: 0.82 });
  for (const sx of [-1, 1]) {
    head.sphere(sx * 0.27 * g, -hl * 0.12, hl * 0.2, 0.03, EYE, 6).sphere(sx * 0.11 * g, mz[1] + 0.03, mz[2] + 0.18 * g, 0.03, MUZZLE, 4);
    if (horns) head.limb([sx * 0.2 * g, 0.12 * g, -0.02], [sx * (0.9 * g + 0.15), 0.4 * g, 0.12], 0.07, 0.035, [0.9, 0.85, 0.7], 5);
    else head.tube([sx * 0.15 * g, 0.2 * g, -0.06], [sx * 0.24 * g, 0.2 * g + 0.2, -0.1], [[0.05, 0], [0.055, 0.3], [0.03, 0.8], [0, 1]], 5, hc, { sx: 0.55 });
  }
  if (!horns) head.tube([0, 0.28 * g, -0.05], [0.02, -0.06, hl * 0.32], [[0, 0, -0.01], [0.07, 0.15], [0.06, 0.6], [0, 1]], 5, mane, { sx: 0.5, folds: 2, fold: 0.3 });
  // to knee or hock, fetlock, hoof
  const leg = (x, z, joint, rear) => {
    const up = (rear ? 0.52 : 0.44) * g, kr = 0.13 * g + 0.02, cr = 0.09 * g + 0.014, K = [0, -high * 0.5, rear ? -0.1 : 0.03], F = [0, -high * 0.86, rear ? -0.03 : 0.02], H = [0, -high + 0.07, rear ? 0.02 : 0.05];
    return part(M().tube([0, 0.05, 0], K, rnd(up, kr, up * 0.7), 7, col).tube(K, F, [[kr, 0], [cr, 0.35], [cr * 1.05, 0.8], [cr * 1.35, 1], [0, 1, cr * 1.3]], 6, low)
      .tube(F, H, [[cr * 1.3, 0], [cr * 0.95, 0.6], [cr * 1.1, 1]], 6, low, OPEN).lathe(H[0], -high - 0.015, H[2], [[kr, 0], [kr * 0.93, 0.06], [kr * 0.78, 0.11]], 8, [0.13, 0.1, 0.08]), joint, x, high, z);
  };
  const gx = g * 0.5, gz = hz - 0.05;
  return { parts: [part(body, 'body'), part(head, 'head', ...poll), leg(-gx, gz, 'legL'), leg(gx, gz, 'legR'), leg(-gx, -gz, 'legR', true), leg(gx, -gz, 'legL', true)] };
}

export function buildPony() {
  return quadruped({ len: 1.3, high: 0.92, girth: 0.34, col: [0.62, 0.44, 0.26], mane: [0.16, 0.12, 0.09], headCol: [0.6, 0.43, 0.25], saddle: [0.55, 0.16, 0.12], headLen: 0.62, neck: 0.62 });
}

export function buildOxCart(load = [0.7, 0.6, 0.35]) {
  const ox = quadruped({ len: 1.6, high: 0.85, girth: 0.5, col: [0.55, 0.46, 0.38], mane: [0.4, 0.33, 0.28], headCol: [0.5, 0.42, 0.35], horns: true, headLen: 0.55, neck: 0.25 });
  const cart = M(), wood = [0.5, 0.36, 0.2], board = dark(wood, 0.85);
  cart.box(0, 0.75, -3, 1.6, 0.14, 2.2, wood).box(0, 0.89, -4.06, 1.6, 0.4, 0.08, board);
  for (const s of [-1, 1]) cart.box(s * 0.78, 0.89, -3, 0.08, 0.4, 2.2, board).box(s * 0.5, 0.8, -1.2, 0.08, 0.08, 2, wood).box(s * 0.92, 0.56, -3.1, 0.14, 0.12, 0.12, [0.2, 0.2, 0.2])
    .at(s * 0.92, 0.62, -3.1, Math.PI / 2, 1, Math.PI / 2).cyl(0, -0.06, 0, 0.62, 0.62, 0.12, 12, [0.38, 0.27, 0.15]).at();
  for (let i = 0; i < 4; i++) cart.box(-0.4 + (i % 2) * 0.8, 0.9, -3.6 + Math.floor(i / 2) * 0.9, 0.62, 0.5, 0.7, i % 2 ? load : dark(load, 0.8));
  ox.parts.push(part(cart, 'cart'));
  return ox;
}

export function buildSheep() {
  const b = M();
  for (const [x, y, z, r] of [[0, 0.62, 0, 0.36], [0, 0.66, 0.22, 0.3], [0, 0.66, -0.22, 0.3], [-0.14, 0.76, 0, 0.26], [0.14, 0.76, 0.05, 0.26]]) b.sphere(x, y, z, r, [0.93, 0.92, 0.86], 8, 0.9);
  b.limb([0, 0.74, 0.42], [0, 0.6, 0.62], 0.13, 0.09, MUZZLE, 6);
  for (const sx of [-1, 1]) b.limb([sx * 0.1, 0.76, 0.46], [sx * 0.24, 0.72, 0.44], 0.04, 0.02, MUZZLE, 4);
  for (const [x, z] of corners(0.16, -0.22)) b.limb([x, 0.42, z], [x, 0.02, z], 0.05, 0.04, [0.15, 0.12, 0.1], 5);
  return { parts: [part(b, 'body')] };
}

/** Joint angles: `phase` is distance walked, `amt` stride (0 standing). */
export function jointAngle(joint, phase, amt, t = 0) {
  if (joint === 'head') return Math.sin(phase * 2) * 0.06 * amt;
  if (joint === 'torso') return 0.06 * amt;
  // wind and pace lift a coat's hem and a scarf's tail
  if (joint === 'cape') return 0.05 + 0.25 * amt + Math.sin(t * 2.7) * 0.05;
  if (joint === 'scarf') return 0.25 + 0.3 * amt + Math.sin(t * 3.4) * 0.22;
  // a knee bends as its leg swings through (shinL, shinR)
  if (joint[1] === 'h') return (0.12 + Math.max(0, Math.cos(phase) * (joint > 'shinL' ? 1 : -1)) * 0.9) * amt;
  const k = { legL: 0.7, legR: -0.7, armL: -0.55, armR: 0.45 }[joint];
  return k ? Math.sin(phase) * k * amt : 0;
}
