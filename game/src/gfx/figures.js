// Bodies for the hero, every traveller type, Burr the pony, the ox cart and sheep. Each is a set of jointed
// parts (legs and arms swing from hip and shoulder) built from a folk spec: hat, coat, face and what they carry.
import { MeshBuilder } from './meshBuilder.js';

const dark = (c, k = 0.7) => c.map((v) => v * k);
const EYE = [0.08, 0.06, 0.05], LIP = [0.6, 0.3, 0.25];

function head(b, spec, y) {
  const s = spec.skin, r = 0.15;
  b.sphere(0, y, 0, r, s, 10, 1.08);
  b.box(-0.055, y + 0.02, r * 0.86, 0.04, 0.035, 0.03, EYE); b.box(0.055, y + 0.02, r * 0.86, 0.04, 0.035, 0.03, EYE);
  b.box(-0.055, y + 0.065, r * 0.84, 0.06, 0.016, 0.03, dark(spec.hair, 0.8)); b.box(0.055, y + 0.065, r * 0.84, 0.06, 0.016, 0.03, dark(spec.hair, 0.8));
  b.box(0, y - 0.03, r * 0.92, 0.035, 0.06, 0.06, dark(s, 0.9));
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

/** A jointed person from a folk spec. Parts: body (with head and pack), legL/legR, armL/armR; y=0 at the feet. */
export function buildPerson(spec) {
  const H = spec.height, k = H / 1.8, W = spec.build;
  const hip = 0.86 * k, shoulder = 1.42 * k, headY = 1.62 * k;
  const body = new MeshBuilder();
  const coat = spec.coat;
  body.box(0, hip - 0.04, 0, 0.42 * W, shoulder - hip + 0.06, 0.26 * W, coat);
  body.box(0, hip + 0.02, 0, 0.44 * W, 0.07, 0.28 * W, dark(coat, 0.5));
  const len = 0.12 + spec.coatLen * 0.72 * k;
  body.cyl(0, hip + 0.08 - len, 0, 0.27 * W + spec.coatLen * 0.08, 0.23 * W, len, 10, coat, 0, false);
  body.box(0, shoulder - 0.02, 0, 0.5 * W, 0.08, 0.28 * W, dark(coat, 0.85));
  body.cyl(0, shoulder, 0, 0.065, 0.06, 0.08, 8, spec.skin);
  if (spec.scarf) { body.cyl(0, shoulder + 0.02, 0, 0.14, 0.12, 0.09, 10, spec.scarf); body.box(0.06, shoulder - 0.3, 0.14, 0.09, 0.32, 0.03, spec.scarf); }
  head(body, spec, headY);
  const pc = spec.propColor, back = -0.13 * W - 0.02;
  switch (spec.prop) {
    case 'pack': body.box(0, hip + 0.12, back - 0.14, 0.42, 0.5, 0.24, pc); body.box(0, hip + 0.18, back - 0.27, 0.3, 0.2, 0.06, dark(pc, 0.8));
      body.at(0, hip + 0.66, back - 0.14, Math.PI / 2, 1, Math.PI / 2).cyl(0, -0.27, 0, 0.1, 0.1, 0.54, 8, [0.45, 0.55, 0.62]).at();
      body.box(0.18, hip + 0.1, back - 0.24, 0.06, 0.16, 0.06, [0.7, 0.68, 0.6]); break;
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
    case 'satchel': body.box(0.24 * W, hip - 0.15, 0.02, 0.07, 0.26, 0.3, pc); body.box(0, shoulder - 0.4, 0.14, 0.44, 0.05, 0.02, pc, 0, 0.7); break;
    case 'lute': body.at(0, hip + 0.25, back - 0.08, 0, 1, 0.35).sphere(0, 0, 0, 0.2, pc, 8, 1.3).box(0, 0.2, 0, 0.06, 0.55, 0.04, dark(pc, 0.6)).at(); break;
    case 'tripod': body.at(0.12, shoulder + 0.1, back - 0.02, 0, 1, -0.3);
      for (let i = 0; i < 3; i++) body.box(-0.05 + i * 0.05, -1.0, 0, 0.035, 1.7, 0.035, pc);
      body.box(0, 0.62, 0, 0.16, 0.12, 0.2, [0.7, 0.6, 0.25]); body.at(); break;
    case 'basket': body.cyl(0.0, hip + 0.1, back - 0.16, 0.2, 0.24, 0.3, 10, pc); body.sphere(0, hip + 0.42, back - 0.16, 0.18, [0.35, 0.6, 0.3], 6, 0.5); break;
    default: break;
  }
  const leg = (side) => {
    const b = new MeshBuilder();
    b.box(0, -hip + 0.12, 0, 0.14 * W, hip - 0.1, 0.16 * W, spec.legs);
    b.box(0, -hip, 0.035, 0.16 * W, 0.14, 0.27, [0.18, 0.12, 0.08]);
    return { mesh: b.data(), px: side * 0.11 * W, py: hip, pz: 0, joint: side < 0 ? 'legL' : 'legR' };
  };
  const arm = (side) => {
    const b = new MeshBuilder(), al = shoulder - hip + 0.1;
    b.box(0, -al, 0, 0.12, al + 0.04, 0.13, dark(coat, 0.92));
    b.sphere(0, -al - 0.02, 0.01, 0.065, spec.skin, 6);
    if (side > 0 && spec.staff) b.box(0, -al - 0.95, 0.04, 0.045, 2.05, 0.045, [0.42, 0.3, 0.16]);
    if (side > 0 && spec.prop === 'crook') { b.box(0, -al - 1.0, 0.05, 0.045, 2.2, 0.045, spec.propColor); b.box(0, -al + 1.17, 0.13, 0.04, 0.04, 0.2, spec.propColor); b.box(0, -al + 1.06, 0.23, 0.04, 0.16, 0.04, spec.propColor); }
    if (side > 0 && spec.prop === 'lantern') { b.box(0, -al - 0.3, 0.04, 0.02, 0.24, 0.02, [0.2, 0.2, 0.2]); b.box(0, -al - 0.5, 0.04, 0.16, 0.2, 0.16, spec.propColor, 1.4); }
    if (side > 0 && spec.prop === 'whip') b.at(0, -al, 0.04, 0, 1, 0.9).box(0, 0, 0, 0.03, 1.5, 0.03, spec.propColor).at();
    return { mesh: b.data(), px: side * (0.26 * W + 0.02), py: shoulder - 0.02, pz: 0, joint: side < 0 ? 'armL' : 'armR' };
  };
  return { kind: 'person', height: H, hip, parts: [{ mesh: body.data(), px: 0, py: 0, pz: 0, joint: 'body' }, leg(-1), leg(1), arm(-1), arm(1)],
    lantern: spec.prop === 'lantern' ? [0.3, shoulder - 0.6, 0.1] : null };
}

/** A four-legged animal: body, head on a neck, legs that trot, a tail. */
function quadruped({ len, high, girth, col, mane, headCol, horns, saddle }) {
  const body = new MeshBuilder();
  body.at(0, high, 0, 0, 1, Math.PI / 2).cyl(0, -len / 2, 0, girth, girth * 0.92, len, 10, col).at();
  body.sphere(0, high, len / 2, girth * 1.02, col, 8); body.sphere(0, high, -len / 2, girth * 0.98, col, 8);
  body.at(0, high + 0.05, -len / 2 - girth * 0.6, 0, 1, -0.5).box(0, -0.7, 0, 0.1, 0.75, 0.1, mane).at();
  if (saddle) {
    body.box(0, high + girth * 0.85, -0.05, girth * 1.6, 0.12, 0.6, saddle);
    body.box(-girth * 1.0, high - 0.15, -0.25, 0.12, 0.42, 0.42, [0.42, 0.28, 0.14]); body.box(girth * 1.0, high - 0.15, -0.25, 0.12, 0.42, 0.42, [0.42, 0.28, 0.14]);
    body.box(0, high + girth * 0.95, -0.4, girth * 1.3, 0.22, 0.2, [0.45, 0.55, 0.62]);
  }
  const head = new MeshBuilder();
  head.at(0, 0, 0, 0, 1, 0.75).box(0, 0, 0, girth * 0.8, len * 0.45, girth * 0.9, col).at();
  head.at(0, len * 0.36, len * 0.2, 0, 1, 1.75).box(0, 0, 0, girth * 0.62, len * 0.36, girth * 0.7, headCol).at();
  head.box(-girth * 0.36, len * 0.42, len * 0.3, 0.06, 0.06, 0.06, EYE); head.box(girth * 0.36, len * 0.42, len * 0.3, 0.06, 0.06, 0.06, EYE);
  head.at(0, 0, -girth * 0.3, 0, 1, 0.75).box(0, 0, 0, 0.07, len * 0.5, 0.12, mane).at();
  if (horns) { head.at(0, len * 0.5, len * 0.12, 0, 1, 0).box(-0.3, 0, 0, 0.5, 0.08, 0.08, [0.9, 0.85, 0.7]).box(0.3, 0, 0, 0.5, 0.08, 0.08, [0.9, 0.85, 0.7]).at(); }
  else { head.cyl(-girth * 0.3, len * 0.5, len * 0.12, 0.06, 0, 0.18, 4, col); head.cyl(girth * 0.3, len * 0.5, len * 0.12, 0.06, 0, 0.18, 4, col); }
  const leg = (x, z, joint) => { const b = new MeshBuilder(); b.box(0, -high, 0, girth * 0.42, high + 0.05, girth * 0.42, col); b.box(0, -high, 0, girth * 0.46, 0.12, girth * 0.5, [0.15, 0.12, 0.1]); return { mesh: b.data(), px: x, py: high, pz: z, joint }; };
  const gx = girth * 0.55, gz = len / 2;
  return { parts: [{ mesh: body.data(), px: 0, py: 0, pz: 0, joint: 'body' }, { mesh: head.data(), px: 0, py: high + girth * 0.4, pz: len / 2 + girth * 0.5, joint: 'head' },
    leg(-gx, gz, 'legL'), leg(gx, gz, 'legR'), leg(-gx, -gz, 'legR'), leg(gx, -gz, 'legL')] };
}

export function buildPony() {
  return { kind: 'pony', seat: 1.42, ...quadruped({ len: 1.35, high: 0.95, girth: 0.36, col: [0.66, 0.5, 0.3], mane: [0.18, 0.13, 0.1], headCol: [0.6, 0.45, 0.28], saddle: [0.55, 0.16, 0.12] }) };
}

export function buildOxCart(load = [0.7, 0.6, 0.35]) {
  const ox = quadruped({ len: 1.6, high: 0.9, girth: 0.5, col: [0.55, 0.46, 0.38], mane: [0.4, 0.33, 0.28], headCol: [0.5, 0.42, 0.35], horns: true });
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
  const b = new MeshBuilder();
  b.sphere(0, 0.62, 0, 0.42, [0.93, 0.92, 0.86], 8, 0.78); b.sphere(0, 0.68, 0.38, 0.17, [0.12, 0.1, 0.1], 6, 1.1);
  for (const [x, z] of [[-0.18, 0.2], [0.18, 0.2], [-0.18, -0.2], [0.18, -0.2]]) b.box(x, 0, z, 0.07, 0.42, 0.07, [0.15, 0.12, 0.1]);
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
