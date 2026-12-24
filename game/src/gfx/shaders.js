// GLSL for every pass; terrain reads the wear texture and the mist texture, and all share light and fog.

const NOISE = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;

const COMMON = `
uniform mat4 uViewProj; uniform vec3 uCam, uSun, uSunCol, uAmb, uFogCol; uniform float uFogDen, uTime, uNight;
uniform sampler2D uWear, uMist, uHeight;${NOISE}
vec3 distanceFog(vec3 c, vec3 wp) {
  float d = length(wp - uCam);
  float f = 1.0 - exp(-pow(d * uFogDen, 1.35));
  return mix(c, uFogCol, clamp(f, 0.0, 1.0));
}
float unseen(vec2 xz) { return (1.0 - smoothstep(0.25, 0.85, texture(uMist, xz / 2048.0).r)) * (1.0 - 0.75 * smoothstep(380.0, 1100.0, length(xz - uCam.xz))); }
// mist gathered along the view ray where it runs low (under ~20 m) over unseen ground: a bank that hides what
// stands low behind it, while tall landmarks and far hills rise above it
float mistAlong(vec3 wp) {
  vec3 d = wp - uCam; float m = 0.0;
  for (int i = 0; i < 12; i++) { float t = (float(i) + 0.5) / 12.0; vec3 p = uCam + d * t;
    m += unseen(p.xz) * (1.0 - smoothstep(6.0, 22.0, p.y - texture(uHeight, p.xz / 2048.0).r)); }
  return 1.0 - exp(-m / 12.0 * length(d) / 70.0);
}
vec3 mistColor() { return mix(uFogCol, vec3(0.93, 0.94, 0.96), 0.55) * (0.35 + 0.65 * (1.0 - uNight)) + vec3(0.03, 0.04, 0.07) * uNight; }
vec3 light(vec3 col, vec3 n) {
  float d = max(dot(n, uSun), 0.0);
  float sky = 0.6 + 0.4 * n.y;
  return col * (uAmb * sky + uSunCol * d * 1.15);
}`;

// attribute locations are bound by name in makeProgram
const VS = `${COMMON}
in vec3 aPos, aNor; in vec4 aCol, aInst, aInst2, aInst3; out vec3 vPos, vNor; out vec4 vCol;`;
const FS = `${COMMON}
in vec3 vPos, vNor; in vec4 vCol; out vec4 o;`;
// mist of strength `k` over colour c, then distance fog
const fogged = (k, a = '1.0') => `c = mix(c, mistColor(), ${k});
  o = vec4(distanceFog(c, vPos), ${a});`;
const litFS = (pre, k) => `${FS}${pre}
void main() {
  vec3 n = normalize(vNor), v = normalize(uCam - vPos);
  vec3 c = light(vCol.rgb, n) + vCol.rgb * vCol.a * (0.25 + 1.9 * uNight);
  // warm rim where a form turns away from the eye, strongest against a low sun
  c += uSunCol * pow(1.0 - max(dot(n, v), 0.0), 3.0) * (0.12 + 0.55 * max(dot(-v, uSun), 0.0)) * 0.7;
  ${fogged(k)}
}`;

// also used for water, which reads only vPos and vCol
const TERRAIN_VS = `${VS}
void main() { vPos = aPos; vNor = aNor; vCol = aCol; gl_Position = uViewProj * vec4(aPos, 1.0); }`;

const TERRAIN_FS = `${FS}
void main() {
  vec2 uv = vPos.xz / 2048.0;
  float n1 = vnoise(vPos.xz * 0.35), n2 = vnoise(vPos.xz * 0.05);
  vec3 base = vCol.rgb * (0.88 + 0.2 * n2 + 0.08 * n1);
  // grass → bent → earth → road with ruts and stones
  float w = texture(uWear, uv).r, n3 = vnoise(vPos.xz * 1.7), grain = n1 * 0.6 + n3 * 0.4;
  vec2 e = vec2(1.0 / 1024.0, 0.0);
  float edge = abs(texture(uWear, uv + e.xy).r - texture(uWear, uv - e.xy).r) + abs(texture(uWear, uv + e.yx).r - texture(uWear, uv - e.yx).r);
  vec3 bent = mix(base, vec3(0.84, 0.78, 0.5), 0.45) * (0.97 + 0.12 * n3);
  vec3 earth = vec3(0.38, 0.28, 0.18) * (0.85 + 0.3 * grain);
  vec3 road = mix(vec3(0.74, 0.67, 0.52), vec3(0.88, 0.82, 0.68), grain) * (1.0 - 0.2 * smoothstep(0.02, 0.09, edge));
  road = mix(road, vec3(0.56, 0.55, 0.52), step(0.9, hash(floor(vPos.xz * 2.5))) * 0.7);
  vec3 c = mix(base, bent, smoothstep(0.03, 0.22, w + (n3 - 0.5) * 0.08));
  c = mix(c, earth, smoothstep(0.16, 0.45, w + (grain - 0.5) * 0.2));
  c = mix(c, road, smoothstep(0.5, 0.95, w + (grain - 0.5) * 0.18) * (1.0 - vCol.a * 0.5));
  // boot prints pressed into bent grass and soft earth
  vec2 pc = vPos.xz * 2.4, pf = fract(pc) - 0.5;
  float print = step(0.8, hash(floor(pc) + 3.1)) * (1.0 - smoothstep(0.16, 0.3, length(pf * vec2(1.0, 0.55))));
  c *= 1.0 - 0.25 * print * smoothstep(0.05, 0.18, w) * (1.0 - smoothstep(0.28, 0.45, w));
  c = light(c, normalize(vNor));
  float wisp = vnoise(vPos.xz * 0.012 + uTime * 0.006) * 0.6 + vnoise(vPos.xz * 0.05) * 0.4;
  ${fogged('max(unseen(vPos.xz) * (0.62 + 0.3 * wisp), 0.92 * mistAlong(vPos))')}
}`;

