// Saving the journey to localStorage: the worn ground and the mist as run-length text, and every choice made.
import { aimCarry } from './tasks.js';

export const SAVE_KEY = 'trodden.save.v1';

/** Run-length encode a byte grid as text: "value*count," runs, which a mostly untouched map shrinks to little. */
export function packGrid(g) {
  const out = []; let v = g[0], n = 0;
  for (let k = 0; k < g.length; k++) { if (g[k] === v) n++; else { out.push(n > 1 ? `${v.toString(36)}*${n.toString(36)}` : v.toString(36)); v = g[k]; n = 1; } }
  out.push(n > 1 ? `${v.toString(36)}*${n.toString(36)}` : v.toString(36));
  return out.join(',');
}

export function unpackGrid(text, g) {
  let k = 0;
  for (const run of text.split(',')) {
    const [v, n] = run.split('*'); const val = parseInt(v, 36), cnt = n ? parseInt(n, 36) : 1;
    g.fill(val, k, k + cnt); k += cnt;
  }
  return k === g.length;
}

export function serialize(g) {
  const p = g.player;
  return JSON.stringify({
    v: 1, p: { x: p.x, z: p.z, h: p.heading, m: p.mounted, s: p.stamina, c: p.carrying, d: p.distance, px: p.pony.x, pz: p.pony.z },
    sky: g.sky, S: { visited: g.S.visited, cairns: g.S.cairns, markets: g.S.markets, bridges: g.S.bridges,
      trips: Object.fromEntries(Object.entries(g.S.links).map(([k, L]) => [k, L.trips])) },
    delivered: g.delivered, found: g.found, taskDone: g.taskDone, tracked: g.tracked,
    wear: packGrid(g.wear.grid), fog: packGrid(g.fog.grid),
  });
}

/** Restore into a fresh game state; links are re-read from the restored ground, then their trip counts. */
export function restore(g, text, rebuildNetwork) {
  const d = JSON.parse(text);
  if (d.v !== 1) return false;
  Object.assign(g.player, { x: d.p.x, z: d.p.z, heading: d.p.h, mounted: d.p.m, stamina: d.p.s, carrying: d.p.c, distance: d.p.d || 0 });
  g.player.pony.x = d.p.px; g.player.pony.z = d.p.pz;
  Object.assign(g.sky, d.sky);
  Object.assign(g.S, { visited: d.S.visited, cairns: d.S.cairns, markets: d.S.markets, bridges: d.S.bridges });
  Object.assign(g, { delivered: d.delivered, found: d.found, taskDone: d.taskDone, tracked: d.tracked });
  unpackGrid(d.wear, g.wear.grid); unpackGrid(d.fog, g.fog.grid);
  g.wear.dirty.x0 = 0; g.wear.dirty.z0 = 0; g.wear.dirty.x1 = g.wear.res - 1; g.wear.dirty.z1 = g.wear.res - 1; g.fog.changed = true;
  rebuildNetwork();
  if (g.player.carrying) aimCarry(g.tasks, g.player);
  for (const [k, n] of Object.entries(d.S.trips || {})) if (g.S.links[k]) g.S.links[k].trips = n;
  return true;
}

export function saveTo(storage, g) { try { storage.setItem(SAVE_KEY, serialize(g)); return true; } catch { return false; } }
export function loadFrom(storage, g, rebuild) { const t = storage.getItem(SAVE_KEY); return t ? restore(g, t, rebuild) : false; }
