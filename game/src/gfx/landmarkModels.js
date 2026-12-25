// Models for the 14 kinds of place, fords, cairns, lamps, bridges, stalls and curios: mesh, glow points, height.
import { MeshBuilder, corners, turn } from './meshBuilder.js';
import { makeRng } from '../core/noise.js';

const STONE = [0.62, 0.61, 0.58], DARKSTONE = [0.42, 0.41, 0.4], WOOD = [0.45, 0.32, 0.2], THATCH = [0.72, 0.6, 0.36];
const WHITE = [0.9, 0.88, 0.82], WINDOW = [1.0, 0.78, 0.4], RED = [0.66, 0.22, 0.16], FIRE = [1, 0.6, 0.2], BRAZIER = [0.3, 0.25, 0.2];
const WALLS = { commons: [0.9, 0.86, 0.76], fen: [0.72, 0.64, 0.5], downs: [0.94, 0.93, 0.88], bracken: [0.6, 0.52, 0.46], tarns: [0.62, 0.66, 0.7], fells: [0.55, 0.55, 0.56] };
const ROOFS = { commons: THATCH, fen: [0.6, 0.52, 0.32], downs: [0.55, 0.3, 0.22], bracken: [0.36, 0.3, 0.3], tarns: [0.3, 0.34, 0.4], fells: [0.32, 0.33, 0.36] };
const PEBBLE = [[0, -0.3], [0.85, -0.15], [1, 0.02], [0.88, 0.2], [0.55, 0.33], [0, 0.38]];
const lit = (x, y, z, r) => [x, y, z, 1, 0.75, 0.4, r];

function house(b, glow, x, z, ry, w, d, h, wall, roof, rng) {
  const P = turn(x, 0, z, ry);
  b.box(x, -0.5, z, w, h + 0.5, d, wall, 0, ry).roof(x, h, z, w, d, h * 0.75, roof, ry);
  const [dx, , dz] = P(0, 0, d / 2 + 0.03); b.box(dx, 0, dz, 0.9, 1.8, 0.08, WOOD, 0, ry);
  if (rng() < 0.6) { const [px, , pz] = P(0, 0, d / 2 + 2.2); glow.push([px, 0.3, pz, 1, 0.7, 0.35, 2.6]); }
  // windows on every wall, most of them lit
  for (const [lx, lz, side] of [[-w / 3, d / 2, 0], [w / 3, d / 2, 0], [-w / 4, -d / 2, 0], [w / 4, -d / 2, 0], [w / 2, 0, 1], [-w / 2, 0, 1]]) {
    const [wx, , wz] = P(lx + Math.sign(lx) * 0.04 * side, 0, lz + Math.sign(lz) * 0.04), q = side ? ry + Math.PI / 2 : ry;
    b.box(wx, 1.2, wz, 0.7, 0.7, 0.08, WINDOW, 1, q);
    if (rng() < 0.5) glow.push(lit(wx, 1.55, wz, 1.6));
  }
  b.box(...P(w * 0.3, h, 0), 0.6, h * 0.75 + 1.1, 0.6, DARKSTONE, 0, ry);
}

const bars = (b, x, z, ry, o, c) => b.at(x, 1.4, z, ry).box(0, 0, o, 0.09, 2.2, 0.05, c).box(0, 0.72, o, 1, 0.08, 0.05, c).box(0, 1.46, o, 1, 0.08, 0.05, c).at();

