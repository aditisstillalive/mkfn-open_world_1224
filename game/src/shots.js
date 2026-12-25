// Screenshot scenarios (?shot=name&hour=&weather=&cam=k:v,…): a journey replayed through the game's own rules.
import { lookoutPose, makeCamera, stepCamera } from './play/camera.js';
import { placeById } from './data/places.js';
import { rebuildNetwork, stackStone, notice, advance } from './play/game.js';
import { ROAD } from './world/wear.js';
import { groundAt } from './play/groundRules.js';
import { sightRadius } from './world/fogOfWar.js';
import { stepTravellers, spawnOn } from './world/travellers.js';
import { pathLength } from './world/roadNetwork.js';
import { stepBridges, CAIRN_STONES, LAMP_TRIPS, lightLink } from './world/settlements.js';
import { makeRng, valueNoise } from './core/noise.js';
import { FOLK } from './data/folk.js';
import { skyLighting } from './play/weather.js';

// Legs walked (place ids or [x,z] waypoints) and how many feet wore each.
const JOURNEY = [
  { route: ['wendlow', [1090, 1640], [1180, 1600], [1232, 1580], 'kettle'], passes: 7 },
  { route: ['kettle', [1400, 1500], 'heronpost', [1620, 1420], 'reedmere'], passes: 5 },
  { route: ['wendlow', [930, 1620], 'millrise', [620, 1560], 'chalkcombe'], passes: 6 },
  { route: ['wendlow', [1100, 1780], 'oldthorn'], passes: 3 },
  { route: ['chalkcombe', [470, 1400], 'greywether'], passes: 2 },
  { route: ['wendlow', [985, 1500], [1010, 1280], [1000, 1110], [1000, 1000], [1120, 920], 'twinfirs', [1440, 780], 'tarnby'], passes: 4 },
  { route: ['tarnby', [1600, 620], [1660, 556], 'tarnlight'], passes: 2 },
  { route: ['reedmere', [1720, 1250], 'lanternmound'], passes: 2 },
];

const pt = (w) => (typeof w === 'string' ? [placeById(w).x, placeById(w).z] : w);

/** Wear one leg as `passes` walkers would. */
function walkLeg(g, { route, passes }, rng) {
  const pts = route.map(pt), line = [];
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 2);
    for (let s = 1; s <= n; s++) {
      const t = s / n, f = passes, feet = Math.floor(f) + (rng() < f % 1 ? 1 : 0);
      const wob = Math.sin(t * Math.PI) * (valueNoise(t * 4 + i * 3.1, ax * 0.01, 77) - 0.5) * Math.min(40, l * 0.12);
      const x = ax + (bx - ax) * t - (bz - az) / l * wob, z = az + (bz - az) * t + (bx - ax) / l * wob;
      for (let k = 0; k < feet; k++) g.wear.stamp(x + (rng() - 0.5) * 1.6, z + (rng() - 0.5) * 1.6, 1.8 + f * 0.22, 38);
      if (s % 5 === 0) g.fog.reveal(x, z, sightRadius(g.terrain.heightAt(x, z) - g.localBase(x, z)));
      line.push([x, z]);
    }
  }
  for (const w of route) if (typeof w === 'string') g.S.visited[w] = true;
  return line;
}

