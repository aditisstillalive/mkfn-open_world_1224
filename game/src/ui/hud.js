// The small HUD: compass ribbon with landmarks and the task, round minimap, task card, stamina and Burr,
// ground and weather, a journey counter strip, toasts, and rain streaks. Drawn on a 2D canvas over the 3D view.
import { PLACES } from '../data/places.js';
import { MAP_RES, paintBase, compositeMap, drawMapMarks } from './mapPainter.js';
import { journeyStats, currentTask } from '../play/game.js';
import { clockText, weatherName } from '../play/weather.js';
import { CAIRN_STONES } from '../world/settlements.js';

const INK = '#2b1d10', PAPER = 'rgba(244,234,208,0.9)', RED = '#b8321c';

export function makeHud(canvas, g) {
  const H = { canvas, ctx: canvas.getContext('2d'), map: document.createElement('canvas'), mapClock: 0 };
  H.map.width = H.map.height = MAP_RES;
  H.base = paintBase(g.terrain);
  H.img = new ImageData(MAP_RES, MAP_RES);
  H.refreshMap = () => { compositeMap(H.base, g.wear, g.fog, H.img.data); H.map.getContext('2d').putImageData(H.img, 0, 0); };
  H.refreshMap();
  return H;
}

const bearing = (dx, dz) => Math.atan2(dx, dz);
const compassWord = (dx, dz) => ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'][((Math.round(Math.atan2(dx, dz) / (Math.PI / 4)) % 8) + 8) % 8];

