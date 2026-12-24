// TRODDEN boot and frame loop: title → play ⇄ map, saved every 20 s; `?shot=cover|ford|night|map` poses a screenshot.
import { makeHud, drawHud } from './ui/hud.js';
import { drawMapView, drawTitle, drawNotice } from './ui/mapView.js';
import { makeGame, advance, rebuildNetwork } from './play/game.js';
import { makeCamera, stepCamera, poseCamera, lookoutPose, lookoutHolds } from './play/camera.js';
import { makeInput } from './play/input.js';
import { saveTo, loadFrom } from './play/save.js';
import { makeSound } from './play/sound.js';
import { createRenderer, drawFrame } from './gfx/renderer.js';

const view = document.getElementById('view'), hudCanvas = document.getElementById('hud'), status = document.getElementById('status');
const params = new URLSearchParams(location.search), shot = params.get('shot');

const g = makeGame();
const H = makeHud(hudCanvas, g);
let R = createRenderer(view, g);
if (!R) {
  if (shot) { console.error('TRODDEN: WebGL2 is unavailable, not a 3D render'); throw new Error('no WebGL2'); }
  drawNotice(H, innerWidth, innerHeight, 'TRODDEN needs WebGL2', 'Open it in a current desktop Chrome, Edge or Firefox with hardware acceleration switched on.');
} else start();

function start() {
  const cam = makeCamera(), input = makeInput(view), sound = makeSound(g);
  let mode = shot ? 'shot' : 'title', last = performance.now(), saveClock = 20, lost = false, fade = 0, from;
  // frame and simulation cost in ms, read by tools/perftest.mjs
  const perf = (window.__perf = { frames: 0, avg: 0, worst: 0, sim: 0, simWorst: 0 });
  const setMode = (m) => { mode = m; input.clear(); input.lock(m === 'play'); };

  // while the context is lost: no held keys, no pointer lock, no sound
  view.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; input.lock(false); sound.quiet(true); });
  view.addEventListener('webglcontextrestored', () => { R = createRenderer(view, g); lost = !R; if (R) { input.lock(mode === 'play'); sound.quiet(false); } });

  // a bad save starts a fresh journey
  if (!shot && !params.has('new')) { try { loadFrom(localStorage, g, () => rebuildNetwork(g, true)); } catch { } }
  rebuildNetwork(g, true);
  cam.yaw = g.player.heading + Math.PI;

  if (shot) {
    import('./shots.js').then(({ setupShot }) => {
      const pose = setupShot(g, shot, Object.fromEntries(params));
      poseCamera(cam, pose.eye, pose.look, pose.fov); cam.roll = pose.roll || 0;
      const [w, h] = [innerWidth, innerHeight];
      for (let i = 0; i < 3; i++) drawFrame(R, g, cam, w, h);
      if (R.gl.isContextLost() || R.stats.tris < 1000) { console.error(`TRODDEN: only ${R.stats.tris} terrain triangles drawn, not a 3D render`); return; }
      if (pose.map) drawMapView(H, g, w, h, g.ended); else drawHud(H, g, cam, w, h);
      status.textContent = `shot ${shot}: ${R.stats.tris | 0} terrain triangles, ${R.scatterCount} scattered, ${R.stats.draws} models`;
      window.__shotReady = true;
    });
    return;
  }

  function frame(now) {
    const t0 = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    input.poll();
    const k = Math.min(2, devicePixelRatio || 1), w = Math.floor(innerWidth * k), h = Math.floor(innerHeight * k);
    if (lost) { input.drop(); drawNotice(H, w, h, 'The graphics context was lost', 'Waiting for the browser to give it back…'); requestAnimationFrame(frame); return; }
    if (mode === 'title') {
      g.player.speed = 0;
      stepCamera(cam, g.player, { lookX: 40 * dt, lookY: 0 }, g.terrain, dt);
      if (input.ui.start) setMode('play');
    } else if (mode === 'map') {
      if (input.ui.map || input.ui.close) setMode('play');
    } else {
      input.camYaw = cam.yaw;
      const s0 = performance.now(); advance(g, input, dt); const sm = performance.now() - s0;
      perf.sim += (sm - perf.sim) * 0.05; if (perf.frames > 30) perf.simWorst = Math.max(perf.simWorst, sm);
      const lk = g.lookout, p = g.player;
      // a finished cairn earns a look-out, until you move or look
      if (lk && lookoutHolds(lk, input, dt)) { poseCamera(cam, ...lookoutPose(g.terrain, p.x, p.z, lk.t), 1.05); from = [cam.eye, cam.look]; fade = 0.6; }
      else {
        g.lookout = null; stepCamera(cam, p, input, g.terrain, dt);
        // then ease back to the follow camera
        if ((fade -= dt) > 0) { const s = fade / 0.6, b = s * s * (3 - 2 * s), mix = (a, f) => a.map((v, i) => v + (f[i] - v) * b); cam.eye = mix(cam.eye, from[0]); cam.look = mix(cam.look, from[1]); }
      }
      if (input.ui.map) setMode('map');
      saveClock -= dt;
      if (saveClock <= 0) { saveClock = 20; saveTo(localStorage, g); }
    }
    sound.update(dt, mode === 'play');
    drawFrame(R, g, cam, w, h);
    if (mode === 'map') drawMapView(H, g, w, h, g.ended);
    else { drawHud(H, g, cam, w, h, { dt }); if (mode === 'title') drawTitle(H, w, h); }
    input.endFrame();
    if (mode !== 'play') input.clear();
    const ms = performance.now() - t0;
    // a mean after the first ten frames (which build hedges, grass and maps)
    if (++perf.frames > 10) perf.avg += (ms - perf.avg) / (perf.frames - 10); if (perf.frames > 30) perf.worst = Math.max(perf.worst, ms);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  addEventListener('beforeunload', () => saveTo(localStorage, g));
}
