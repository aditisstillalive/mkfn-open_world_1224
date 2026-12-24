// GLSL for every pass. The terrain reads the wear texture (grass → bent → earth → road) and the mist texture
// (what you have not seen lies under white ground fog); everything shares the same light and distance fog.

const COMMON = `
uniform mat4 uViewProj; uniform vec3 uCam; uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uAmb;
uniform vec3 uFogCol; uniform float uFogDen; uniform float uTime; uniform float uNight;
uniform sampler2D uWear; uniform sampler2D uMist;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
vec3 distanceFog(vec3 c, vec3 wp) {
  float d = length(wp - uCam);
  float f = 1.0 - exp(-pow(d * uFogDen, 1.35));
  return mix(c, uFogCol, clamp(f, 0.0, 1.0));
}
float unseen(vec2 xz) { return (1.0 - smoothstep(0.25, 0.85, texture(uMist, xz / 2048.0).r)) * (1.0 - 0.75 * smoothstep(380.0, 1100.0, length(xz - uCam.xz))); }
vec3 mistColor() { return mix(uFogCol, vec3(0.93, 0.94, 0.96), 0.55) * (0.35 + 0.65 * (1.0 - uNight)) + vec3(0.03, 0.04, 0.07) * uNight; }
vec3 light(vec3 col, vec3 n) {
  float d = max(dot(n, uSun), 0.0);
  float sky = 0.6 + 0.4 * n.y;
  return col * (uAmb * sky + uSunCol * d * 1.15);
}`;

export const TERRAIN_VS = `${COMMON}
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol;
out vec3 vPos; out vec3 vNor; out vec4 vCol;
void main() { vPos = aPos; vNor = aNor; vCol = aCol; gl_Position = uViewProj * vec4(aPos, 1.0); }`;

export const TERRAIN_FS = `${COMMON}
in vec3 vPos; in vec3 vNor; in vec4 vCol; out vec4 o;
void main() {
  vec2 uv = vPos.xz / 2048.0;
  float n1 = vnoise(vPos.xz * 0.35), n2 = vnoise(vPos.xz * 0.05);
  vec3 base = vCol.rgb * (0.88 + 0.2 * n2 + 0.08 * n1);
  // wear blends softly: grass → flattened grass → bare earth → packed road with ruts and stones
  float w = texture(uWear, uv).r, n3 = vnoise(vPos.xz * 1.7), grain = n1 * 0.6 + n3 * 0.4;
  vec2 e = vec2(1.0 / 1024.0, 0.0);
  float edge = abs(texture(uWear, uv + e.xy).r - texture(uWear, uv - e.xy).r) + abs(texture(uWear, uv + e.yx).r - texture(uWear, uv - e.yx).r);
  // the stages differ in brightness as well as hue, so a trail reads in low gold light: earth darker than grass,
  // road paler than both
  vec3 bent = mix(base, vec3(0.72, 0.68, 0.42), 0.3) * (0.97 + 0.12 * n3);
  vec3 earth = vec3(0.38, 0.28, 0.18) * (0.85 + 0.3 * grain);
  vec3 road = mix(vec3(0.74, 0.67, 0.52), vec3(0.88, 0.82, 0.68), grain) * (1.0 - 0.2 * smoothstep(0.02, 0.09, edge));
  road = mix(road, vec3(0.56, 0.55, 0.52), step(0.9, hash(floor(vPos.xz * 2.5))) * 0.7);
  float rocky = vCol.a;
  vec3 c = mix(base, bent, smoothstep(0.03, 0.22, w + (n3 - 0.5) * 0.08));
  c = mix(c, earth, smoothstep(0.16, 0.45, w + (grain - 0.5) * 0.2));
  c = mix(c, road, smoothstep(0.5, 0.95, w + (grain - 0.5) * 0.18) * (1.0 - rocky * 0.5));
  vec3 nrm = normalize(vNor);
  c = light(c, nrm);
  float u = unseen(vPos.xz);
  float wisp = vnoise(vPos.xz * 0.012 + uTime * 0.006) * 0.6 + vnoise(vPos.xz * 0.05) * 0.4;
  c = mix(c, mistColor(), u * (0.62 + 0.3 * wisp));
  o = vec4(distanceFog(c, vPos), 1.0);
}`;

export const MODEL_VS = `${COMMON}
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol;
uniform mat4 uModel; uniform vec4 uTint;
out vec3 vPos; out vec3 vNor; out vec4 vCol;
void main() { vec4 wp = uModel * vec4(aPos, 1.0); vPos = wp.xyz; vNor = mat3(uModel) * aNor;
  vCol = vec4(aCol.rgb * uTint.rgb, aCol.a); gl_Position = uViewProj * wp; }`;

export const MODEL_FS = `${COMMON}
uniform float uBaseY; uniform float uMistOff;
in vec3 vPos; in vec3 vNor; in vec4 vCol; out vec4 o;
void main() {
  vec3 c = light(vCol.rgb, normalize(vNor)) + vCol.rgb * vCol.a * (0.25 + 1.9 * uNight);
  float u = unseen(vPos.xz) * (1.0 - smoothstep(2.0, 16.0, vPos.y - uBaseY)) * (1.0 - uMistOff);
  c = mix(c, mistColor(), u * 0.6);
  o = vec4(distanceFog(c, vPos), 1.0);
}`;

