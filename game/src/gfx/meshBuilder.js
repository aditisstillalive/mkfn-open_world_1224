// A modelling kit: boxes, cylinders, spheres, lathes, limbs, roofs in a movable frame.
const TAU = Math.PI * 2, BOX_FACES = [[4, 7, 6, 5], [0, 1, 2, 3], [3, 2, 6, 7], [1, 0, 4, 5], [2, 1, 5, 6], [0, 3, 7, 4]];
const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
export const corners = (x, z) => [[-x, -z], [x, -z], [-x, z], [x, z]];
/** Local (px, py, pz) to a footprint at (x, y, z) turned ry. */
export const turn = (x, y, z, ry) => { const c = Math.cos(ry), s = Math.sin(ry); return (px, py, pz) => [x + c * px + s * pz, y + py, z - s * px + c * pz]; };

export class MeshBuilder {
  constructor() { this.v = []; this.at(); }
  at(x = 0, y = 0, z = 0, ry = 0, s = 1, rx = 0) { this.frame = { x, y, z, ry, s, rx }; return this; }
  _xn(x, y, z) {
    const f = this.frame, c = Math.cos(f.ry), s = Math.sin(f.ry), cx = Math.cos(f.rx), sx = Math.sin(f.rx);
    const y1 = y * cx - z * sx, z1 = y * sx + z * cx;
    return [c * x + s * z1, y1, -s * x + c * z1];
  }
  _xf(x, y, z) {
    const f = this.frame, p = this._xn(x, y, z);
    return [f.x + p[0] * f.s, f.y + p[1] * f.s, f.z + p[2] * f.s];
  }
  tri(a, b, c, col, e = 0) {
    const n = cross(sub(b, a), sub(c, a)), l = Math.hypot(...n) || 1, N = n.map((q) => q / l);
    return this.triN(a, b, c, N, N, N, col, e);
  }
  triN(a, b, c, na, nb, nc, col, e = 0) {
    for (const [p, n] of [[a, na], [b, nb], [c, nc]]) {
      const P = this._xf(...p), N = this._xn(...n);
      this.v.push(P[0], P[1], P[2], N[0], N[1], N[2], col[0], col[1], col[2], e);
    }
    return this;
  }
  quad(a, b, c, d, col, e) { return this.tri(a, b, c, col, e).tri(a, c, d, col, e); }
  /** Box on (x,y,z), sx·sy·sz, turned ry. */
  box(x, y, z, sx, sy, sz, col, e = 0, ry = 0) {
    const hx = sx / 2, hz = sz / 2, P = turn(x, y, z, ry);
    const p = [0, sy].flatMap((py) => [P(-hx, py, -hz), P(hx, py, -hz), P(hx, py, hz), P(-hx, py, hz)]);
    for (const f of BOX_FACES) this.quad(...f.map((i) => p[i]), col, e);
    return this;
  }
  /** Tapered cylinder (r1 base, r2 top; 0 a cone). */
  cyl(x, y, z, r1, r2, h, seg, col, e = 0, caps = true) {
    const rim = (i, r, dy) => { const a = (i / seg) * TAU; return [x + Math.cos(a) * r, y + dy, z + Math.sin(a) * r]; };
    const top = [x, y + h, z], base = [x, y, z];
    for (let i = 0; i < seg; i++) {
      const b0 = rim(i, r1, 0), b1 = rim(i + 1, r1, 0), t0 = rim(i, r2, h), t1 = rim(i + 1, r2, h);
      if (r2 > 0) this.quad(b0, t0, t1, b1, col, e); else this.tri(b0, top, b1, col, e);
      if (caps && r2 > 0) this.tri(top, t1, t0, col, e);
      if (caps) this.tri(base, b0, b1, col, e);
    }
    return this;
  }
  /** Low sphere, squashed by sy. */
  sphere(x, y, z, r, col, seg = 8, sy = 1, e = 0) {
    const rings = Math.max(3, seg >> 1);
    const P = (i, j) => { const th = (j / rings) * Math.PI, ph = (i / seg) * TAU; return [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)]; };
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
      const n = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)];
      const p = n.map((q) => [x + q[0] * r, y + q[1] * r * sy, z + q[2] * r]);
      if (j > 0) this.triN(p[0], p[1], p[2], n[0], n[1], n[2], col, e);
      if (j < rings - 1) this.triN(p[0], p[2], p[3], n[0], n[2], n[3], col, e);
    }
    return this;
  }
  /** Profile [[radius, y], …] turned about y; sx/sz oval, folds/fold ripple (strongest at the top ring, or the first with base), hem waves the first ring, cap:false leaves ends open, arc [a0, a1] turns only part way. */
  lathe(x, y, z, prof, seg, col, { sx = 1, sz = 1, folds = 0, fold = 0, base = false, hem = 0, cap = true, arc = [0, TAU] } = {}) {
    const m = prof.length - 1, w = (k) => fold * (base ? 1 - k / m : k / m), A = (i) => arc[0] + (i / seg) * (arc[1] - arc[0]);
    const ring = (k, i) => {
      const a = A(i), r = prof[k][0] * (1 + w(k) * Math.sin(a * folds));
      return [x + Math.cos(a) * r * sx, y + prof[k][1] + (k ? 0 : hem * Math.cos(a * folds)), z + Math.sin(a) * r * sz];
    };
    // smooth normals, turned by the folds' slope so pleats shade
    const nrm = (k, i) => {
      const a = A(i), k0 = Math.max(0, k - 1), k1 = Math.min(m, k + 1), f = w(k), q = f * folds * Math.cos(a * folds) / (1 + f * Math.sin(a * folds));
      const dr = prof[k1][0] - prof[k0][0], dy = prof[k1][1] - prof[k0][1] || 1e-3, l = Math.hypot(dr, dy);
      return [(Math.cos(a) + q * Math.sin(a)) * dy / l / sx, -dr / l, (Math.sin(a) - q * Math.cos(a)) * dy / l / sz];
    };
    for (let k = 0; k < m; k++) for (let i = 0; i < seg; i++) {
      const q = [[k, i], [k, i + 1], [k + 1, i + 1], [k + 1, i]], p = q.map((c) => ring(...c)), n = q.map((c) => nrm(...c));
      this.triN(p[0], p[2], p[1], n[0], n[2], n[1], col).triN(p[0], p[3], p[2], n[0], n[3], n[2], col);
    }
    const top = prof[m], bot = prof[0];
    if (cap && top[0] > 0) this.cyl(x, y + top[1], z, top[0] * sx * 0.999, 0, 0.001, seg, col, 0, false);
    if (cap && bot[0] > 0) for (let i = 0; i < seg; i++) this.tri([x, y + bot[1], z], ring(0, i + 1), ring(0, i), col);
    return this;
  }
  /** A lathe whose axis runs a→b (in the current frame); profile [r, t, e]: height t of the length plus e metres. */
  tube(a, b, prof, seg, col, o) {
    const f = this.frame, A = this._xf(...a), d = sub(this._xf(...b), A), L = Math.hypot(...d);
    this.at(...A, Math.atan2(d[0], d[2]), 1, Math.acos(d[1] / L)).lathe(0, 0, 0, prof.map(([r, t, e = 0]) => [r * f.s, t * L + e * f.s]), seg, col, o);
    this.frame = f; return this;
  }
  /** A tapered limb from a (r1) to b (r2), ball-ended. */
  limb(a, b, r1, r2, col, seg = 7) {
    const d = sub(b, a), L = Math.hypot(...d), u = d.map((q) => q / L);
    let v = cross(u, Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]); const lv = Math.hypot(...v); v = v.map((q) => q / lv); const w = cross(u, v);
    const P = (s, ang, r) => { const c = Math.cos(ang) * r, sn = Math.sin(ang) * r; return [0, 1, 2].map((k) => a[k] + d[k] * s + v[k] * c + w[k] * sn); };
    const N = (ang) => [0, 1, 2].map((k) => v[k] * Math.cos(ang) + w[k] * Math.sin(ang));
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * TAU, a1 = ((i + 1) / seg) * TAU;
      this.triN(P(0, a0, r1), P(1, a0, r2), P(1, a1, r2), N(a0), N(a0), N(a1), col).triN(P(0, a0, r1), P(1, a1, r2), P(0, a1, r1), N(a0), N(a1), N(a1), col);
    }
    const rs = Math.max(5, seg - 1);
    return this.sphere(...a, r1, col, rs).sphere(...b, r2, col, rs);
  }
  /** Gable roof over w·d, eaves at y, ridge h above, along x. */
  roof(x, y, z, w, d, h, col, ry = 0, over = 0.4) {
    const hx = w / 2 + over, hz = d / 2 + over, P = turn(x, y, z, ry), end = col.map((q) => q * 0.85);
    const a = P(-hx, 0, -hz), b = P(hx, 0, -hz), c = P(hx, 0, hz), dd = P(-hx, 0, hz), r0 = P(-hx, h, 0), r1 = P(hx, h, 0);
    return this.quad(a, r0, r1, b, col).quad(c, r1, r0, dd, col).tri(dd, r0, a, end).tri(b, r1, c, end);
  }
  data() { return new Float32Array(this.v); }
}
