// GLSL for every pass, sharing light and fog.

const NOISE = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;

const COMMON = `
uniform mat4 uViewProj; uniform vec3 uCam, uSun, uSunCol, uAmb, uFogCol; uniform float uFogDen, uTime, uNight; uniform vec4 uPool[12];
// warm light round the night's lamps and windows (s: reach)
vec3 pool(vec3 p, vec3 c, float s) { vec3 o = vec3(0); if (uNight > 0.02) for (int i = 0; i < 12; i++) { vec3 d = p - uPool[i].xyz;
  o += c * uNight * exp(-dot(d, d) / (uPool[i].w * uPool[i].w * s)); } return o; }
uniform sampler2D uWear, uMist, uHeight;${NOISE}
vec3 distanceFog(vec3 c, vec3 wp) {
  float d = length(wp - uCam);
  float f = 1.0 - exp(-pow(d * uFogDen, 1.35));
  // far ridges go cool and blue-violet in layers of haze
  vec3 fc = mix(uFogCol, uFogCol * vec3(0.72, 0.76, 1.0) + vec3(0.04, 0.03, 0.1), smoothstep(500.0, 1600.0, d) * (1.0 - uNight));
  return mix(c, fc, clamp(f, 0.0, 1.0));
}
float unseen(vec2 xz) { return (1.0 - smoothstep(0.25, 0.85, texture(uMist, xz / 2048.0).r)) * (1.0 - 0.75 * smoothstep(380.0, 1100.0, length(xz - uCam.xz))); }
// mist along the view ray where it runs low (< ~20 m) over unseen ground: a bank that hides what
// stands low, while landmarks and far hills rise above it
float mistAlong(vec3 wp) {
  vec3 d = wp - uCam; float m = 0.0;
  for (int i = 0; i < 6; i++) { float t = (float(i) + 0.5) / 6.0; vec3 p = uCam + d * t;
    m += unseen(p.xz) * (1.0 - smoothstep(6.0, 22.0, p.y - texture(uHeight, p.xz / 2048.0).r)) * (1.0 - 0.8 * smoothstep(600.0, 1500.0, length(d) * t)); }
  return 1.0 - exp(-m / 6.0 * length(d) / 70.0);
}
vec3 mistColor() { return mix(uFogCol, vec3(0.93, 0.94, 0.96), 0.55) * (0.35 + 0.65 * (1.0 - uNight)) + vec3(0.03, 0.04, 0.07) * uNight; }
vec3 light(vec3 col, vec3 n) {
  float d = max(dot(n, uSun), 0.0);
  float sky = 0.6 + 0.4 * n.y;
  return col * (uAmb * sky + uSunCol * d * 1.15);
}`;

// attributes bound by name in makeProgram
const VS = `${COMMON}
in vec3 aPos, aNor; in vec4 aCol, aInst, aInst2, aInst3; out vec3 vPos, vNor; out vec4 vCol;`;
const FS = `${COMMON}
in vec3 vPos, vNor; in vec4 vCol; out vec4 o;`;
// mist of strength `k` over colour c, then distance fog
const fogged = (k, a = '1.0') => `c = mix(c, mistColor(), ${k});
  o = vec4(distanceFog(c, vPos), ${a});`;
const litFS = (pre, k, a = '1.0') => `${FS}${pre}
void main() {
  vec3 n = normalize(vNor), v = normalize(uCam - vPos);
  vec3 c = light(vCol.rgb, n) + vCol.rgb * vCol.a * (0.25 + 0.85 * uNight);
  // warm rim, strongest against a low sun; figures (uRim) catch it more
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0 + uRim);
  c += uSunCol * vec3(1.0, 0.82, 0.6) * rim * (0.12 + 0.9 * max(dot(-v, uSun), 0.0)) * (0.8 + uRim * 1.5 * (1.0 - smoothstep(0.15, 0.6, uSun.y)));
  ${fogged(k, a)}
}`;