const MODEL_VS = `${VS}
uniform mat4 uModel;
void main() { vec4 wp = uModel * vec4(aPos, 1.0); vPos = wp.xyz; vNor = mat3(uModel) * aNor; vCol = aCol; gl_Position = uViewProj * wp; }`;

// uShadow > 0 draws the model flattened as its cast shadow
const MODEL_FS = litFS('\nuniform float uBaseY, uMistOff, uShadow;',
  'max(unseen(vPos.xz) * (1.0 - smoothstep(2.0, 16.0, vPos.y - uBaseY)) * 0.6, 0.92 * mistAlong(vPos)) * (1.0 - uMistOff)')
  .replace('void main() {', 'void main() {\n  if (uShadow > 0.0) { o = vec4(0.0, 0.0, 0.0, uShadow); return; }');

// aInst = (x, y, z, yaw), aInst2 = (scale, r, g, b), aInst3 = (sway, _, _, _)
const SCATTER_VS = `${VS}
void main() {
  float c = cos(aInst.w), s = sin(aInst.w);
  vec3 p = aPos * aInst2.x;
  float sway = aInst3.x * aPos.y * 0.02 * sin(uTime * 1.3 + aInst.x * 0.1 + aInst.z * 0.13);
  p = vec3(c * p.x + s * p.z + sway, p.y, -s * p.x + c * p.z);
  vec3 wp = p + aInst.xyz;
  vPos = wp; vNor = vec3(c * aNor.x + s * aNor.z, aNor.y, -s * aNor.x + c * aNor.z);
  vCol = vec4(aCol.rgb * aInst2.yzw, aCol.a);
  gl_Position = uViewProj * vec4(wp, 1.0);
}`;

const SCATTER_FS = litFS('', 'max(unseen(vPos.xz) * 0.82, 0.92 * mistAlong(vPos))');

// grass tufts near the walker; worn ground flattens and shortens them
const GRASS_VS = `${COMMON}
in vec3 aPos; in vec4 aCol, aInst, aInst2; uniform vec3 uPlayer;
out vec3 vPos, vCol; out float vFade;
void main() {
  float keep = 1.0 - smoothstep(0.06, 0.4, texture(uWear, aInst.xz / 2048.0).r);
  float press = smoothstep(1.8, 0.4, length(aInst.xz - uPlayer.xz));
  float h = aPos.y * aInst2.x * keep * (1.0 - 0.7 * press);
  float c = cos(aInst.w), s = sin(aInst.w);
  vec3 p = vec3(c * aPos.x + s * aPos.z, 0.0, -s * aPos.x + c * aPos.z) * aInst2.x;
  vec2 away = normalize(aInst.xz - uPlayer.xz + 0.001) * press * aPos.y * 0.9;
  float wind = sin(uTime * 2.1 + aInst.x * 0.4 + aInst.z * 0.3) * 0.12 * aPos.y;
  vec3 wp = aInst.xyz + vec3(p.x + away.x + wind, h, p.z + away.y);
  vPos = wp; vCol = aCol.rgb * aInst2.yzw * (0.75 + 0.35 * aPos.y);
  vFade = smoothstep(44.0, 32.0, length(wp.xz - uCam.xz)) * step(0.02, keep);
  gl_Position = uViewProj * vec4(wp, 1.0);
}`;

