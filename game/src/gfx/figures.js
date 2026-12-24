// Bodies for the hero, every traveller type, Burr the pony, the ox cart and sheep. Each is a set of jointed
// parts (legs and arms swing from hip and shoulder) built from a folk spec: hat, coat, face and what they carry.
import { MeshBuilder } from './meshBuilder.js';

const dark = (c, k = 0.7) => c.map((v) => v * k);
const EYE = [0.08, 0.06, 0.05], LIP = [0.6, 0.3, 0.25];

function head(b, spec, y) {
  const s = spec.skin, r = 0.15;
  b.sphere(0, y, 0, r, s, 12, 1.1); b.sphere(0, y - 0.07, 0.03, r * 0.72, s, 10, 0.8);
  for (const sx of [-1, 1]) { b.sphere(sx * 0.055, y + 0.02, r * 0.84, 0.026, [0.95, 0.94, 0.9], 6); b.sphere(sx * 0.055, y + 0.02, r * 0.86 + 0.012, 0.016, EYE, 5); }
  b.box(-0.055, y + 0.065, r * 0.84, 0.06, 0.016, 0.03, dark(spec.hair, 0.8)); b.box(0.055, y + 0.065, r * 0.84, 0.06, 0.016, 0.03, dark(spec.hair, 0.8));
  b.sphere(0, y - 0.025, r * 0.95, 0.03, dark(s, 0.92), 6, 1.3);
  b.box(0, y - 0.075, r * 0.84, 0.06, 0.014, 0.03, LIP);
  b.box(-r * 0.98, y - 0.01, 0, 0.03, 0.06, 0.05, dark(s, 0.92)); b.box(r * 0.98, y - 0.01, 0, 0.03, 0.06, 0.05, dark(s, 0.92));
  if (spec.hat !== 'hood') b.sphere(0, y + 0.03, -0.025, r * 1.04, spec.hair, 10, 0.9);
  if (spec.beard) { b.box(0, y - 0.16, 0.05, 0.2, 0.14, 0.14, spec.hair); b.box(0, y - 0.1, 0.11, 0.16, 0.05, 0.04, spec.hair); }
  const hc = spec.hatColor, top = y + r * 0.95;
  switch (spec.hat) {
    case 'brim': b.cyl(0, top - 0.06, 0, 0.36, 0.36, 0.025, 14, hc); b.cyl(0, top - 0.05, 0, 0.16, 0.13, 0.17, 10, hc);
      b.cyl(0, top - 0.035, 0, 0.165, 0.165, 0.04, 10, dark(hc, 0.55)); break;
    case 'hood': b.sphere(0, y + 0.02, -0.03, r * 1.32, hc, 10, 1.15); b.cyl(0, y - 0.18, -0.03, 0.26, 0.17, 0.12, 10, hc);
      b.cyl(0, y + 0.12, -0.12, 0.07, 0, 0.2, 6, hc); break;
    case 'cap': b.sphere(0, top - 0.04, 0, 0.165, hc, 10, 0.55); b.box(0, top - 0.06, 0.15, 0.22, 0.025, 0.14, dark(hc, 0.8)); break;
    case 'tall': b.cyl(0, top - 0.06, 0, 0.25, 0.25, 0.025, 12, hc); b.cyl(0, top - 0.05, 0, 0.135, 0.15, 0.36, 10, hc);
      b.cyl(0, top - 0.02, 0, 0.14, 0.14, 0.05, 10, [0.6, 0.5, 0.2]); break;
    case 'kerchief': b.sphere(0, y + 0.05, -0.01, r * 1.1, hc, 10, 0.85); b.box(0, y - 0.02, -0.16, 0.1, 0.08, 0.06, hc); break;
    case 'feather': b.cyl(0, top - 0.06, 0, 0.27, 0.24, 0.05, 12, hc); b.cyl(0, top - 0.04, 0, 0.15, 0.12, 0.12, 10, hc);
      b.at(0.12, top + 0.05, -0.05, 0, 1, -0.6).box(0, 0, 0, 0.04, 0.4, 0.015, [0.85, 0.15, 0.15]).at(); break;
    default: break;
  }
}

/** A jointed person from a folk spec, in rounded low-poly forms: a tapered torso, a coat whose skirt falls in
 *  folds, ball-jointed arms and legs, boots. Parts: body (head, scarf, pack), legL/legR, armL/armR; y=0 at the feet. */
