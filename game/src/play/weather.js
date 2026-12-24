// Time of day and weather: sun, sky and fog colours, rain.
import { lerp, clamp, smooth } from '../core/noise.js';

const DAY_SECONDS = 720;
const WEATHERS = [
  { id: 'clear', name: 'Clear', rain: 0, cloud: 0.15, haze: 0.7 },
  { id: 'fair', name: 'Fair, high cloud', rain: 0, cloud: 0.45, haze: 0.85 },
  { id: 'overcast', name: 'Overcast', rain: 0, cloud: 0.85, haze: 1.1 },
  { id: 'rain', name: 'Rain — fords run deep', rain: 1, cloud: 1, haze: 1.6 },
  { id: 'mist', name: 'Valley mist', rain: 0, cloud: 0.6, haze: 2.4 },
  { id: 'wind', name: 'Wind off the fells', rain: 0, cloud: 0.35, haze: 0.8 },
];

export function makeSkyState(hour = 8.5, weather = 'fair') {
  return { hour, weather, next: weather, blend: 1, timer: 180, day: 1 };
}

export function stepSky(sky, dt, roll = Math.random) {
  sky.hour += dt * 24 / DAY_SECONDS;
  if (sky.hour >= 24) { sky.hour -= 24; sky.day++; }
  sky.timer -= dt;
  if (sky.timer <= 0) { sky.weather = sky.next; sky.next = WEATHERS[Math.floor(roll() * WEATHERS.length)].id; sky.blend = 0; sky.timer = 150 + roll() * 150; }
  sky.blend = Math.min(1, sky.blend + dt / 25);
}

const W = (id) => WEATHERS.find((w) => w.id === id) || WEATHERS[0];
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export function skyLighting(sky) {
  const a = W(sky.weather), b = W(sky.next), t = sky.blend;
  const rain = lerp(a.rain, b.rain, t), cloud = lerp(a.cloud, b.cloud, t), haze = lerp(a.haze, b.haze, t);
  const ang = (sky.hour - 6) / 12 * Math.PI, elev = Math.sin(ang);
  const sun = [Math.cos(ang) * 0.85, Math.max(-0.4, elev), 0.38];
  const l = Math.hypot(...sun); sun[0] /= l; sun[1] /= l; sun[2] /= l;
  const day = smooth(-0.12, 0.25, elev), dusk = smooth(0.45, 0.02, Math.abs(elev)) * smooth(-0.2, 0.05, elev);
  const grey = cloud * 0.7;
  let zenith = mix3([0.04, 0.07, 0.18], [0.26, 0.46, 0.78], day); zenith = mix3(zenith, [0.5, 0.53, 0.58], grey * day);
  let horizon = mix3([0.08, 0.12, 0.22], [0.7, 0.8, 0.9], day); horizon = mix3(horizon, [1.0, 0.62, 0.36], dusk * (1 - cloud * 0.5));
  horizon = mix3(horizon, [0.72, 0.74, 0.76], grey * day);
  let sunColor = mix3([1.0, 0.58, 0.3], [1.0, 0.95, 0.85], smooth(0.14, 0.72, elev)); sunColor = sunColor.map((c) => c * 1.15 * day * (1 - cloud * 0.55));
  const golden = smooth(0.6, 0.1, elev) * day;
  // the sky still fills shadows for a while after the sun drops low
  const ambient = mix3(mix3([0.1, 0.12, 0.2], [0.45, 0.5, 0.55], smooth(-0.16, 0.16, elev)), [0.56, 0.47, 0.44], golden * 0.55).map((c) => c * (1 + cloud * 0.25));
  const fogColor = mix3(horizon, [0.6, 0.63, 0.66], clamp(rain * 0.6 + (haze - 1) * 0.3, 0, 1) * day);
  // after dusk the light turns to a cool evening moon, low in the west after the sun
  if (elev < 0.02) { const m = smooth(0.02, -0.25, elev); const moon = [sun[0] * 0.9, 0.24, 0.12], ml = Math.hypot(...moon);
    const to = sun.map((s, k) => s * (1 - m) + moon[k] / ml * m), tl = Math.hypot(...to);
    for (let k = 0; k < 3; k++) { sun[k] = to[k] / tl; sunColor[k] = Math.max(sunColor[k], [0.27, 0.36, 0.6][k] * m); ambient[k] += [0.07, 0.11, 0.2][k] * m; } }
  // the eye opens up as the sun nears the hills, so the land stays bright through dusk (none at noon or by night)
  const ex = 1 + 0.3 * smooth(0.5, 0.1, elev) * smooth(-0.1, 0.0, elev); for (let k = 0; k < 3; k++) { sunColor[k] *= ex; ambient[k] *= ex; }
  return { sun, sunColor, ambient, zenith, horizon, fogColor, fogDensity: 0.00042 * haze + rain * 0.0004, rain, cloud, night: 1 - day, dusk, elev };
}

export const clockText = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
export const weatherName = (sky) => W(sky.blend > 0.5 ? sky.next : sky.weather).name;
