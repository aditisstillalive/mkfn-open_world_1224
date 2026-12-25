// Rules, reachability, saving and frame-rate independence, run with `node --test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, advance, rebuildNetwork, journeyStats } from '../game/src/play/game.js';
import { PLACES, BRIDGE_SITES, WADE_DEPTH, placeById } from '../game/src/data/places.js';
import { groundAt } from '../game/src/play/groundRules.js';
import { serialize, restore, packGrid, unpackGrid } from '../game/src/play/save.js';
import { linkKey, CAIRN_STONES } from '../game/src/world/settlements.js';
import { FOLK } from '../game/src/data/folk.js';
import { lookoutPose, lookoutHolds } from '../game/src/play/camera.js';
import { spawnOn } from '../game/src/world/travellers.js';
import { say } from '../game/src/play/game.js';

const base = makeGame();
const fresh = () => makeGame(base.terrain);
const idle = () => ({ fwd: 0, side: 0, run: false, hold: false, camYaw: 0, pressed: {} });

/** 8 m grid flood over ground a walker can cross; bridges as the game state says. */
function walkableFrom(g, x, z) {
  const C = 8, N = 256, seen = new Uint8Array(N * N), q = [[Math.floor(x / C), Math.floor(z / C)]];
  seen[q[0][1] * N + q[0][0]] = 1;
  while (q.length) {
    const [i, j] = q.pop();
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const ni = i + di, nj = j + dj;
      if (ni < 3 || nj < 3 || ni > N - 4 || nj > N - 4 || seen[nj * N + ni]) continue;
      const ax = (i + 0.5) * C, az = (j + 0.5) * C, bx = (ni + 0.5) * C, bz = (nj + 0.5) * C, l = Math.hypot(bx - ax, bz - az);
      let ok = true;
      for (let s = 0; s < l && ok; s += 2) ok = !groundAt(g, ax + (bx - ax) * s / l, az + (bz - az) * s / l, (bx - ax) / l, (bz - az) / l, 'walk', 0).blocked;
      if (!ok) continue;
      seen[nj * N + ni] = 1; q.push([ni, nj]);
    }
  }
  return (px, pz) => { for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) if (seen[(Math.floor(pz / C) + dj) * N + Math.floor(px / C) + di]) return true; return false; };
}

test('every place stands on dry ground', () => {
  for (const p of PLACES) {
    assert.ok(Number.isFinite(base.terrain.heightAt(p.x, p.z)), p.id);
    assert.ok(base.terrain.waterDepthAt(p.x, p.z) < 0.05, `${p.id} is under water`);
  }
});

test('the fells are closed until Skell Bridge is built, then every place can be reached on foot', () => {
  const g = fresh();
  let reach = walkableFrom(g, g.player.x, g.player.z);
  const south = PLACES.filter((p) => p.region !== 'fells');
  for (const p of south) assert.ok(reach(p.x, p.z), `${p.id} unreachable before bridges`);
  assert.ok(!reach(placeById('scarhold').x, placeById('scarhold').z), 'Scarhold should need the Skell bridge');
  for (const s of BRIDGE_SITES) g.S.bridges[s.id] = 1;
  reach = walkableFrom(g, g.player.x, g.player.z);
  for (const p of PLACES) assert.ok(reach(p.x, p.z), `${p.id} unreachable with bridges`);
});

test('fords are wadeable and the deep Wend is not', () => {
  const T = base.terrain;
  assert.ok(T.waterDepthAt(700, 1080) < WADE_DEPTH && T.waterDepthAt(700, 1080) > 0.05);
  assert.ok(T.waterDepthAt(1000, 1036) > WADE_DEPTH);
});

test('roads are faster than bog, and the pony gains most on road', () => {
  const g = fresh();
  const plain = groundAt(g, 1000, 1700, 1, 0, 'pony', 0).factor;
  g.wear.trace(990, 1700, 1020, 1700, 3, 400, 255);
  assert.ok(groundAt(g, 1000, 1700, 1, 0, 'pony', 0).factor > plain * 1.5);
  let bogPt = null;
  for (let x = 1500; x < 1900 && !bogPt; x += 4) for (let z = 1200; z < 1600 && !bogPt; z += 4) if (g.terrain.bogAt(x, z) > 0.8 && !g.terrain.waterDepthAt(x, z)) bogPt = [x, z];
  assert.ok(bogPt, 'the fen has bog');
  assert.ok(groundAt(g, bogPt[0], bogPt[1], 1, 0, 'walk', 0).factor < 0.7);
});