export function buildPerson(spec) {
  const H = spec.height, k = H / 1.8, W = spec.build;
  const hip = 0.86 * k, shoulder = 1.42 * k, headY = 1.62 * k;
  const body = new MeshBuilder(), coat = spec.coat, len = 0.12 + spec.coatLen * 0.72 * k;
  body.lathe(0, hip - 0.04, 0, [[0.16 * W, 0], [0.155 * W, 0.14], [0.18 * W, 0.32 * k], [0.205 * W, shoulder - hip - 0.14], [0.19 * W, shoulder - hip - 0.02], [0.07, shoulder - hip + 0.05]], 10, coat, { sz: 0.7 });
  body.lathe(0, hip - 0.02, 0, [[0.168 * W, 0], [0.17 * W, 0.07]], 10, dark(coat, 0.45), { sz: 0.72 });
  // the coat skirt hangs from the waist and flares, rippled into folds
  const flare = 0.2 * W + spec.coatLen * 0.1;
  body.lathe(0, hip + 0.04 - len, 0, [[flare, 0], [flare * 0.93, len * 0.4], [0.18 * W, len * 0.85], [0.165 * W, len]], 14, dark(coat, 0.94), { sz: 0.8, folds: 7, fold: -0.14 });
  body.cyl(0, shoulder, 0, 0.06, 0.055, 0.1, 8, spec.skin);
  if (spec.scarf) {
    body.lathe(0, shoulder - 0.02, 0, [[0.1, 0], [0.135, 0.04], [0.125, 0.1], [0.085, 0.13]], 10, spec.scarf, { sz: 0.85 });
    body.limb([0.07, shoulder + 0.02, 0.1], [0.11, shoulder - 0.34, 0.13], 0.045, 0.035, spec.scarf, 5);
  }
  head(body, spec, headY);
  const pc = spec.propColor, back = -0.13 * W - 0.02;
  switch (spec.prop) {
    case 'pack': body.lathe(0, hip + 0.1, back - 0.14, [[0.17, 0], [0.21, 0.12], [0.21, 0.4], [0.15, 0.52]], 8, pc, { sz: 0.6 });
      body.box(0, hip + 0.18, back - 0.27, 0.3, 0.2, 0.06, dark(pc, 0.8));
      body.limb([-0.27, hip + 0.66, back - 0.14], [0.27, hip + 0.66, back - 0.14], 0.1, 0.1, [0.45, 0.55, 0.62], 8);
      body.limb([0.18, hip + 0.06, back - 0.24], [0.18, hip + 0.26, back - 0.24], 0.04, 0.035, [0.7, 0.68, 0.6], 5); break;
    case 'tallpack': body.box(0, hip - 0.05, back - 0.2, 0.5, 1.05, 0.34, pc);
      for (let i = 0; i < 4; i++) body.sphere(-0.28 + i * 0.18, hip + 0.4 - (i % 2) * 0.3, back - 0.4, 0.08, i % 2 ? [0.7, 0.45, 0.25] : [0.55, 0.55, 0.6], 6);
      body.box(0, hip + 1.0, back - 0.2, 0.56, 0.08, 0.38, [0.62, 0.2, 0.18]); break;
    case 'ladder': body.at(0.05, shoulder + 0.05, back - 0.04, 0, 1, -1.2);
      body.box(-0.2, -1.3, 0, 0.05, 2.6, 0.05, pc); body.box(0.2, -1.3, 0, 0.05, 2.6, 0.05, pc);
      for (let i = 0; i < 7; i++) body.box(0, -1.2 + i * 0.38, 0, 0.42, 0.04, 0.04, pc);
      body.at(); break;
    case 'hod': body.at(0.24, shoulder + 0.05, back + 0.02, 0, 1, -0.4).box(0, 0, -0.1, 0.32, 0.26, 0.4, pc);
      for (let i = 0; i < 3; i++) body.sphere(-0.07 + i * 0.07, 0.3, -0.1 + (i - 1) * 0.1, 0.1, [0.62, 0.62, 0.6], 6);
      body.at(); break;
    case 'satchel': body.box(0.24 * W, hip - 0.15, 0.02, 0.07, 0.26, 0.3, pc); body.limb([-0.17 * W, shoulder - 0.02, 0.1], [0.22 * W, hip - 0.05, 0.12], 0.02, 0.02, pc, 4); break;
    case 'lute': body.at(0, hip + 0.25, back - 0.08, 0, 1, 0.35).sphere(0, 0, 0, 0.2, pc, 8, 1.3).box(0, 0.2, 0, 0.06, 0.55, 0.04, dark(pc, 0.6)).at(); break;
    case 'tripod': body.at(0.12, shoulder + 0.1, back - 0.02, 0, 1, -0.3);
      for (let i = 0; i < 3; i++) body.box(-0.05 + i * 0.05, -1.0, 0, 0.035, 1.7, 0.035, pc);
      body.box(0, 0.62, 0, 0.16, 0.12, 0.2, [0.7, 0.6, 0.25]); body.at(); break;
    case 'basket': body.lathe(0, hip + 0.1, back - 0.16, [[0.17, 0], [0.24, 0.26], [0.25, 0.3]], 10, pc); body.sphere(0, hip + 0.4, back - 0.16, 0.18, [0.35, 0.6, 0.3], 6, 0.5); break;
    default: break;
  }
  const BOOT = [0.2, 0.13, 0.08];
  const leg = (side) => {
    const b = new MeshBuilder(), r = 0.075 * W;
    b.limb([0, -0.02, 0], [0, -hip * 0.5, 0.025], r * 1.08, r * 0.82, spec.legs, 7);
    b.limb([0, -hip * 0.5, 0.025], [0, -hip + 0.16, 0], r * 0.82, r * 0.68, spec.legs, 7);
    b.lathe(0, -hip, 0.02, [[0.075, 0], [0.08, 0.06], [0.07, 0.17], [0.065, 0.2]], 8, BOOT, { sz: 1.3 });
    b.sphere(0, -hip + 0.04, 0.1, 0.07, BOOT, 6, 0.7);
    return { mesh: b.data(), px: side * 0.1 * W, py: hip, pz: 0, joint: side < 0 ? 'legL' : 'legR' };
  };
  const arm = (side) => {
    const b = new MeshBuilder(), al = shoulder - hip + 0.06, sl = dark(coat, 0.92);
    b.sphere(0, -0.02, 0, 0.085 * W, sl, 8);
    b.limb([0, -0.04, 0], [0, -al * 0.5, 0.03], 0.07 * W, 0.058, sl, 7);
    b.limb([0, -al * 0.5, 0.03], [0, -al + 0.02, 0.06], 0.058, 0.05, sl, 7);
    b.sphere(0, -al - 0.04, 0.06, 0.055, spec.skin, 7, 1.2);
    if (side > 0 && spec.staff) b.limb([0, -al - 1.0, 0.07], [0, -al + 1.05, 0.07], 0.024, 0.02, [0.42, 0.3, 0.16], 5);
    if (side > 0 && spec.prop === 'crook') { b.box(0, -al - 1.0, 0.05, 0.045, 2.2, 0.045, spec.propColor); b.box(0, -al + 1.17, 0.13, 0.04, 0.04, 0.2, spec.propColor); b.box(0, -al + 1.06, 0.23, 0.04, 0.16, 0.04, spec.propColor); }
    if (side > 0 && spec.prop === 'lantern') { b.box(0, -al - 0.3, 0.06, 0.02, 0.24, 0.02, [0.2, 0.2, 0.2]); b.box(0, -al - 0.5, 0.06, 0.16, 0.2, 0.16, spec.propColor, 1.4); }
    if (side > 0 && spec.prop === 'whip') b.at(0, -al, 0.04, 0, 1, 0.9).box(0, 0, 0, 0.03, 1.5, 0.03, spec.propColor).at();
    return { mesh: b.data(), px: side * (0.24 * W + 0.03), py: shoulder - 0.04, pz: 0, joint: side < 0 ? 'armL' : 'armR' };
  };
  return { kind: 'person', height: H, hip, parts: [{ mesh: body.data(), px: 0, py: 0, pz: 0, joint: 'body' }, leg(-1), leg(1), arm(-1), arm(1)],
    lantern: spec.prop === 'lantern' ? [0.3, shoulder - 0.6, 0.1] : null };
}

