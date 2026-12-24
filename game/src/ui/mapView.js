// The full map (M) and the ending with the journey's tally, the title card, and plain full-screen notices.
import { drawMapMarks } from './mapPainter.js';
import { fitCanvas, text } from './hud.js';
import { journeyStats, currentTask } from '../play/game.js';
import { REGIONS, PLACES } from '../data/places.js';

const LIGHT = '#fff1d2', DIM = 'rgba(240,228,196,0.8)';

const backdrop = (H, w, h) => { fitCanvas(H, w, h); H.ctx.fillStyle = '#1e160e'; H.ctx.fillRect(0, 0, w, h); return H.ctx; };

export function drawMapView(H, g, w, h, ending = false) {
  const ctx = backdrop(H, w, h);
  H.refreshMap();
  const size = Math.min(h - 40, w * 0.62), ox = 24, oy = (h - size) / 2, f = (k) => Math.round(size * k);
  ctx.fillStyle = '#e9dcbc'; ctx.fillRect(ox - 10, oy - 10, size + 20, size + 20);
  ctx.strokeStyle = '#5a3a1c'; ctx.lineWidth = 3; ctx.strokeRect(ox - 6, oy - 6, size + 12, size + 12);
  ctx.drawImage(H.map, ox, oy, size, size);
  drawMapMarks(ctx, g, ox, oy, size / 2048, { labels: true, regions: true, task: currentTask(g.tasks, g), all: ending });
  // side panel: title, tally, legend
  const st = journeyStats(g), px = ox + size + 34, pw = w - px - 24;
  text(ctx, ending ? 'THE ROADS YOU MADE' : 'THE TRODDEN MAP', px, oy + size * 0.06, `bold ${f(0.05)}`, '#f0e4c4');
  text(ctx, ending ? 'Every inked line is a way you chose.' : 'The upland had no roads until you walked them.', px, oy + size * 0.105, `italic ${f(0.026)}`, DIM);
  const rows = [
    ['Roads worn', `${st.roadKm.toFixed(1)} km`], ['Walked and ridden', `${st.walkedKm.toFixed(1)} km`], ['Places reached', `${st.reached} / ${st.places}`],
    ['Cairns raised', `${st.cairns} / ${st.places}`], ['Places joined by paths', `${st.links} links`], ['Bridges built', `${st.bridges} / 3`],
    ['Markets raised', `${st.markets} / 6`], ['Road lamps lit', st.lamps], ['Travellers on your roads', st.travellers], ['Curios found', `${st.found} / ${st.curios}`],
    ['Tasks done', `${st.tasksDone} / ${st.tasks}`], ['Mist still unwalked', `${Math.round(st.mist * 100)}%`],
  ];
  rows.forEach(([k, v], i) => {
    const y = oy + size * (0.18 + i * 0.052);
    text(ctx, k, px, y, f(0.028), 'rgba(240,228,196,0.75)');
    text(ctx, String(v), px + pw, y, f(0.028), '#ffe9b8', 'right');
    ctx.fillStyle = 'rgba(240,228,196,0.15)'; ctx.fillRect(px, y + 8, pw, 1);
  });
  const ly = oy + size * 0.83;
  [['#967046', 'trodden grass (one walk)'], ['#80522c', 'path (travellers use it)'], ['#603a1e', 'road (well worn)']].forEach(([c, t], i) => {
    ctx.fillStyle = c; ctx.fillRect(px, ly + i * size * 0.04 - 6, 26, 6); text(ctx, t, px + 36, ly + i * size * 0.04, f(0.024), DIM);
  });
  text(ctx, `${REGIONS.length} regions · ${PLACES.length} places · ${g.tasks.length} tasks · M or Esc to close`, px, oy + size * 0.99, `italic ${f(0.022)}`, 'rgba(240,228,196,0.55)');
}

export function drawTitle(H, w, h) {
  const ctx = H.ctx, grad = ctx.createLinearGradient(0, 0, 0, h), f = (k) => Math.round(h * k);
  [[0, 0], [0.55, 0.55], [1, 0.85]].forEach(([t, a]) => grad.addColorStop(t, `rgba(20,14,8,${a})`));
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  text(ctx, 'TRODDEN', w / 2, h * 0.62, `bold ${f(0.11)}`, LIGHT, 'center');
  text(ctx, 'the world has no roads until you walk them', w / 2, h * 0.69, `italic ${f(0.032)}`, LIGHT, 'center');
  text(ctx, 'WASD walk · Shift run · mouse look · F ride / whistle for Burr · hold E stack a cairn · Tab change task · M map', w / 2, h * 0.77, f(0.022), 'rgba(255,241,210,0.85)', 'center');
  text(ctx, 'Click or press Enter to set out from Wendlow', w / 2, h * 0.82, f(0.022), 'rgba(255,241,210,0.85)', 'center');
}

/** A plain full-screen notice (no WebGL2, or the graphics context lost). */
export function drawNotice(H, w, h, title, line) {
  const ctx = backdrop(H, w, h);
  text(ctx, title, w / 2, h * 0.45, `bold ${Math.round(h * 0.05)}`, LIGHT, 'center');
  text(ctx, line, w / 2, h * 0.53, `italic ${Math.round(h * 0.025)}`, LIGHT, 'center');
}