test('walking once from Wendlow to the Kettle Stones joins them, and travellers come', () => {
  const g = fresh();
  const a = placeById('wendlow'), b = placeById('kettle');
  g.wear.trace(a.x, a.z, b.x, b.z, 1.5, 22.5 * 4.3 / 4.3, 255); // one pass at walking pace
  g.S.visited.kettle = true;
  rebuildNetwork(g);
  assert.ok(g.S.links[linkKey('wendlow', 'kettle')], 'link made');
  const input = idle();
  for (let s = 0; s < 6 * 60; s++) advance(g, input, 1 / 60);
  assert.ok(g.TR.list.length >= 1, 'travellers spawned');
});

test('a cairn takes five stones and lifts the mist around it', () => {
  const g = fresh();
  const p = placeById('kettle');
  Object.assign(g.player, { x: p.x + 5, z: p.z });
  const input = { ...idle(), hold: true };
  for (let s = 0; s < 6 * 60; s++) advance(g, input, 1 / 60);
  assert.equal(g.S.cairns.kettle, CAIRN_STONES);
  assert.ok(g.fog.at(p.x + 140, p.z) > 0.9);
  // the fifth stone earns a look-out: a camera above the hill, looking down toward the nearest other village
  assert.ok(g.lookout);
  // (midway through its slow pan, the look-out faces the village square on)
  const [eye, look] = lookoutPose(g.terrain, g.player.x, g.player.z, Math.PI / 0.9);
  assert.ok(eye[1] > g.terrain.heightAt(eye[0], eye[2]) + 1 && look[1] < eye[1]);
  const w = placeById('wendlow'), toW = Math.atan2(w.x - eye[0], w.z - eye[2]), toLook = Math.atan2(look[0] - eye[0], look[2] - eye[2]);
  assert.ok(Math.abs(Math.atan2(Math.sin(toW - toLook), Math.cos(toW - toLook))) < 0.3);
});

test('the look-out holds through the grace and mouse jitter, ends on a real look, a step or 7 s', () => {
  const run = (frames) => { const lk = { t: 0 }; return frames.map(([lx, fwd = 0]) => lookoutHolds(lk, { lookX: lx, lookY: 0, fwd, side: 0 }, 0.1)); };
  assert.ok(run([[40, 1], [9, 1], [0, 1], [1], [1], [-1], [1]]).every(Boolean));
  assert.deepEqual(run([[0], [0], [0], [0], [0], [0], [0], [9]]).slice(-2), [true, false]);
  assert.equal(run([...Array(6)].map(() => [0]).concat([[0, 1]])).at(-1), false);
  assert.equal(run([...Array(30)].map(() => [3])).at(-1), false);
  assert.equal(run([...Array(71)].map(() => [0])).at(-1), false);
});

test('a loaded save sets the walker and pony on the ground', () => {
  const g = fresh(); g.player.x = 1234; g.player.pony.x = 1240;
  const h = fresh(); h.player.y = h.player.pony.y = -99;
  assert.ok(restore(h, serialize(g), () => rebuildNetwork(h)));
  for (const q of [h.player, h.player.pony]) assert.ok(Math.abs(q.y - h.terrain.heightAt(q.x, q.z)) < 1e-6);
});

test('60 Hz and 144 Hz frames move the walker the same distance', () => {
  const run = (hz) => {
    const g = fresh(); const input = { ...idle(), fwd: 1 };
    const x0 = g.player.x, z0 = g.player.z;
    for (let f = 0; f < 3 * hz; f++) advance(g, input, 1 / hz);
    return Math.hypot(g.player.x - x0, g.player.z - z0);
  };
  const d60 = run(60), d144 = run(144);
  assert.ok(d60 > 5, `walked ${d60}`);
  assert.ok(Math.abs(d60 - d144) / d60 < 0.02, `${d60} vs ${d144}`);
});

test('a one-frame key press is seen once at any frame rate', () => {
  for (const hz of [60, 144]) {
    const g = fresh(); const input = { ...idle(), pressed: { mount: true } };
    g.player.pony.x = g.player.x + 1; g.player.pony.z = g.player.z;
    for (let f = 0; f < 3; f++) advance(g, input, 1 / hz);
    assert.equal(g.player.mounted, true, `${hz} Hz`);
  }
});

test('the save restores the worn ground, mist and progress', () => {
  const g = fresh();
  g.wear.trace(1000, 1700, 1100, 1600, 2, 300, 255);
  g.fog.reveal(1500, 1500, 100);
  g.S.cairns.wendlow = 3; g.found.c0_0 = true; g.player.x = 1234;
  const text = serialize(g);
  const h = fresh();
  assert.ok(restore(h, text, () => rebuildNetwork(h)));
  assert.deepEqual(h.wear.grid, g.wear.grid);
  assert.deepEqual(h.fog.grid, g.fog.grid);
  assert.equal(h.S.cairns.wendlow, 3); assert.equal(h.player.x, 1234); assert.ok(h.found.c0_0);
  const z = new Uint8Array(1000); z[5] = 9; const back = new Uint8Array(1000);
  assert.ok(unpackGrid(packGrid(z), back)); assert.deepEqual(back, z);
});

