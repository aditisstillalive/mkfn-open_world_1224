// The walker and their pony, Burr: momentum, stamina, mounting, wear and mist-clearing.
import { GAIT, groundAt } from './groundRules.js';
import { sightRadius } from '../world/fogOfWar.js';
import { ease, wrapAngle } from '../core/noise.js';

export function makePlayer(x, z) {
  return {
    x, z, y: 0, vx: 0, vz: 0, heading: 0, stamina: 1, mounted: false, gait: 'walk', ground: 'grass',
    stride: 0, speed: 0, blockedFor: 0, blockedWhy: '', carrying: null, distance: 0,
    pony: { x: x + 4, z: z + 2, y: 0, heading: 0, vx: 0, vz: 0, stride: 0, speed: 0, called: false },
  };
}

/** One fixed step: steer relative to the camera at the pace the ground allows. */
export function stepPlayer(p, input, world, dt) {
  const ix = input.side, iz = input.fwd, mag = Math.min(1, Math.hypot(ix, iz)), cy = Math.cos(input.camYaw), sy = Math.sin(input.camYaw);
  let dx = -sy * iz + cy * ix, dz = -cy * iz - sy * ix;
  const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
  const wantsRun = input.run && mag > 0 && (p.mounted || p.stamina > 0.05);
  p.gait = p.mounted ? (wantsRun ? 'gallop' : 'pony') : (wantsRun ? 'run' : 'walk');
  const g = GAIT[p.gait];
  const gr = mag > 0 ? groundAt(world, p.x, p.z, dx, dz, p.gait, world.rain) : { factor: 1, cost: 0, label: p.ground, blocked: false };
  const target = gr.blocked ? 0 : g.speed * gr.factor * mag;
  if (gr.blocked) { p.blockedFor += dt; p.blockedWhy = gr.label; } else p.blockedFor = Math.max(0, p.blockedFor - dt * 2);
  p.vx = ease(p.vx, dx * target, g.accel, dt);
  p.vz = ease(p.vz, dz * target, g.accel, dt);
  // never step into what blocks: try the move, then each axis alone
  const tryMove = (mx, mz) => {
    if (mx === 0 && mz === 0) return true;
    const l = Math.hypot(mx, mz);
    if (groundAt(world, p.x, p.z, mx / l, mz / l, p.gait, world.rain).blocked) return false;
    p.x += mx; p.z += mz; return true;
  };
  const mx = p.vx * dt, mz = p.vz * dt;
  if (!tryMove(mx, mz)) { if (!tryMove(mx, 0)) p.vx *= 0.2; if (!tryMove(0, mz)) p.vz *= 0.2; }
  p.x = Math.max(24, Math.min(2024, p.x)); p.z = Math.max(24, Math.min(2024, p.z));
  p.speed = Math.hypot(p.vx, p.vz);
  if (p.speed > 0.3) p.heading += wrapAngle(Math.atan2(p.vx, p.vz) - p.heading) * Math.min(1, g.turn * dt);
  const ground = world.bridgeAt?.(p.x, p.z)?.deck ?? world.terrain.heightAt(p.x, p.z);
  p.y = ease(p.y || ground, ground, 18, dt);
  p.ground = gr.label;
  p.stride += p.speed * dt;
  p.distance += p.speed * dt;
  if (!p.mounted) {
    const spend = (p.gait === 'run' ? 0.11 : 0) + gr.cost * (p.speed / 5);
    p.stamina = Math.max(0, Math.min(1, p.stamina - spend * dt + (spend < 0.03 ? 0.09 * dt : 0)));
  } else p.stamina = Math.min(1, p.stamina + 0.05 * dt);
  // ~45 wear per pass on foot, ~55 under hooves, at any pace
  if (p.speed > 0.4) world.wear.stamp(p.x, p.z, p.mounted ? 2.1 : 1.5, (p.mounted ? 19.5 : 22.5) * p.speed * dt);
  if (!(Math.hypot(p.x - (p.seenX ?? -1e9), p.z - (p.seenZ ?? -1e9)) < 2)) {
    p.seenX = p.x; p.seenZ = p.z;
    world.fog.reveal(p.x, p.z, sightRadius(p.y - (world.localBase ? world.localBase(p.x, p.z) : p.y)));
  }
  stepPony(p, world, dt);
}

/** Burr carries you, or follows (trotting over when called). */
function stepPony(p, world, dt) {
  const q = p.pony;
  if (p.mounted) { q.x = p.x; q.z = p.z; q.y = p.y; q.heading = p.heading; q.speed = p.speed; q.stride = p.stride; return; }
  const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz), want = q.called ? 3 : 7;
  let target = d > want ? Math.min(q.called ? 12 : 6.5, (d - want) * 1.4) : 0;
  if (d > 220 && !q.called) target = 0; // left behind: it grazes
  if (q.called && d < 4) q.called = false;
  const ux = dx / (d || 1), uz = dz / (d || 1), gr = groundAt(world, q.x, q.z, ux, uz, 'pony', world.rain);
  if (gr.blocked) target = 0;
  q.vx = ease(q.vx, ux * target * gr.factor, 2.5, dt); q.vz = ease(q.vz, uz * target * gr.factor, 2.5, dt);
  q.x += q.vx * dt; q.z += q.vz * dt;
  q.speed = Math.hypot(q.vx, q.vz); q.stride += q.speed * dt;
  if (q.speed > 0.3) q.heading += wrapAngle(Math.atan2(q.vx, q.vz) - q.heading) * Math.min(1, 3 * dt);
  q.y = world.bridgeAt?.(q.x, q.z)?.deck ?? world.terrain.heightAt(q.x, q.z);
  if (q.speed > 0.4) world.wear.stamp(q.x, q.z, 1.6, 14 * q.speed * dt);
}

export function toggleMount(p) {
  if (p.mounted) { p.mounted = false; p.pony.x = p.x + Math.cos(p.heading) * 1.8; p.pony.z = p.z - Math.sin(p.heading) * 1.8; return 'You climb down from Burr.'; }
  if (Math.hypot(p.pony.x - p.x, p.pony.z - p.z) < 4.5) { p.mounted = true; p.x = p.pony.x; p.z = p.pony.z; return 'You ride Burr: fast on worn road, slow in bog.'; }
  p.pony.called = true; return 'You whistle for Burr.';
}
