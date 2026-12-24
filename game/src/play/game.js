// The whole game state and its fixed-step update (no DOM, so tests run what the browser runs).
import { makeTerrain } from '../world/terrain.js';
import { makeWear } from '../world/wear.js';
import { makeFog } from '../world/fogOfWar.js';
import { makeSettlements, makeBridgeLookup, noteVisits, addCairnStone, updateNetwork, stepBridges, lightLink, CAIRN_STONES } from '../world/settlements.js';
import { makeTravellers, stepTravellers, villagersAt } from '../world/travellers.js';
import { placeCurios } from '../world/curios.js';
import { makePlayer, stepPlayer, toggleMount } from './player.js';
import { makeSkyState, stepSky, skyLighting } from './weather.js';
import { buildTasks, updateTasks, currentTask, updateCarrying } from './tasks.js';
import { PLACES, REGIONS } from '../data/places.js';
import { makeRng } from '../core/noise.js';
import { makeFloodScratch, linkedGroups, cellOf, NET_RES } from '../world/roadNetwork.js';

const STEP = 1 / 120, START = { x: 1010, z: 1752 };

export function makeGame(terrain = makeTerrain()) {
  const g = {
    terrain, wear: makeWear(), fog: makeFog(), S: makeSettlements(), TR: makeTravellers(), sky: makeSkyState(),
    player: makePlayer(START.x, START.z), delivered: {}, found: {}, taskDone: {}, tracked: null,
    messages: [], time: 0, acc: 0, netClock: 0, stoneClock: 0, rain: 0, ended: false, villagers: [], rng: makeRng(99),
  };
  g.curios = placeCurios(terrain);
  g.flood = makeFloodScratch(); g.bridgeMask = new Uint8Array(NET_RES * NET_RES); g.joined = () => false;
  g.tasks = buildTasks();
  g.bridges = makeBridgeLookup(g.S, terrain);
  g.bridgeAt = g.bridges.bridgeAt;
  g.localBase = (x, z) => { let s = 0; for (let k = 0; k < 6; k++) s += terrain.heightAt(x + Math.cos(k) * 160, z + Math.sin(k) * 160); return s / 6; };
  Object.assign(g.player, { y: terrain.heightAt(START.x, START.z), heading: Math.PI });
  g.light = skyLighting(g.sky);
  g.S.visited.wendlow = true;
  return g;
}

export const say = (g, text) => { g.messages.push({ text, t: g.time }); if (g.messages.length > 4) g.messages.shift(); };

const builtBridges = (g) => Object.values(g.S.bridges).filter((v) => v >= 1).length;

function markBridges(g) {
  g.bridgeMask.fill(0);
  for (const { site, g: b } of g.bridges.geo) if (g.S.bridges[site.id] >= 1)
    for (let t = -b.half - 8; t <= b.half + 8; t += 2) g.bridgeMask[cellOf(b.z + b.az * t) * NET_RES + cellOf(b.x + b.ax * t)] = 1;
}

/** Re-read the network when walked ground, visits or bridges change. */
export function rebuildNetwork(g, force = false) {
  const reached = Object.keys(g.S.visited).length, key = `${g.wear.version}|${reached}|${builtBridges(g)}`;
  if (!force && key === g.netKey) return false;
  g.netKey = key;
  markBridges(g);
  for (const e of updateNetwork(g.S, g.wear, g.bridgeMask, g.flood)) say(g, e);
  for (const L of Object.values(g.S.links)) lightLink(L);
  g.joined = linkedGroups(g.S.links);
  const homeKey = `${reached}|${Object.keys(g.S.markets).length}`;
  if (homeKey !== g.homeKey) { g.homeKey = homeKey; g.villagers = villagersAt(g.S); }
  return true;
}

/** Advance the world in fixed 1/120 s steps. */
export function advance(g, input, frameDt) {
  g.acc += Math.min(0.1, frameDt);
  let steps = 0;
  while (g.acc >= STEP) { stepGame(g, input, STEP); g.acc -= STEP; steps++; input.pressed = {}; }
  return steps;
}

