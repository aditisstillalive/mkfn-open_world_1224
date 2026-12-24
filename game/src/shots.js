// Screenshot scenarios (?shot=...): a journey the player could walk, replayed through the game's own rules
// (wear, mist, links, travellers, lamps, bridges, markets), then a frame posed on it. Real play states only.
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
 *  `fade` [from, to] makes the feet thin out along it: a road at the start, bent grass where you are now. */
export function walkLeg(g, route, passes, rng, fade, width = 1) {
  const pts = route.map(pt), line = [];
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 2);
    for (let s = 1; s <= n; s++) {
      const t = s / n, f = fade ? fade[0] + (fade[1] - fade[0]) * ((i - 1 + t) / (pts.length - 1)) ** 0.8 : passes, feet = Math.floor(f) + (rng() < f % 1 ? 1 : 0), wob = Math.sin(t * Math.PI) * (valueNoise(t * 4 + i * 3.1, ax * 0.01, 77) - 0.5) * Math.min(40, l * 0.12);
      const x = ax + (bx - ax) * t - (bz - az) / l * wob, z = az + (bz - az) * t + (bx - ax) / l * wob;
      for (let k = 0; k < feet; k++) g.wear.stamp(x + (rng() - 0.5) * 1.6 * width, z + (rng() - 0.5) * 1.6 * width, (1.7 + f * 0.12) * width, 38);
      if (s % 5 === 0) g.fog.reveal(x, z, sightRadius(g.terrain.heightAt(x, z) - g.localBase(x, z)));
      line.push([x, z]);
    }
  }
  for (const w of route) if (typeof w === 'string') g.S.visited[w] = true;
  return line;
}

/** Replay the whole journey, then let the upland answer it: links, lamps, a bridge, markets and travellers. */
export function replayJourney(g, legs = JOURNEY, opts = {}) {
  const rng = makeRng(31);
  g.legLines = legs.map((leg) => walkLeg(g, leg.route, leg.passes, rng, leg.fade, leg.width));
  g.player.distance = g.legLines.reduce((m, l) => m + l.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0), 0);
  for (const id of opts.cairns || []) { g.S.cairns[id] = CAIRN_STONES; const p = placeById(id); g.fog.reveal(p.x, p.z, 270); }
  for (const [id, n] of Object.entries(opts.partial || {})) g.S.cairns[id] = n;
  g.S.bridges.wendbridge = 0;
  stepBridges(g.S, 1000, g.wear, g.bridges);
  rebuildNetwork(g);
  for (const L of Object.values(g.S.links)) { L.trips = LAMP_TRIPS + 1; lightLink(L); }
  for (let t = 0; t < 120; t++) stepTravellers(g.TR, g.S, g, 0.5);
  for (const k of Object.keys(g.found)) delete g.found[k];
  g.curios.slice(0, 9).forEach((c) => { g.found[c.id] = true; });
  g.delivered.wendlow = true; g.delivered.reedmere = true;
  rebuildNetwork(g);
  g.messages = [];
  for (const t of g.tasks) if (t.done(g)) g.taskDone[t.id] = true;
}

/** Each shot: the hour, the weather, where the walker stands and faces, and the camera framing. */
export const SHOTS = {
  cover: { hour: 17.2, weather: 'fair', skip: [3], frontier: { route: ['wendlow', [1058, 1745], [1096, 1792], [1106, 1842], [1101, 1886]], passes: 8, fade: [10, 1.2], width: 1.2 },
    onLeg: [7, 1, false], face: 'oldthorn', mounted: false, pony: [4.5, -1.5], cam: { from: [1099, 1894], up: 4.2, at: [1140, 1772], atUp: -6, fov: 1.15 },
    cairns: ['kettle', 'wendlow', 'millrise', 'chalkcombe'], track: 'reach:oldthorn', msg: 'Untrodden ground. The Old Thorn stands somewhere in the mist.' },
  cover0: { hour: 17.25, weather: 'fair', onLeg: [0, 0.55, true], mounted: false, pony: [2.6, 3.2], cam: { back: 6.2, up: 2.1, side: -1.6, lookUp: 3.4, fov: 0.95 },
    walkers: [['oxcart', 34, 1, -1.6], ['pedlar', 62, 1, 1.2], ['shepherd', 95, -1, 0.5], ['messenger', 140, -1, 0]],
    cairns: ['kettle', 'wendlow', 'millrise', 'oldthorn', 'heronpost', 'reedmere', 'chalkcombe'], partial: { greywether: 3 }, msg: 'A path now joins Wendlow and The Kettle Stones. Travellers will use it.' },
  ford: { hour: 11, weather: 'rain', at: [1000, 1060], face: [1000, 900], mounted: true, cam: { back: 12, up: 4.5, side: 4, lookUp: 2, fov: 1.0 },
    cairns: ['kettle', 'wendlow', 'twinfirs'], msg: 'Wendlow Bridge is finished. The far bank is open.' },
  night: { hour: 21.0, weather: 'clear', onLeg: [5, 0.115, true], mounted: false, pony: [-2.4, 3.5], cam: { back: 6.5, up: 2.3, side: 2.6, lookUp: 2.8, fov: 0.95 },
    walkers: [['pilgrim', 26, -1, 1.2], ['lamplighter', 58, 1, -1.4], ['pilgrim', 105, 1, 0]],
    cairns: ['wendlow', 'millrise', 'oldthorn', 'reedmere'], partial: { kettle: 3 }, msg: 'Lamps go up along the road from Wendlow to The Twin Firs.' },
  map: { hour: 15, weather: 'fair', at: [1500, 760], face: 'tarnby', mounted: true, map: true, cam: { back: 9, up: 3, side: 0, lookUp: 2, fov: 1 },
    cairns: ['kettle', 'wendlow', 'millrise', 'oldthorn', 'heronpost', 'reedmere', 'chalkcombe', 'twinfirs', 'tarnby', 'tarnlight'] },
};

