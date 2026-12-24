// The full map (M) and the ending: your trodden roads inked on the parchment over the whole upland, with the
// journey's tally. Also the title card shown before the first step.
import { drawMapMarks } from './mapPainter.js';
import { journeyStats, currentTask } from '../play/game.js';
import { REGIONS, PLACES } from '../data/places.js';

const INK = '#2b1d10';

export function drawMapView(H, g, w, h, ending = false) {
  const ctx = H.ctx;
  if (H.canvas.width !== w || H.canvas.height !== h) { H.canvas.width = w; H.canvas.height = h; }
  H.refreshMap();
  ctx.fillStyle = '#1e160e'; ctx.fillRect(0, 0, w, h);
  const size = Math.min(h - 40, w * 0.62), ox = 24, oy = (h - size) / 2, scale = size / 2048;
  ctx.fillStyle = '#e9dcbc'; ctx.fillRect(ox - 10, oy - 10, size + 20, size + 20);
  ctx.strokeStyle = '#5a3a1c'; ctx.lineWidth = 3; ctx.strokeRect(ox - 6, oy - 6, size + 12, size + 12);
  ctx.drawImage(H.map, ox, oy, size, size);
  drawMapMarks(ctx, g, ox, oy, scale, { labels: true, regions: true, task: currentTask(g.tasks, g), all: ending });
  // side panel: title, tally, legend
  const st = journeyStats(g), px = ox + size + 34, pw = w - px - 24;
  ctx.fillStyle = '#f0e4c4'; ctx.font = `bold ${Math.round(size * 0.05)}px Georgia, serif`;
  ctx.fillText(ending ? 'THE ROADS YOU MADE' : 'THE TRODDEN MAP', px, oy + size * 0.06);
  ctx.font = `italic ${Math.round(size * 0.026)}px Georgia, serif`; ctx.fillStyle = 'rgba(240,228,196,0.8)';
  ctx.fillText(ending ? 'Every inked line is a way you chose.' : 'The upland had no roads until you walked them.', px, oy + size * 0.105);
  const rows = [
    ['Roads worn', `${st.roadKm.toFixed(1)} km`], ['Walked and ridden', `${st.walkedKm.toFixed(1)} km`], ['Places reached', `${st.reached} / ${st.places}`],
    ['Cairns raised', `${st.cairns} / ${st.places}`], ['Places joined by paths', `${st.links} links`], ['Bridges built', `${st.bridges} / 3`],
    ['Markets raised', `${st.markets} / 6`], ['Road lamps lit', st.lamps], ['Travellers on your roads', st.travellers], ['Curios found', `${st.found} / ${st.curios}`],
    ['Tasks done', `${st.tasksDone} / ${st.tasks}`], ['Mist still unwalked', `${Math.round(st.mist * 100)}%`],
  ];
  ctx.font = `${Math.round(size * 0.028)}px Georgia, serif`;
  rows.forEach(([k, v], i) => {
    const y = oy + size * (0.18 + i * 0.052);
    ctx.fillStyle = 'rgba(240,228,196,0.75)'; ctx.fillText(k, px, y);
    ctx.fillStyle = '#ffe9b8'; ctx.textAlign = 'right'; ctx.fillText(String(v), px + pw, y); ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(240,228,196,0.15)'; ctx.fillRect(px, y + 8, pw, 1);
  });
  const ly = oy + size * 0.83;
  ctx.font = `${Math.round(size * 0.024)}px Georgia, serif`;
  [['#967046', 'trodden grass (one walk)'], ['#80522c', 'path (travellers use it)'], ['#603a1e', 'road (well worn)']].forEach(([c, t], i) => {
    ctx.fillStyle = c; ctx.fillRect(px, ly + i * size * 0.04 - 6, 26, 6); ctx.fillStyle = 'rgba(240,228,196,0.8)'; ctx.fillText(t, px + 36, ly + i * size * 0.04);
  });
  ctx.fillStyle = 'rgba(240,228,196,0.55)'; ctx.font = `italic ${Math.round(size * 0.022)}px Georgia, serif`;
  ctx.fillText(`${REGIONS.length} regions · ${PLACES.length} places · ${g.tasks.length} tasks · M or Esc to close`, px, oy + size * 0.99);
}

export function drawTitle(H, w, h) {
  const ctx = H.ctx;
  const grad = ctx.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, 'rgba(20,14,8,0.0)'); grad.addColorStop(0.55, 'rgba(20,14,8,0.55)'); grad.addColorStop(1, 'rgba(20,14,8,0.85)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff1d2';
  ctx.font = `bold ${Math.round(h * 0.11)}px Georgia, serif`; ctx.fillText('TRODDEN', w / 2, h * 0.62);
  ctx.font = `italic ${Math.round(h * 0.032)}px Georgia, serif`; ctx.fillText('the world has no roads until you walk them', w / 2, h * 0.69);
  ctx.font = `${Math.round(h * 0.022)}px Georgia, serif`; ctx.fillStyle = 'rgba(255,241,210,0.85)';
  ctx.fillText('WASD walk · Shift run · mouse look · F ride / whistle for Burr · hold E stack a cairn · Tab change task · M map', w / 2, h * 0.77);
  ctx.fillText('Click or press Enter to set out from Wendlow', w / 2, h * 0.82);
  ctx.textAlign = 'left';
}

/** A plain full-screen notice (no WebGL2, or the graphics context lost). */
export function drawNotice(H, w, h, title, line) {
  const ctx = H.ctx;
  if (H.canvas.width !== w || H.canvas.height !== h) { H.canvas.width = w; H.canvas.height = h; }
  ctx.fillStyle = '#1e160e'; ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff1d2';
  ctx.font = `bold ${Math.round(h * 0.05)}px Georgia, serif`; ctx.fillText(title, w / 2, h * 0.45);
  ctx.font = `italic ${Math.round(h * 0.025)}px Georgia, serif`; ctx.fillText(line, w / 2, h * 0.53);
  ctx.textAlign = 'left';
}
