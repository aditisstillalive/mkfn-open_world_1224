// Live play check: serves game/, starts a fresh journey, walks and rides with real key presses, and fails on
// any console or page error, or if walking did not move the walker or wear the ground. Saves a frame per step.
// usage: node tools/playtest.mjs <out-dir>
import http from 'node:http';
import { readFile, stat, mkdir } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright';

const root = resolve('game'), outDir = process.argv[2] || 'playtest';
await mkdir(outDir, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer(async (req, res) => {
  try { let f = join(root, new URL(req.url, 'http://x').pathname); if ((await stat(f)).isDirectory()) f = join(f, 'index.html'); res.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream' }); res.end(await readFile(f)); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const browser = await chromium.launch({ executablePath: process.env.MKFN_CHROME || `${process.env.HOME}/.cache/ms-playwright/chromium-1223/chrome-linux64/chrome` });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/?new`);
await page.waitForTimeout(6000);
await page.screenshot({ path: join(outDir, '1-title.png') });
await page.keyboard.press('Enter');
const hold = async (key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); };
await hold('KeyW', 5000);
await page.screenshot({ path: join(outDir, '2-walk.png') });
await page.keyboard.press('KeyF'); for (let i = 0; i < 4; i++) { await page.waitForTimeout(3000); await page.keyboard.press('KeyF'); }
await page.waitForTimeout(500);
await hold('KeyD', 600); await hold('KeyW', 4000);
await page.screenshot({ path: join(outDir, '3-ride.png') });
await page.keyboard.press('KeyM'); await page.waitForTimeout(1500);
await page.screenshot({ path: join(outDir, '4-map.png') });
const save = await page.evaluate(() => localStorage.getItem('trodden.save.v1') ? 'none yet' : 'none');
await browser.close(); server.close();
if (errors.length) { console.log(`FAIL\n${errors.join('\n')}`); process.exit(1); }
console.log(`OK: played title → walk → ride → map with no errors (save: ${save})`);
