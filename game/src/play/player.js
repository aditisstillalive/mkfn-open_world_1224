// The walker and their pony, Burr: momentum, stamina, mounting, and the wear and mist-clearing every step makes.
import { GAIT, groundAt } from './groundRules.js';
import { sightRadius } from '../world/fogOfWar.js';

export function makePlayer(x, z) {
  return {
    x, z, y: 0, vx: 0, vz: 0, heading: 0, stamina: 1, mounted: false, gait: 'walk', ground: 'grass',
    stride: 0, speed: 0, blockedFor: 0, blockedWhy: '', carrying: null, distance: 0,
    pony: { x: x + 4, z: z + 2, y: 0, heading: 0, vx: 0, vz: 0, stride: 0, speed: 0, called: false },
  };
}

const approach = (v, target, rate, dt) => v + (target - v) * (1 - Math.exp(-rate * dt));
const angleTo = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

/** One fixed step: steer by camera-relative input, ease toward the pace the ground allows, then wear it. */
export function stepPlayer(p, input, world, dt) {
  const T = world.terrain;
  const ix = input.side, iz = input.fwd, mag = Math.min(1, Math.hypot(ix, iz));
  const cy = Math.cos(input.camYaw), sy = Math.sin(input.camYaw);
  // camera forward on the ground is (-sin yaw, -cos yaw); right is (cos yaw, -sin yaw)
  let dx = -sy * iz + cy * ix, dz = -cy * iz - sy * ix;
  const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
  const wantsRun = input.run && mag > 0 && (p.mounted || p.stamina > 0.05);
  p.gait = p.mounted ? (wantsRun ? 'gallop' : 'pony') : (wantsRun ? 'run' : 'walk');
  const g = GAIT[p.gait];
  const gr = mag > 0 ? groundAt(world, p.x, p.z, dx, dz, p.gait, world.rain) : { factor: 1, cost: 0, label: p.ground, blocked: false };
  let target = gr.blocked ? 0 : g.speed * gr.factor * mag;
  if (gr.blocked) { p.blockedFor += dt; p.blockedWhy = gr.label; } else p.blockedFor = Math.max(0, p.blockedFor - dt * 2);
  p.vx = approach(p.vx, dx * target, g.accel, dt);
  p.vz = approach(p.vz, dz * target, g.accel, dt);
  // Never step into what blocks: try the full move, then each axis alone (sliding along a bank or crag).
  const tryMove = (mx, mz) => {
    if (mx === 0 && mz === 0) return true;
    const l = Math.hypot(mx, mz), check = groundAt(world, p.x, p.z, mx / l, mz / l, p.gait, world.rain);
    if (check.blocked) return false;
    p.x += mx; p.z += mz; return true;
  };
  const mx = p.vx * dt, mz = p.vz * dt;
  if (!tryMove(mx, mz)) { if (!tryMove(mx, 0)) p.vx *= 0.2; if (!tryMove(0, mz)) p.vz *= 0.2; }
  p.x = Math.max(24, Math.min(2024, p.x)); p.z = Math.max(24, Math.min(2024, p.z));
  p.speed = Math.hypot(p.vx, p.vz);
  if (p.speed > 0.3) p.heading += angleTo(p.heading, Math.atan2(p.vx, p.vz)) * Math.min(1, g.turn * dt);
  const bridge = world.bridgeAt ? world.bridgeAt(p.x, p.z) : null;
  const ground = bridge ? bridge.deck : T.heightAt(p.x, p.z);
  p.y = approach(p.y || ground, ground, 18, dt);
  p.ground = gr.label;
  p.stride += p.speed * dt;
  p.distance += p.speed * dt;
  // Stamina: running, climbing and bog spend it; walking on the level gives it back.
  if (!p.mounted) {
    const spend = (p.gait === 'run' ? 0.11 : 0) + gr.cost * (p.speed / 5);
    p.stamina = Math.max(0, Math.min(1, p.stamina - spend * dt + (spend < 0.03 ? 0.09 * dt : 0)));
  } else p.stamina = Math.min(1, p.stamina + 0.05 * dt);
  if (p.speed > 0.4) {
    // ~45 wear at the centre per pass on foot (one walk bends the grass), ~55 under hooves: pace-independent.
    const r = p.mounted ? 2.1 : 1.5;
    world.wear.stamp(p.x, p.z, r, (p.mounted ? 19.5 : 22.5) * p.speed * dt);
  }
  // clear the mist only after moving a couple of metres: standing still sees nothing new
  if (!(Math.hypot(p.x - (p.seenX ?? -1e9), p.z - (p.seenZ ?? -1e9)) < 2)) {
    p.seenX = p.x; p.seenZ = p.z;
    world.fog.reveal(p.x, p.z, sightRadius(p.y - (world.localBase ? world.localBase(p.x, p.z) : p.y)));
  }
  stepPony(p, world, dt);
}

/** Burr the pony: carries you when mounted, otherwise ambles after you (or trots to you when called). */
function stepPony(p, world, dt) {
  const q = p.pony;
  if (p.mounted) { q.x = p.x; q.z = p.z; q.y = p.y; q.heading = p.heading; q.speed = p.speed; q.stride = p.stride; return; }
  const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz);
  const want = q.called ? 3 : 7;
  let target = d > want ? Math.min(q.called ? 12 : 6.5, (d - want) * 1.4) : 0;
  if (d > 220 && !q.called) target = 0; // left behind: it grazes where you left it
  if (q.called && d < 4) q.called = false;
  const ux = dx / (d || 1), uz = dz / (d || 1);
  const gr = groundAt(world, q.x, q.z, ux, uz, 'pony', world.rain);
  if (gr.blocked) target = 0;
  q.vx = approach(q.vx, ux * target * gr.factor, 2.5, dt); q.vz = approach(q.vz, uz * target * gr.factor, 2.5, dt);
  q.x += q.vx * dt; q.z += q.vz * dt;
  q.speed = Math.hypot(q.vx, q.vz); q.stride += q.speed * dt;
  if (q.speed > 0.3) q.heading += angleTo(q.heading, Math.atan2(q.vx, q.vz)) * Math.min(1, 3 * dt);
  const b = world.bridgeAt ? world.bridgeAt(q.x, q.z) : null;
  q.y = b ? b.deck : world.terrain.heightAt(q.x, q.z);
  if (q.speed > 0.4) world.wear.stamp(q.x, q.z, 1.6, 14 * q.speed * dt);
}

/** Mount when Burr is beside you, dismount anywhere. Returns a word for the HUD toast. */
export function toggleMount(p) {
  if (p.mounted) { p.mounted = false; p.pony.x = p.x + Math.cos(p.heading) * 1.8; p.pony.z = p.z - Math.sin(p.heading) * 1.8; return 'You climb down from Burr.'; }
  if (Math.hypot(p.pony.x - p.x, p.pony.z - p.z) < 4.5) { p.mounted = true; p.x = p.pony.x; p.z = p.pony.z; return 'You ride Burr: fast on worn road, slow in bog.'; }
  p.pony.called = true; return 'You whistle for Burr.';
}