const BUILDERS = {
  village(b, glow, p, level) {
    const rng = makeRng(p.x * 7 + p.z), wall = WALLS[p.region], roof = ROOFS[p.region], n = 6 + Math.min(6, level * 2);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rng() * 0.3, r = 24 + rng() * 22 + (i >= 6 ? 14 : 0);
      house(b, glow, Math.cos(a) * r, Math.sin(a) * r, -a + Math.PI / 2, 6 + rng() * 3, 4.5 + rng() * 1.5, 3 + rng() * 1.4, wall, roof, rng);
    }
    // the moot hall with its bell turret, and the well
    b.box(0, -0.5, -8, 9, 6.5, 7, wall).roof(0, 6, -8, 9, 7, 4, roof).box(0, 9.5, -8, 2.2, 4.5, 2.2, WOOD).cyl(0, 14, -8, 1.7, 0, 3.2, 4, roof);
    b.box(0, 11, -6.85, 0.9, 0.9, 0.1, WINDOW, 1);
    // tall lit windows and a lit door on the hall, with warm light pooled on the ground before it
    b.box(0, -0.4, -4.45, 1.6, 2.8, 0.1, [0.95, 0.66, 0.3], 1);
    for (const x of [-3, 3]) { b.box(x, 1.4, -4.45, 1, 2.2, 0.1, WINDOW, 1); b.box(x, 1.4, -11.55, 1, 2.2, 0.1, WINDOW, 1); glow.push([x, 2.4, -4.2, 1, 0.75, 0.4, 2.6]); }
    for (const x of [-4.55, 4.55]) for (const z of [-9.6, -6.4]) { b.box(x, 1.4, z, 1, 2.2, 0.1, WINDOW, 1, Math.PI / 2); glow.push([x * 1.04, 2.4, z, 1, 0.75, 0.4, 2.2]); }
    glow.push([0, 0.4, -2.4, 1, 0.7, 0.35, 5]);
    // timber frame: corner posts, studs and rails; a door frame, one plank leaf shut and one swung out
    const BEAM = [0.22, 0.15, 0.09];
    // glazing bars across the hall's lit windows
    for (const x of [-3, 3]) for (const [z, o] of [[-4.45, 0.08], [-11.55, -0.08]]) bars(b, x, z, 0, o, BEAM);
    for (const x of [-4.55, 4.55]) for (const z of [-9.6, -6.4]) bars(b, x, z, Math.PI / 2, Math.sign(x) * 0.08, BEAM);
    for (const [x, z] of corners(4.5, 3.5)) b.box(x, -0.5, z - 8, 0.4, 6.6, 0.4, BEAM);
    for (const [x, z, r] of [[0, -4.42, 0], [0, -11.58, 0], [-4.58, -8, 1.57], [4.58, -8, 1.57]]) for (const y of [3.9, 5.6]) b.box(x, y, z, r ? 7 : 9, 0.3, 0.1, BEAM, 0, r);
    for (const x of [-1.75, 1.75, -0.95, 0.95]) b.box(x, -0.5, -4.4, 0.3, x * x > 1 ? 4.4 : 3.2, 0.16, BEAM);
    b.box(0, 2.4, -4.4, 2.2, 0.3, 0.16, BEAM);
    for (const [hx, hz, r] of [[-0.8, -4.37, 0], [0.8, -4.4, -1.2]]) { const P = turn(hx, 0, hz, r); for (let i = 0; i < 3; i++) b.box(...P(0.14 + i * 0.27, -0.4, 0), 0.25, 2.8, 0.08, i % 2 ? WOOD : [0.33, 0.23, 0.14], 0, r); }
    // on both gable ends a framed plank door under a lantern, and a round lit window with dark tracery; a clock on the turret
    for (const s of [-1, 1]) {
      b.at(s * 4.5, 0, -8, s * 1.571).box(0, -0.5, 0, 1.6, 3.1, 0.2, BEAM).box(0, 2.8, 0.2, 0.25, 0.35, 0.25, WINDOW, 1);
      for (let i = 0; i < 3; i++) b.box(i * 0.27 - 0.27, -0.5, 0.1, 0.25, 2.8, 0.06, i % 2 ? WOOD : [0.33, 0.23, 0.14]);
      b.at(s * 4.95, 7.4, -8, s * 1.571, 1, 1.571).cyl(0, 0, 0, 0.8, 0.8, 0.06, 12, WINDOW, 1).box(0, 0.06, 0, 1.6, 0.03, 0.1, BEAM).box(0, 0.06, 0, 0.1, 0.03, 1.6, BEAM);
      glow.push(lit(s * 5.2, 2.6, -8, 2.4));
    }
    b.at(0, 10.35, -6.9, 0, 1, 1.571).cyl(0, 0, 0, 0.55, 0.55, 0.05, 12, WHITE, 0.4).box(0, 0.05, -0.2, 0.07, 0.03, 0.4, BEAM).box(0.13, 0.05, 0, 0.26, 0.03, 0.08, BEAM).at();
    b.cyl(9, 0, 6, 1.2, 1.2, 0.8, 10, STONE).box(9, 0.8, 6, 0.15, 2, 0.15, WOOD).roof(9, 2.6, 6, 2.2, 1.6, 0.8, roof);
    return 18;
  },
  greattree(b) {
    b.cyl(0, -0.5, 0, 2.6, 1.6, 9, 9, [0.38, 0.28, 0.2]);
    for (let i = 0; i < 5; i++) { const a = i * 1.26; b.at(Math.cos(a) * 1.5, 7, Math.sin(a) * 1.5, -a, 1, 0.8).box(0, 0, 0, 0.8, 6, 0.8, [0.36, 0.27, 0.19]).at(); }
    [[0, 15, 0, 9], [5, 12, 3, 6], [-5, 13, -2, 6.5], [2, 13, -5, 6], [-3, 11, 5, 5.5], [0, 19, 1, 6]]
      .forEach(([x, y, z, r], i) => b.sphere(x, y, z, r, i % 2 ? [0.3, 0.46, 0.2] : [0.26, 0.4, 0.18], 9, 0.8));
    return 24;
  },
  windmill(b, glow) {
    b.cyl(0, -0.5, 0, 4.2, 2.8, 13, 10, WHITE).cyl(0, 12.5, 0, 3.2, 0.2, 4.5, 10, [0.35, 0.32, 0.3]);
    b.box(0, 0, 4.05, 1.3, 2.4, 0.2, WOOD).box(0, 7, 3.6, 0.9, 1, 0.2, WINDOW, 1).box(0, 12.6, 2.9, 0.8, 0.8, 1.6, WOOD);
    glow.push(lit(0, 7.5, 3.8, 2.2));
    return 26;
  },
  stones(b) {
    const rng = makeRng(42);
    for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2, h = 3 + rng() * 2.5; b.box(Math.cos(a) * 11, -0.6, Math.sin(a) * 11, 1.4 + rng() * 0.6, h, 0.9, i % 3 ? STONE : DARKSTONE, 0, -a + rng() * 0.3); }
    for (const x of [-1.6, 1.6]) b.box(x, -0.6, 0, 1.2, 5.6, 1.2, STONE);
    b.box(0, 5, 0, 4.8, 1.1, 1.4, DARKSTONE);
    return 7;
  },
  arch(b) {
    // two piers and a round arch of wedge stones, one of them fallen at its foot
    const st = [0.58, 0.53, 0.48], st2 = [0.5, 0.46, 0.42], n = 11, r0 = 4, r1 = 6.6, cy = 7.6;
    b.box(-5.6, -1, 0, 3.2, cy + 1, 4, st).box(5.6, -1, 0, 3.2, cy + 0.6, 4.2, st2);
    for (let i = 0; i < n; i++) if (i !== 7) b.at(0, cy, 0, Math.PI / 2, 1, -Math.PI / 2 + ((i + 0.5) / n) * Math.PI).box(0, r0, 0, 4 - (i % 2) * 0.3, r1 - r0 + (i % 3) * 0.2, ((r0 + r1) / 2) * (Math.PI / n) * 0.94, i % 2 ? st : st2).at();
    b.box(4.2, -0.8, 3.6, 2.4, 1.5, 1.8, st2, 0, 0.7).sphere(-6.5, -0.2, 3, 1, st, 5, 0.6).sphere(7.6, -0.2, -2.6, 0.8, st2, 5, 0.6);
    return 15;
  },
  belltower(b, glow) {
    b.box(0, -3, 0, 5, 18, 5, [0.5, 0.48, 0.44], 0, 0.12); b.box(0, 15, 0, 6, 1, 6, DARKSTONE, 0, 0.12);
    for (const [x, z] of corners(2.5, 2.5)) b.box(x, 16, z, 0.8, 4, 0.8, DARKSTONE);
    b.cyl(0, 17, 0, 1.3, 0.6, 2, 10, [0.55, 0.45, 0.2]).cyl(0, 20, 0, 4.4, 0, 3.6, 4, [0.3, 0.32, 0.34]);
    glow.push([0, 18, 0, 0.9, 0.7, 0.3, 2]);
    return 24;
  },
  beacon(b, glow) {
    b.cyl(0, -0.5, 0, 0.5, 0.35, 12, 6, WOOD).cyl(0, 11.5, 0, 1.3, 1.7, 1.4, 8, BRAZIER).cyl(0, 12.9, 0, 1.2, 0, 1.8, 7, FIRE, 1.6);
    glow.push([0, 13.6, 0, 1, 0.55, 0.2, 9]);
    for (let i = 0; i < 3; i++) { const a = i * 2.1; b.at(Math.cos(a) * 1.8, 0, Math.sin(a) * 1.8, -a, 1, 0.25).box(0, 0, 0, 0.25, 7, 0.25, WOOD).at(); }
    return 15;
  },
  stilthut(b, glow) {
    for (const [x, z] of corners(3, 2.5)) b.box(x, -1.5, z, 0.4, 5, 0.4, WOOD);
    b.box(0, 3.2, 0, 7.5, 0.3, 6.5, WOOD).box(0, 3.5, 0, 6, 3.4, 5, [0.6, 0.55, 0.42]).roof(0, 6.9, 0, 6, 5, 3, [0.55, 0.5, 0.3]);
    b.box(0, 4.8, 2.53, 0.8, 0.8, 0.1, WINDOW, 1); glow.push(lit(0, 5.2, 2.7, 2));
    b.at(4, 1.6, 0, 0, 1, -0.8).box(0, 0, 0, 1, 4, 0.12, WOOD).at();
    return 11;
  },
  obelisk(b, glow) {
    b.box(0, -0.5, 0, 5, 1.5, 5, DARKSTONE).box(0, 1, 0, 3.2, 1, 3.2, STONE);
    b.cyl(0, 2, 0, 1.5, 0.7, 17, 4, [0.7, 0.7, 0.72]).cyl(0, 19, 0, 0.7, 0, 2, 4, [0.85, 0.82, 0.6], 0.6);
    glow.push([0, 19.5, 0, 0.8, 0.9, 1, 3]);
    return 21;
  },
  barrow(b) {
    b.sphere(0, -3, 0, 14, [0.42, 0.56, 0.3], 12, 0.42).sphere(-10, -2, 0, 10, [0.44, 0.58, 0.31], 10, 0.45);
    b.box(0, -0.5, 13, 3.6, 3, 1, DARKSTONE);
    for (const x of [-1.5, 1.5]) b.box(x, -0.5, 13.2, 0.8, 3.2, 1.2, STONE);
    b.box(0, 2.7, 13.2, 4.2, 0.8, 1.3, STONE);
    return 7;
  },
  tower(b, glow) {
    // a tapering shaft on four stepped buttresses, a corbelled gallery and broken battlements, a banner on a pole
    b.cyl(0, -0.5, 0, 4, 3.4, 17.5, 10, [0.56, 0.54, 0.5]).cyl(0, 16.4, 0, 3.5, 4.5, 1.3, 10, [0.5, 0.48, 0.44]).cyl(0, 17.6, 0, 4.5, 4.4, 1.1, 10, [0.55, 0.53, 0.49]);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4, c = Math.cos(a), s = Math.sin(a); b.box(c * 4.2, -0.5, s * 4.2, 1.6, 6, 1.4, [0.5, 0.48, 0.44], 0, -a).box(c * 3.9, 5.5, s * 3.9, 1.1, 3.5, 0.9, [0.52, 0.5, 0.46], 0, -a); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; if (i !== 4 && i !== 5) b.box(Math.cos(a) * 4.2, 18.6, Math.sin(a) * 4.2, 1.3, i === 6 ? 0.7 : 1.4 + (i % 2) * 0.5, 0.8, [0.52, 0.5, 0.46], 0, -a); }
    for (const y of [6, 9]) b.box(-3.3, y, 1.9, 0.3, 1.4, 0.6, WINDOW, 1, -2.1);
    b.cyl(-3.1, 18.6, -1.6, 0.12, 0.1, 7, 4, WOOD).box(-3.1, 23.6, -0.6, 0.08, 1.4, 2, [0.72, 0.16, 0.12], 0, 0.15);
    b.box(0, 0, 3.8, 1.4, 2.6, 0.4, WOOD).box(0, 12, 3.65, 0.7, 1.2, 0.2, WINDOW, 1); glow.push(lit(0, 12.6, 3.9, 2.5));
    b.box(4.8, -0.5, -2, 3, 6, 2.5, [0.5, 0.48, 0.44], 0, 0.4);
    // the shepherds' beacon burns in an iron basket on the roof, seen across the valley
    b.cyl(0, 19, 0, 1.1, 1.6, 1.2, 8, BRAZIER).cyl(0, 20, 0, 1.2, 0.2, 2.2, 7, FIRE, 2.5);
    glow.push([0, 21, 0, 2.6, 1.4, 0.45, 4]);
    return 23;
  },
  shrine(b, glow) {
    const gold = [0.8, 0.7, 0.3];
    b.box(0, -0.5, 0, 6, 1, 6, STONE).box(0, 0.5, 0, 4, 4.5, 4, WHITE).cyl(0, 5, 0, 3.4, 0, 4.2, 8, [0.3, 0.45, 0.5]);
    b.cyl(0, 9.1, 0, 0.18, 0.18, 2.4, 4, gold).box(-0.8, 10.6, 0, 1.6, 0.18, 0.18, gold);
    b.box(0, 0.5, 2.02, 1.4, 2.6, 0.1, [0.28, 0.2, 0.12]).box(0, 3.4, 2.02, 0.6, 0.6, 0.1, WINDOW, 1.2);
    for (let i = 0; i < 6; i++) { const x = Math.cos(i * 1.05) * 5, z = Math.sin(i * 1.05) * 5; b.cyl(x, 0, z, 0.2, 0.2, 1.2, 5, [0.95, 0.85, 0.5], 1); glow.push([x, 1.4, z, 1, 0.8, 0.4, 1.2]); }
    return 12;
  },
  lighthouse(b, glow) {
    b.cyl(0, -0.5, 0, 4, 4.5, 2, 10, DARKSTONE);
    for (let i = 0; i < 5; i++) b.cyl(0, 1.5 + i * 3.6, 0, 3.3 - i * 0.3, 3.0 - i * 0.3, 3.6, 12, i % 2 ? RED : WHITE, 0, false);
    b.cyl(0, 19.5, 0, 2.6, 2.6, 0.5, 12, DARKSTONE).cyl(0, 20, 0, 1.6, 1.6, 2.4, 8, [1, 0.85, 0.5], 1.8).cyl(0, 22.4, 0, 2.2, 0, 2, 8, RED);
    glow.push([0, 21.2, 0, 1, 0.85, 0.5, 12]);
    return 25;
  },
  summit(b, glow) {
    const rng = makeRng(5);
    for (let i = 0; i < 26; i++) { const t = i / 26, r = 5 * (1 - t) + 0.6, a = i * 2.4; b.sphere(Math.cos(a) * r * 0.6, t * 9, Math.sin(a) * r * 0.6, 1.6 * (1 - t * 0.6), rng() < 0.5 ? STONE : DARKSTONE, 6, 0.7); }
    b.cyl(0, 9, 0, 0.3, 0.25, 7, 6, WOOD).cyl(0, 15.5, 0, 1.4, 1.8, 1.2, 8, BRAZIER).cyl(0, 16.7, 0, 1.3, 0, 2.2, 7, FIRE, 1.6);
    glow.push([0, 17.5, 0, 1, 0.55, 0.2, 12]);
    return 19;
  },
};

