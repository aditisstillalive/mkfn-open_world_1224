// Screenshot scenarios (?shot=cover|ford|night|map), loaded only for shots: a journey the player could walk,
// replayed through the game's own rules (wear, mist, links, travellers, lamps, bridges, markets), then a frame
// posed on it. Real play states only. `&hour=`, `&weather=` and `&cam=key:value,…` vary a shot.
import { placeById, PLACES } from './data/places.js';
import { rebuildNetwork, say } from './play/game.js';
import { sightRadius } from './world/fogOfWar.js';
import { stepTravellers } from './world/travellers.js';
import { stepBridges, CAIRN_STONES, LAMP_TRIPS, lightLink } from './world/settlements.js';
import { makeRng, valueNoise } from './core/noise.js';
import { FOLK } from './data/folk.js';
import { skyLighting } from './play/weather.js';

// Legs walked, as place ids or [x,z] waypoints; passes = how many feet have worn it (you, then travellers).
export const JOURNEY = [
  { route: ['wendlow', [1090, 1640], [1180, 1590], 'kettle'], passes: 7 },
  { route: ['kettle', [1400, 1500], 'heronpost', [1620, 1420], 'reedmere'], passes: 5 },
  { route: ['wendlow', [930, 1620], 'millrise', [620, 1560], 'chalkcombe'], passes: 6 },
  { route: ['wendlow', [1100, 1780], 'oldthorn'], passes: 3 },
  { route: ['chalkcombe', [470, 1400], 'greywether'], passes: 2 },
  { route: ['wendlow', [985, 1500], [1010, 1280], [1000, 1110], [1000, 1000], [1120, 920], 'twinfirs', [1440, 780], 'tarnby'], passes: 4 },
  { route: ['tarnby', [1660, 640], 'tarnlight'], passes: 2 },
  { route: ['reedmere', [1720, 1250], 'lanternmound'], passes: 2 },
];

const pt = (w) => (typeof w === 'string' ? [placeById(w).x, placeById(w).z] : w);

/** Wear one leg as a walker would: a wandering line through its waypoints, revealing the mist as it goes.
 *  `fade` [from, to] thins the feet along it: a road where it began, bent grass where you are now. */
export function walkLeg(g, { route, passes, fade, width = 1 }, rng) {
  const pts = route.map(pt), line = [];
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 2);
    for (let s = 1; s <= n; s++) {
      const t = s / n, f = fade ? fade[0] + (fade[1] - fade[0]) * ((i - 1 + t) / (pts.length - 1)) ** 0.8 : passes, feet = Math.floor(f) + (rng() < f % 1 ? 1 : 0);
      const wob = Math.sin(t * Math.PI) * (valueNoise(t * 4 + i * 3.1, ax * 0.01, 77) - 0.5) * Math.min(40, l * 0.12);
      const x = ax + (bx - ax) * t - (bz - az) / l * wob, z = az + (bz - az) * t + (bx - ax) / l * wob;
      for (let k = 0; k < feet; k++) g.wear.stamp(x + (rng() - 0.5) * 1.6 * width, z + (rng() - 0.5) * 1.6 * width, (1.7 + f * 0.12) * width, 38);
      if (s % 5 === 0) g.fog.reveal(x, z, sightRadius(g.terrain.heightAt(x, z) - g.localBase(x, z)));
      line.push([x, z]);
    }
  }
  for (const w of route) if (typeof w === 'string') g.S.visited[w] = true;
  return line;
}

/** Replay the journey, then let the upland answer it: links, lamps, bridges, markets and travellers. */
export function replayJourney(g, legs, opts = {}) {
  const rng = makeRng(31);
  g.legLines = legs.map((leg) => walkLeg(g, leg, rng));
  g.player.distance = g.legLines.reduce((m, l) => m + l.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0), 0);
  for (const id of opts.cairns || []) { g.S.cairns[id] = CAIRN_STONES; const p = placeById(id); g.fog.reveal(p.x, p.z, 270); }
  Object.assign(g.S.cairns, opts.partial);
  for (const b of ['wendbridge', ...(opts.bridges || [])]) g.S.bridges[b] = 0;
  stepBridges(g.S, 1000, g.wear, g.bridges);
  rebuildNetwork(g);
  for (const L of Object.values(g.S.links)) { L.trips = LAMP_TRIPS + 1; lightLink(L); }
  for (let t = 0; t < 120; t++) stepTravellers(g.TR, g.S, g, 0.5);
  for (const k of Object.keys(g.found)) delete g.found[k];
  g.curios.slice(0, 9).forEach((c) => { g.found[c.id] = true; });
  g.delivered.wendlow = g.delivered.reedmere = true;
  rebuildNetwork(g);
  g.messages = [];
  for (const t of g.tasks) if (t.done(g)) g.taskDone[t.id] = true;
}