// Instances: aInst = (x, y, z, yaw), aInst2 = (scale, r, g, b), aInst3 = (sway, _, _, _).
export const SCATTER_VS = `${COMMON}
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol;
layout(location=3) in vec4 aInst; layout(location=4) in vec4 aInst2; layout(location=5) in vec4 aInst3;
out vec3 vPos; out vec3 vNor; out vec4 vCol; out float vBase;
void main() {
  float c = cos(aInst.w), s = sin(aInst.w);
  vec3 p = aPos * aInst2.x;
  float sway = aInst3.x * aPos.y * 0.02 * sin(uTime * 1.3 + aInst.x * 0.1 + aInst.z * 0.13);
  p = vec3(c * p.x + s * p.z + sway, p.y, -s * p.x + c * p.z);
  vec3 wp = p + aInst.xyz;
  vPos = wp; vBase = aInst.y; vNor = vec3(c * aNor.x + s * aNor.z, aNor.y, -s * aNor.x + c * aNor.z);
  vCol = vec4(aCol.rgb * aInst2.yzw, aCol.a);
  gl_Position = uViewProj * vec4(wp, 1.0);
}`;

export const SCATTER_FS = `${COMMON}
in vec3 vPos; in vec3 vNor; in vec4 vCol; in float vBase; out vec4 o;
void main() {
  vec3 c = light(vCol.rgb, normalize(vNor)) + vCol.rgb * vCol.a * (0.25 + 1.9 * uNight);
  float u = unseen(vPos.xz);
  c = mix(c, mistColor(), u * 0.82);
  o = vec4(distanceFog(c, vPos), 1.0);
}`;

// Grass tufts near the walker: worn ground flattens and shortens them, so a path is felt as well as seen.
export const GRASS_VS = `${COMMON}
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol;
layout(location=3) in vec4 aInst; layout(location=4) in vec4 aInst2;
uniform vec3 uPlayer;
out vec3 vPos; out vec3 vCol; out float vFade;
void main() {
  float w = texture(uWear, aInst.xz / 2048.0).r;
  float keep = 1.0 - smoothstep(0.06, 0.4, w);
  float dp = length(aInst.xz - uPlayer.xz);
  float press = smoothstep(1.8, 0.4, dp);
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

export const GRASS_FS = `${COMMON}
in vec3 vPos; in vec3 vCol; in float vFade; out vec4 o;
void main() { if (vFade < 0.5) discard; vec3 c = light(vCol, vec3(0, 1, 0));
  c = mix(c, mistColor(), unseen(vPos.xz) * 0.85); o = vec4(distanceFog(c, vPos), 1.0); }`;

export const WATER_VS = `${COMMON}
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol;
out vec3 vPos; out vec4 vCol;
void main() { vPos = aPos; vCol = aCol; gl_Position = uViewProj * vec4(aPos, 1.0); }`;

export const WATER_FS = `${COMMON}
uniform vec3 uZenith; uniform vec3 uHorizon;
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
  c = mix(c, mistColor(), unseen(vPos.xz) * 0.85);
  o = vec4(distanceFog(c, vPos), 0.86);
}`;

export const SKY_VS = `
layout(location=0) in vec3 aPos; out vec2 vNdc;
void main() { vNdc = aPos.xy; gl_Position = vec4(aPos.xy, 0.9999, 1.0); }`;

export const SKY_FS = `
uniform mat4 uInvViewProj; uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uZenith; uniform vec3 uHorizon;
uniform vec3 uFogCol; uniform float uCloud; uniform float uTime; uniform float uNight; uniform float uDusk;
in vec2 vNdc; out vec4 o;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p *= 2.07; a *= 0.5; } return s; }
void main() {
  vec4 a = uInvViewProj * vec4(vNdc, 1.0, 1.0), b = uInvViewProj * vec4(vNdc, -1.0, 1.0);
  vec3 dir = normalize(a.xyz / a.w - b.xyz / b.w);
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

// Glow points: lamp flames, lit windows and lanterns, drawn additively so night roads read from afar.
export const GLOW_VS = `
uniform mat4 uViewProj; uniform float uScreenH; uniform vec3 uCam;
layout(location=0) in vec3 aPos; layout(location=2) in vec4 aCol;
out vec4 vCol;
void main() { gl_Position = uViewProj * vec4(aPos, 1.0); float d = length(aPos - uCam);
  gl_PointSize = clamp(aCol.a * uScreenH * 2.4 / max(d, 1.0), 2.5, 90.0); vCol = aCol; }`;

export const GLOW_FS = `
uniform float uNight; in vec4 vCol; out vec4 o;
void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r = dot(p, p); if (r > 1.0) discard;
  float g = exp(-r * 4.0) + exp(-r * 18.0) * 1.5; o = vec4(vCol.rgb * g * (0.15 + uNight), 1.0); }`;