test('content counts: 30 places in 6 regions, 30+ tasks, 8+ traveller types, 48 curios', () => {
  const g = fresh();
  assert.equal(PLACES.length, 30);
  assert.ok(g.tasks.length >= 30, `${g.tasks.length} tasks`);
  assert.ok(FOLK.length >= 8);
  assert.equal(g.curios.length, 48);
  assert.equal(new Set(g.tasks.map((t) => t.id)).size, g.tasks.length);
  assert.ok(journeyStats(g).places === 30);
});

test('every river surface only falls downstream, rapids too', async () => {
  const { makeGame } = await import('../game/src/play/game.js');
  for (const r of makeGame().terrain.rivers) for (let i = 1; i < r.surf.length; i++) assert.ok(r.surf[i] < r.surf[i - 1], `${r.id} rises at point ${i}`);
});

test('fields: every village has cropped strips, hedged all round, and meadows with sheep', async () => {
  const { cropGrid, fieldFurniture, fieldAt, FIELD_VILLAGES } = await import('../game/src/world/fields.js');
  const grid = cropGrid(), { runs, stacks, sheep } = fieldFurniture();
  assert.equal(grid.length, 16 * 20 * FIELD_VILLAGES.length);
  assert.ok(grid.some((v) => v === 60) && grid.some((v) => v === 120) && grid.some((v) => v === 180));
  assert.ok(runs.length > 100 && stacks.length > 0 && sheep.length > 0);
  for (const [x, z] of sheep) assert.ok(!fieldAt(x, z)?.crop, 'sheep graze meadow, never a crop');
  for (const { p } of FIELD_VILLAGES) assert.equal(fieldAt(p.x, p.z), null, 'no field in the village itself');
});

test('the game speaks at a cairn over walked roads, at a dry ford toward the task, and in a market village after dark', () => {
  const said = (g, s) => g.messages.some((m) => m.text.startsWith(s));
  // a road walked from Wendlow to the Kettle Stones brings travellers, and the fifth stone above it says so
  let g = fresh();
  const a = placeById('wendlow'), b = placeById('kettle');
  g.wear.trace(a.x, a.z, b.x, b.z, 1.5, 22.5, 255); g.S.visited.kettle = true; rebuildNetwork(g);
  for (let s = 0; s < 6 * 60; s++) advance(g, idle(), 1 / 60);
  Object.assign(g.player, { x: b.x + 5, z: b.z });
  for (let s = 0; s < 6 * 60 && !g.lookout; s++) advance(g, { ...idle(), hold: true }, 1 / 60);
  assert.ok(said(g, 'You walked these roads into being.'));
  // wading Cress Ford in fair weather toward the tracked cairn
  g = fresh();
  const f = { x: 1165, z: 1053 }, t = placeById('tarnby');
  Object.assign(g.player, { x: f.x, z: f.z + 8, heading: Math.atan2(t.x - f.x, t.z - f.z - 8) }); g.tracked = 'cairn:tarnby';
  advance(g, idle(), 1 / 60);
  assert.ok(said(g, 'Cress Ford runs shallow today: the short way north-east to Tarnby.'));
  // walking into Wendlow, a market village, at ten at night
  g = fresh();
  Object.assign(g.player, { x: a.x + 10, z: a.z }); g.S.markets.wendlow = true; g.sky.hour = 22; g.tracked = 'cairn:heronpost';
  advance(g, idle(), 1 / 60);
  assert.ok(said(g, "Wendlow trades by lamplight. Heron Post's cairn still waits to the north-east."));
  // a link task points to its far village, not the first one named in its id
  g = fresh();
  const n = placeById('tarnby');
  Object.assign(g.player, { x: f.x, z: f.z + 8, heading: Math.atan2(n.x - f.x, n.z - f.z - 8) }); g.tracked = 'link:reedmere:tarnby';
  advance(g, idle(), 1 / 60);
  assert.ok(said(g, 'Cress Ford runs shallow today: the short way north-east to Tarnby.'));
  // a load picked up in Wendlow points to its buyer, Chalkcombe, when you next come in after dark
  g = fresh();
  Object.assign(g.player, { x: a.x + 10, z: a.z }); g.S.markets.wendlow = true; g.tracked = 'carry:wendlow';
  advance(g, idle(), 1 / 60);
  assert.equal(g.player.carrying, 'wendlow');
  Object.assign(g.player, { x: a.x + 200, z: a.z }); advance(g, idle(), 1 / 60);
  Object.assign(g.player, { x: a.x + 10, z: a.z }); g.sky.hour = 22; advance(g, idle(), 1 / 60);
  assert.ok(said(g, 'Wendlow trades by lamplight. Chalkcombe still waits to the west.'), g.messages.map((m) => m.text).join(' | '));
  // a curio task (whose point lies 10 m from Wendlow) names no place
  g = fresh();
  Object.assign(g.player, { x: a.x + 200, z: a.z }); g.S.markets.wendlow = true; g.sky.hour = 22; g.tracked = 'curio:commons'; advance(g, idle(), 1 / 60);
  Object.assign(g.player, { x: a.x + 10, z: a.z }); advance(g, idle(), 1 / 60);
  assert.ok(said(g, 'Wendlow trades by lamplight.') && !g.messages.some((m) => /waits/.test(m.text)));
});