/** A four-legged animal in rounded forms: a barrel body, a neck rising to a long head with ears, legs with a
 *  knee or hock and a hoof, a tail. Pony and ox share it; the pony gets a mane, the ox horns and a yoke. */
function quadruped({ len, high, girth, col, mane, headCol, horns, saddle, headLen = 0.5, neck = 0.6 }) {
  const body = new MeshBuilder(), g = girth, hz = len / 2, HOOF = [0.13, 0.1, 0.08];
  body.at(0, high + 0.05, -hz - g * 0.35, 0, 1, Math.PI / 2)
    .lathe(0, 0, 0, [[0.35 * g, 0], [0.82 * g, 0.12 * len], [0.98 * g, 0.36 * len], [1.0 * g, 0.62 * len], [0.95 * g, 0.85 * len], [0.7 * g, len + 0.5 * g], [0.2 * g, len + 0.7 * g]], 12, col, { sz: 1.08 }).at();
  // the neck: from the chest up and forward to the poll
  const chest = [0, high + 0.3 * g, hz + 0.1 * g], poll = [0, high + g + neck * 0.75, hz + g * 0.4 + neck * 0.5];
  body.limb(chest, poll, 0.62 * g, 0.34 * g, col, 9);
  if (!horns) body.limb([0, chest[1] + 0.5 * g, chest[2] - 0.42 * g], [0, poll[1] + 0.08, poll[2] - 0.12], 0.07, 0.06, mane, 5);
  body.limb([0, high + 0.65 * g, -hz - g * 0.6], [0, high - 0.35 * g, -hz - g * 1.05], 0.1 * g + 0.04, 0.16 * g + 0.05, horns ? col : mane, 6);
  if (saddle) {
    body.lathe(0, high + g * 0.8, -0.05, [[0.42 * g, 0], [0.45 * g, 0.1], [0.3 * g, 0.18]], 10, saddle, { sx: 1.4, sz: 1.5 });
    body.box(-g * 1.05, high - 0.2, -0.3, 0.14, 0.42, 0.46, [0.42, 0.28, 0.14]); body.box(g * 1.05, high - 0.2, -0.3, 0.14, 0.42, 0.46, [0.42, 0.28, 0.14]);
    body.limb([-g * 0.7, high + g * 1.0, -0.48], [g * 0.7, high + g * 1.0, -0.48], 0.11, 0.11, [0.45, 0.55, 0.62], 8);
  }
  if (horns) body.box(0, high + g * 1.05, hz + g * 0.2, g * 2.4, 0.12, 0.14, [0.45, 0.32, 0.18]);
  // the head pivots at the poll: a long tapering skull to the muzzle, ears, eyes, forelock
  const head = new MeshBuilder(), hl = headLen, mz = [0, -hl * 0.62, hl * 0.78];
  head.limb([0, 0, 0], mz, 0.36 * g, 0.24 * g, headCol, 9);
  head.sphere(mz[0], mz[1] - 0.02, mz[2] + 0.02, 0.25 * g, dark(headCol, 0.8), 8, 0.9);
  for (const sx of [-1, 1]) {
    head.sphere(sx * 0.3 * g, -hl * 0.12, hl * 0.2, 0.06 * g + 0.02, EYE, 5);
    if (horns) head.limb([sx * 0.2 * g, 0.12 * g, -0.02], [sx * (0.9 * g + 0.15), 0.4 * g, 0.12], 0.07, 0.035, [0.9, 0.85, 0.7], 5);
    else head.limb([sx * 0.18 * g, 0.2 * g, -0.06], [sx * 0.24 * g, 0.2 * g + 0.2, -0.1], 0.05, 0.015, headCol, 5);
  }
  if (!horns) head.box(0, 0.05, 0.08, 0.1, 0.12, 0.16, mane);
  const leg = (x, z, joint, rear) => {
    const b = new MeshBuilder(), up = rear ? 0.5 * g : 0.38 * g, knee = rear ? [0, -high * 0.5, -0.12] : [0, -high * 0.48, 0.03];
    b.limb([0, 0, 0], knee, up, 0.13 * g + 0.02, col, 7);
    b.limb(knee, [0, -high + 0.1, 0.02], 0.11 * g + 0.015, 0.1 * g + 0.012, horns ? col : dark(col, 0.75), 6);
    b.lathe(0, -high - 0.02, 0.02, [[0.15 * g + 0.02, 0], [0.13 * g + 0.02, 0.12]], 7, HOOF);
    return { mesh: b.data(), px: x, py: high, pz: z, joint };
  };
  const gx = g * 0.5, gz = hz - 0.05;
  return { parts: [{ mesh: body.data(), px: 0, py: 0, pz: 0, joint: 'body' }, { mesh: head.data(), px: poll[0], py: poll[1], pz: poll[2], joint: 'head' },
    leg(-gx, gz, 'legL'), leg(gx, gz, 'legR'), leg(-gx, -gz, 'legR', true), leg(gx, -gz, 'legL', true)] };
}