export function stepGame(g, input, dt) {
  g.time += dt;
  stepSky(g.sky, dt, g.rng);
  g.light = skyLighting(g.sky); g.rain = g.light.rain;
  const p = g.player;
  if (input.pressed.mount) say(g, toggleMount(p));
  stepPlayer(p, input, g, dt);
  for (const place of noteVisits(g.S, p.x, p.z)) say(g, `You reach ${place.name}.${place.kind === 'village' ? '' : ' Hold E to stack its cairn.'}`);
  // hold E beside a reached place: one stone each 0.6 s
  if (!input.hold || p.mounted) g.stoneClock = 0.45;
  else if ((g.stoneClock += dt) > 0.6) {
    g.stoneClock = 0;
    const r = addCairnStone(g.S, p.x, p.z, g.fog);
    if (r?.stones === CAIRN_STONES) g.lookout = { t: 0 };
    if (r) say(g, r.stones === CAIRN_STONES ? `The cairn at ${r.place.name} stands. The mist lifts from its hill for good.` : `Stone ${r.stones} of ${CAIRN_STONES} on the cairn.`);
  }
  // travellers you pass say their piece once; crossing into a region, it names itself
  for (const tr of g.TR.list) if (!tr.spoke && tr.goods && Math.hypot(tr.x - p.x, tr.z - p.z) < 4) { tr.spoke = true; say(g, `${tr.type.name}: "${tr.type.says.replace('{goods}', tr.goods).replace('{to}', tr.to)}"`); }
  const reg = REGIONS[g.terrain.regionAt(p.x, p.z)];
  if (reg.id !== g.region) { if (g.region) say(g, `${reg.name}: ${reg.blurb}`); g.region = reg.id; }
  for (const c of g.curios) if (!g.found[c.id] && Math.hypot(c.x - p.x, c.z - p.z) < 3.5) { g.found[c.id] = true; say(g, `Found: ${c.name}.`); }
  const carry = updateCarrying(g.tasks, g); if (carry) say(g, carry);
  g.netClock -= dt;
  if (g.netClock <= 0) { g.netClock = 1; rebuildNetwork(g); }
  for (const e of stepBridges(g.S, dt, g.wear, g.bridges)) say(g, e);
  for (const e of stepTravellers(g.TR, g.S, g, dt)) say(g, e);
  if (input.pressed.track) cycleTracked(g);
  for (const t of updateTasks(g.tasks, g)) say(g, `Task done: ${t.text}.`);
  if (!g.ended && (g.S.cairns.highcairn || 0) >= CAIRN_STONES) { g.ended = true; say(g, 'Highcairn stands. Open the map (M) to see the roads you made.'); }
}

function cycleTracked(g) {
  const open = g.tasks.filter((t) => !g.taskDone[t.id] && (!t.needs || g.taskDone[t.needs]));
  const i = open.findIndex((t) => t.id === (currentTask(g.tasks, g) || {}).id);
  g.tracked = open[(i + 1) % open.length]?.id || null;
}

export function journeyStats(g) {
  return {
    reached: PLACES.filter((p) => g.S.visited[p.id]).length, places: PLACES.length,
    cairns: Object.values(g.S.cairns).filter((n) => n >= CAIRN_STONES).length, links: Object.keys(g.S.links).length, travellers: g.TR.list.length,
    found: Object.keys(g.found).length, curios: g.curios.length, tasksDone: Object.keys(g.taskDone).length, tasks: g.tasks.length,
    roadKm: g.wear.lengthOfRoad() / 1000, walkedKm: g.player.distance / 1000, mist: 1 - g.fog.share(),
    bridges: builtBridges(g), markets: Object.keys(g.S.markets).length,
    lamps: Object.values(g.S.links).reduce((n, L) => n + L.lamps.length, 0),
  };
}

export { currentTask };
