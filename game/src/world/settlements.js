// How the upland answers your walking: visits, cairns, links, lamps, markets and bridges.
import { PLACES, BRIDGE_SITES, RIVERS, placeById } from '../data/places.js';
import { floodTerritories, territoryContacts, contactPath, ownerNear, linkedGroups, pathLength, NET_CELL } from './roadNetwork.js';
import { ROAD } from './wear.js';

export const BRIDGE_RISE = 1.6;
export const CAIRN_STONES = 5, CAIRN_REVEAL = 270, LAMP_TRIPS = 2, LAMP_SPACING = 46;

export function makeSettlements() {
  return { visited: {}, cairns: {}, links: {}, markets: {}, bridges: {} };
}

export const linkKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export function bridgeGeometry(site) {
  const r = RIVERS.find((v) => v.id === site.river);
  let best = 0, bd = 1e9;
  for (let i = 0; i < r.pts.length - 1; i++) { const d = Math.hypot((r.pts[i][0] + r.pts[i + 1][0]) / 2 - site.x, (r.pts[i][1] + r.pts[i + 1][1]) / 2 - site.z); if (d < bd) { bd = d; best = i; } }
  const a = r.pts[best], b = r.pts[best + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return { x: site.x, z: site.z, ax: -(b[1] - a[1]) / l, az: (b[0] - a[0]) / l, half: r.width * 0.5 + 14, width: 8 };
}

/** Deck heights (arched bank to bank) and bridgeAt(x, z) for built bridges. */
export function makeBridgeLookup(S, terrain) {
  const geo = BRIDGE_SITES.map((s) => ({ site: s, g: bridgeGeometry(s) }));
  for (const o of geo) {
    const { g } = o;
    o.endA = terrain.heightAt(g.x - g.ax * g.half, g.z - g.az * g.half) + 0.15;
    o.endB = terrain.heightAt(g.x + g.ax * g.half, g.z + g.az * g.half) + 0.15;
    o.deck = (o.endA + o.endB) / 2;
    o.deckAt = (along) => { const t = along / g.half; return o.endA + (o.endB - o.endA) * (t + 1) / 2 + BRIDGE_RISE * (1 - t * t); };
  }
  const bridgeAt = (x, z) => {
    for (const o of geo) {
      if (!(S.bridges[o.site.id] >= 1)) continue;
      const rx = x - o.g.x, rz = z - o.g.z, along = rx * o.g.ax + rz * o.g.az, side = -rx * o.g.az + rz * o.g.ax;
      if (Math.abs(along) <= o.g.half && Math.abs(side) <= o.g.width * 0.5 + 0.6) return { id: o.site.id, deck: o.deckAt(along) };
    }
    return null;
  };
  return { geo, bridgeAt };
}

export function noteVisits(S, x, z) {
  const fresh = [];
  for (const p of PLACES) if (!S.visited[p.id] && Math.hypot(p.x - x, p.z - z) < (p.kind === 'village' ? 60 : 26)) { S.visited[p.id] = true; fresh.push(p); }
  return fresh;
}

export function addCairnStone(S, x, z, fog) {
  for (const p of PLACES) {
    const stones = (S.cairns[p.id] || 0) + 1;
    if (!S.visited[p.id] || Math.hypot(p.x - x, p.z - z) > 30 || stones > CAIRN_STONES) continue;
    S.cairns[p.id] = stones;
    if (stones === CAIRN_STONES) fog.reveal(p.x, p.z, CAIRN_REVEAL);
    return { place: p, stones };
  }
  return null;
}

/** Re-read trodden ground for links, bridge sites and markets; returns event lines. */
export function updateNetwork(S, wear, bridgeMask, F) {
  const events = [], reached = PLACES.filter((p) => S.visited[p.id]);
  floodTerritories(wear.walked, bridgeMask, reached.map((p) => ({ x: p.x, z: p.z, r: p.kind === 'village' ? 64 : 30 })), F);
  for (const c of territoryContacts(F)) {
    const a = reached[c.a], b = reached[c.b], key = linkKey(a.id, b.id), old = S.links[key];
    if (old && c.d * NET_CELL > old.length * 0.9) continue;
    const path = contactPath(F, c), length = pathLength(path);
    if (!old) {
      S.links[key] = { a: a.id, b: b.id, path, length, trips: 0, lamps: [] };
      events.push(`A path now joins ${a.name} and ${b.name}. Travellers will use it.`);
    } else if (length < old.length * 0.9) Object.assign(old, { path, length });
  }
  const joined = linkedGroups(S.links);
  for (const site of BRIDGE_SITES) {
    if (S.bridges[site.id] !== undefined) continue;
    const o = ownerNear(F, site.x, site.z, 56), from = o >= 0 && site.from.find((v) => S.visited[v] && joined(v, reached[o].id));
    if (from) { S.bridges[site.id] = 0; events.push(`Masons from ${placeById(from).name} set out to bridge the water at ${site.name}.`); }
  }
  const linkCount = {};
  for (const L of Object.values(S.links)) for (const id of [L.a, L.b]) linkCount[id] = (linkCount[id] || 0) + 1;
  for (const p of reached) if (p.kind === 'village' && linkCount[p.id] >= 2 && !S.markets[p.id]) { S.markets[p.id] = true; events.push(`${p.name} raises a market where your roads meet.`); }
  return events;
}

export function noteTrip(S, key) {
  const L = S.links[key];
  if (!L) return null;
  L.trips++;
  return lightLink(L) ? `Lamps go up along the road from ${placeById(L.a).name} to ${placeById(L.b).name}.` : null;
}

/** Lamps go up (once) on a busy link with a village at one end; true when they do. */
export function lightLink(L) {
  if (L.lamps.length || L.trips < LAMP_TRIPS || ![L.a, L.b].some((id) => placeById(id).kind === 'village')) return false;
  L.lamps = lampsAlong(L.path);
  return true;
}

function lampsAlong(path) {
  const out = []; let acc = LAMP_SPACING * 0.5, side = 1;
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i], l = Math.hypot(bx - ax, bz - az);
    if (!l) continue;
    acc += l;
    while (acc >= LAMP_SPACING) { acc -= LAMP_SPACING; const t = 1 - acc / l; out.push([ax + (bx - ax) * t - (bz - az) / l * 3.6 * side, az + (bz - az) * t + (bx - ax) / l * 3.6 * side]); side = -side; }
  }
  return out;
}

export function stepBridges(S, dt, wear, lookup) {
  const events = [];
  for (const o of lookup.geo) {
    const v = S.bridges[o.site.id];
    if (v === undefined || v >= 1) continue;
    if ((S.bridges[o.site.id] = Math.min(1, v + dt / 45)) < 1) continue;
    // pave the approaches on each bank, not the riverbed
    const g = o.g, at = (sd, d) => [g.x + sd * g.ax * (g.half + d), g.z + sd * g.az * (g.half + d)];
    for (const sd of [-1, 1]) wear.trace(...at(sd, -1), ...at(sd, 14), 2.4, 400, ROAD);
    events.push(`${o.site.name} is finished. The far bank is open.`);
  }
  return events;
}