/** The nearest point on the line to `i0` where no road lamp stands near the camera or between it and the walker. */
function clearSpot(g, line, i0, d, k) {
  const lamps = Object.values(g.S.links).flatMap((L) => L.lamps);
  for (let o = 0; o < 60; o++) for (const i of [i0 + o, i0 - o]) {
    if (i < 6 || i >= line.length) continue;
    const a = line[i], b = line[Math.max(0, Math.min(line.length - 1, i + d))], h = Math.atan2(b[0] - a[0], b[1] - a[1]), c = Math.cos(h), sn = Math.sin(h);
    const ex = a[0] - sn * k.back + c * k.side, ez = a[1] - c * k.back - sn * k.side;
    const blocked = lamps.some(([x, z]) => {
      const vx = a[0] - ex, vz = a[1] - ez, l2 = vx * vx + vz * vz, t = Math.max(0, Math.min(1.6, ((x - ex) * vx + (z - ez) * vz) / l2));
      return Math.hypot(ex + vx * t - x, ez + vz * t - z) < 4.5 || Math.hypot(x - ex, z - ez) < 11;
    });
    if (!blocked) return i;
  }
  return i0;
}

/** Travellers met on the road in view: each [folk, metres ahead, +1 coming toward you / -1 going, side offset]. */
function poseWalkers(g, s) {
  const line = g.legLines[s.onLeg[0]], i0 = Math.floor(s.onLeg[1] * (line.length - 1)), dir = s.onLeg[2] ? -1 : 1, key = Object.keys(g.S.links)[0];
  const at = (k) => line[Math.max(0, Math.min(line.length - 1, k))];
  s.walkers.forEach(([id, ahead, toward, off], n) => {
    const k = i0 + dir * Math.round(ahead / 2), a = at(k), b = at(k + dir * 3), fx = b[0] - a[0], fz = b[1] - a[1], l = Math.hypot(fx, fz) || 1;
    const type = id === 'oxcart' ? FOLK.find((f) => f.companion === 'oxcart') : FOLK.find((f) => f.id === id);
    const heading = Math.atan2(fx * -toward, fz * -toward) + (toward > 0 ? 0 : 0);
    const x = a[0] + (fz / l) * off, z = a[1] - (fx / l) * off;
    const tr = { id: 900 + n, type, key, dir: 1, t: 0, x, z, heading: toward > 0 ? Math.atan2(-fx, -fz) : Math.atan2(fx, fz), stride: n * 1.7, speed: type.speed, pause: 0, posed: true,
      flock: type.companion === 'sheep' ? [[-1.6, -3], [1.4, -3.6], [0.2, -5.2], [-0.8, -6.8]].map(([ox, oz]) => ({ x: x + ox, z: z + oz * Math.sign(toward), h: heading })) : null };
    if (tr.flock) { const c = Math.cos(tr.heading), sn = Math.sin(tr.heading); tr.flock.forEach((sh, j) => { const ox = [-1.6, 1.4, 0.2, -0.8][j], oz = [-3, -3.6, -5.2, -6.8][j]; sh.x = x + ox * c + oz * sn; sh.z = z - ox * sn + oz * c; sh.h = tr.heading; }); }
    g.TR.list.unshift(tr);
  });
}