/** Every ford in world coordinates: stepping stones across the stream and a striped depth post on each bank. */
export function buildFords(fords, terrain, geo) {
  const b = new MeshBuilder();
  for (const f of fords) {
    const { ax, az, half } = geo(f), wl = terrain.waterLevelAt(f.x, f.z);
    for (let t = -half + 2; t <= half - 2; t += 1.7) {
      const x = f.x + ax * t + Math.sin(t * 3.1) * 0.4, z = f.z + az * t + Math.cos(t * 2.3) * 0.4;
      // each stone one smooth water-worn pebble
      const r = 0.6 + Math.abs(Math.sin(t * 7)) * 0.2;
      b.at(x, Math.max(terrain.heightAt(x, z), wl - 0.12), z, t * 2.1, r).lathe(0, 0, 0, PEBBLE, 10, STONE, { sx: 1.2, sz: 0.85 }).at();
    }
    for (const sd of [-1, 1]) {
      const x = f.x + ax * sd * (half + 1.5) + az * 3, z = f.z + az * sd * (half + 1.5) - ax * 3, y = terrain.heightAt(x, z);
      b.cyl(x, y - 0.3, z, 0.13, 0.11, 2.6, 6, WOOD);
      for (let i = 0; i < 4; i++) b.cyl(x, y + 0.1 + i * 0.5, z, 0.14, 0.14, 0.22, 6, i % 2 ? WHITE : RED);
    }
  }
  return b.data();
}

