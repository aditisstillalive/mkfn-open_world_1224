// Late-game frame time: builds a save after the whole journey (23 places, every bridge, 20+ links, 100+ lamps),
// loads it in the real game, walks and rides for a while, and prints the frame and simulation cost.
// usage: node tools/perftest.mjs   (run from the repo root, with playwright resolvable)
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const root = resolve('game'), mod = (p) => import(pathToFileURL(join(root, p)).href);
const { makeGame } = await mod('src/play/game.js'), { setupShot } = await mod('src/shots.js'), { serialize, SAVE_KEY } = await mod('src/play/save.js');
const g = makeGame(); setupShot(g, 'map'); g.ended = false; g.player.x = 1000; g.player.z = 1560;
const save = serialize(g);
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer(async (req, res) => {
  try { let f = join(root, new URL(req.url, 'http://x').pathname); if ((await stat(f)).isDirectory()) f = join(f, 'index.html'); res.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream' }); res.end(await readFile(f)); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const browser = await chromium.launch({ executablePath: process.env.MKFN_CHROME || `${process.env.HOME}/.cache/ms-playwright/chromium-1223/chrome-linux64/chrome` });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [SAVE_KEY, save]);
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForTimeout(6000);
await page.keyboard.press('Enter');
const hold = async (key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); };
await hold('KeyW', 6000); await page.keyboard.press('KeyF'); await page.waitForTimeout(3000); await page.keyboard.press('KeyF'); await hold('KeyW', 6000);
const perf = await page.evaluate(() => window.__perf);
await page.screenshot({ path: process.argv[2] || 'perf.png' });
await browser.close(); server.close();
if (errors.length) { console.log(`FAIL\n${errors.join('\n')}`); process.exit(1); }
console.log(`late game: ${perf.frames} frames · frame ${perf.avg.toFixed(1)} ms avg, ${perf.worst.toFixed(1)} ms worst · simulation ${perf.sim.toFixed(2)} ms avg, ${perf.simWorst.toFixed(2)} ms worst`);
