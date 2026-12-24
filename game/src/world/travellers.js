// Travellers: once a path joins two places, folk walk it back and forth, wearing it from trodden grass to road.
// Who walks a link depends on what it joins (carters between villages, pilgrims to shrines, shepherds to hills).
import { FOLK, GOODS } from '../data/folk.js';
import { placeById, PLACES } from '../data/places.js';
import { pathLength } from './roadNetwork.js';
import { noteTrip } from './settlements.js';
import { makeRng } from '../core/noise.js';

export const MAX_TRAVELLERS = 44;
const folkById = Object.fromEntries(FOLK.map((f) => [f.id, f]));

/** The traveller types that would take a link, by what its two ends are. */
export function folkForLink(a, b, hasLamps) {
  const kinds = [a.kind, b.kind];
  const out = [];
  if (kinds[0] === 'village' && kinds[1] === 'village') out.push('carter', 'messenger', 'minstrel', 'pedlar');
  if (kinds.includes('shrine') || kinds.includes('summit')) out.push('pilgrim');
  if (kinds.some((k) => k !== 'village')) out.push('shepherd', 'herbwife', 'surveyor');
  if (kinds.includes('village')) out.push('pedlar');
  if (hasLamps) out.push('lamplighter');
  return out;
}

export function makeTravellers(seed = 7) {
  return { list: [], rng: makeRng(seed), spawnClock: 0, nextId: 1 };
}

function spawnOn(TR, S, key) {
  const L = S.links[key], a = placeById(L.a), b = placeById(L.b);
  const kinds = folkForLink(a, b, L.lamps.length > 0);
  const type = folkById[TR.rng.pick(kinds)];
  const fwd = TR.rng() < 0.5;
  const t = TR.rng() * pathLength(L.path);
  const from = fwd ? a : b, to = fwd ? b : a;
  const tr = { id: TR.nextId++, type, key, dir: fwd ? 1 : -1, t, seg: 0, x: 0, z: 0, heading: 0, stride: 0,
    speed: type.speed * (0.9 + TR.rng() * 0.2), pause: 0, goods: GOODS[from.gives] || 'news', to: to.name,
    flock: type.companion === 'sheep' ? [0, 1, 2, 3].map(() => ({ ox: TR.rng.range(-3, 3), oz: TR.rng.range(-5, -1), x: 0, z: 0, h: 0 })) : null };
  placeOnPath(tr, L.path);
  TR.list.push(tr);
  return tr;
}

/** Put a traveller at distance t along a path, facing its way. */
export function placeOnPath(tr, path) {
  let t = tr.dir > 0 ? tr.t : pathLength(path) - tr.t;
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i], l = Math.hypot(bx - ax, bz - az);
    if (t <= l || i === path.length - 1) {
      const f = l ? Math.min(1, t / l) : 0;
      tr.x = ax + (bx - ax) * f; tr.z = az + (bz - az) * f;
      const h = Math.atan2((bx - ax) * tr.dir, (bz - az) * tr.dir);
      tr.heading = h;
      return;
    }
    t -= l;
  }
}

/** Advance every traveller; spawn more where links are busy. Returns event lines (lamps raised). */
export function stepTravellers(TR, S, world, dt) {
  const events = [];
  TR.spawnClock -= dt;
  const keys = Object.keys(S.links);
  if (TR.spawnClock <= 0 && keys.length && TR.list.length < MAX_TRAVELLERS) {
    TR.spawnClock = 1.5;
    const key = keys[Math.floor(TR.rng() * keys.length)], L = S.links[key];
    const want = Math.min(4, 1 + Math.floor(L.trips / 2) + (L.length > 500 ? 1 : 0));
    if (TR.list.filter((t) => t.key === key).length < want) spawnOn(TR, S, key);
  }
  for (const tr of TR.list) {
    const L = S.links[tr.key];
    if (!L) continue;
    if (tr.pause > 0) { tr.pause -= dt; continue; }
    tr.t += tr.speed * dt;
    tr.stride += tr.speed * dt;
    const len = pathLength(L.path);
    if (tr.t >= len) {
      tr.t = 0; tr.dir = -tr.dir; tr.pause = 2 + TR.rng() * 3;
      const ev = noteTrip(S, tr.key); if (ev) events.push(ev);
    }
    placeOnPath(tr, L.path);
    world.wear.stamp(tr.x, tr.z, tr.type.companion === 'oxcart' ? 2.6 : 1.4, 12 * tr.type.wear * tr.speed * dt);
    if (tr.flock) tr.flock.forEach((s, i) => {
      const c = Math.cos(tr.heading), sn = Math.sin(tr.heading);
      const tx = tr.x + s.ox * c + s.oz * sn, tz = tr.z - s.ox * sn + s.oz * c;
      s.x += (tx - s.x) * Math.min(1, dt * 2 + 0.01 * i); s.z += (tz - s.z) * Math.min(1, dt * 2); s.h = tr.heading;
    });
  }
  return events;
}

/** Folk who stay at home: a few per reached village, more once it has a market. */
export function villagersAt(S, rng = makeRng(3)) {
  const out = [];
  for (const p of PLACES) {
    if (p.kind !== 'village' || !S.visited[p.id]) continue;
    const n = S.markets[p.id] ? 7 : 3;
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2, r = 10 + rng() * 26;
      out.push({ type: rng.pick(FOLK.filter((f) => !f.companion)), x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r, heading: rng() * 6.3, stride: 0, home: p.id });
    }
  }
  return out;
}