/** How much each landmark kind is enlarged, so it reads from across the upland. */
export const LANDMARK_SCALE = { village: 1, greattree: 1.9, windmill: 2, stones: 1.6, arch: 2.2, belltower: 2, beacon: 1.8, stilthut: 1.6,
  obelisk: 2, barrow: 1.4, tower: 3.6, shrine: 1.8, lighthouse: 2.3, summit: 2 };

/** Model of a place of the given kind; `level` grows a village with its links. */
export function buildPlace(place, level = 0) {
  const b = new MeshBuilder(), glow = [];
  const height = (BUILDERS[place.kind] || BUILDERS.obelisk)(b, glow, place, level);
  return { mesh: b.data(), glow, height };
}

/** A cairn after n of its five stones: a tapered stack that gains a course with each, its stones smaller
 *  toward the top (an unstarted site shows a low ring), and once it stands an upright post with a rippling flag. */
export function buildCairn(n) {
  const b = new MeshBuilder(), courses = n ? [7, 6, 5, 4, 3, 1].slice(5 - n) : [3];
  let y = -0.2;
  courses.forEach((count, L) => {
    const w = 0.16 + 0.045 * count, r = count > 1 ? count * w / 3.4 : 0;
    for (let i = 0; i < count; i++) { const a = (i + L * 0.5) / count * 6.283;
      b.sphere(Math.cos(a) * r, y + w * 0.5, Math.sin(a) * r, w * (1 + (i % 3) * 0.08), (i + L) % 3 ? STONE : [0.7, 0.68, 0.62], 7, 0.72); }
    y += w * 0.95;
  });
  if (n >= 5) {
    const R = [0.8, 0.24, 0.15], E = [0.95, 0.85, 0.55], fz = (x) => Math.sin(x * 4.5 - 1.58) * 0.12 * x, F = (x, y, d = 0) => [x, y, fz(x) + d], C = fz(0.7);
    b.cyl(0, 0.5, 0, 0.07, 0.05, 3.75, 6, WOOD);
    // the flag in folds, and a pale lozenge on both faces
    for (let i = 0; i < 8; i++) { const x0 = 0.06 + i * 0.14, x1 = x0 + 0.14, N = (x) => [(fz(x) - fz(x + 0.01)) * 100, 0, 1];
      b.triN(F(x0, 3.5), F(x1, 3.5), F(x1, 4.15), N(x0), N(x1), N(x1), R).triN(F(x0, 3.5), F(x1, 4.15), F(x0, 4.15), N(x0), N(x1), N(x0), R); }
    for (const d of [C - 0.045, C + 0.045]) b.quad([0.7, 3.6, d], [0.87, 3.82, d], [0.7, 4.05, d], [0.53, 3.82, d], E);
  }
  return b.data();
}