// water uses it too (vPos, vCol)
// per vertex, the village whose ring of fields it lies in (or -1)
const TERRAIN_VS = `${VS}
uniform vec4 uVil[6]; flat out int vVil;
void main() {
  vPos = aPos; vNor = aNor; vCol = aCol; gl_Position = uViewProj * vec4(aPos, 1.0); vVil = -1;
  for (int n = 0; n < 6; n++) { float r = length(aPos.xz - uVil[n].xy); if (r > 45.0 && r < 190.0) vVil = n; }
}`;

const TERRAIN_FS = `${FS}
uniform sampler2D uField; uniform vec4 uVil[6]; flat in int vVil;
void main() {
  vec2 uv = vPos.xz / 2048.0;
  float n1 = vnoise(vPos.xz * 0.35), n2 = vnoise(vPos.xz * 0.05);
  vec3 base = vCol.rgb * (0.88 + 0.2 * n2 + 0.08 * n1);
  // open grass: dry patches, lush clumps, sheep tracks along a slope's contours
  float gm = (1.0 - vCol.a) * smoothstep(0.08, 0.16, vCol.g - vCol.b) * step(float(vVil), -0.5), fw = fwidth(vPos.y / 5.0);
  base = mix(base, base * vec3(1.3, 1.12, 0.62), gm * 0.55 * smoothstep(0.5, 0.75, vnoise(vPos.xz * 0.021) * 0.75 + n1 * 0.25));
  base *= 1.0 - gm * 0.16 * smoothstep(0.55, 0.85, vnoise(vPos.xz * 0.11)) * (1.0 - smoothstep(0.3, 1.5, fwidth(vPos.x)));
  gm *= (1.0 - smoothstep(0.0, 0.04 + fw, abs(fract(vPos.y / 5.0 + vnoise(vPos.xz * 0.013) * 1.5) - 0.5))) * smoothstep(0.002, 0.015, 1.0 - normalize(vNor).y) * smoothstep(0.5, 0.7, vnoise(vPos.xz * 0.009 + 7.0));
  base = mix(base, vec3(0.66, 0.58, 0.38), gm * 0.6 * (1.0 - smoothstep(0.08, 0.4, fw)));
  // strip fields: crop from the grid, rows along each strip
  if (vVil >= 0) {
    int n = vVil; vec2 d = vPos.xz - uVil[n].xy; float r = length(d);
    vec2 q = vec2(d.x * uVil[n].z - d.y * uVil[n].w, d.x * uVil[n].w + d.y * uVil[n].z) / vec2(34.0, 22.0), cell = floor(q), f = q - cell;
    float kind = texelFetch(uField, ivec2(n * 16 + int(cell.x) + 8, int(cell.y) + 10), 0).r * 4.25;
    if (kind > 0.5 && r > 62.0 && r < 170.0) {
      float edge = min(min(f.x, 1.0 - f.x) * 34.0, min(f.y, 1.0 - f.y) * 22.0), fw = fwidth(vPos.x) + fwidth(vPos.z);
      float rows = 1.0 - 0.2 * (0.5 + 0.5 * sin(f.y * 52.8)) * (1.0 - smoothstep(0.4, 1.6, fw));
      vec3 crop = kind < 1.5 ? vec3(0.8, 0.68, 0.34) : kind < 2.5 ? vec3(0.46, 0.35, 0.24) : vec3(0.4, 0.55, 0.22);
      base = mix(base, crop * rows * (0.92 + 0.16 * n1), 0.88 * smoothstep(0.5, 1.8 + fw * 2.5, edge) * (1.0 - vCol.a)); // edges widen with the pixel footprint, so far strips do not alias
    }
  }
  // grass → bent → earth → road; busy wear hides bent grass by roads and on a road's core
  // two soft wheel lines, one each side of the road's crown
  float w = texture(uWear, uv).r, n3 = vnoise(vPos.xz * 1.7), n4 = vnoise(vPos.xz * 4.3), grain = n1 * 0.6 + n3 * 0.4;
  float near = w, ws = w;
  if (w > 0.02) for (int k = 0; k < 4; k++) {
    vec2 d = vec2(cos(float(k) * 1.5708), sin(float(k) * 1.5708));
    near = max(near, max(texture(uWear, uv + d * 0.004).r, texture(uWear, uv - d * 0.004).r));
    if (w > 0.7) ws += texture(uWear, uv + d * 0.0008).r;
  }
  ws = w > 0.7 ? ws / 5.0 : w;
  // the road's shoulder, darker where the filtered wear falls away
  float edge = (1.0 - smoothstep(0.8, 0.95, ws)) * smoothstep(0.5, 0.65, w);
  vec3 bent = mix(base, vec3(0.84, 0.78, 0.5), 0.45) * (0.97 + 0.12 * n3);
  vec3 earth = vec3(0.5, 0.4, 0.28) * (0.8 + 0.3 * grain);
  // near the eye: a fine detail layer, deeper ruts and a crisp, broken edge where path meets grass (all gone by 60 m)
  float nd = 1.0 - smoothstep(25.0, 60.0, length(vPos - uCam)), fine = vnoise(mat2(0.8, 0.6, -0.6, 0.8) * vPos.xz * 9.3) * 0.5 + vnoise(mat2(0.5, -0.87, 0.87, 0.5) * vPos.xz * 17.1) * 0.3 + vnoise(vPos.xz * 31.7) * 0.2;
  float rut = exp(-pow((ws - 0.93) / 0.035, 2.0)) * (0.7 + 0.3 * n3);
  vec3 road = mix(vec3(0.7, 0.63, 0.49), vec3(0.86, 0.8, 0.66), grain) * (1.0 - (0.24 + 0.3 * nd) * rut) * (1.0 - 0.16 * edge);
  vec2 sc = vPos.xz * 2.6, sf = fract(sc) - 0.5;
  road = mix(road, vec3(0.58, 0.57, 0.53) * (0.85 + 0.4 * sf.y), step(0.93, hash(floor(sc))) * (1.0 - smoothstep(0.2, 0.36, length(sf))));
  vec3 c = mix(base, bent, smoothstep(0.03, 0.22, w + (n3 - 0.5) * 0.08) * (1.0 - smoothstep(0.35, 0.7, near)));
  float ew = mix(0.29, 0.07, nd), eb = w + (grain - 0.5) * 0.2 + (n4 - 0.5) * 0.22 + (fine - 0.5) * 0.25 * nd;
  c = mix(c, earth, smoothstep(0.305 - ew, 0.305 + ew, eb));
  c = mix(c, road, smoothstep(0.5, 0.9, w + (grain - 0.5) * 0.14 + (n4 - 0.5) * 0.16) * (1.0 - vCol.a * 0.5));
  // boot prints pressed into bent grass and soft earth
  vec2 pc = vPos.xz * 2.4, pf = fract(pc) - 0.5;
  float print = step(0.8, hash(floor(pc) + 3.1)) * (1.0 - smoothstep(0.16, 0.3, length(pf * vec2(1.0, 0.55))));
  c *= 1.0 - (0.25 + 0.2 * nd) * print * smoothstep(0.05, 0.18, w) * (1.0 - smoothstep(0.28, 0.45, w));
  c *= 1.0 + (fine - 0.5) * 0.16 * nd;
  c = light(c, normalize(vNor));
  // warm pools on the ground under lit windows and lamps
  c += pool(vPos, c * vec3(1.6, 1.05, 0.5), 1.0);
  float wisp = vnoise(vPos.xz * 0.012 + uTime * 0.006) * 0.6 + vnoise(vPos.xz * 0.05) * 0.4;
  ${fogged('max(unseen(vPos.xz) * (0.62 + 0.3 * wisp), 0.92 * mistAlong(vPos))')}
  // aerial perspective: near ridges darker, browner; far ones paler, bluer; haze pooled low; faces to a low sun warm
  float d = length(vPos - uCam), a = smoothstep(350.0, 900.0, d) * (1.0 - uNight), sl = dot(normalize(vNor), uSun);
  o.rgb *= mix(vec3(1), mix(vec3(0.8, 0.77, 0.68), vec3(1.04, 1.07, 1.2), smoothstep(900.0, 1800.0, d)), a) * (1.0 - a * 0.3 * smoothstep(0.1, -0.5, sl));
  o.rgb = mix(o.rgb, uFogCol, a * 0.4 * (1.0 - smoothstep(20.0, 200.0, vPos.y))) + a * uSunCol * vec3(0.3, 0.18, 0.09) * smoothstep(-0.1, 0.5, sl) * (1.0 - smoothstep(0.15, 0.45, uSun.y));
}`;