/**
 * Each shot: hour, weather, where the walker stands (on a walked leg, or at a spot) and faces, and the camera:
 * `from` a spot on the ground looking `at` a far point, or `back`/`up`/`side` behind the walker.
 */
export const SHOTS = {
  // the cover: walking off the end of your own road — road by the village, earth, then bent grass at your boots
  cover: { hour: 17.2, weather: 'fair', skip: [3], frontier: { route: ['wendlow', [1058, 1745], [1096, 1792], [1106, 1842], [1101, 1886]], passes: 8, fade: [10, 1.2], width: 1.2 },
    onLeg: [7, 1], face: 'oldthorn', pony: [4.5, -1.5], cam: { from: [1099, 1894], up: 4.2, at: [1140, 1772], atUp: -6, fov: 1.15 },
    cairns: ['kettle', 'wendlow', 'millrise', 'chalkcombe'], track: 'reach:oldthorn', msg: 'Untrodden ground. The Old Thorn stands somewhere in the mist.' },
  // route choice: the new bridge, or the ford that rain has made deep
  ford: { hour: 15.2, weather: 'rain', frontier: { route: [[1000, 1112], [1060, 1098], [1120, 1074], [1162, 1056], [1166, 1000], [1210, 940], [1330, 822]], passes: 3 },
    at: [968, 1083], face: [1160, 1050], mounted: true, cam: { from: [958, 1080], up: 5, at: [1150, 1040], atUp: -3, fov: 1.1 },
    cairns: ['kettle', 'wendlow', 'twinfirs', 'millrise'], msg: 'Rain: Cress Ford runs deep. Wendlow Bridge stays dry.' },
  // night on a busy road: lamps, lantern-carrying travellers, the village's lit windows
  night: { hour: 21.0, weather: 'clear', onLeg: [5, 0.115, true], pony: [-4.2, 6], cam: { back: 7.5, up: 2.6, side: -2.5, lookUp: 2.6, fov: 0.95 },
    walkers: [['pilgrim', 26, -1, 1.2], ['lamplighter', 58, 1, -1.4], ['pilgrim', 105, 1, 0]],
    cairns: ['wendlow', 'millrise', 'oldthorn', 'reedmere'], partial: { kettle: 3 }, msg: 'Lamps go up along the road from Wendlow to The Twin Firs.' },
  // the ending: the whole journey, over the Skell to Scarhold and up to the cairn on Highcairn
  map: { hour: 15, weather: 'fair', at: [1010, 128], face: 'scarhold', map: true, ending: true, cam: { back: 9, up: 3, side: 0, lookUp: 2, fov: 1 },
    frontier: [
      { route: ['tarnby', [1400, 650], 'fishershrine', [1200, 545], [1050, 528], [1000, 470], [995, 380], 'scarhold', [1000, 200], 'highcairn'], passes: 3 },
      { route: ['greywether', [520, 1070], [500, 930], 'heatherbield', [580, 860], 'peatmill', [820, 960], [930, 1000]], passes: 3 },
      { route: ['heatherbield', [360, 880], 'moortower', [240, 770], 'cragarch'], passes: 2 },
      { route: ['scarhold', [1120, 270], 'oldwatch'], passes: 2 }, { route: ['scarhold', [900, 360], 'frostneedle'], passes: 2 },
      { route: ['chalkcombe', [300, 1420], 'longbarrow'], passes: 2 }, { route: ['wendlow', [930, 1800], 'hollowarch'], passes: 2 }],
    bridges: ['skellbridge', 'fenbridge'],
    cairns: ['kettle', 'wendlow', 'millrise', 'oldthorn', 'heronpost', 'reedmere', 'chalkcombe', 'twinfirs', 'tarnby', 'tarnlight', 'heatherbield', 'scarhold', 'highcairn', 'peatmill', 'moortower', 'greywether'] },
};

/** The nearest point on the line to `i0` where no road lamp stands by the camera or between it and the walker. */
function clearSpot(g, line, i0, d, k) {
  const lamps = Object.values(g.S.links).flatMap((L) => L.lamps);
  for (let o = 0; o < 60; o++) for (const i of [i0 + o, i0 - o]) {
    if (i < 6 || i >= line.length - 6) continue;
    const a = line[i], b = line[i + d], h = Math.atan2(b[0] - a[0], b[1] - a[1]), c = Math.cos(h), sn = Math.sin(h);
    const ex = a[0] - sn * k.back + c * k.side, ez = a[1] - c * k.back - sn * k.side;
    if (!lamps.some(([x, z]) => {
      const vx = a[0] - ex, vz = a[1] - ez, t = Math.max(0, Math.min(1.6, ((x - ex) * vx + (z - ez) * vz) / (vx * vx + vz * vz)));
      return Math.hypot(ex + vx * t - x, ez + vz * t - z) < 4.5 || Math.hypot(x - ex, z - ez) < 11;
    })) return i;
  }
  return i0;
}