export function buildLamp() {
  const b = new MeshBuilder(), iron = [0.2, 0.18, 0.17];
  b.cyl(0, -0.3, 0, 0.13, 0.09, 3.3, 6, [0.3, 0.23, 0.16]).cyl(0, -0.3, 0, 0.2, 0.12, 0.5, 6, [0.5, 0.5, 0.48]);
  b.box(0.3, 2.95, 0, 0.66, 0.05, 0.05, iron).box(0.6, 2.62, 0, 0.02, 0.33, 0.02, iron);
  b.cyl(0.6, 2.2, 0, 0.13, 0.15, 0.36, 6, [1, 0.82, 0.48], 1.7).cyl(0.6, 2.56, 0, 0.2, 0, 0.14, 6, iron).cyl(0.6, 2.14, 0, 0.11, 0.11, 0.06, 6, iron);
  return b.data();
}

/** A stone bridge along local z from bank (z = -half, height ya) to bank (z = half, yb), arched by `rise`.
 *  Below progress 1 only the built deck segments, the arch ring and a scaffold stand. */
// a village bridge in warm dressed stone: a sandy deck, pale parapet walls with a lighter coping that catches the sun
const DECK = [0.7, 0.62, 0.5], WALL = [0.8, 0.72, 0.58], COPING = [0.9, 0.84, 0.72], ARCH = [0.6, 0.53, 0.43];
export function buildBridge(half, progress, ya, yb, rise) {
  const b = new MeshBuilder(), seg = 16, done = Math.floor(seg * Math.min(1, progress)), span = 2 * half + 6, lo = Math.min(ya, yb);
  const y = (z) => { const t = z / half; return ya + (yb - ya) * (t + 1) / 2 + rise * (1 - t * t); };
  for (let i = 0; i < seg; i++) {
    const z0 = -half - 3 + (span * i) / seg, z1 = z0 + span / seg, zm = (z0 + z1) / 2, l = z1 - z0;
    b.at(0, y(zm), zm, 0, 1, -Math.atan2(y(z1) - y(z0), l));
    if (i < done) { b.box(0, -0.45, 0, 7.6, 0.55, l + 0.12, DECK); for (const x of [-3.7, 3.7]) b.box(x, 0.05, 0, 0.4, 0.75, l + 0.12, WALL).box(x, 0.8, 0, 0.52, 0.12, l + 0.12, COPING); }
    else for (const x of [-3, 3]) b.box(x, -0.4, 0, 0.3, 0.3, l, WOOD);
    b.at();
  }
  // the arch ring under the span and two cutwaters standing in the stream
  for (let i = 0; i <= 10; i++) { const z = -half * 0.8 + (1.6 * half * i) / 10; b.box(0, y(z) - 2.2, z, 7.2, 1.6, 1.6 * half / 10 + 0.1, ARCH); }
  for (const z of [-half * 0.45, half * 0.45]) b.box(0, lo - 5, z, 6.4, y(z) - lo + 3.2, 2.4, ARCH);
  if (progress < 1) for (const z of [-half * 0.6, 0, half * 0.6]) for (const x of [4.4, -4.4]) b.box(x, y(z) - 6, z, 0.25, 7, 0.25, WOOD);
  return b.data();
}

