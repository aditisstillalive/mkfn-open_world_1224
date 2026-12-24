// The task book, generated from place data: reach each landmark, raise each cairn, join villages by paths,
// carry each village's goods to the one that wants them, bring roads to bridge sites, find curios, grow markets.
import { PLACES, REGIONS, BRIDGE_SITES, placeById } from '../data/places.js';
import { GOODS } from '../data/folk.js';
import { CAIRN_STONES, linkKey } from '../world/settlements.js';
import { CURIOS_PER_REGION } from '../world/curios.js';

export function buildTasks() {
  const tasks = [];
  const villages = PLACES.filter((p) => p.kind === 'village');
  for (const p of PLACES) if (p.kind !== 'village')
    tasks.push({ id: `reach:${p.id}`, kind: 'reach', text: `Reach ${p.name}`, x: p.x, z: p.z, done: (g) => !!g.S.visited[p.id] });
  for (const p of PLACES)
    tasks.push({ id: `cairn:${p.id}`, kind: 'cairn', text: `Raise the cairn at ${p.name}`, x: p.x, z: p.z, needs: p.kind === 'village' ? undefined : `reach:${p.id}`,
      done: (g) => (g.S.cairns[p.id] || 0) >= CAIRN_STONES });
  for (const a of villages) for (const b of villages) {
    if (a.id >= b.id || Math.hypot(a.x - b.x, a.z - b.z) > 1000) continue;
    tasks.push({ id: `link:${a.id}:${b.id}`, kind: 'link', text: `Walk a path from ${a.name} to ${b.name}`, x: b.x, z: b.z,
      done: (g) => !!g.S.links[linkKey(a.id, b.id)] });
  }
  for (const a of villages) {
    const b = villages.find((v) => v.id !== a.id && v.wants === a.gives);
    if (!b) continue;
    tasks.push({ id: `carry:${a.id}`, kind: 'carry', text: `Carry ${GOODS[a.gives]} from ${a.name} to ${b.name}`, x: a.x, z: a.z, from: a.id, to: b.id,
      done: (g) => !!g.delivered[a.id] });
  }
  for (const s of BRIDGE_SITES)
    tasks.push({ id: `bridge:${s.id}`, kind: 'bridge', text: `Bring a road to the water at ${s.name}`, x: s.x, z: s.z, done: (g) => g.S.bridges[s.id] !== undefined });
  for (const v of villages)
    tasks.push({ id: `market:${v.id}`, kind: 'market', text: `Join ${v.name} by two roads to raise a market`, x: v.x, z: v.z, done: (g) => !!g.S.markets[v.id] });
  for (const r of REGIONS)
    tasks.push({ id: `curio:${r.id}`, kind: 'curio', text: `Find ${Math.ceil(CURIOS_PER_REGION / 2)} curios in ${r.name}`, x: r.x, z: r.z,
      done: (g) => g.curios.filter((c) => c.region === r.id && g.found[c.id]).length >= Math.ceil(CURIOS_PER_REGION / 2) });
  return tasks;
}

/** Tick the book: mark finished tasks, return the newly finished ones. */
export function updateTasks(tasks, g) {
  const fresh = [];
  for (const t of tasks) if (!g.taskDone[t.id] && t.done(g)) { g.taskDone[t.id] = true; fresh.push(t); }
  return fresh;
}

/** The task to show: the tracked one if still open, else the nearest open one you can act on now. */
export function currentTask(tasks, g) {
  const tracked = tasks.find((t) => t.id === g.tracked && !g.taskDone[t.id]);
  if (tracked) return tracked;
  let best = null, bd = 1e9;
  for (const t of tasks) {
    if (g.taskDone[t.id] || (t.needs && !g.taskDone[t.needs])) continue;
    const pr = { cairn: 0.4, carry: 0.7, link: 0.8, bridge: 0.9, reach: 1, market: 1.2, curio: 1.6 }[t.kind];
    const d = Math.hypot(t.x - g.player.x, t.z - g.player.z) * pr;
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}

/** While goods are carried, the carry task points at the village that wants them. */
export function aimCarry(tasks, p) {
  for (const t of tasks) if (t.kind === 'carry') { const v = placeById(t.from === p.carrying ? t.to : t.from); t.x = v.x; t.z = v.z; }
}

/** Goods: standing in a village with an open carry task picks them up; reaching the buyer delivers them. */
export function updateCarrying(tasks, g) {
  const p = g.player;
  if (!p.carrying) {
    for (const t of tasks) {
      if (t.kind !== 'carry' || g.taskDone[t.id]) continue;
      const v = placeById(t.from);
      if (Math.hypot(v.x - p.x, v.z - p.z) < 40) { p.carrying = t.from; aimCarry(tasks, p); return `You take ${GOODS[v.gives]} for ${placeById(t.to).name}.`; }
    }
  } else {
    const t = tasks.find((k) => k.kind === 'carry' && k.from === p.carrying), v = placeById(t.to);
    if (Math.hypot(v.x - p.x, v.z - p.z) < 45) { g.delivered[p.carrying] = true; p.carrying = null; aimCarry(tasks, p); return `Delivered to ${v.name}. They will send their own carts now.`; }
  }
  return null;
}
