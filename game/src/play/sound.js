// Sound, synthesised with WebAudio (no files): wind that rises with height and weather, rain, footsteps that
// change with the ground (grass, path, road, bog, ford, bridge), hooves when riding, and village bells nearby.
import { PLACES } from '../data/places.js';

const STEP_SOUND = { grass: [900, 0.18, 0.05], 'trodden grass': [1100, 0.2, 0.05], path: [1500, 0.3, 0.04], road: [2400, 0.4, 0.035],
  bog: [380, 0.35, 0.09], ford: [700, 0.45, 0.12], bridge: [260, 0.5, 0.06], 'steep climb': [1300, 0.25, 0.05] };

export function makeSound(g) {
  let ctx = null, noise = null, wind = null, windF = null, rain = null, master = null, lastStep = 0, bellClock = 4;
  const wake = () => {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.6; master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (freq, q) => {
      const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
      const gain = ctx.createGain(); gain.gain.value = 0;
      src.connect(f).connect(gain).connect(master); src.start();
      return [gain, f];
    };
    [wind, windF] = loop(420, 0.7); [rain] = loop(3200, 0.4);
  };
  addEventListener('keydown', wake); addEventListener('mousedown', wake);

  /** A short filtered noise burst: one footfall or hoof. */
  const thud = (freq, vol, len) => {
    const src = ctx.createBufferSource(); src.buffer = noise;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq * (0.85 + Math.random() * 0.3);
    const gain = ctx.createGain(), t = ctx.currentTime;
    gain.gain.setValueAtTime(vol, t); gain.gain.exponentialRampToValueAtTime(0.001, t + len);
    src.connect(f).connect(gain).connect(master); src.start(t, Math.random()); src.stop(t + len + 0.02);
  };
  /** A bell: a few inharmonic partials dying away. */
  const bell = (base, vol) => {
    const t = ctx.currentTime;
    for (const [m, a] of [[1, 1], [2.76, 0.5], [5.4, 0.25], [0.5, 0.4]]) {
      const o = ctx.createOscillator(), gain = ctx.createGain();
      o.frequency.value = base * m; gain.gain.setValueAtTime(vol * a, t); gain.gain.exponentialRampToValueAtTime(0.0005, t + 3.5 / m + 0.6);
      o.connect(gain).connect(master); o.start(t); o.stop(t + 4.5);
    }
  };

  return {
    update(dt, playing) {
      if (!ctx) return;
      const p = g.player, L = g.light, t = ctx.currentTime;
      const height = Math.max(0, p.y - (g.localBase ? g.localBase(p.x, p.z) : p.y));
      const gust = 0.5 + 0.5 * Math.sin(g.time * 0.31) * Math.sin(g.time * 0.13);
      wind.gain.setTargetAtTime(playing ? 0.05 + Math.min(0.14, height * 0.002) + 0.08 * gust * (1 + L.cloud) : 0.03, t, 0.5);
      windF.frequency.setTargetAtTime(300 + gust * 400 + height * 2, t, 0.8);
      rain.gain.setTargetAtTime(playing ? L.rain * 0.12 : 0, t, 0.8);
      if (!playing) return;
      const stride = p.mounted ? 1.25 : p.gait === 'run' ? 1.1 : 0.82;
      if (p.speed > 0.4 && Math.floor(p.stride / stride) !== lastStep) {
        lastStep = Math.floor(p.stride / stride);
        const [f, v, len] = STEP_SOUND[p.ground] || STEP_SOUND.grass;
        if (p.mounted) thud(f * 0.5, v * 1.3, len * 1.4); else thud(f, v * 0.7, len);
      }
      bellClock -= dt;
      if (bellClock <= 0) {
        bellClock = 9 + Math.random() * 8;
        const v = PLACES.filter((q) => q.kind === 'village').map((q) => [q, Math.hypot(q.x - p.x, q.z - p.z)]).sort((a, b) => a[1] - b[1])[0];
        if (v && v[1] < 420) bell(v[0].id.length * 37 + 260, 0.12 * (1 - v[1] / 420));
      }
    },
  };
}