/** Replay the journey, then let the upland answer it. */
function replayJourney(g, legs, opts = {}) {
  const rng = makeRng(31);
  g.legLines = legs.map((leg) => walkLeg(g, leg, rng));
  g.player.distance = g.legLines.reduce((m, l) => m + pathLength(l), 0);
  for (const id of opts.cairns || []) { g.S.cairns[id] = CAIRN_STONES; const p = placeById(id); g.fog.reveal(p.x, p.z, 270); }
  Object.assign(g.S.cairns, opts.stones);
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

// Each shot: sky, where the walker stands and faces, and the camera.
const SHOTS = {
  // the look-out a finished cairn earns: the roads you made, threading the valley below
  // riding your own trail onto the road it became, through Wendlow to the lit tower
  cover: { hour: 7.3, weather: 'fair', frontier: [{ route: [[1192, 1635.5], [1158, 1629.5]], passes: 0.8 }, { route: [[1158, 1629.5], [1123, 1624.5]], passes: 2.2 },
      { route: ['kettle', [1150, 1612], [1100, 1651], [1080, 1667], 'wendlow'], passes: 6 }, { route: ['wendlow', [880, 1712], [760, 1736], 'lookout'], passes: 6 }],
    at: [1146, 1627.5], face: [1047, 1611], mounted: true, cam: { play: [0.55, 0.28, -3] }, stones: { lookout: 2 }, cue: true,
    onLink: ['kettle|wendlow', 7, [1060, 1668], [['shepherd', 50, false], ['pedlar', 58, false], ['carter', 65, true], ['herbwife', 72, true]]],
    cairns: ['kettle', 'wendlow', 'millrise', 'chalkcombe', 'oldthorn'], track: 'cairn:lookout' },
  lookout: { hour: 17.35, weather: 'fair', frontier: [{ route: [[1226, 1578], [1229, 1565]], passes: 2 }, { route: [[1229, 1565], [1233.6, 1552.3]], passes: 0.6 }, { route: [[1152, 1615], [1150, 1635], [1147, 1655], [1144, 1680], [1140, 1709]], passes: 0.6 },
      { route: ['wendlow', [880, 1712], [730, 1740], 'lookout'], passes: 6 }],
    at: [1233.6, 1552.3], face: 'wendlow', pony: [-3.9, 1.3], ponyTurn: 0.9, lastStone: 'kettle', cam: {},
    onLink: ['kettle|wendlow', 7, [1233.6, 1552.3], [['pedlar', 35, true], ['herbwife', 46, false], ['carter', 72, false], ['shepherd', 80, true]]],
    cairns: ['kettle', 'wendlow', 'millrise', 'chalkcombe', 'oldthorn'], track: 'cairn:lookout' },
  // the road you made into lit Wendlow and on to the arch, with a fresh trail of your own leaving it for the grass
  road: { hour: 17.6, weather: 'fair', onLeg: [0, 0.6, true], face: 'hollowarch', pony: [2.6, 2.2], cam: { back: 6.2, up: 2.9, side: -1.3, lookUp: 0.6, fov: 1.0 },
    frontier: [{ route: ['wendlow', [930, 1800], 'hollowarch'], passes: 4 }, { route: [[1152, 1615], [1150, 1635], [1147, 1655], [1144, 1680], [1140, 1709]], passes: 2 }],
    walkers: [['carter', 16, 1, -1.8], ['pedlar', 30, 1, 1.3], ['pilgrim', 50, -1, 0.6]],
    cairns: ['kettle', 'wendlow', 'millrise', 'oldthorn', 'heronpost', 'reedmere', 'chalkcombe'], track: 'reach:hollowarch' },
  // a bridge the villagers built where your feet wore a way over the Wend: riding onto it toward Wendlow in the late sun, carts and folk coming over
  bridge: { hour: 17.1, weather: 'fair', frontier: [{ route: [[1004, 1000], [930, 1000], [820, 960], 'peatmill'], passes: 3 },
      { route: [[992, 1078], [900, 1100], [800, 1130]], passes: 1.5 }, { route: [[1000, 1078], [1090, 1092], [1190, 1110]], passes: 1.5 },
      { route: [[1012, 1000], [1100, 985], [1190, 1000]], passes: 1.5 }],
    at: [1002, 1006], face: [996, 1060], mounted: true, speed: 1.5, ride: 1, cam: { play: [0, 0.14, -3] },
    onLink: ['peatmill|wendlow', 4, [988, 1628], [['carter', 610, true], ['herbwife', 616, true], ['surveyor', 605, true]]],
    cairns: ['kettle', 'wendlow', 'twinfirs', 'millrise'], track: 'cairn:tarnby' },
  ford: { hour: 16.4, weather: 'fair', frontier: { route: [[1000, 1112], [1060, 1098], [1120, 1074], [1162, 1056], [1166, 1000], [1210, 940], [1330, 822]], passes: 3 },
    at: [1162.5, 1052], face: [1331, 821], mounted: true, speed: 1.2, cam: { play: [2.5, 0.12, -3] },
    cairns: ['kettle', 'wendlow', 'twinfirs', 'millrise'], track: 'cairn:tarnby' },
  night: { hour: 21.6, weather: 'clear', onLeg: [0, 0.075, true], pony: [2.5, 2.5], cam: { play: [-0.1, 0.1, -1.5] },
    walkers: [['pilgrim', 10, 1, -1.4], ['lamplighter', 18, -1, 1.6], ['minstrel', 26, 1, 0.4], ['pilgrim', 34, -1, -1], ['pedlar', 22, 1, 3.2], ['herbwife', 30, -1, -3], ['messenger', 14, 1, 2.6], ['shepherd', 38, 1, 2.4]],
    cairns: ['wendlow', 'millrise', 'oldthorn', 'reedmere', 'kettle'], track: 'cairn:heronpost' },
  map: { hour: 15, weather: 'fair', at: [1010, 128], face: 'scarhold', map: true, ending: true, cam: { back: 9, up: 3, side: 0, lookUp: 2, fov: 1 },
    frontier: [
      // a second way to Chalkcombe, by the arch: the map shows a choice
      { route: ['wendlow', [900, 1800], 'hollowarch', [640, 1720], [500, 1610], 'chalkcombe'], passes: 2.5 },
      { route: ['reedmere', [1690, 1200], [1640, 1012], [1600, 880], 'tarnby'], passes: 3 },
      { route: ['tarnby', [1470, 705], [1400, 650], 'fishershrine', [1200, 545], [1060, 556], [1004, 550], [997, 490], [995, 380], 'scarhold', [1000, 200], 'highcairn'], passes: 3 },
      { route: ['greywether', [560, 1180], [520, 1070], [500, 930], 'heatherbield', [580, 860], 'peatmill', [820, 960], [930, 1000]], passes: 3 },
      { route: ['heatherbield', [360, 880], 'moortower', [240, 770], 'cragarch'], passes: 2 },
      { route: ['scarhold', [1120, 270], 'oldwatch'], passes: 2 }, { route: ['scarhold', [900, 360], 'frostneedle'], passes: 2 },
      { route: ['chalkcombe', [300, 1420], 'longbarrow'], passes: 2 }, { route: ['wendlow', [930, 1800], 'hollowarch'], passes: 2 }],
    bridges: ['skellbridge', 'fenbridge'],
    cairns: ['kettle', 'wendlow', 'millrise', 'oldthorn', 'heronpost', 'reedmere', 'chalkcombe', 'twinfirs', 'tarnby', 'tarnlight', 'heatherbield', 'scarhold', 'highcairn', 'peatmill', 'moortower', 'greywether'] },
};

/** The nearest point on the line to `i0` with no lamp by or before the camera. */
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

/** Travellers in view: [folk, metres ahead, +1 coming / -1 going, side offset], on the walker's leg or on
 *  `walkOn` [leg, from fraction, reversed]. */
function poseWalkers(g, s, i0) {
  const [leg, from, rev] = s.walkOn || s.onLeg, line = g.legLines[leg], dir = rev ? -1 : 1, key = Object.keys(g.S.links)[0];
  if (s.walkOn) i0 = Math.floor(from * (line.length - 1));
  const at = (k) => line[Math.max(0, Math.min(line.length - 1, k))];
  s.walkers.forEach(([id, ahead, toward, off], n) => {
    const k = i0 + dir * Math.round(ahead / 2), a = at(k), b = at(k + dir * 3), fx = b[0] - a[0], fz = b[1] - a[1], l = Math.hypot(fx, fz) || 1;
    const type = FOLK.find((f) => f.id === id), heading = toward > 0 ? Math.atan2(-fx, -fz) : Math.atan2(fx, fz);
    g.TR.list.unshift({ id: 900 + n, type, key, dir: 1, t: 0, x: a[0] + (fz / l) * off, z: a[1] - (fx / l) * off, heading, stride: n * 1.7, speed: type.speed, pause: 0, posed: true });
  });
}

/** Put the game into a shot's state; returns the camera pose. */
export function setupShot(g, name, over = {}) {
  const base = SHOTS[name] || SHOTS.cover, s = { ...base, cam: { ...base.cam } };
  if (over.hour) s.hour = +over.hour;
  if (over.weather) s.weather = over.weather;
  if (over.track) s.track = over.track;
  for (const kv of (over.cam || '').split(',').filter(Boolean)) {
    const [k, v] = kv.split(':');
    if (k === 'face' || k === 'pony') s[k] = v.split('/').map(Number); else if (k === 'play') s.cam.play = v.split('/').map(Number); else s.cam[k] = +v;
  }
  replayJourney(g, [...JOURNEY, ...[s.frontier || []].flat()], s);
  Object.assign(g.sky, { hour: s.hour, weather: s.weather, next: s.weather, blend: 1, timer: 1e9 });
  g.light = skyLighting(g.sky); g.rain = g.light.rain;
  const p = g.player, k = s.cam;
  let i0 = 0;
  if (s.onLeg) {
    const line = g.legLines[s.onLeg[0]], d = s.onLeg[2] ? -6 : 6;
    i0 = clearSpot(g, line, Math.floor(s.onLeg[1] * (line.length - 1)), d, k);
    const a = line[i0], b = line[i0 + d];
    p.x = a[0]; p.z = a[1]; p.heading = Math.atan2(b[0] - a[0], b[1] - a[1]);
  } else [p.x, p.z] = s.at;
  if (s.face) { const [fx, fz] = pt(s.face); p.heading = Math.atan2(fx - p.x, fz - p.z); }
  p.y = g.bridgeAt(p.x, p.z)?.deck ?? g.terrain.heightAt(p.x, p.z);
  const ph = p.heading; p.heading += s.turn || 0;
  p.mounted = !!s.mounted; p.speed = s.speed ?? (s.lastStone ? 0 : s.mounted ? 7 : 2.2); p.stride = 1.3;
  const c = Math.cos(ph), sn = Math.sin(ph), q = p.pony, [ox, oz] = s.pony || [0, 0];
  q.x = p.x + ox * c + oz * sn; q.z = p.z - ox * sn + oz * c;
  Object.assign(q, { y: g.terrain.heightAt(q.x, q.z), heading: ph + (s.ponyTurn || 0), speed: s.mounted ? p.speed : 0, stride: 1.3 });
  // or `ride` seconds of real riding straight on, by the game's own rules: speed, stride and place are play's
  if (s.ride) {
    const input = { fwd: 1, side: 0, run: false, hold: false, camYaw: p.heading + Math.PI, pressed: {} };
    for (let f = 0; f < s.ride * 60; f++) advance(g, input, 1 / 60);
    g.messages = [];
  }
  // the HUD's ground word comes from the game's own rule, one step ahead along the heading
  if (!s.ride) p.gait = p.mounted ? (p.speed > 5 ? 'gallop' : 'pony') : (p.speed > 3 ? 'run' : 'walk');
  p.ground = groundAt(g, p.x, p.z, Math.sin(p.heading) * 0.5, Math.cos(p.heading) * 0.5, p.gait, g.rain).label;
  if (s.walkers) poseWalkers(g, s, i0);
  // or travellers of one link, as the game spawns them, spaced down its path from the end at `from`
  if (s.onLink) {
    const [key, trips, from, list] = s.onLink, L = g.S.links[key], end = L.path[0], toStart = Math.hypot(end[0] - from[0], end[1] - from[1]) < 40;
    L.trips = Math.max(L.trips, trips); g.TR.list = g.TR.list.filter((t) => t.key !== key);
    list.forEach(([type, d, away], n) => {
      const at = toStart ? d : L.length - d, fwd = away ? toStart : !toStart, tr = spawnOn(g.TR, g.S, key, { type, fwd, t: fwd ? at : L.length - at });
      if (!tr) throw new Error(`${type} does not travel ${key}`); tr.stride = n * 1.7;
    });
  }
  if (s.ending) g.ended = true;
  g.tracked = s.track || null;
  // the game's own moments: the last stone on a cairn, then whatever the walker's place calls for
  if (s.lastStone) { g.S.cairns[s.lastStone] = CAIRN_STONES - 1; stackStone(g); }
  // the path under the hooves is one stride from a road: one real frame of riding makes it one, and the game says so
  if (s.cue) {
    const p = g.player, ride = { fwd: 1, side: 0, run: false, hold: false, camYaw: 0, pressed: {} };
    g.wear.stamp(p.x, p.z, 1.4, 255, ROAD - 1); g.messages = [];
    const { heading, speed } = p;
    for (let f = 0; f < 60 && !g.messages.length; f++) { advance(g, ride, 1 / 60); g.wear.stamp(p.x, p.z, 1.4, 255, ROAD - 1); }
    Object.assign(p, { heading, speed }); Object.assign(p.pony, { heading, speed });
  }
  notice(g);
  // the game's own look-out camera, or behind the walker
  // the play camera, swung round and zoomed only as far as a player can (yaw from behind, pitch, wheel zoom)
  if (k.play) {
    const [yaw, pitch, zoom] = k.play, cam = { ...makeCamera(), yaw: p.heading + Math.PI + yaw, pitch: Math.max(-0.05, Math.min(1, pitch)) };
    const input = { zoom: Math.max(-3, Math.min(14, zoom)) };
    cam.dist = Math.max(3.5, (p.mounted ? 10.5 : 7.2) + p.speed * 0.22 + input.zoom); cam.fov = 0.98 + Math.min(0.12, p.speed * 0.008);
    for (let i = 0; i < 60; i++) stepCamera(cam, p, input, g.terrain, 1 / 60);
    return { eye: cam.eye, look: cam.look, fov: cam.fov, roll: cam.roll, map: false };
  }
  if (g.lookout) { const [eye, look] = lookoutPose(g.terrain, p.x, p.z, 0); return { eye, look, fov: 1.05, map: false }; }
  const eye = [p.x - sn * k.back + c * k.side, p.y + k.up, p.z - c * k.back - sn * k.side];
  eye[1] = Math.max(eye[1], g.terrain.heightAt(eye[0], eye[2]) + 1.5);
  // the eye looks `ahead` metres past the walker (30 by default; nearer swings a side view round onto them)
  const a = k.ahead ?? 30, look = [p.x + sn * a, p.y + k.lookUp, p.z + c * a];
  return { eye, look, fov: k.fov, roll: k.roll || 0, map: !!s.map };
}
