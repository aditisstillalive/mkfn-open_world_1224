// The follow camera: low behind the walker, pulling out with speed.
import { ease, wrapAngle } from '../core/noise.js';

export function makeCamera() {
  return { yaw: 0, pitch: 0.2, dist: 7.5, eye: [0, 0, 0], at: [0, 0, 0], fov: 1.0, idle: 0, shake: 0 };
}

export function stepCamera(cam, p, input, T, dt) {
  if (input.lookX || input.lookY) { cam.yaw -= input.lookX * 0.0042; cam.pitch = Math.max(-0.05, Math.min(1.0, cam.pitch + input.lookY * 0.003)); cam.idle = 0; }
  else cam.idle += dt;
  // once you stop steering the view, it swings round behind your heading
  if (cam.idle > 1.2 && p.speed > 1) cam.yaw += wrapAngle(p.heading + Math.PI - cam.yaw) * Math.min(1, dt * 0.9);
  cam.dist = ease(cam.dist, Math.max(3.5, Math.min(30, (p.mounted ? 10.5 : 7.2) + p.speed * 0.22 + (input.zoom || 0))), 2.5, dt);
  cam.fov = ease(cam.fov, 0.98 + Math.min(0.12, p.speed * 0.008), 2, dt);
  const ahead = Math.min(3, p.speed * 0.25);
  const tx = p.x + Math.sin(p.heading) * ahead, tz = p.z + Math.cos(p.heading) * ahead, ty = p.y + (p.mounted ? 2.4 : 1.65);
  cam.at = [ease(cam.at[0] || tx, tx, 8, dt), ease(cam.at[1] || ty, ty, 6, dt), ease(cam.at[2] || tz, tz, 8, dt)];
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const ex = cam.at[0] + Math.sin(cam.yaw) * cp * cam.dist, ez = cam.at[2] + Math.cos(cam.yaw) * cp * cam.dist;
  cam.eye = [ex, Math.max(cam.at[1] + sp * cam.dist, T.heightAt(ex, ez) + 1.3), ez];
  cam.look = [cam.at[0] - Math.sin(cam.yaw) * 6, cam.at[1] + 0.9 - sp * 2.5, cam.at[2] - Math.cos(cam.yaw) * 6];
}

export function poseCamera(cam, eye, look, fov = 1.0) { cam.eye = eye; cam.look = look; cam.fov = fov; cam.yaw = Math.atan2(eye[0] - look[0], eye[2] - look[2]); }
