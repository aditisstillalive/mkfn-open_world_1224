// Travellers walk each link back and forth, wearing it into road.
import { FOLK, GOODS } from '../data/folk.js';
import { placeById, PLACES } from '../data/places.js';
import { noteTrip } from './settlements.js';
import { makeRng } from '../core/noise.js';

const MAX_TRAVELLERS = 44;
const folkById = Object.fromEntries(FOLK.map((f) => [f.id, f]));

function folkForLink(a, b, hasLamps, markets = {}) {
  const kinds = [a.kind, b.kind], out = [];
  if (kinds[0] === 'village' && kinds[1] === 'village') out.push('carter', 'messenger', 'minstrel', 'pedlar');
  // once a village holds a market, carts take supplies out along its roads to landmarks too
  else if ([a, b].some((p) => p.kind === 'village' && markets[p.id])) out.push('carter');
  if (kinds.includes('shrine') || kinds.includes('summit')) out.push('pilgrim');
  if (kinds.some((k) => k !== 'village')) out.push('shepherd', 'herbwife', 'surveyor');
  if (kinds.includes('village')) out.push('pedlar');
  if (hasLamps) out.push('lamplighter');
  return out;
}

export function makeTravellers(seed = 7) {
  return { list: [], rng: makeRng(seed), spawnClock: 0, nextId: 1 };
}

/** A traveller on link `key`: a type the link allows, going either way from anywhere on it (`pick` may choose). */
export function spawnOn(TR, S, key, pick = {}) {
  const L = S.links[key], a = placeById(L.a), b = placeById(L.b), kinds = folkForLink(a, b, L.lamps.length > 0, S.markets);
  if (pick.type && !kinds.includes(pick.type)) return null;
  const type = folkById[pick.type || TR.rng.pick(kinds)], fwd = pick.fwd ?? TR.rng() < 0.5, t = pick.t ?? TR.rng() * L.length;
  const from = fwd ? a : b, to = fwd ? b : a, tr = { id: TR.nextId++, type, key, dir: fwd ? 1 : -1, t, seg: 0, x: 0, z: 0, heading: 0, stride: 0,
    speed: type.speed * (0.9 + TR.rng() * 0.2), pause: 0, goods: GOODS[from.gives] || (type.id === 'carter' ? 'supplies' : 'news'), to: to.name,
    flock: type.companion === 'sheep' ? [0, 1, 2, 3].map(() => ({ ox: TR.rng.range(-3, 3), oz: TR.rng.range(-5, -1), x: 0, z: 0, h: 0 })) : null };
  placeOnPath(tr, L);
  TR.list.push(tr);
  return tr;
}

function placeOnPath(tr, L) {
  const path = L.path;
  let t = tr.dir > 0 ? tr.t : L.length - tr.t;
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i], l = Math.hypot(bx - ax, bz - az);
    if (t <= l || i === path.length - 1) {
      const f = l ? Math.min(1, t / l) : 0;
      tr.x = ax + (bx - ax) * f; tr.z = az + (bz - az) * f;
      tr.heading = Math.atan2((bx - ax) * tr.dir, (bz - az) * tr.dir);
      return;
    }
    t -= l;
  }
}

/** Advance travellers, spawning on busy links; returns event lines. */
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
    if (tr.t >= L.length) {
      tr.t = 0; tr.dir = -tr.dir; tr.pause = 2 + TR.rng() * 3;
      const ev = noteTrip(S, tr.key); if (ev) events.push(ev);
    }
    placeOnPath(tr, L);
    world.wear.stamp(tr.x, tr.z, tr.type.companion === 'oxcart' ? 2.6 : 1.4, 12 * tr.type.wear * tr.speed * dt);
    if (tr.flock) tr.flock.forEach((s, i) => {
      const c = Math.cos(tr.heading), sn = Math.sin(tr.heading);
      const tx = tr.x + s.ox * c + s.oz * sn, tz = tr.z - s.ox * sn + s.oz * c;
      s.x += (tx - s.x) * Math.min(1, dt * 2 + 0.01 * i); s.z += (tz - s.z) * Math.min(1, dt * 2); s.h = tr.heading;
    });
  }
  return events;
}

export function villagersAt(S, rng = makeRng(3)) {
  const out = [];
  for (const p of PLACES) {
    if (p.kind !== 'village' || !S.visited[p.id]) continue;
    for (let i = 0; i < (S.markets[p.id] ? 7 : 3); i++) {
      const a = rng() * Math.PI * 2, r = 10 + rng() * 26;
      out.push({ type: rng.pick(FOLK.filter((f) => !f.companion)), x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r, heading: rng() * 6.3, stride: 0, home: p.id });
    }
  }
  return out;
}
