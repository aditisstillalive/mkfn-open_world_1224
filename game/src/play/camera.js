// The follow camera: low behind the walker, pulling out with speed.
import { ease, wrapAngle } from '../core/noise.js';
import { PLACES } from '../data/places.js';

export function makeCamera() {
  return { yaw: 0, pitch: 0.2, dist: 7.5, eye: [0, 0, 0], at: [0, 0, 0], fov: 1.0, idle: 0, shake: 0, roll: 0, turn: 0 };
}

export function stepCamera(cam, p, input, T, dt) {
  if (input.lookX || input.lookY) { cam.yaw -= input.lookX * 0.0042; cam.pitch = Math.max(-0.05, Math.min(1.0, cam.pitch + input.lookY * 0.003)); cam.idle = 0; }
  else cam.idle += dt;
  // once you stop steering the view, it swings round behind your heading
  if (cam.idle > 1.2 && p.speed > 1) cam.yaw += wrapAngle(p.heading + Math.PI - cam.yaw) * Math.min(1, dt * 0.9);
  cam.dist = ease(cam.dist, Math.max(3.5, Math.min(30, (p.mounted ? 10.5 : 7.2) + p.speed * 0.22 + (input.zoom || 0))), 2.5, dt);
  cam.fov = ease(cam.fov, 0.98 + Math.min(0.12, p.speed * 0.008), 2, dt);
  // lean into a turn at a gallop
  const turn = dt > 0 ? wrapAngle(p.heading - (cam.turn ?? p.heading)) / dt : 0; cam.turn = p.heading;
  cam.roll = ease(cam.roll || 0, p.mounted ? Math.max(-0.12, Math.min(0.12, -turn * p.speed * 0.012)) : 0, 3, dt);
  const ahead = Math.min(3, p.speed * 0.25);
  const tx = p.x + Math.sin(p.heading) * ahead, tz = p.z + Math.cos(p.heading) * ahead, ty = p.y + (p.mounted ? 2.4 : 1.65);
  cam.at = [ease(cam.at[0] || tx, tx, 8, dt), ease(cam.at[1] || ty, ty, 6, dt), ease(cam.at[2] || tz, tz, 8, dt)];
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const ex = cam.at[0] + Math.sin(cam.yaw) * cp * cam.dist, ez = cam.at[2] + Math.cos(cam.yaw) * cp * cam.dist;
  cam.eye = [ex, Math.max(cam.at[1] + sp * cam.dist, T.heightAt(ex, ez) + 1.3), ez];
  cam.look = [cam.at[0] - Math.sin(cam.yaw) * 6, cam.at[1] + 0.9 - sp * 2.5, cam.at[2] - Math.cos(cam.yaw) * 6];
}

export function poseCamera(cam, eye, look, fov = 1.0) { cam.eye = eye; cam.look = look; cam.fov = fov; cam.yaw = Math.atan2(eye[0] - look[0], eye[2] - look[2]); }

/** The look-out after a cairn is finished: from behind and beside the builder at (x, z), out over the nearest
 *  village and the roads below, drifting slowly; t is seconds into the moment. Returns [eye, look]. */
export function lookoutPose(T, x, z, t = 0, back = 3.8, up = 3.2) {
  const d = (q) => Math.hypot(q.x - x, q.z - z), v = PLACES.filter((q) => q.kind === 'village' && d(q) > 60).sort((a, b) => d(a) - d(b))[0];
  const yaw = Math.atan2(v.x - x, v.z - z) + Math.sin(t * 0.45) * 0.35, s = Math.sin(yaw), c = Math.cos(yaw), y = T.heightAt(x, z);
  const ex = x - s * back + c * 1.5, ez = z - c * back - s * 1.5;
  // aim at the village's own distance, a little below its ground so the land fills the frame
  const r = d(v);
  return [[ex, Math.max(y + up, T.heightAt(ex, ez) + 1.5), ez], [x + s * r, T.heightAt(v.x, v.z) - r * 0.077, z + c * r]];
}

/** Advance the look-out by dt; false once it ends: after 7 s, or past a 0.5 s grace on a step key or a deliberate look. */
export function lookoutHolds(lk, input, dt) {
  const m = Math.abs(input.lookX) + Math.abs(input.lookY);
  if ((lk.t += dt) <= 0.5) return true;
  lk.look = (lk.look || 0) + m;
  return lk.t < 7 && !input.fwd && !input.side && m <= 4 && lk.look <= 12;
}