test('carts take a market village\'s road out to a landmark; messages wait their turn', () => {
  const g = fresh(), a = placeById('wendlow'), b = placeById('kettle');
  g.wear.trace(a.x, a.z, b.x, b.z, 1.5, 22.5, 255); g.S.visited.kettle = true; rebuildNetwork(g);
  const key = Object.keys(g.S.links).find((k) => k.includes('wendlow') && k.includes('kettle'));
  assert.ok(key, 'the walked road is a link');
  assert.equal(spawnOn(g.TR, g.S, key, { type: 'carter' }), null, 'no cart before the market');
  g.S.markets.wendlow = true;
  const tr = spawnOn(g.TR, g.S, key, { type: 'carter', fwd: g.S.links[key].a === 'wendlow' });
  assert.ok(tr && tr.goods !== 'news', 'a cart once Wendlow trades');
  // two lines said at once show one after the other
  g.messages = []; say(g, 'one'); say(g, 'two');
  assert.equal(g.messages[1].t - g.messages[0].t, 4);
});

test('the ground you wear into a road tells you so', () => {
  const g = fresh(), p = g.player, said = (s) => g.messages.some((m) => m.text === s);
  Object.assign(p, { x: 1300, z: 1300 });
  for (let s = 0; s < 90 * 60 && !said('Your path is now a road.'); s++) advance(g, { ...idle(), fwd: 1, camYaw: s % 240 < 120 ? 0 : Math.PI }, 1 / 60);
  assert.ok(said('Your trail is now a path.') && said('Your path is now a road.'), g.messages.map((m) => m.text).join(' | '));
});

test('an old save standing in what is now deep water is moved to dry ground it can leave; a good spot stays put', () => {
  const g = fresh(), p = g.player;
  Object.assign(p, { x: 1058, z: 1600 }); Object.assign(p.pony, { x: 1060, z: 1602 });
  const back = makeGame();
  assert.ok(restore(back, serialize(g), () => rebuildNetwork(back)));
  const bp = back.player;
  assert.ok(back.terrain.waterDepthAt(bp.x, bp.z) <= WADE_DEPTH && back.terrain.waterDepthAt(bp.pony.x, bp.pony.z) <= WADE_DEPTH);
  const x0 = bp.x, z0 = bp.z;
  for (let s = 0; s < 120; s++) advance(back, { ...idle(), fwd: 1, camYaw: Math.atan2(bp.x - 1058, bp.z - 1600) + Math.PI }, 1 / 60);
  assert.ok(Math.hypot(bp.x - x0, bp.z - z0) > 1, 'the walker can step away');
  const ok = makeGame(); Object.assign(ok.player, { x: 1000, z: 1560 }); Object.assign(ok.player.pony, { x: 1003, z: 1561 });
  const again = makeGame(); assert.ok(restore(again, serialize(ok), () => rebuildNetwork(again)));
  assert.deepEqual([again.player.x, again.player.z, again.player.pony.x, again.player.pony.z], [1000, 1560, 1003, 1561]);
});

test('no road in any shot runs through deep water: over a built bridge it runs on the deck', async () => {
  const { setupShot } = await import('../game/src/shots.js');
  for (const name of ['cover', 'ford', 'bridge', 'map']) {
    const g = makeGame(); setupShot(g, name);
    for (const [key, L] of Object.entries(g.S.links)) for (let i = 1; i < L.path.length; i++) {
      const [ax, az] = L.path[i - 1], [bx, bz] = L.path[i], n = Math.ceil(Math.hypot(bx - ax, bz - az));
      for (let k = 0; k <= n; k++) {
        const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n;
        assert.ok(g.bridgeAt(x, z) || g.terrain.waterDepthAt(x, z) <= WADE_DEPTH, `${name}: ${key} wades deep water at ${x.toFixed(0)},${z.toFixed(0)}`);
      }
    }
  }
});