export function buildPony() {
  return { kind: 'pony', seat: 1.42, ...quadruped({ len: 1.3, high: 0.92, girth: 0.34, col: [0.62, 0.44, 0.26], mane: [0.16, 0.12, 0.09], headCol: [0.6, 0.43, 0.25], saddle: [0.55, 0.16, 0.12], headLen: 0.62, neck: 0.62 }) };
}

export function buildOxCart(load = [0.7, 0.6, 0.35]) {
  const ox = quadruped({ len: 1.6, high: 0.85, girth: 0.5, col: [0.55, 0.46, 0.38], mane: [0.4, 0.33, 0.28], headCol: [0.5, 0.42, 0.35], horns: true, headLen: 0.55, neck: 0.25 });
  const cart = new MeshBuilder(), wood = [0.5, 0.36, 0.2];
  cart.box(0, 0.75, -3.0, 1.6, 0.14, 2.2, wood);
  cart.box(-0.78, 0.89, -3.0, 0.08, 0.4, 2.2, dark(wood, 0.85)); cart.box(0.78, 0.89, -3.0, 0.08, 0.4, 2.2, dark(wood, 0.85));
  cart.box(0, 0.89, -4.06, 1.6, 0.4, 0.08, dark(wood, 0.85));
  cart.box(-0.5, 0.8, -1.2, 0.08, 0.08, 2.0, wood); cart.box(0.5, 0.8, -1.2, 0.08, 0.08, 2.0, wood);
  for (const sx of [-0.92, 0.92]) {
    cart.at(sx, 0.62, -3.1, 0, 1, 0).at(sx, 0.62, -3.1, Math.PI / 2, 1, Math.PI / 2).cyl(0, -0.06, 0, 0.62, 0.62, 0.12, 12, [0.38, 0.27, 0.15]).at();
    cart.box(sx, 0.56, -3.1, 0.14, 0.12, 0.12, [0.2, 0.2, 0.2]);
  }
  for (let i = 0; i < 4; i++) cart.box(-0.4 + (i % 2) * 0.8, 0.9, -3.6 + Math.floor(i / 2) * 0.9, 0.62, 0.5, 0.7, i % 2 ? load : dark(load, 0.8));
  ox.parts.push({ mesh: cart.data(), px: 0, py: 0, pz: 0, joint: 'cart' });
  return { kind: 'oxcart', ...ox };
}