/** Put the game into a shot's state and return the camera pose for it. */
export function setupShot(g, name, over = {}) {
  const base = SHOTS[name] || SHOTS.cover, s = { ...base, cam: { ...base.cam } };
  // scouting overrides from the URL: leg, t, rev, hour, weather, back, up, side, look, fov
  if (over.leg !== undefined) s.onLeg = [+over.leg, +(over.t ?? 0.5), over.rev === '1'];
  if (over.hour) s.hour = +over.hour;
  if (over.weather) s.weather = over.weather;
  for (const k of ['back', 'up', 'side', 'fov', 'lookSide', 'orbit', 'dist', 'aim', 'pitch']) if (over[k] !== undefined) s.cam[k] = +over[k];
  if (over.look !== undefined) s.cam.lookUp = +over.look;
  if (over.ahead !== undefined) s.cam.ahead = +over.ahead;
  if (over.atx) s.cam.at = [+over.atx, +over.atz];
  if (over.atUp) s.cam.atUp = +over.atUp;
  const legs = JOURNEY.filter((_, i) => !(s.skip || []).includes(i));
  replayJourney(g, s.frontier ? [...legs, s.frontier] : legs, s);
  g.sky.hour = s.hour; g.sky.weather = s.weather; g.sky.next = s.weather; g.sky.blend = 1; g.sky.timer = 1e9;
  g.light = skyLighting(g.sky); g.rain = g.light.rain;
  const p = g.player;
  if (s.onLeg) {
    // stand on the worn line itself, facing along it (back toward its start when reversed)
    const line = g.legLines[s.onLeg[0]], d = s.onLeg[2] ? -6 : 6;
    const i = clearSpot(g, line, Math.floor(s.onLeg[1] * (line.length - 1)), d, s.cam);
    s.onLeg = [s.onLeg[0], i / (line.length - 1), s.onLeg[2]];
    // face along the line: toward i+d, or (standing at its very end) onward from i-d
    const a = line[i], j = Math.max(0, Math.min(line.length - 1, i + d)), b = j === i ? line[i - d] : line[j], sg = j === i ? -1 : 1;
    p.x = a[0]; p.z = a[1]; p.heading = Math.atan2(sg * (b[0] - a[0]), sg * (b[1] - a[1]));
    if (s.face) { const [fx, fz] = pt(s.face); p.heading = Math.atan2(fx - p.x, fz - p.z); }
  } else { const [fx, fz] = pt(s.face); p.x = s.at[0]; p.z = s.at[1]; p.heading = Math.atan2(fx - p.x, fz - p.z); }
  p.y = g.bridgeAt(p.x, p.z)?.deck ?? g.terrain.heightAt(p.x, p.z);
  p.mounted = s.mounted; p.speed = s.mounted ? 7 : 2.2; p.stride = 1.3; p.ground = 'road';
  const c = Math.cos(p.heading), sn = Math.sin(p.heading);
  if (s.pony) { p.pony.x = p.x + s.pony[0] * c + s.pony[1] * sn; p.pony.z = p.z - s.pony[0] * sn + s.pony[1] * c; }
  else { p.pony.x = p.x; p.pony.z = p.z; }
  p.pony.y = g.terrain.heightAt(p.pony.x, p.pony.z); p.pony.heading = p.heading; p.pony.speed = s.mounted ? 7 : 0; p.pony.stride = 1.3;
  if (s.hold) { p.speed = 0; p.stride = 0; }
  if (s.walkers && s.onLeg) poseWalkers(g, s);
  g.tracked = s.track || (name === 'night' ? 'cairn:kettle' : null);
  if (s.msg) say(g, s.msg);
  const k = s.cam, fwd = [sn, c], side = [c, -sn];
  const eye = [p.x - fwd[0] * k.back + side[0] * k.side, p.y + k.up, p.z - fwd[1] * k.back + side[1] * k.side];
  eye[1] = Math.max(eye[1], g.terrain.heightAt(eye[0], eye[2]) + 1.5);
  if (k.from) {
    // a fixed spot on the ground: eye above it, looking at a far point
    const e = [k.from[0] + (+over.dx || 0), 0, k.from[1] + (+over.dz || 0)];
    e[1] = Math.max(p.y + k.up, g.terrain.heightAt(e[0], e[2]) + 1.5);
    const at = [k.at[0], g.terrain.heightAt(k.at[0], k.at[1]) + (k.atUp || 0), k.at[1]];
    return { eye: e, look: at, fov: k.fov, map: false, places: PLACES.length };
  }
  if (k.orbit !== undefined) {
    // orbit: camera bearing around the walker (degrees from their heading, + to their left); aim: view bearing
    // aim is measured from the line toward the walker, so the walker sits where aim puts them in the frame
    const ob = p.heading + k.orbit * Math.PI / 180, pr = (k.pitch || 0) * Math.PI / 180;
    const e = [p.x + Math.sin(ob) * k.dist, p.y + k.up, p.z + Math.cos(ob) * k.dist];
    e[1] = Math.max(e[1], g.terrain.heightAt(e[0], e[2]) + 1.5);
    const ab = Math.atan2(p.x - e[0], p.z - e[2]) + k.aim * Math.PI / 180;
    return { eye: e, look: [e[0] + Math.sin(ab) * 30, e[1] + Math.tan(pr) * 30, e[2] + Math.cos(ab) * 30], fov: k.fov, map: false, places: PLACES.length };
  }
  const ah = k.ahead ?? 30, look = [p.x + fwd[0] * ah - side[0] * (k.lookSide || 0), p.y + k.lookUp, p.z + fwd[1] * ah - side[1] * (k.lookSide || 0)];
  return { eye, look, fov: k.fov, map: !!s.map, ending: !!s.ending, places: PLACES.length };
}
