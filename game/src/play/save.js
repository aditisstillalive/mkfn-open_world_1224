// The journey in localStorage, worn ground and mist as run-length text.
import { aimCarry } from './tasks.js';
import { PLACES, BRIDGE_SITES } from '../data/places.js';
import { CAIRN_STONES } from '../world/settlements.js';
import { WEATHERS } from './weather.js';

export const SAVE_KEY = 'trodden.save.v1';

/** Byte grid as base-36 "value*count," runs. */
export function packGrid(g) {
  const out = [], run = (v, n) => out.push(n > 1 ? `${v.toString(36)}*${n.toString(36)}` : v.toString(36));
  let v = g[0], n = 0;
  for (let k = 0; k < g.length; k++) { if (g[k] === v) n++; else { run(v, n); v = g[k]; n = 1; } }
  run(v, n);
  return out.join(',');
}

/** Decode runs into `g`; false on a bad, over- or short run. */
export function unpackGrid(text, g) {
  if (typeof text !== 'string') return false;
  let k = 0;
  for (const run of text.split(',')) {
    const [v, n, extra] = run.split('*');
    const val = parseInt(v, 36), cnt = n === undefined ? 1 : parseInt(n, 36);
    if (extra !== undefined || !/^[0-9a-z]+$/.test(v) || !(val >= 0 && val <= 255) || !(cnt >= 1) || k + cnt > g.length) return false;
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
    delivered: g.delivered, found: g.found, taskDone: g.taskDone, tracked: g.tracked, ended: g.ended,
    wear: packGrid(g.wear.grid), fog: packGrid(g.fog.grid),
  });
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v) => typeof v === 'number' && Number.isFinite(v);
// every entry of `o` has a known key and a value that passes `ok`
const all = (o, list, ok) => { const ids = new Set(list.map((q) => q.id)); return Object.entries(o).every(([k, v]) => ids.has(k) && ok(v)); };
const yes = (v) => v === true, inMap = (v) => num(v) && v >= 0 && v <= 2048, within = (v, a, b) => num(v) && v >= a && v <= b;

/** Restore a save, all checked first, so a bad save changes nothing. */
export function restore(g, text, rebuildNetwork) {
  let d;
  try { d = JSON.parse(text); } catch { return false; }
  if (!isObj(d) || d.v !== 1 || !isObj(d.p) || !isObj(d.S) || !isObj(d.sky)) return false;
  const p = d.p;
  if (![p.x, p.z, p.h, p.s, p.px, p.pz].every(num) || !num(d.sky.hour)) return false;
  if (![d.S.visited, d.S.cairns, d.S.markets, d.S.bridges, d.delivered, d.found, d.taskDone].every(isObj)) return false;
  if (![p.x, p.z, p.px, p.pz].every(inMap) || !within(p.s, 0, 1) || !within(d.sky.hour, 0, 24)) return false;
  if (![d.sky.weather, d.sky.next].every((w) => w === undefined || WEATHERS.some((q) => q.id === w))) return false;
  if (!all(d.S.visited, PLACES, yes) || !all(d.S.markets, PLACES, yes) || !all(d.delivered, PLACES, yes) || !all(d.found, g.curios, yes) || !all(d.taskDone, g.tasks, yes)
    || !all(d.S.cairns, PLACES, (n) => Number.isInteger(n) && within(n, 0, CAIRN_STONES)) || !all(d.S.bridges, BRIDGE_SITES, (v) => within(v, 0, 1))) return false;
  const wear = new Uint8Array(g.wear.grid.length), fog = new Uint8Array(g.fog.grid.length);
  if (!unpackGrid(d.wear, wear) || !unpackGrid(d.fog, fog)) return false;
  Object.assign(g.player, { x: p.x, z: p.z, heading: p.h, mounted: !!p.m, stamina: p.s, carrying: PLACES.some((q) => q.id === p.c) ? p.c : null, distance: num(p.d) ? p.d : 0 });
  g.player.pony.x = p.px; g.player.pony.z = p.pz;
  Object.assign(g.sky, { hour: d.sky.hour, weather: d.sky.weather || g.sky.weather, next: d.sky.next || g.sky.next, day: Number.isInteger(d.sky.day) && d.sky.day > 0 ? d.sky.day : 1 });
  Object.assign(g.S, { visited: d.S.visited, cairns: d.S.cairns, markets: d.S.markets, bridges: d.S.bridges });
  Object.assign(g, { delivered: d.delivered, found: d.found, taskDone: d.taskDone, tracked: g.tasks.some((t) => t.id === d.tracked) ? d.tracked : null, ended: !!d.ended });
  g.wear.grid.set(wear); g.wear.reindex();
  g.fog.grid.set(fog); g.fog.changed = true;
  rebuildNetwork();
  for (const q of [g.player, g.player.pony]) q.y = g.bridgeAt(q.x, q.z)?.deck ?? g.terrain.heightAt(q.x, q.z);
  if (g.player.carrying) aimCarry(g.tasks, g.player);
  for (const [k, n] of Object.entries(isObj(d.S.trips) ? d.S.trips : {})) if (g.S.links[k] && within(n, 0, 1e6)) g.S.links[k].trips = n;
  return true;
}

export function saveTo(storage, g) { try { storage.setItem(SAVE_KEY, serialize(g)); return true; } catch { return false; } }
export function loadFrom(storage, g, rebuild) { const t = storage.getItem(SAVE_KEY); return t ? restore(g, t, rebuild) : false; }