// uDrop > 0 casts a vertex along the sun onto the ground
const DROP = `uniform float uDrop;
vec3 drop(vec3 w) { if (uDrop == 0.0) return w; vec3 q = w - uSun * (w.y - texture(uHeight, w.xz / 2048.0).r) / max(uSun.y, 0.15);
  return vec3(q.x, texture(uHeight, q.xz / 2048.0).r + 0.3, q.z); }`;
const MODEL_VS = `${VS}
uniform mat4 uModel;${DROP}
void main() { vec4 wp = uModel * vec4(aPos, 1.0); wp.xyz = drop(wp.xyz); vPos = wp.xyz; vNor = mat3(uModel) * aNor; vCol = aCol; gl_Position = uViewProj * wp; }`;

// lamplight spills onto walls and people
const POOLS = '  c += pool(vPos, vCol.rgb * vec3(0.42, 0.29, 0.14), 0.8);\n';
// uShadow > 0 draws the model as its cast shadow
const SHADE = 'void main() {\n  if (uShadow > 0.0) { o = vec4(0.06, 0.09, 0.2, uShadow * (1.0 - smoothstep(250.0, 800.0, length(vPos - uCam)))); return; }';
// a dust puff (uFade > 0): flat pale colour, alpha falling smoothly to nothing at its rim, measured from its centre uPuff (xyz, radius)
const MODEL_FS = litFS('\nuniform float uBaseY, uMistOff, uShadow, uRim, uFade; uniform vec4 uPuff;',
  'max(unseen(vPos.xz) * (1.0 - smoothstep(2.0, 16.0, vPos.y - uBaseY)) * 0.6, 0.92 * mistAlong(vPos)) * (1.0 - uMistOff)', 'uFade > 0.0 ? (1.0 - uFade) * pow(1.0 - smoothstep(0.0, 1.0, length(cross(vPos - uCam, normalize(uPuff.xyz - uCam))) / uPuff.w), 2.0) : 1.0')
  .replace('  c = mix(c, mistColor()', '  if (uFade > 0.0) c = vCol.rgb * (uAmb + uSunCol * 0.7);\n  c = mix(c, mistColor()')
  .replace('void main() {', SHADE).replace('  c += uSunCol', POOLS + '  c += uSunCol');

