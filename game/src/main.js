// TRODDEN — boot and frame loop: builds the upland, the renderer and HUD, then runs title → play ⇄ map,
// saving to localStorage every 20 s. `?shot=cover|ford|night|map` poses a screenshot instead of playing.
import { makeGame, advance, rebuildNetwork } from './play/game.js';
import { makeCamera, stepCamera, poseCamera } from './play/camera.js';
import { makeInput } from './play/input.js';
import { saveTo, loadFrom } from './play/save.js';
import { createRenderer, drawFrame } from './gfx/renderer.js';
import { makeHud, drawHud } from './ui/hud.js';
import { drawMapView, drawTitle } from './ui/mapView.js';
import { setupShot } from './shots.js';

const view = document.getElementById('view'), hudCanvas = document.getElementById('hud'), status = document.getElementById('status');
const params = new URLSearchParams(location.search), shot = params.get('shot');

function fail(msg) {
  console.error(`TRODDEN: ${msg}`);
  const c = hudCanvas.getContext('2d'); hudCanvas.width = innerWidth; hudCanvas.height = innerHeight;
  c.fillStyle = '#a00'; c.fillRect(0, 0, innerWidth, innerHeight); c.fillStyle = '#fff'; c.font = 'bold 40px sans-serif'; c.fillText(`NOT 3D: ${msg}`, 40, 80);
  throw new Error(msg);
}

const g = makeGame();
const R = createRenderer(view, g);
if (!R) fail('WebGL2 is unavailable');
const H = makeHud(hudCanvas, g);
const cam = makeCamera();
const input = makeInput(view);
let mode = shot ? 'shot' : 'title', last = performance.now(), saveClock = 20;

if (!shot && !params.has('new')) { try { if (loadFrom(localStorage, g, () => rebuildNetwork(g))) mode = 'title'; } catch { /* a bad save starts a fresh journey */ } }
rebuildNetwork(g);
cam.yaw = g.player.heading + Math.PI;

function size() { return [Math.floor(innerWidth * Math.min(2, devicePixelRatio || 1)), Math.floor(innerHeight * Math.min(2, devicePixelRatio || 1))]; }

if (shot) {
  const pose = setupShot(g, shot, Object.fromEntries(params));
  poseCamera(cam, pose.eye, pose.look, pose.fov);
  const [w, h] = [innerWidth, innerHeight];
  for (let i = 0; i < 3; i++) drawFrame(R, g, cam, w, h);
  const gl = R.gl, px = new Uint8Array(4);
  gl.readPixels(w >> 1, h >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  if (gl.isContextLost() || R.stats.tris < 1000) fail(`only ${R.stats.tris} terrain triangles drawn`);
  if (pose.map) drawMapView(H, g, w, h, true); else drawHud(H, g, cam, w, h);
  status.textContent = `shot ${shot}: ${R.stats.tris | 0} terrain triangles, ${R.scatterCount} scattered, ${R.stats.draws} models`;
  window.__shotReady = true;
} else requestAnimationFrame(frame);

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  input.poll();
  const [w, h] = size();
  if (mode === 'title') {
    g.player.speed = 0;
    stepCamera(cam, g.player, { lookX: 0.6, lookY: 0 }, g.terrain, dt);
    if (input.ui.start) mode = 'play';
  } else if (mode === 'map') {
    if (input.ui.map || input.ui.close) mode = 'play';
  } else {
    input.camYaw = cam.yaw;
    advance(g, input, dt);
    stepCamera(cam, g.player, input, g.terrain, dt);
    if (input.ui.map) mode = 'map';
    saveClock -= dt;
    if (saveClock <= 0) { saveClock = 20; saveTo(localStorage, g); }
  }
  drawFrame(R, g, cam, w, h);
  if (mode === 'map') drawMapView(H, g, w, h, g.ended);
  else { drawHud(H, g, cam, w, h, { dt }); if (mode === 'title') drawTitle(H, w, h); }
  input.endFrame();
  requestAnimationFrame(frame);
}
addEventListener('beforeunload', () => { if (mode !== 'shot') saveTo(localStorage, g); });
