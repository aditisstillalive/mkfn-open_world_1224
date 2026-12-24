// A tiny modelling kit: boxes, tapered cylinders, cones, spheres and gable roofs, each with a colour and a glow,
// placed in a movable frame. Every person, house, tower and tree in the game is built from these.

export class MeshBuilder {
  constructor() { this.v = []; this.frame = { x: 0, y: 0, z: 0, ry: 0, s: 1, rx: 0 }; }
  at(x = 0, y = 0, z = 0, ry = 0, s = 1, rx = 0) { this.frame = { x, y, z, ry, s, rx }; return this; }
  _xf(x, y, z) {
    const f = this.frame, c = Math.cos(f.ry), s = Math.sin(f.ry), cx = Math.cos(f.rx), sx = Math.sin(f.rx);
    const y1 = y * cx - z * sx, z1 = y * sx + z * cx;
    return [f.x + (c * x + s * z1) * f.s, f.y + y1 * f.s, f.z + (-s * x + c * z1) * f.s];
  }
  _xn(x, y, z) {
    const f = this.frame, c = Math.cos(f.ry), s = Math.sin(f.ry), cx = Math.cos(f.rx), sx = Math.sin(f.rx);
    const y1 = y * cx - z * sx, z1 = y * sx + z * cx;
    return [c * x + s * z1, y1, -s * x + c * z1];
  }
  tri(a, b, c, col, e = 0) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const A = this._xf(...a), B = this._xf(...b), C = this._xf(...c), N = this._xn(nx, ny, nz);
    for (const p of [A, B, C]) this.v.push(p[0], p[1], p[2], N[0], N[1], N[2], col[0], col[1], col[2], e);
  }
  /** Smooth-shaded triangle with per-vertex normals (for rounded heads and canopies). */
  triN(a, b, c, na, nb, nc, col, e = 0) {
    const P = [a, b, c].map((p) => this._xf(...p)), N = [na, nb, nc].map((n) => this._xn(...n));
    for (let i = 0; i < 3; i++) this.v.push(P[i][0], P[i][1], P[i][2], N[i][0], N[i][1], N[i][2], col[0], col[1], col[2], e);
  }
  quad(a, b, c, d, col, e) { this.tri(a, b, c, col, e); this.tri(a, c, d, col, e); }
  /** Box standing on (x,y,z), size sx·sy·sz, turned ry about its own centre. */
  box(x, y, z, sx, sy, sz, col, e = 0, ry = 0) {
    const hx = sx / 2, hz = sz / 2, c = Math.cos(ry), s = Math.sin(ry);
    const P = (px, py, pz) => [x + c * px + s * pz, y + py, z - s * px + c * pz];
    const p = [P(-hx, 0, -hz), P(hx, 0, -hz), P(hx, 0, hz), P(-hx, 0, hz), P(-hx, sy, -hz), P(hx, sy, -hz), P(hx, sy, hz), P(-hx, sy, hz)];
    this.quad(p[4], p[7], p[6], p[5], col, e); this.quad(p[0], p[1], p[2], p[3], col, e);
    this.quad(p[3], p[2], p[6], p[7], col, e); this.quad(p[1], p[0], p[4], p[5], col, e);
    this.quad(p[2], p[1], p[5], p[6], col, e); this.quad(p[0], p[3], p[7], p[4], col, e);
    return this;
  }
  /** Tapered cylinder (r1 at the base, r2 at the top; r2 = 0 makes a cone). */
  cyl(x, y, z, r1, r2, h, seg, col, e = 0, caps = true) {
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const b0 = [x + Math.cos(a0) * r1, y, z + Math.sin(a0) * r1], b1 = [x + Math.cos(a1) * r1, y, z + Math.sin(a1) * r1];
      const t0 = [x + Math.cos(a0) * r2, y + h, z + Math.sin(a0) * r2], t1 = [x + Math.cos(a1) * r2, y + h, z + Math.sin(a1) * r2];
      if (r2 > 0) this.quad(b0, t0, t1, b1, col, e); else this.tri(b0, [x, y + h, z], b1, col, e);
      if (caps && r2 > 0) this.tri([x, y + h, z], t1, t0, col, e);
      if (caps) this.tri([x, y, z], b0, b1, col, e);
    }
    return this;
  }
  /** Low sphere, squashed by sy, smooth-shaded. */
  sphere(x, y, z, r, col, seg = 8, sy = 1, e = 0) {
    const rings = Math.max(3, seg >> 1);
    const P = (i, j) => { const th = (j / rings) * Math.PI, ph = (i / seg) * Math.PI * 2; return [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)]; };
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
      const n = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)];
      const p = n.map((q) => [x + q[0] * r, y + q[1] * r * sy, z + q[2] * r]);
      if (j > 0) this.triN(p[0], p[1], p[2], n[0], n[1], n[2], col, e);
      if (j < rings - 1) this.triN(p[0], p[2], p[3], n[0], n[2], n[3], col, e);
    }
    return this;
  }
  /**
   * Lathe: a profile [[radius, y], …] (bottom to top) turned about a vertical axis at (x, y, z), smooth-shaded.
   * sx/sz stretch the section into an oval; folds/fold ripple the edge like cloth (count, depth as a fraction).
   */
  lathe(x, y, z, prof, seg, col, { sx = 1, sz = 1, folds = 0, fold = 0, e = 0 } = {}) {
    const ring = (k, i) => {
      const a = (i / seg) * Math.PI * 2, r = prof[k][0] * (1 + fold * Math.sin(a * folds) * (k / (prof.length - 1)));
      return [x + Math.cos(a) * r * sx, y + prof[k][1], z + Math.sin(a) * r * sz];
    };
    const nrm = (k, i) => {
      const a = (i / seg) * Math.PI * 2, k0 = Math.max(0, k - 1), k1 = Math.min(prof.length - 1, k + 1);
      const dr = prof[k1][0] - prof[k0][0], dy = prof[k1][1] - prof[k0][1] || 1e-3, l = Math.hypot(dr, dy);
      return [Math.cos(a) * dy / l / sx, -dr / l, Math.sin(a) * dy / l / sz];
    };
    for (let k = 0; k < prof.length - 1; k++) for (let i = 0; i < seg; i++) {
      const p = [ring(k, i), ring(k, i + 1), ring(k + 1, i + 1), ring(k + 1, i)], n = [nrm(k, i), nrm(k, i + 1), nrm(k + 1, i + 1), nrm(k + 1, i)];
      this.triN(p[0], p[2], p[1], n[0], n[2], n[1], col, e); this.triN(p[0], p[3], p[2], n[0], n[3], n[2], col, e);
    }
    const top = prof[prof.length - 1], bot = prof[0];
    if (top[0] > 0) this.cyl(x, y + top[1], z, top[0] * sx * 0.999, 0, 0.001, seg, col, e, false);
    if (bot[0] > 0) for (let i = 0; i < seg; i++) this.tri([x, y + bot[1], z], ring(0, i + 1), ring(0, i), col, e);
    return this;
  }
  /** A tapered rounded limb from point a (radius r1) to point b (r2), with ball ends: legs, necks, arms. */
  limb(a, b, r1, r2, col, seg = 7, e = 0) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d), u = d.map((v) => v / L);
    const t = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const cr = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    let v = cr(u, t); const lv = Math.hypot(...v); v = v.map((c) => c / lv); const w = cr(u, v);
    const P = (s, ang, r) => { const c = Math.cos(ang) * r, sn = Math.sin(ang) * r; return [a[0] + d[0] * s + v[0] * c + w[0] * sn, a[1] + d[1] * s + v[1] * c + w[1] * sn, a[2] + d[2] * s + v[2] * c + w[2] * sn]; };
    const N = (ang) => [v[0] * Math.cos(ang) + w[0] * Math.sin(ang), v[1] * Math.cos(ang) + w[1] * Math.sin(ang), v[2] * Math.cos(ang) + w[2] * Math.sin(ang)];
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      this.triN(P(0, a0, r1), P(1, a0, r2), P(1, a1, r2), N(a0), N(a0), N(a1), col, e);
      this.triN(P(0, a0, r1), P(1, a1, r2), P(0, a1, r1), N(a0), N(a1), N(a1), col, e);
    }
    this.sphere(a[0], a[1], a[2], r1, col, Math.max(5, seg - 1)); this.sphere(b[0], b[1], b[2], r2, col, Math.max(5, seg - 1));
    return this;
  }
  /** Gable roof over a w·d footprint whose eaves sit at y, ridge h above, along local x. */
  roof(x, y, z, w, d, h, col, ry = 0, over = 0.4) {
    const c = Math.cos(ry), s = Math.sin(ry), hx = w / 2 + over, hz = d / 2 + over;
    const P = (px, py, pz) => [x + c * px + s * pz, y + py, z - s * px + c * pz];
    const a = P(-hx, 0, -hz), b = P(hx, 0, -hz), cc = P(hx, 0, hz), dd = P(-hx, 0, hz), r0 = P(-hx, h, 0), r1 = P(hx, h, 0);
    this.quad(a, r0, r1, b, col); this.quad(cc, r1, r0, dd, col);
    this.tri(dd, r0, a, col.map((v) => v * 0.85)); this.tri(b, r1, cc, col.map((v) => v * 0.85));
    return this;
  }
  data() { return new Float32Array(this.v); }
}
