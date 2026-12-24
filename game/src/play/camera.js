// The follow camera: low behind the walker so the horizon and its landmarks fill the upper frame, easing back
// behind your heading as you travel, pulling out with speed, never sinking into a hillside.

export function makeCamera() {
  return { yaw: 0, pitch: 0.2, dist: 7.5, eye: [0, 0, 0], at: [0, 0, 0], fov: 1.0, idle: 0, shake: 0 };
}

const ease = (v, t, r, dt) => v + (t - v) * (1 - Math.exp(-r * dt));
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

export function stepCamera(cam, p, input, T, dt) {
  if (input.lookX || input.lookY) { cam.yaw -= input.lookX * 0.0042; cam.pitch = Math.max(-0.05, Math.min(1.0, cam.pitch + input.lookY * 0.003)); cam.idle = 0; }
  else cam.idle += dt;
  // Once you stop steering the view, it swings to look where you are going (behind = heading + pi).
  if (cam.idle > 1.2 && p.speed > 1) cam.yaw += wrap(p.heading + Math.PI - cam.yaw) * Math.min(1, dt * 0.9);
  const wantDist = (p.mounted ? 10.5 : 7.2) + p.speed * 0.22 + (input.zoom || 0);
  cam.dist = ease(cam.dist, Math.max(3.5, Math.min(30, wantDist)), 2.5, dt);
  cam.fov = ease(cam.fov, 0.98 + Math.min(0.12, p.speed * 0.008), 2, dt);
  const lift = p.mounted ? 2.4 : 1.65;
  const ahead = Math.min(3, p.speed * 0.25);
  const tx = p.x + Math.sin(p.heading) * ahead, tz = p.z + Math.cos(p.heading) * ahead, ty = p.y + lift;
  cam.at = [ease(cam.at[0] || tx, tx, 8, dt), ease(cam.at[1] || ty, ty, 6, dt), ease(cam.at[2] || tz, tz, 8, dt)];
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  let ex = cam.at[0] + Math.sin(cam.yaw) * cp * cam.dist, ez = cam.at[2] + Math.cos(cam.yaw) * cp * cam.dist;
  let ey = cam.at[1] + sp * cam.dist;
  const ground = T.heightAt(ex, ez) + 1.3;
  if (ey < ground) ey = ground;
  cam.eye = [ex, ey, ez];
  // aim a little above the walker so the far hills sit in the upper two thirds
  cam.look = [cam.at[0] - Math.sin(cam.yaw) * 6, cam.at[1] + 0.9 - sp * 2.5, cam.at[2] - Math.cos(cam.yaw) * 6];
}

/** Pose the camera directly (the shot framer uses this). */
export function poseCamera(cam, eye, look, fov = 1.0) { cam.eye = eye; cam.look = look; cam.fov = fov; cam.yaw = Math.atan2(eye[0] - look[0], eye[2] - look[2]); }
