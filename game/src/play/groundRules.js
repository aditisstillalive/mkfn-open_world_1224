// What the ground does to a traveller: slope, bog, fords, worn road and rain each change the pace, so one line
// across the upland is better than another. Pure rules, shared by the player, the pony and the tests.
import { WADE_DEPTH } from '../data/places.js';

export const GAIT = {
  walk: { speed: 4.3, accel: 5.5, turn: 7, climb: 3.6, bog: 0.55, road: 0.28, maxGrade: 1.4 },
  run: { speed: 7.2, accel: 4.5, turn: 6, climb: 4.2, bog: 0.62, road: 0.3, maxGrade: 1.4 },
  pony: { speed: 9.5, accel: 2.2, turn: 2.6, climb: 5.5, bog: 0.75, road: 0.75, maxGrade: 0.62 },
  gallop: { speed: 15, accel: 1.6, turn: 2.0, climb: 6.5, bog: 0.82, road: 0.8, maxGrade: 0.62 },
};

/**
 * The pace factor (0 = cannot go) and stamina cost per second of moving from (x,z) a metre along (dx,dz).
 * `world` gives terrain, wear and bridges; `rain` in 0..1 deepens fords and softens bogs.
 */
export function groundAt(world, x, z, dx, dz, gaitName, rain = 0) {
  const T = world.terrain, g = GAIT[gaitName];
  const bridge = world.bridgeAt ? world.bridgeAt(x + dx, z + dz) : null;
  const h0 = T.heightAt(x, z), h1 = bridge ? bridge.deck : T.heightAt(x + dx, z + dz);
  const grade = (h1 - h0) / Math.max(0.01, Math.hypot(dx, dz));
  const out = { factor: 1, cost: 0, label: 'grass', grade, blocked: false };
  if (bridge) { out.label = 'bridge'; out.factor = 1 + g.road; return out; }
  if (grade > g.maxGrade) { out.blocked = true; out.label = gaitName === 'pony' || gaitName === 'gallop' ? 'too steep for the pony' : 'crag'; return out; }
  const depth = T.waterDepthAt(x + dx, z + dz) + (T.waterLevelAt(x + dx, z + dz) > -1e3 ? rain * 0.45 : 0);
  if (depth > WADE_DEPTH) { out.blocked = true; out.label = 'deep water'; return out; }
  if (depth > 0.05) { out.factor *= 1 - 0.62 * depth / WADE_DEPTH; out.cost += 0.05; out.label = 'ford'; }
  if (grade > 0) { out.factor /= 1 + grade * g.climb; out.cost += grade * 0.22; if (grade > 0.25) out.label = 'steep climb'; }
  else out.factor *= 1 + Math.min(0.15, -grade * 0.5);
  const bog = Math.min(1, T.bogAt(x, z) * (1 + rain * 0.5));
  if (bog > 0.15 && depth <= 0.05) { out.factor *= 1 - g.bog * bog; out.cost += bog * 0.12; out.label = 'bog'; }
  const w = world.wear ? world.wear.at(x, z) / 255 : 0;
  if (w > 0.15 && out.label === 'grass') out.label = w > 0.78 ? 'road' : 'path';
  out.factor *= 1 + g.road * w;
  return out;
}

/** Seconds to cross a line of waypoints at `gaitName`, Infinity if any step is impassable: the route readout. */
export function routeSeconds(world, pts, gaitName, rain = 0) {
  let t = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(len / 4));
    for (let s = 0; s < n; s++) {
      const x = ax + (bx - ax) * s / n, z = az + (bz - az) * s / n, dx = (bx - ax) / len, dz = (bz - az) / len;
      const gr = groundAt(world, x, z, dx, dz, gaitName, rain);
      if (gr.blocked || gr.factor <= 0) return Infinity;
      t += (len / n) / (GAIT[gaitName].speed * gr.factor);
    }
  }
  return t;
}