const GRASS_FS = `${COMMON}
in vec3 vPos, vCol; in float vFade; out vec4 o;
void main() { if (vFade < 0.5) discard; vec3 c = light(vCol, vec3(0, 1, 0));
  ${fogged('unseen(vPos.xz) * 0.85')} }`;

const WATER_FS = `${COMMON}
uniform vec3 uZenith, uHorizon;
in vec3 vPos; in vec4 vCol; out vec4 o;
void main() {
  vec2 q = vPos.xz * 0.12 + vec2(uTime * 0.25 * vCol.a, uTime * 0.07);
  vec3 n = normalize(vec3(vnoise(q) - 0.5, 3.0, vnoise(q + 7.3) - 0.5));
  vec3 v = normalize(uCam - vPos);
  float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  vec3 deep = vec3(0.07, 0.17, 0.2) * (uAmb + uSunCol * 0.5);
  vec3 sky = mix(uHorizon, uZenith, 0.35);
  vec3 c = mix(deep, sky, 0.25 + 0.65 * fres);
  vec3 h = normalize(uSun + v);
  c += uSunCol * pow(max(dot(n, h), 0.0), 120.0) * 1.4;
  ${fogged('unseen(vPos.xz) * 0.85', '0.86')}
}`;

const SKY_VS = `
in vec3 aPos; out vec2 vNdc;
void main() { vNdc = aPos.xy; gl_Position = vec4(aPos.xy, 0.9999, 1.0); }`;

const SKY_FS = `
uniform vec3 uFwd, uRight, uUp, uSun, uSunCol, uZenith, uHorizon, uFogCol; uniform float uCloud, uTime, uNight, uDusk;
in vec2 vNdc; out vec4 o;${NOISE}
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p *= 2.07; a *= 0.5; } return s; }
void main() {
  vec3 dir = normalize(uFwd + vNdc.x * uRight + vNdc.y * uUp);
  float t = dir.y;
  vec3 c = mix(uHorizon, uZenith, pow(clamp(t, 0.0, 1.0), 0.55));
  c = mix(c, uFogCol, smoothstep(0.12, -0.02, t));
  float sd = max(dot(dir, uSun), 0.0);
  c += uSunCol * (pow(sd, 900.0) * 9.0 + pow(sd, 12.0) * 0.35 + pow(sd, 3.0) * 0.12 * uDusk);
  if (t > 0.0) {
    vec2 uv = dir.xz / (t + 0.12) * 1.3 + vec2(uTime * 0.004, uTime * 0.0015);
    float cl = fbm(uv * 1.6);
    float cover = smoothstep(0.75 - uCloud * 0.45, 1.0 - uCloud * 0.25, cl);
    vec3 cloudLit = mix(vec3(1.0, 0.98, 0.95), vec3(1.0, 0.62, 0.42), uDusk) * (0.35 + 0.75 * (1.0 - uNight));
    vec3 cloudShade = mix(uHorizon, vec3(0.45, 0.48, 0.55), 0.6) * (0.4 + 0.6 * (1.0 - uNight));
    vec3 cc = mix(cloudShade, cloudLit, smoothstep(0.4, 1.0, cl) * (0.6 + 0.4 * sd));
    c = mix(c, cc, cover * smoothstep(0.0, 0.18, t) * 0.92);
    float st = step(0.9975, hash(floor(dir.xz / (t + 0.3) * 260.0)));
    c += vec3(st) * uNight * (1.0 - cover) * smoothstep(0.05, 0.3, t);
  }
  o = vec4(c, 1.0);
}`;

// glow points (lamps, windows, lanterns), drawn additively
const GLOW_VS = `
uniform mat4 uViewProj; uniform float uScreenH; uniform vec3 uCam;
in vec3 aPos; in vec4 aCol; out vec4 vCol;
void main() { gl_Position = uViewProj * vec4(aPos, 1.0); float d = length(aPos - uCam);
  gl_PointSize = clamp(aCol.a * uScreenH * 2.4 / max(d, 1.0), 2.5, 90.0); vCol = aCol; }`;

const GLOW_FS = `
uniform float uNight; in vec4 vCol; out vec4 o;
void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r = dot(p, p); if (r > 1.0) discard;
  float g = exp(-r * 4.0) + exp(-r * 18.0) * 1.5; o = vec4(vCol.rgb * g * (0.15 + uNight), 1.0); }`;

/** Vertex and fragment source of each program the renderer builds. */
export const PROGRAMS = {
  terrain: [TERRAIN_VS, TERRAIN_FS], model: [MODEL_VS, MODEL_FS], scatter: [SCATTER_VS, SCATTER_FS], grass: [GRASS_VS, GRASS_FS],
  water: [TERRAIN_VS, WATER_FS], sky: [SKY_VS, SKY_FS], glow: [GLOW_VS, GLOW_FS],
};