export function buildSheep() {
  const b = new MeshBuilder(), W = [0.93, 0.92, 0.86];
  for (const [x, y, z, r] of [[0, 0.62, 0, 0.36], [0, 0.66, 0.22, 0.3], [0, 0.66, -0.22, 0.3], [-0.14, 0.76, 0, 0.26], [0.14, 0.76, 0.05, 0.26]]) b.sphere(x, y, z, r, W, 8, 0.9);
  b.limb([0, 0.74, 0.42], [0, 0.6, 0.62], 0.13, 0.09, [0.12, 0.1, 0.1], 6);
  for (const sx of [-1, 1]) b.limb([sx * 0.1, 0.76, 0.46], [sx * 0.24, 0.72, 0.44], 0.04, 0.02, [0.12, 0.1, 0.1], 4);
  for (const [x, z] of [[-0.16, 0.22], [0.16, 0.22], [-0.16, -0.22], [0.16, -0.22]]) b.limb([x, 0.42, z], [x, 0.02, z], 0.05, 0.04, [0.15, 0.12, 0.1], 5);
  return { kind: 'sheep', parts: [{ mesh: b.data(), px: 0, py: 0, pz: 0, joint: 'body' }] };
}

/** Joint angles for a walk cycle: `phase` is distance walked, `amt` how hard they stride (0 standing). */
export function jointAngle(joint, phase, amt) {
  const s = Math.sin(phase);
  switch (joint) {
    case 'legL': return s * 0.7 * amt; case 'legR': return -s * 0.7 * amt;
    case 'armL': return -s * 0.55 * amt; case 'armR': return s * 0.45 * amt;
    case 'head': return Math.sin(phase * 2) * 0.06 * amt;
    default: return 0;
  }
}
