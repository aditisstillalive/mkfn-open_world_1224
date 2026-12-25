// The HUD: compass, minimap, task card, walker panel, journey strip, toasts, rain.
import { PLACES } from '../data/places.js';
import { MAP_RES, paintBase, compositeMap, drawMapMarks } from './mapPainter.js';
import { journeyStats, currentTask } from '../play/game.js';
import { clockText, weatherName } from '../play/weather.js';
import { CAIRN_STONES } from '../world/settlements.js';

const INK = '#2b1d10', RED = '#b8321c';

export function makeHud(canvas, g) {
  const H = { canvas, ctx: canvas.getContext('2d'), map: document.createElement('canvas'), mapClock: 0 };
  H.map.width = H.map.height = MAP_RES;
  H.base = paintBase(g.terrain);
  H.img = new ImageData(MAP_RES, MAP_RES);
  // re-ink the map, or only the square [x0, y0, x1, y1) of it (map pixels)
  H.refreshMap = (x0 = 0, y0 = 0, x1 = MAP_RES, y1 = MAP_RES) => {
    [x0, y0] = [x0, y0].map((v) => Math.max(0, v | 0)); [x1, y1] = [x1, y1].map((v) => Math.min(MAP_RES, v | 0));
    compositeMap(H.base, g.wear, g.fog, H.img.data, x0, y0, x1, y1); H.map.getContext('2d').putImageData(H.img, 0, 0, x0, y0, x1 - x0, y1 - y0);
  };
  H.refreshMap();
  return H;
}

/** Match the HUD canvas to the window. */
export function fitCanvas(H, w, h) { if (H.canvas.width !== w || H.canvas.height !== h) { H.canvas.width = w; H.canvas.height = h; } }

/** 'bold 12' or 14 → a Georgia font a size up, never lighter than semibold, for legibility over the land. */
export const font = (f) => { const [, st, n] = String(f).match(/^(\D*?)\s*(\d+)$/); return `${st.includes('italic') ? 'italic ' : ''}${st.includes('bold') ? 'bold' : 600} ${+n + 1}px Georgia, serif`; };

/** Georgia text in font `f` ('bold 12'), cut to `max` px with an ellipsis. */
export function text(ctx, s, x, y, f, fill, align = 'left', max = 0) {
  ctx.font = font(f); ctx.fillStyle = fill; ctx.textAlign = align;
  if (max && ctx.measureText(s).width > max) { while (s.length > 4 && ctx.measureText(s + '…').width > max) s = s.slice(0, -1); s += '…'; }
  ctx.fillText(s, x, y);
}

const compassWord = (dx, dz) => ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'][((Math.round(Math.atan2(dx, dz) / (Math.PI / 4)) % 8) + 8) % 8];