function panel(ctx, x, y, w, h, r = 8) {
  ctx.fillStyle = PAPER; ctx.strokeStyle = 'rgba(60,40,20,0.55)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}

export function drawHud(H, g, cam, w, h, opts = {}) {
  const ctx = H.ctx;
  if (H.canvas.width !== w || H.canvas.height !== h) { H.canvas.width = w; H.canvas.height = h; }
  ctx.clearRect(0, 0, w, h);
  H.mapClock -= opts.dt || 0.016;
  if (H.mapClock <= 0) { H.refreshMap(); H.mapClock = 1; }
  const p = g.player, task = currentTask(g.tasks, g), st = journeyStats(g);
  const u = Math.max(0.75, Math.min(1.25, h / 800));
  ctx.save(); ctx.scale(u, u); const W = w / u, Hh = h / u;
  if (g.light.rain > 0.05) rain(ctx, W, Hh, g.light.rain, g.time);
  compass(ctx, g, cam, task, W);
  // task card
  if (task) {
    const dx = task.x - p.x, dz = task.z - p.z, dist = Math.hypot(dx, dz);
    panel(ctx, 16, 14, 330, 54);
    ctx.fillStyle = RED; ctx.font = 'bold 11px Georgia, serif'; ctx.fillText(`TASK · ${task.kind.toUpperCase()}`, 28, 32);
    ctx.fillStyle = INK; ctx.font = '15px Georgia, serif'; ctx.fillText(fit(ctx, task.text, 300), 28, 52);
    ctx.font = '11px Georgia, serif'; ctx.fillStyle = 'rgba(43,29,16,0.75)'; ctx.textAlign = 'right';
    ctx.fillText(dist < 40 ? 'here' : `${Math.round(dist)} m ${compassWord(dx, dz)}`, 336, 32); ctx.textAlign = 'left';
    if (task.kind === 'cairn' && g.S.visited[task.id.split(':')[1]]) {
      const n = g.S.cairns[task.id.split(':')[1]] || 0;
      for (let i = 0; i < CAIRN_STONES; i++) { ctx.fillStyle = i < n ? INK : 'rgba(43,29,16,0.2)'; ctx.beginPath(); ctx.arc(250 + i * 16, 50, 5, 0, 7); ctx.fill(); }
    }
  }
  // minimap
  const R = 92, mx = W - R - 18, my = R + 16, scale = 0.42;
  ctx.save(); ctx.beginPath(); ctx.arc(mx, my, R, 0, 7); ctx.clip();
  const ox = mx - p.x * scale, oy = my - p.z * scale;
  ctx.drawImage(H.map, ox, oy, 2048 * scale, 2048 * scale);
  drawMapMarks(ctx, g, ox, oy, scale, { task });
  ctx.restore();
  ctx.strokeStyle = 'rgba(60,40,20,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(mx, my, R, 0, 7); ctx.stroke();
  ctx.fillStyle = INK; ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText('N', mx, my - R + 13);
  ctx.font = '10px Georgia, serif'; ctx.fillText('M · map', mx, my + R + 13); ctx.textAlign = 'left';
  // walker panel
  panel(ctx, 16, Hh - 92, 250, 76);
  ctx.fillStyle = INK; ctx.font = 'bold 12px Georgia, serif';
  ctx.fillText(p.mounted ? 'RIDING BURR' : 'ON FOOT', 28, Hh - 72);
  ctx.font = '12px Georgia, serif'; ctx.fillStyle = 'rgba(43,29,16,0.8)';
  ctx.fillText(`${p.ground} · ${(p.speed * 3.6).toFixed(0)} km/h`, 120, Hh - 72);
  bar(ctx, 28, Hh - 62, 226, 8, p.stamina, p.stamina < 0.25 ? RED : '#5d7a3a', 'stamina');
  ctx.fillStyle = INK; ctx.font = '12px Georgia, serif';
  ctx.fillText(`${clockText(g.sky.hour)} · ${weatherName(g.sky)}`, 28, Hh - 34);
  ctx.fillText(p.carrying ? `carrying goods` : p.mounted ? 'F · climb down' : Math.hypot(p.pony.x - p.x, p.pony.z - p.z) < 4.5 ? 'F · ride Burr' : 'F · whistle for Burr', 28, Hh - 20);
  // journey strip
  const items = [['roads', `${st.roadKm.toFixed(1)} km`], ['cairns', `${st.cairns}/${st.places}`], ['places', `${st.reached}/${st.places}`], ['links', st.links],
    ['travellers', st.travellers], ['curios', `${st.found}/${st.curios}`], ['tasks', `${st.tasksDone}/${st.tasks}`]];
  ctx.font = '12px Georgia, serif';
  const sw = items.reduce((a, [k, v]) => a + ctx.measureText(`${k} ${v}`).width + 22, 0);
  const sx = (W - sw) / 2;
  panel(ctx, sx - 8, Hh - 34, sw + 4, 22, 11);
  let x = sx;
  for (const [k, v] of items) { ctx.fillStyle = 'rgba(43,29,16,0.6)'; ctx.fillText(k, x, Hh - 19); x += ctx.measureText(k + ' ').width; ctx.fillStyle = INK; ctx.font = 'bold 12px Georgia, serif'; ctx.fillText(String(v), x, Hh - 19); x += ctx.measureText(String(v)).width + 22; ctx.font = '12px Georgia, serif'; }
  // toasts
  const recent = g.messages.filter((m) => g.time - m.t < 7);
  recent.slice(-2).forEach((m, i, arr) => {
    const a = Math.min(1, (7 - (g.time - m.t)) / 1.5);
    ctx.globalAlpha = a; ctx.font = 'italic 16px Georgia, serif';
    const tw = ctx.measureText(m.text).width;
    panel(ctx, (W - tw) / 2 - 14, 92 + i * 34 - (arr.length - 1) * 0, tw + 28, 28, 14);
    ctx.fillStyle = INK; ctx.fillText(m.text, (W - tw) / 2, 111 + i * 34); ctx.globalAlpha = 1;
  });
  if (p.blockedFor > 0.3) { ctx.font = 'italic 14px Georgia, serif'; ctx.fillStyle = '#fff4dc'; ctx.textAlign = 'center'; ctx.fillText(p.blockedWhy === 'deep water' ? 'Too deep to wade — find a ford, or bring a road here for a bridge' : `The way is blocked: ${p.blockedWhy}`, W / 2, Hh * 0.62); ctx.textAlign = 'left'; }
  ctx.restore();
}

function bar(ctx, x, y, w, h, v, col, label) {
  ctx.fillStyle = 'rgba(43,29,16,0.18)'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = col; ctx.fillRect(x, y, w * v, h);
  ctx.fillStyle = 'rgba(43,29,16,0.55)'; ctx.font = '9px Georgia, serif'; ctx.fillText(label, x + w - 40, y + h + 9);
}

function fit(ctx, text, max) { if (ctx.measureText(text).width <= max) return text; while (text.length > 4 && ctx.measureText(text + '…').width > max) text = text.slice(0, -1); return text + '…'; }

/** The compass ribbon: headings, the task's bearing in red, and every seen landmark within 900 m. */
function compass(ctx, g, cam, task, W) {
  const cw = 440, cx = W / 2, y = 22, fov = 1.9;
  const look = Math.atan2(cam.look[0] - cam.eye[0], cam.look[2] - cam.eye[2]);
  panel(ctx, cx - cw / 2, y - 12, cw, 34, 6);
  const toX = (b) => { let d = b - look; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return Math.abs(d) > fov / 2 ? null : cx - (d / (fov / 2)) * (cw / 2 - 12); };
  ctx.textAlign = 'center'; ctx.font = 'bold 12px Georgia, serif';
  [['S', 0], ['E', Math.PI / 2], ['N', Math.PI], ['W', -Math.PI / 2]].forEach(([t, b]) => { const x = toX(b); if (x !== null) { ctx.fillStyle = t === 'N' ? RED : INK; ctx.fillText(t, x, y + 2); } });
  const p = g.player;
  ctx.font = '10px Georgia, serif';
  for (const pl of PLACES) {
    const d = Math.hypot(pl.x - p.x, pl.z - p.z);
    if (d > 900 || d < 30 || (g.fog.at(pl.x, pl.z) < 0.3 && d > 420)) continue;
    const x = toX(bearing(pl.x - p.x, pl.z - p.z)); if (x === null) continue;
    ctx.fillStyle = g.S.visited[pl.id] ? 'rgba(43,29,16,0.55)' : INK;
    ctx.fillRect(x - 1, y - 8, 2, 6); ctx.fillText(pl.name.replace(/^The /, ''), x, y + 16);
  }
  if (task) { const x = toX(bearing(task.x - p.x, task.z - p.z)); if (x !== null) { ctx.fillStyle = RED; ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x + 6, y - 1); ctx.lineTo(x - 6, y - 1); ctx.fill(); } }
  ctx.textAlign = 'left';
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