/** Travellers met on the road in view: each [folk, metres ahead, +1 coming toward you / -1 going, side offset]. */
function poseWalkers(g, s, i0) {
  const line = g.legLines[s.onLeg[0]], dir = s.onLeg[2] ? -1 : 1, key = Object.keys(g.S.links)[0];
  const at = (k) => line[Math.max(0, Math.min(line.length - 1, k))];
  s.walkers.forEach(([id, ahead, toward, off], n) => {
    const k = i0 + dir * Math.round(ahead / 2), a = at(k), b = at(k + dir * 3), fx = b[0] - a[0], fz = b[1] - a[1], l = Math.hypot(fx, fz) || 1;
    const type = FOLK.find((f) => f.id === id), heading = toward > 0 ? Math.atan2(-fx, -fz) : Math.atan2(fx, fz);
    g.TR.list.unshift({ id: 900 + n, type, key, dir: 1, t: 0, x: a[0] + (fz / l) * off, z: a[1] - (fx / l) * off, heading, stride: n * 1.7, speed: type.speed, pause: 0, posed: true });
  });
}

/** Put the game into a shot's state and return the camera pose for it. */
export function setupShot(g, name, over = {}) {
  const base = SHOTS[name] || SHOTS.cover, s = { ...base, cam: { ...base.cam } };
  if (over.hour) s.hour = +over.hour;
  if (over.weather) s.weather = over.weather;
  for (const kv of (over.cam || '').split(',').filter(Boolean)) { const [k, v] = kv.split(':'); s.cam[k] = k === 'from' || k === 'at' ? v.split('/').map(Number) : +v; }
  const legs = JOURNEY.filter((_, i) => !(s.skip || []).includes(i));
  replayJourney(g, [...legs, ...[s.frontier || []].flat()], s);
  Object.assign(g.sky, { hour: s.hour, weather: s.weather, next: s.weather, blend: 1, timer: 1e9 });
  g.light = skyLighting(g.sky); g.rain = g.light.rain;
  const p = g.player, k = s.cam;
  let i0 = 0;
  if (s.onLeg) {
    // stand on the worn line itself, facing along it (back toward its start when reversed; onward at its end)
    const line = g.legLines[s.onLeg[0]], d = s.onLeg[2] ? -6 : 6, end = s.onLeg[1] >= 1;
    i0 = end ? line.length - 1 : clearSpot(g, line, Math.floor(s.onLeg[1] * (line.length - 1)), d, k);
    const a = line[i0], b = end ? line[i0 - 6] : line[i0 + d], sg = end ? -1 : 1;
    p.x = a[0]; p.z = a[1]; p.heading = Math.atan2(sg * (b[0] - a[0]), sg * (b[1] - a[1]));
  } else [p.x, p.z] = s.at;
  if (s.face) { const [fx, fz] = pt(s.face); p.heading = Math.atan2(fx - p.x, fz - p.z); }
  p.y = g.bridgeAt(p.x, p.z)?.deck ?? g.terrain.heightAt(p.x, p.z);
  p.mounted = !!s.mounted; p.speed = s.mounted ? 7 : 2.2; p.stride = 1.3; p.ground = 'road';
  const c = Math.cos(p.heading), sn = Math.sin(p.heading), q = p.pony;
  if (s.pony) { q.x = p.x + s.pony[0] * c + s.pony[1] * sn; q.z = p.z - s.pony[0] * sn + s.pony[1] * c; } else { q.x = p.x; q.z = p.z; }
  Object.assign(q, { y: g.terrain.heightAt(q.x, q.z), heading: p.heading, speed: s.mounted ? 7 : 0, stride: 1.3 });
  if (s.walkers) poseWalkers(g, s, i0);
  if (s.ending) g.ended = true;
  g.tracked = s.track || (name === 'night' ? 'cairn:kettle' : null);
  if (s.msg) say(g, s.msg);
  let eye, look;
  if (k.from) {
    // a fixed spot on the ground: the eye above it, looking at a far point
    eye = [k.from[0], 0, k.from[1]]; eye[1] = Math.max(p.y + k.up, g.terrain.heightAt(eye[0], eye[2]) + 1.5);
    look = [k.at[0], g.terrain.heightAt(k.at[0], k.at[1]) + (k.atUp || 0), k.at[1]];
  } else {
    eye = [p.x - sn * k.back + c * k.side, p.y + k.up, p.z - c * k.back - sn * k.side];
    eye[1] = Math.max(eye[1], g.terrain.heightAt(eye[0], eye[2]) + 1.5);
    look = [p.x + sn * 30, p.y + k.lookUp, p.z + c * 30];
  }
  return { eye, look, fov: k.fov, map: !!s.map, places: PLACES.length };
}