function panel(ctx, x, y, w, h, r = 8) {
  ctx.fillStyle = 'rgba(244,234,208,0.9)'; ctx.strokeStyle = 'rgba(60,40,20,0.55)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}

export function drawHud(H, g, cam, w, h, opts = {}) {
  const ctx = H.ctx;
  fitCanvas(H, w, h);
  ctx.clearRect(0, 0, w, h);
  H.mapClock -= opts.dt || 0.016;
  // once a second, re-ink only what the minimap shows (200 m round the walker)
  if (H.mapClock <= 0) { const c = g.player.x * MAP_RES / 2048, d = g.player.z * MAP_RES / 2048; H.refreshMap(c - 56, d - 56, c + 56, d + 56); H.mapClock = 1; }
  // the journey's tally scans the mist grid, so it is re-read twice a second, not every frame
  if (!(H.tallyClock > 0)) { H.tally = journeyStats(g); H.tallyClock = 0.5; } H.tallyClock -= opts.dt || 0.016;
  const p = g.player, task = currentTask(g.tasks, g), st = H.tally;
  const u = Math.max(0.7, Math.min(1.15, h / 860));
  ctx.save(); ctx.scale(u, u); const W = w / u, Hh = h / u;
  if (g.light.rain > 0.05) rain(ctx, W, Hh, g.light.rain, g.time);
  compass(ctx, g, cam, task, W);
  if (task) {
    const dx = task.x - p.x, dz = task.z - p.z, dist = Math.hypot(dx, dz), id = task.id.split(':')[1];
    // the title has the panel's whole width; a cairn's stones sit on a line of their own below it
    const stones = task.kind === 'cairn' && g.S.visited[id];
    panel(ctx, 14, 12, 340, stones ? 74 : 56);
    text(ctx, `TASK · ${task.kind.toUpperCase()}`, 26, 31, 'bold 12', RED);
    text(ctx, task.text, 26, 54, 16, INK, 'left', 316);
    text(ctx, dist < 40 ? 'here' : `${Math.round(dist)} m ${compassWord(dx, dz)}`, 342, 31, 12, 'rgba(43,29,16,0.75)', 'right');
    // the distance also hangs in the world, just over the gold marker
    const m = cam.markerAt, v = cam.vp, cw = m && v[3] * m[0] + v[7] * m[1] + v[11] * m[2] + v[15];
    if (cw > 0) {
      const sx = ((v[0] * m[0] + v[4] * m[1] + v[8] * m[2] + v[12]) / cw * 0.5 + 0.5) * W, sy = (0.5 - (v[1] * m[0] + v[5] * m[1] + v[9] * m[2] + v[13]) / cw * 0.5) * Hh - 14;
      const label = `${Math.round(dist)} m`; ctx.font = font('bold 13'); const lw = ctx.measureText(label).width + 14;
      // shown only whole on screen and clear of every HUD piece (4 px apart): task card, compass, message line, minimap and its tag, walker panel, journey strip
      const bx = sx - lw / 2, by = sy - 16, bw = lw, bh = 21, gap = 4, mR = 72, mcx = W - mR - 16, mcy = mR + 14;
      const hits = (x, y, w, h) => bx < x + w + gap && bx + bw > x - gap && by < y + h + gap && by + bh > y - gap;
      const inMap = Math.hypot(Math.max(bx, Math.min(mcx, bx + bw)) - mcx, Math.max(by, Math.min(mcy, by + bh)) - mcy) < mR + gap;
      const onScreen = bx >= gap && by >= gap && bx + bw <= W - gap && by + bh <= Hh - gap;
      if (onScreen && !inMap && ![[14, 12, 340, stones ? 74 : 56], [W / 2 - 200, 9, 400, 30], [0, 62, W, 24], [mcx - 30, mcy + mR + 2, 60, 17], [14, Hh - 80, 220, 66], [0, Hh - 32, W, 20]].some((r) => hits(...r))) {
        panel(ctx, bx, by, bw, bh, 10); text(ctx, label, sx, sy, 'bold 13', INK, 'center');
      }
    }
    if (stones) {
      const n = g.S.cairns[id] || 0;
      for (let i = 0; i < CAIRN_STONES; i++) { ctx.fillStyle = i < n ? INK : 'rgba(43,29,16,0.2)'; ctx.beginPath(); ctx.arc(31 + i * 15, 70, 5, 0, 7); ctx.fill(); }
    }
  }
  // minimap
  const R = 72, mx = W - R - 16, my = R + 14, scale = 0.36;
  ctx.save(); ctx.beginPath(); ctx.arc(mx, my, R, 0, 7); ctx.clip();
  const ox = mx - p.x * scale, oy = my - p.z * scale;
  ctx.drawImage(H.map, ox, oy, 2048 * scale, 2048 * scale);
  drawMapMarks(ctx, g, ox, oy, scale, { task });
  ctx.restore();
  ctx.strokeStyle = 'rgba(60,40,20,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(mx, my, R, 0, 7); ctx.stroke();
  text(ctx, 'N', mx, my - R + 13, 'bold 12', INK, 'center');
  panel(ctx, mx - 30, my + R + 2, 60, 17, 8); text(ctx, 'M · map', mx, my + R + 15, 'bold 10', INK, 'center');
  // walker panel
  panel(ctx, 14, Hh - 80, 220, 66);
  text(ctx, p.mounted ? 'RIDING BURR' : 'ON FOOT', 25, Hh - 62, 'bold 11', INK);
  text(ctx, `${p.ground} · ${(p.speed * 3.6).toFixed(0)} km/h`, 222, Hh - 62, 11, 'rgba(43,29,16,0.8)', 'right');
  ctx.fillStyle = 'rgba(43,29,16,0.18)'; ctx.fillRect(25, Hh - 54, 198, 6);
  ctx.fillStyle = p.stamina < 0.25 ? RED : '#5d7a3a'; ctx.fillRect(25, Hh - 54, 198 * p.stamina, 6);
  text(ctx, 'stamina', 183, Hh - 54 + 6 + 9, 9, 'rgba(43,29,16,0.55)');
  text(ctx, `${clockText(g.sky.hour)} · ${weatherName(g.sky)}`, 25, Hh - 32, 11, INK);
  text(ctx, p.carrying ? 'carrying goods' : p.mounted ? 'F · climb down' : Math.hypot(p.pony.x - p.x, p.pony.z - p.z) < 4.5 ? 'F · ride Burr' : 'F · whistle for Burr', 25, Hh - 19, 11, INK);
  // journey strip: 4 s after a change, then fades
  const items = [['roads', `${st.roadKm.toFixed(1)} km`], ['cairns', `${st.cairns}/${st.places}`], ['places', `${st.reached}/${st.places}`], ['links', st.links],
    ['travellers', st.travellers], ['curios', `${st.found}/${st.curios}`], ['tasks', `${st.tasksDone}/${st.tasks}`]];
  const sk = items.slice(1).join(); if (H.sk !== sk) { if (H.sk) H.st = g.time; H.sk = sk; }
  ctx.globalAlpha = Math.max(0, Math.min(1, 5 - g.time + (H.st ?? -9)));
  ctx.font = font(11);
  const sw = items.reduce((a, [k, v]) => a + ctx.measureText(`${k} ${v}`).width + 18, 0);
  let x = (W - sw) / 2;
  panel(ctx, x - 8, Hh - 32, sw + 4, 20, 10);
  for (const [k, v] of items) {
    text(ctx, k, x, Hh - 18, 11, 'rgba(43,29,16,0.6)'); x += ctx.measureText(k + ' ').width;
    text(ctx, String(v), x, Hh - 18, 'bold 11', INK); x += ctx.measureText(String(v)).width + 18;
  }
  ctx.globalAlpha = 1;
  // toasts
  // one message at a time: the latest one whose turn has come (say() queues them)
  const m = g.messages.filter((q) => q.t <= g.time && g.time - q.t < 6).pop();
  if (m) {
    ctx.globalAlpha = Math.min(1, (6 - (g.time - m.t)) / 1.2); ctx.font = font('italic 14');
    const tw = ctx.measureText(m.text).width;
    panel(ctx, (W - tw) / 2 - 12, 62, tw + 24, 24, 12);
    text(ctx, m.text, (W - tw) / 2, 79, 'italic 14', INK); ctx.globalAlpha = 1;
  }
  if (p.blockedFor > 0.3) text(ctx, p.blockedWhy === 'deep water' ? 'Too deep to wade — find a ford, or bring a road here for a bridge' : `The way is blocked: ${p.blockedWhy}`, W / 2, Hh * 0.62, 'italic 14', '#fff4dc', 'center');
  ctx.restore();
}

/** Compass ribbon: headings, the task in red, seen landmarks within 900 m. */
function compass(ctx, g, cam, task, W) {
  const cw = 400, cx = W / 2, y = 20, fov = 1.9;
  const look = Math.atan2(cam.look[0] - cam.eye[0], cam.look[2] - cam.eye[2]);
  panel(ctx, cx - cw / 2, y - 11, cw, 30, 6);
  const toX = (b) => { let d = b - look; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return Math.abs(d) > fov / 2 ? null : cx - (d / (fov / 2)) * (cw / 2 - 12); };
  const used = [];
  [['S', 0], ['E', Math.PI / 2], ['N', Math.PI], ['W', -Math.PI / 2]].forEach(([t, b]) => { const x = toX(b); if (x !== null) { text(ctx, t, x, y + 2, 'bold 12', t === 'N' ? RED : INK, 'center'); used.push([x - 7, x + 7, 0]); } });
  const p = g.player, tid = task && task.id.split(':')[1];
  ctx.font = font(10); ctx.textAlign = 'center';
  // task first, then unvisited, then nearer; overlapping labels drop
  const near = PLACES.map((pl) => ({ pl, d: Math.hypot(pl.x - p.x, pl.z - p.z) }))
    .filter(({ pl, d }) => d <= 900 && d >= 30 && !(g.fog.at(pl.x, pl.z) < 0.3 && d > 420))
    .sort((a, b) => (b.pl.id === tid) - (a.pl.id === tid) || !!g.S.visited[a.pl.id] - !!g.S.visited[b.pl.id] || a.d - b.d);
  for (const { pl } of near) {
    const x = toX(Math.atan2(pl.x - p.x, pl.z - p.z)); if (x === null) continue;
    const name = pl.name.replace(/^The /, ''), hw = ctx.measureText(name).width / 2 + 4;
    ctx.fillStyle = pl.id === tid ? RED : g.S.visited[pl.id] ? 'rgba(43,29,16,0.55)' : INK;
    if (!used.some(([a, b, row]) => row === 0 && x > a - 2 && x < b + 2)) ctx.fillRect(x - 1, y - 9, 2, 5);
    if (used.some(([a, b, row]) => row === 1 && x - hw < b && a < x + hw) || x - hw < cx - cw / 2 || x + hw > cx + cw / 2) continue;
    used.push([x - hw, x + hw, 1]); ctx.fillText(name, x, y + 14);
  }
  const x = task && toX(Math.atan2(task.x - p.x, task.z - p.z));
  if (x != null) { ctx.fillStyle = RED; ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x + 5, y - 1); ctx.lineTo(x - 5, y - 1); ctx.fill(); }
}

function rain(ctx, W, H, k, t) {
  ctx.strokeStyle = `rgba(210,220,235,${0.25 * k})`; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 260 * k; i++) {
    const x = ((i * 97.3 + t * 160) % (W + 100)) - 50, y = ((i * 57.1 + t * 900 + i * i) % (H + 60)) - 30;
    ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 18);
  }
  ctx.stroke();
}