// aInst (x,y,z,yaw), aInst2 (scale,r,g,b), aInst3 (sway)
const SCATTER_VS = `${VS}${DROP}
void main() {
  float c = cos(aInst.w), s = sin(aInst.w);
  vec3 p = aPos * aInst2.x;
  // wear clears grass and gorse; far grass shows past the near tufts; on the coarser ground drawn far off, trees deeper
  float dc = length(aInst.xz - uCam.xz) + 60.0;
  if (aInst3.x > 0.0 && aInst3.x < 0.9) p *= (1.0 - smoothstep(0.1, 0.45, texture(uWear, aInst.xz / 2048.0).r)) * (abs(aInst3.x - 0.5) < 0.01 ? smoothstep(100.0, 130.0, dc) : 1.0);
  float sway = aInst3.x * aPos.y * 0.02 * sin(uTime * 1.3 + aInst.x * 0.1 + aInst.z * 0.13);
  p = vec3(c * p.x + s * p.z + sway, p.y, -s * p.x + c * p.z);
  vec3 wp = drop(p + aInst.xyz + vec3(0, (dc > 1000.0 ? aInst3.w : dc > 520.0 ? aInst3.z : dc > 230.0 ? aInst3.y : 0.0) - step(0.9, aInst3.x) * clamp((dc - 500.0) * 0.008, 0.0, 5.0) * aInst2.x, 0));
  vPos = wp; vNor = vec3(c * aNor.x + s * aNor.z, aNor.y, -s * aNor.x + c * aNor.z);
  vCol = vec4(aCol.rgb * aInst2.yzw, aCol.a);
  gl_Position = uViewProj * vec4(wp, 1.0);
}`;