export function buildMarket(region) {
  const b = new MeshBuilder(), rng = makeRng(region.length * 13);
  const awn = [[0.8, 0.25, 0.2], [0.25, 0.45, 0.7], [0.85, 0.7, 0.2], [0.3, 0.6, 0.35]];
  for (let i = 0; i < 4; i++) {
    const a = 0.4 + i * 0.75, x = Math.cos(a) * 14, z = Math.sin(a) * 14, P = turn(x, 0, z, a), f = -a + Math.PI / 2;
    b.box(x, 0, z, 3, 0.9, 1.6, WOOD, 0, -a);
    for (const [ox, oz] of corners(1.4, 0.7)) b.box(...P(ox, 0, oz), 0.12, 2.6, 0.12, WOOD);
    b.roof(x, 2.6, z, 3, 1.8, 0.7, awn[i], -a, 0.3);
    for (let k = 0; k < 3; k++) b.sphere(x + (k - 1) * 0.8 * Math.sin(f), 1.1, z + (k - 1) * 0.8 * Math.cos(f), 0.32, [0.6 + rng() * 0.4, 0.4 + rng() * 0.4, 0.2], 6, 0.7);
  }
  return b.data();
}

export function buildCurio(color) {
  return new MeshBuilder().sphere(0, 0.25, 0, 0.28, color, 6, 0.8, 0.8).cyl(0, 0, 0, 0.5, 0.4, 0.1, 6, [0.5, 0.5, 0.45]).data();
}
