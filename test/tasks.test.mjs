// Every link, market, bridge and carry task can be completed; the network is cheap to re-read; damaged saves
// change nothing; key presses never leak across screens. Run with `node --test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, rebuildNetwork, stepGame } from '../game/src/play/game.js';
import { PLACES, BRIDGE_SITES, placeById } from '../game/src/data/places.js';
import { updateTasks, updateCarrying } from '../game/src/play/tasks.js';
import { serialize, restore } from '../game/src/play/save.js';

const base = makeGame();
const fresh = () => makeGame(base.terrain);
const walk = (g, ...ids) => {
  for (let i = 1; i < ids.length; i++) { const a = placeById(ids[i - 1]), b = placeById(ids[i]); g.wear.trace(a.x, a.z, b.x, b.z, 1.5, 45, 255); }
  for (const id of ids) g.S.visited[id] = true;
};
const done = (g, id) => { updateTasks(g.tasks, g); return !!g.taskDone[id]; };

test('the cover case: Reedmere to Wendlow through the Kettle Stones and Heron Post completes', () => {
  const g = fresh();
  walk(g, 'wendlow', 'kettle', 'heronpost', 'reedmere');
  rebuildNetwork(g, true);
  assert.ok(done(g, 'link:reedmere:wendlow'));
});

test('every link task completes once its villages are joined by paths', () => {
  for (const t of base.tasks.filter((k) => k.kind === 'link')) {
    const g = fresh(), [, a, b] = t.id.split(':');
    walk(g, a, b); rebuildNetwork(g, true);
    assert.ok(done(g, t.id), t.id);
  }
});

test('every village can earn a market from two direct roads', () => {
  for (const v of PLACES.filter((p) => p.kind === 'village')) {
    const g = fresh();
    const others = PLACES.filter((p) => p.id !== v.id).sort((p, q) => Math.hypot(p.x - v.x, p.z - v.z) - Math.hypot(q.x - v.x, q.z - v.z));
    const first = others[0], ang = (p) => Math.atan2(p.x - v.x, p.z - v.z);
    const second = others.find((p) => Math.abs(Math.atan2(Math.sin(ang(p) - ang(first)), Math.cos(ang(p) - ang(first)))) > 1.2);
    walk(g, first.id, v.id, second.id); rebuildNetwork(g, true);
    assert.ok(done(g, `market:${v.id}`), v.id);
  }
});

test('every bridge task completes when a road from its village meets the water', () => {
  for (const s of BRIDGE_SITES) {
    const g = fresh(), v = placeById(s.from[0]);
    g.wear.trace(v.x, v.z, s.x, s.z, 1.5, 45, 255); g.S.visited[v.id] = true;
    rebuildNetwork(g, true);
    assert.ok(done(g, `bridge:${s.id}`), s.id);
  }
});

test('every carry task completes by fetching from one village and delivering to the other', () => {
  for (const t of base.tasks.filter((k) => k.kind === 'carry')) {
    const g = fresh(), from = placeById(t.from), to = placeById(t.to);
    Object.assign(g.player, { x: from.x, z: from.z }); updateCarrying(g.tasks, g);
    assert.equal(g.player.carrying, t.from, t.id);
    Object.assign(g.player, { x: to.x, z: to.z }); updateCarrying(g.tasks, g);
    assert.ok(done(g, t.id), t.id);
  }
});

test('late in the game, re-reading the network costs under 4 ms, and nothing when the ground has not changed', () => {
  const g = fresh();
  const ids = PLACES.map((p) => p.id);
  walk(g, ...ids);
  rebuildNetwork(g, true);
  const runs = [];
  for (let i = 0; i < 12; i++) { const t = performance.now(); rebuildNetwork(g, true); runs.push(performance.now() - t); }
  runs.sort((a, b) => a - b);
  // the fastest of twelve runs: the code's own cost, steady even when the machine is busy
  assert.ok(runs[0] < 4, `fastest ${runs[0].toFixed(2)} ms, median ${runs[6].toFixed(2)} ms`);
  const t = performance.now(); assert.equal(rebuildNetwork(g), false); assert.ok(performance.now() - t < 3); // no work at all, but a busy machine can stall a few ms
  assert.ok(Object.keys(g.S.links).length >= 20);
});

test('a damaged save changes nothing', () => {
  const g = fresh();
  g.wear.trace(1000, 1700, 1100, 1600, 2, 300, 255); g.player.x = 1234;
  const good = JSON.parse(serialize(g));
  const bad = [
    'not json', 'null', '{}', JSON.stringify({ ...good, wear: good.wear.slice(0, good.wear.length >> 1) }),
    JSON.stringify({ ...good, wear: null }), JSON.stringify({ ...good, fog: good.fog + ',5*zz' }),
    JSON.stringify({ ...good, p: { ...good.p, x: 'east' } }), JSON.stringify({ ...good, S: null }),
    // inner values: a cairn of 99 stones, an unknown place, a bridge past built, a position off the map, an unknown weather
    JSON.stringify({ ...good, S: { ...good.S, cairns: { kettle: 99 } } }), JSON.stringify({ ...good, S: { ...good.S, visited: { atlantis: true } } }),
    JSON.stringify({ ...good, S: { ...good.S, bridges: { wendbridge: 7 } } }), JSON.stringify({ ...good, p: { ...good.p, x: -5000 } }),
    JSON.stringify({ ...good, sky: { ...good.sky, weather: 'hail' } }), JSON.stringify({ ...good, taskDone: { 'cairn:kettle': 'yes' } }),
  ];
  for (const text of bad) {
    const h = fresh(), before = serialize(h);
    assert.equal(restore(h, text, () => rebuildNetwork(h, true)), false, text.slice(0, 40));
    assert.equal(serialize(h), before);
  }
  const h = fresh();
  assert.ok(restore(h, JSON.stringify(good), () => rebuildNetwork(h, true)));
  assert.equal(h.player.x, 1234);
  assert.ok(h.wear.lengthOfRoad() > 0);
});

test('the ending is saved', () => {
  const g = fresh(); g.ended = true;
  const h = fresh(); assert.ok(restore(h, serialize(g), () => rebuildNetwork(h, true))); assert.equal(h.ended, true);
});

test('a key pressed on the title or map screen does not fire when play resumes', async () => {
  const handlers = {};
  globalThis.addEventListener = (k, f) => { (handlers[k] ||= []).push(f); };
  globalThis.document = { pointerLockElement: null };
  const { makeInput } = await import('../game/src/play/input.js');
  const input = makeInput({ addEventListener() {} });
  handlers.keydown.forEach((f) => f({ code: 'KeyF', preventDefault() {} }));
  assert.ok(input.pressed.mount);
  input.clear();
  const g = fresh(); g.player.pony.x = g.player.x + 1; g.player.pony.z = g.player.z;
  input.poll(); stepGame(g, input, 1 / 120);
  assert.equal(g.player.mounted, false);
});