// near trees rise out of the mist bank as the land does; far ones keep to their ground's
const SCATTER_FS = litFS('\nuniform float uShadow; const float uRim = 0.0;', 'max(unseen(vPos.xz) * mix(0.7 - 0.52 * smoothstep(1.0, 12.0, vPos.y - gy), 0.9, far), 0.92 * mistAlong(mix(vPos, vec3(vPos.x, gy, vPos.z), far)))').replace('void main() {', SHADE)
  .replace('c = mix(c, mistColor()', 'float gy = texture(uHeight, vPos.xz / 2048.0).r, d = length(vPos - uCam), far = smoothstep(150.0, 400.0, d);\n  c = mix(c, mistColor(), 0.45 * smoothstep(650.0, 1200.0, d) * (1.0 - uNight));\n  c = mix(c, mistColor()');

// grass near the walker; wear flattens it
const GRASS_VS = `${COMMON}
in vec3 aPos; in vec4 aCol, aInst, aInst2; uniform vec3 uPlayer;
out vec3 vPos, vCol; out float vFade;
void main() {
  // tufts give way unevenly at a path's edge
  float keep = 1.0 - smoothstep(0.08, 0.6, texture(uWear, aInst.xz / 2048.0).r + (hash(aInst.xz) - 0.5) * 0.35);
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
uniform vec3 uZenith, uHorizon; uniform vec4 uSplash;
in vec3 vPos; in vec4 vCol; out vec4 o;
void main() {
  // two ripple layers tilt the normal to mirror the sky; running water (vCol.a) foams at the crests
  vec2 q = vPos.xz * 0.3 + vec2(uTime * 0.5 * vCol.a, uTime * 0.11), q2 = vPos.xz * vec2(1.1, 0.8) - vec2(uTime * 0.21, uTime * 0.9 * vCol.a);
  float r1 = vnoise(q), r2 = vnoise(q2);
  vec3 n = normalize(vec3((r1 - 0.5) + (r2 - 0.5) * 0.6, 2.2, (vnoise(q + 7.3) - 0.5) + (vnoise(q2 + 3.1) - 0.5) * 0.6));
  vec3 v = normalize(uCam - vPos), rv = reflect(-v, n);
  float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  vec3 deep = vec3(0.07, 0.17, 0.2) * (uAmb + uSunCol * 0.5);
  vec3 sky = mix(uHorizon, uZenith, clamp(rv.y * 2.2, 0.0, 1.0));
  vec3 c = mix(deep, sky, 0.3 + 0.6 * fres);
  // a pony in water (uSplash: x, z, heading, strength) churns rings and a wake
  vec2 sd = vPos.xz - uSplash.xy, fw = vec2(sin(uSplash.z), cos(uSplash.z));
  float sr = length(sd), foam = 0.0;
  if (uSplash.w > 0.0 && sr < 30.0) {
    float along = -dot(sd, fw), acr = abs(dot(sd, vec2(fw.y, -fw.x)));
    float ring = smoothstep(0.55, 0.95, 0.5 + 0.5 * sin(sr * 6.0 - uTime * 9.0)) * exp(-sr * 0.42);
    float wake = smoothstep(0.45, 0.8, vnoise(vec2(acr * 2.5, along * 0.5 - uTime * 3.0))) * exp(-acr * 0.6 - max(along, 0.0) * 0.1) * step(-0.6, along);
    // each hoof throws spray; the pony darkens the water under it
    float hooves = 0.0;
    for (int k = 0; k < 4; k++) { vec2 hp = fw * (k < 2 ? 0.6 : -0.6) + vec2(fw.y, -fw.x) * (k % 2 == 0 ? 0.22 : -0.22);
      float hr = length(sd - hp); hooves += exp(-hr * hr * 9.0) * 0.8 + (0.5 + 0.5 * sin(hr * 14.0 - uTime * 14.0 + float(k) * 1.7)) * exp(-hr * 2.2) * 0.6; }
    foam = clamp(ring * 0.55 + wake + hooves, 0.0, 1.0) * uSplash.w * smoothstep(0.15, 0.6, r2 * 0.7 + vnoise(vPos.xz * 3.0 - uTime) * 0.5);
    c *= 1.0 - 0.6 * exp(-dot(sd, sd) * 0.7) * uSplash.w;
  }
  foam = max(foam, max(smoothstep(0.82, 0.95, r1 * 0.6 + r2 * 0.6) * min(1.0, vCol.a) * 0.35, clamp(vCol.a - 1.0, 0.0, 1.0) * (0.45 + 0.4 * r2)));
  // foam and glints fade far off; mist lies on water too
  float near = 1.0 - smoothstep(150.0, 600.0, length(vPos - uCam));
  c = mix(c, vec3(0.92, 0.94, 0.94) * (uAmb + uSunCol * 0.7), foam * 0.9 * near);
  c = mix(vec3(0.22, 0.27, 0.24) * (uAmb + uSunCol * 0.6), c, near);
  vec3 h = normalize(uSun + v);
  c += uSunCol * pow(max(dot(n, h), 0.0), 120.0) * 1.4 * near;
  ${fogged('max(unseen(vPos.xz) * 0.85, 0.92 * mistAlong(vPos))', '0.86')}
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
  c += uSunCol * (smoothstep(0.99984, 0.99991, sd) * 7.0 + pow(sd, 900.0) * 0.8 + pow(sd, 12.0) * 0.35 + pow(sd, 3.0) * 0.12 * uDusk);
  // at night a pale moon with a soft ring
  c += vec3(0.85, 0.9, 1.0) * uNight * (smoothstep(0.99955, 0.9997, sd) * 1.6 + pow(sd, 220.0) * 0.12);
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

// glow points (lamps, windows), additive
const GLOW_VS = `
uniform mat4 uViewProj; uniform float uScreenH; uniform vec3 uCam;
in vec3 aPos; in vec4 aCol; out vec4 vCol;
void main() { gl_Position = uViewProj * vec4(aPos, 1.0); float d = length(aPos - uCam);
  gl_PointSize = clamp(aCol.a * uScreenH * 2.4 / max(d, 1.0), 2.5, 48.0); vCol = aCol; }`;

const GLOW_FS = `
uniform float uNight; in vec4 vCol; out vec4 o;
void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r = dot(p, p); if (r > 1.0) discard;
  float g = exp(-r * 4.0) + exp(-r * 18.0) * 1.5; o = vec4(vCol.rgb * g * (0.15 + uNight), 1.0); }`;

/** Vertex and fragment source of each program the renderer builds. */
export const PROGRAMS = {
  terrain: [TERRAIN_VS, TERRAIN_FS], model: [MODEL_VS, MODEL_FS], scatter: [SCATTER_VS, SCATTER_FS], grass: [GRASS_VS, GRASS_FS],
  water: [TERRAIN_VS, WATER_FS], sky: [SKY_VS, SKY_FS], glow: [GLOW_VS, GLOW_FS],
};
