/* Tom's bike, in code. Everything is a loft: an aerofoil or rounded-box section swept along the outline of the approved flat drawing (its units, x right, y down,
   ground at 869), with true widths in mm. Tubes that meet are melted into each other (weld) so joins are filleted like one moulded piece.
   makeBike() -> { group, items, fit, pose }, itemsFor(set) -> names. See the end of the file for the table of items. */
import { T, U, S, px, py, paint, itemUniforms, rng, mix, clamp, LIGHT_GLSL } from './core.js';

/* ---------- small maths. Points are [x, y, z] in metres ---------- */
const { PI, sin, cos, abs, hypot, max, min, sqrt, floor, round, sign } = Math, TAU = PI * 2, MM = .001, u2 = PI / 2;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => hypot(a[0], a[1], a[2]), unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
const P3 = (x, y, z = 0) => [px(x), py(y), z * MM], ease = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }, dim = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const C = Object.fromEntries(Object.entries({ red: '#e5142c', deep: '#a80d26', white: '#fbf7f4', grey: '#b4abc9', ink: '#1d1926', black: '#2a2634', soot: '#15121c', carbon: '#1c1a26', alloy: '#3a3546', steel: '#c9c6d6', dull: '#6f6985', rust: '#8d5a3a', chain: '#a9764c', dirt: '#8a6a46', dust: '#7d7064', tape: '#c8203c', pink: '#f3a3a6', yellow: '#f2d21f', gold: '#b99874' }).map(([k, v]) => [k, hex(v)]));

/* Catmull-Rom through rows of numbers, n steps */
function resample(p, n) {
  const out = []; for (let k = 0; k <= n; k++) { const u = k / n * (p.length - 1), i = min(p.length - 2, floor(u)), t = u - i, a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c, t2 = t * t, t3 = t2 * t;
    out.push(b.map((_, j) => (2 * t3 - 3 * t2 + 1) * b[j] + (t3 - 2 * t2 + t) * (c[j] - a[j]) / 2 + (-2 * t3 + 3 * t2) * c[j] + (t3 - t2) * (e[j] - b[j]) / 2)); } return out;
}
/* the same curve with evenly spaced steps (by distance over the first three columns) */
function even(p, n) {
  const d = resample(p, (p.length - 1) * 12), L = [0]; for (let i = 1; i < d.length; i++) L.push(L[i - 1] + hypot(d[i][0] - d[i - 1][0], d[i][1] - d[i - 1][1], (d[i][2] || 0) - (d[i - 1][2] || 0)));
  const out = []; for (let k = 0, i = 1; k <= n; k++) { const s = L[L.length - 1] * k / n; while (i < d.length - 1 && L[i] < s) i++; const u = clamp((s - L[i - 1]) / (L[i] - L[i - 1] || 1)); out.push(d[i - 1].map((v, j) => v + (d[i][j] - v) * u)); } return out;
}
/* a station [x, y, up, down] is a centre line with the depth either side of it, as in the drawing. q = 1 is the upper edge, -1 the lower */
const edge = (st, q) => st.map((s, i) => { const a = st[i - 1] || s, b = st[i + 1] || s, L = hypot(b[0] - a[0], b[1] - a[1]) || 1, o = q >= 0 ? s[2] * q : s[3] * q; return [s[0] + (b[1] - a[1]) / L * o, s[1] - (b[0] - a[0]) / L * o]; });
const num = (v, u) => typeof v === 'function' ? v(u) : v;
/* values at even steps, eased between: keys([1, 2, 5])(.5) = 2 */
const keys = v => u => { const f = clamp(u) * (v.length - 1), i = min(v.length - 2, floor(f)), t = f - i; return v[i] + (v[i + 1] - v[i]) * t * t * (3 - 2 * t); };

/* ---------- Body: a swept section. C = centres, D = half depth (towards "up"), W = half width. th = 0 is the upper edge, 90 degrees the +W side ---------- */
class Body {
  constructor(Ce, D, W, { e = 2, sk = 0, k = .018, fine = 0 } = {}) { Object.assign(this, { C: Ce, D, W, n: Ce.length, e, sk, k, fine }); }
  /* from an upper and a lower outline in drawing units, half width in mm, z = sideways centre line in mm */
  static edges(top, bot, hw, o = {}) { const n = top.length, z = o.z || 0, Ce = [], D = [], W = []; for (let i = 0; i < n; i++) { const u = i / (n - 1), a = P3(...top[i]), b = P3(...bot[i]); Ce.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, num(z, u) * MM]); D.push([(a[0] - b[0]) / 2, (a[1] - b[1]) / 2, 0]); W.push([0, 0, num(hw, u) * MM]); } return new Body(Ce, D, W, o); }
  static tube(st, n, hw, o) { const s = resample(st, n); return Body.edges(edge(s, 1), edge(s, -1), hw, o); }
  /* along a path of metres. rad = mm, or [depth, width], or a function of u. up = first depth direction, or a function (i, p) giving it everywhere */
  static path(pts, rad, o = {}) {
    const n = pts.length, Tn = pts.map((p, i) => unit(sub(pts[min(n - 1, i + 1)], pts[max(0, i - 1)]))), D = [], W = []; let u0 = Array.isArray(o.up) ? o.up : abs(Tn[0][1]) > .9 ? [1, 0, 0] : [0, 1, 0];
    for (let i = 0; i < n; i++) { const want = typeof o.up === 'function' ? o.up(i, pts[i]) : u0, d = unit(add(want, Tn[i], -dot(want, Tn[i]))), w = cross(Tn[i], d), r = num(rad, i / (n - 1)), a = Array.isArray(r) ? r[0] : r, b = Array.isArray(r) ? r[1] : r; u0 = d; D.push(d.map(v => v * a * MM)); W.push(w.map(v => v * b * MM)); }
    return new Body(pts, D, W, o);
  }
  sec(u, th) { const e = num(this.e, u), sk = num(this.sk, u), c = cos(th), s = sin(th), q = 2 / e, a = sign(c) * abs(c) ** q; return [a, sign(s) * abs(s) ** q * (1 - sk * a) / (1 + sk * sk * .5)]; }
  mid(u) { const f = clamp(u) * (this.n - 1), i = min(this.n - 2, floor(f)); return lerp(this.C[i], this.C[i + 1], f - i); }
  at(u, th) { const [a, b] = this.sec(u, th), f = clamp(u) * (this.n - 1), i = min(this.n - 2, floor(f)), t = f - i, { C: c, D, W } = this, j = i + 1, r = [0, 0, 0]; for (let k = 0; k < 3; k++) r[k] = c[i][k] + (c[j][k] - c[i][k]) * t + (D[i][k] + (D[j][k] - D[i][k]) * t) * a + (W[i][k] + (W[j][k] - W[i][k]) * t) * b; return r; }
  normal(u, th) { const h = .5 / this.n, u0 = max(0, u - h), u1 = min(1, u + h), n = unit(cross(sub(this.at(u1, th), this.at(u0, th)), sub(this.at(u, th + .04), this.at(u, th - .04)))); return dot(n, sub(this.at(u, th), this.mid(u))) < 0 ? [-n[0], -n[1], -n[2]] : n; }
  prep() { // coarse copy for distance queries
    const m = min(this.n - 1, this.fine || 9), q = this.q = { m, c: [], d: [], w: [], t: [], e: [], s: [], lo: [9, 9, 9], hi: [-9, -9, -9] }; for (let i = 0; i <= m; i++) { const j = round(i / m * (this.n - 1)), u = j / (this.n - 1), D = this.D[j], W = this.W[j], r = hypot(len(D), len(W)); q.c.push(this.C[j]); q.d.push(D); q.w.push(W); const N = unit(cross(D, W)), g = sub(this.C[min(this.n - 1, j + 1)], this.C[max(0, j - 1)]); q.t.push(dot(N, g) < 0 ? dim(N, -1) : N); q.e.push(num(this.e, u)); q.s.push(num(this.sk, u)); for (let k = 0; k < 3; k++) { q.lo[k] = min(q.lo[k], this.C[j][k] - r); q.hi[k] = max(q.hi[k], this.C[j][k] + r); } } return q;
  }
  near(p, r) { const q = this.q || this.prep(); for (let k = 0; k < 3; k++) if (p[k] < q.lo[k] - r || p[k] > q.hi[k] + r) return false; return true; }
  dist(p) { // roughly how far p is outside the skin, metres
    const q = this.q || this.prep(), m = q.m; let bd = 1e9, bi = 0, bt = 0, ov = 0; // which section plane does p lie in?
    for (let i = 0, s0 = dot(sub(p, q.c[0]), q.t[0]); i < m; i++) { const s1 = dot(sub(p, q.c[i + 1]), q.t[i + 1]); let t = -1, o = 0; if (s0 >= 0 && s1 <= 0) t = s0 / (s0 - s1 || 1); else if (i === 0 && s0 < 0) { t = 0; o = -s0; } else if (i === m - 1 && s1 > 0) { t = 1; o = s1; } s0 = s1; if (t < 0) continue; const a = q.c[i], b = q.c[i + 1], X = p[0] - a[0] - (b[0] - a[0]) * t, Y = p[1] - a[1] - (b[1] - a[1]) * t, Z = p[2] - a[2] - (b[2] - a[2]) * t, d = X * X + Y * Y + Z * Z; if (d < bd) { bd = d; bi = i; bt = t; ov = o; } }
    if (bd > 1e8) return 1;
    const c = lerp(q.c[bi], q.c[bi + 1], bt), D = lerp(q.d[bi], q.d[bi + 1], bt), W = lerp(q.w[bi], q.w[bi + 1], bt), v = sub(p, c), lD = len(D), lW = len(W), a = dot(v, D) / (lD * lD), e = q.e[bi], s = q.s[bi], b = dot(v, W) / (lW * lW) / (1 - s * clamp(a, -1, 1)) * (1 + s * s * .5), rho = (abs(a) ** e + abs(b) ** e) ** (1 / e), r = hypot(a * lD, b * lW), d = rho < .05 ? -min(lD, lW) : r * (1 - 1 / rho);
    return ov > 0 ? (d > 0 ? hypot(d, ov) : ov) : d;
  }
}
/* Move a skin point out to where its tube and the others melt together. Returns [point, normal] */
function weld(p, n, self, list, tmax = .011) { // points buried deeper than tmax stay put: the other tube covers them
  const near = list.filter(b => b !== self && b.near(p, .045)); if (!near.length) return [p, n]; let t = 0, q = p;
  for (let i = 0; i < 6; i++) { let d = t; for (const b of near) { const k = min(self.k, b.k), v = b.dist(q), h = max(k - abs(d - v), 0) / k; d = min(d, v) - h * h * k / 4; } t = max(t - d, 0); if (t > tmax) return [p, n]; q = add(p, n, t); if (abs(d) < 2e-5) break; }
  let d = t, g = n; for (const b of near) { const k = min(self.k, b.k), v = b.dist(q), h = max(k - abs(d - v), 0) / k; if (h > 0 || v < d) { const e = 6e-4, gb = unit([b.dist([q[0] + e, q[1], q[2]]) - b.dist([q[0] - e, q[1], q[2]]), b.dist([q[0], q[1] + e, q[2]]) - b.dist([q[0], q[1] - e, q[2]]), b.dist([q[0], q[1], q[2] + e]) - b.dist([q[0], q[1], q[2] - e])]); g = v < d ? unit(lerp(gb, g, h / 2)) : unit(lerp(g, gb, h / 2)); d = min(d, v) - h * h * k / 4; } }
  return [q, g];
}

/* ---------- Geo: triangles that share one paint ---------- */
const W1 = [1, 1, 1];
function normals(R, wrap, loop, out) { // area-weighted vertex normals over a grid of rings, turned to face outwards
  const m = R.length, n = R[0].length, N = R.map(r => r.map(() => [0, 0, 0])), jm = wrap ? n : n - 1, im = loop ? m : m - 1; let way = 0;
  for (let i = 0; i < im; i++) { const A = R[i], B = R[(i + 1) % m], NA = N[i], NB = N[(i + 1) % m]; let cx = 0, cy = 0, cz = 0; if (!out) { for (const p of A) { cx += p[0]; cy += p[1]; cz += p[2]; } cx /= n; cy /= n; cz /= n; }
    for (let j = 0; j < jm; j++) { const k = (j + 1) % n, a = A[j], b = B[j], c = B[k], d = A[k], x1 = c[0] - a[0], y1 = c[1] - a[1], z1 = c[2] - a[2], x2 = d[0] - b[0], y2 = d[1] - b[1], z2 = d[2] - b[2], x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2; for (const v of [NA[j], NB[j], NB[k], NA[k]]) { v[0] += x; v[1] += y; v[2] += z; } way += out ? x * out[0] + y * out[1] + z * out[2] : x * (a[0] + c[0] - 2 * cx) + y * (a[1] + c[1] - 2 * cy) + z * (a[2] + c[2] - 2 * cz); } }
  const f = way < 0; for (const r of N) { for (const v of r) { const l = hypot(v[0], v[1], v[2]) * (f ? -1 : 1) || 1; v[0] /= l; v[1] /= l; v[2] /= l; } } for (const i of [0, m - 1]) { const r = R[i]; if (wrap && hypot(...sub(r[0], r[n >> 1])) < 1e-6) { const s = unit(N[i].reduce((a, b) => add(a, b), [0, 0, 0])); N[i] = r.map(() => s); } }
  return [N, f];
}
class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  get count() { return this.p.length / 3; }
  /* R = rings of points. col = rgb or (i, j, p, n) => rgb. out = wanted facing, for open patches. nrm = ready-made [normals, flipped] */
  skin(R, { wrap = true, loop = false, col = W1, out, nrm } = {}) {
    const [N, f] = nrm || normals(R, wrap, loop, out), m = R.length, n = R[0].length, b = this.count, { p, n: q, c, i: I } = this, fn = typeof col === 'function';
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const v = R[i][j], w = N[i][j], k = fn ? col(i, j, v, w) : col; p.push(v[0], v[1], v[2]); q.push(w[0], w[1], w[2]); c.push(k[0], k[1], k[2]); }
    for (let i = 0; i < (loop ? m : m - 1); i++) for (let j = 0; j < (wrap ? n : n - 1); j++) { const a = b + i * n + j, d = b + i * n + (j + 1) % n, e = b + (i + 1) % m * n + j, g = b + (i + 1) % m * n + (j + 1) % n; f ? I.push(a, g, e, a, d, g) : I.push(a, e, g, a, g, d); } return this;
  }
  /* loft a Body. seg points round it; round = [start, end] dome length in mm; cap = flat ends; list = bodies it melts into; col = rgb or (u, th, p, n) => rgb */
  body(B, { seg = 20, round: rd = [0, 0], cap = [0, 0], list, col = W1, capCol, tmax, mod, rows } = {}) {
    const R = [], us = [], ths = Array.from({ length: seg }, (_, j) => j / seg * TAU), ring = (u, off, s) => { const m = B.mid(u); return ths.map(t => { let p = B.at(u, t); if (s !== undefined) p = [m[0] + (p[0] - m[0]) * s + off[0], m[1] + (p[1] - m[1]) * s + off[1], m[2] + (p[2] - m[2]) * s + off[2]]; else if (mod) p = add(m, sub(p, m), mod(u, t)); return p; }); };
    const dome = (u, L) => { const t = unit(sub(u ? B.C[B.n - 1] : B.C[0], u ? B.C[B.n - 2] : B.C[1])), o = []; const K = L > 6 ? 4 : 2; for (let k = 1; k <= K; k++) { const f = k / K * u2; o.push(ring(u, t.map(v => v * L * MM * sin(f)), max(1e-5, cos(f)))); } return o; };
    if (rd[0]) for (const r of dome(0, rd[0]).reverse()) { R.push(r); us.push(0); } for (const u of Array.isArray(rows) ? rows : Array.from({ length: (rows || B.n - 1) + 1 }, (_, i) => i / (rows || B.n - 1))) { R.push(ring(u)); us.push(u); } if (rd[1]) for (const r of dome(1, rd[1])) { R.push(r); us.push(1); }
    const nrm = normals(R, true, false); if (list) R.forEach((r, i) => r.forEach((p, j) => { const w = weld(p, nrm[0][i][j], B, list, tmax); R[i][j] = w[0]; nrm[0][i][j] = w[1]; }));
    this.skin(R, { nrm, col: typeof col === 'function' ? (i, j, p, n) => col(us[i], ths[j], p, n) : col });
    cap.forEach((c, e) => { if (c) this.fan(e ? R[R.length - 1] : R[0], unit(sub(e ? B.C[B.n - 1] : B.C[0], e ? B.C[B.n - 2] : B.C[1])), capCol || (typeof col === 'function' ? col(e, 0, B.C[0], [0, 1, 0]) : col)); }); return this;
  }
  fan(r, n, col) { const m = r.reduce((a, p) => add(a, p, 1 / r.length), [0, 0, 0]), b = this.count, k = r.length, f = dot(cross(sub(r[0], m), sub(r[floor(k / 3)], m)), n) < 0; for (const v of [m, ...r]) { this.p.push(...v); this.n.push(...n); this.c.push(...col); } for (let i = 0; i < k; i++) { const a = b + 1 + i, c = b + 1 + (i + 1) % k; f ? this.i.push(b, c, a) : this.i.push(b, a, c); } return this; }
  /* a thin painted patch lying on a Body: map(v, w) -> [u, th], v and w 0..1. Drawn on both flanks unless one = true */
  decal(B, map, rows, cols, { lift = .5, list, col = W1, one, tmax } = {}) {
    for (const s of one ? [1] : [1, -1]) { const R = [], N = []; for (let i = 0; i <= rows; i++) { const r = [], q = []; for (let j = 0; j <= cols; j++) { const [u, th] = map(i / rows, j / cols), n0 = B.normal(u, th * s), [p, n] = list ? weld(B.at(u, th * s), n0, B, list, tmax) : [B.at(u, th * s), n0]; r.push(add(p, n, lift * MM)); q.push(n); } R.push(r); N.push(q); }
      let w = 0; for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) w += dot(cross(sub(R[i + 1][j + 1], R[i][j]), sub(R[i][j + 1], R[i + 1][j])), N[i][j]); this.skin(R, { wrap: false, col, nrm: [N, w < 0] }); } return this;
  }
  /* turned part about an axis along z through (x, y) in metres. prof = [[radius, z], ...] in mm; several profiles = creases between them */
  lathe(x, y, prof, { N = 24, col = W1, z = 0 } = {}) { const cs = Array.from({ length: N }, (_, k) => [cos(k / N * TAU), sin(k / N * TAU)]); for (const [i, pr] of (Array.isArray(prof[0][0]) ? prof : [prof]).entries()) { const R = pr.map(([r, h]) => cs.map(([c, s]) => [x + c * r * MM, y + s * r * MM, (z + h) * MM])), a = pr[0], b = pr[pr.length - 1]; this.latheSkin(R, pr, Array.isArray(col[0]) ? col[i] : col, x, y, z); } return this; }
  latheSkin(R, pr, col, x, y, z) { // facing comes from the profile's direction: walk it with the solid on the left (outer face top to bottom in z)
    const n = pr.length, pn = pr.slice(1).map((p, i) => { const dr = p[0] - pr[i][0], dz = p[1] - pr[i][1], l = hypot(dr, dz) || 1; return [-dz / l, dr / l]; }), vn = pr.map((_, i) => { const a = pn[max(0, i - 1)], b = pn[min(n - 2, i)], s = [a[0] + b[0], a[1] + b[1]], l = hypot(...s) || 1; return [s[0] / l, s[1] / l]; });
    const M = R[0].length, N = vn.map(([r, h]) => R[0].map((_, k) => [r * cos(k / M * TAU), r * sin(k / M * TAU), h])); this.skin(R, { nrm: [N, false], col }); }
  /* plate cut from an outline (drawing units, or a path string), z0..z1 mm, edge bevel mm */
  plate(d, z0, z1, { col = W1, bevel = 0, holes = [], side: sc = col, back = true } = {}) {
    const fix = q => { const p = (typeof q === 'string' ? outline(q) : q).map(v => [px(v[0]), py(v[1])]); let a = 0; p.forEach((v, i) => { const w = p[(i + 1) % p.length]; a += v[0] * w[1] - w[0] * v[1]; }); return a < 0 ? p.reverse() : p; }, O = fix(d), H = holes.map(h => fix(h).reverse()), B = bevel * MM; [z0, z1] = [min(z0, z1) * MM, max(z0, z1) * MM];
    const en = L => L.map((v, i) => { const w = L[(i + 1) % L.length], l = hypot(w[0] - v[0], w[1] - v[1]) || 1; return [(w[1] - v[1]) / l, -(w[0] - v[0]) / l]; }), inset = L => { const e = en(L); return L.map((v, i) => { const a = e[(i + L.length - 1) % L.length], b = e[i], k = B / max(.4, 1 + a[0] * b[0] + a[1] * b[1]); return [v[0] - (a[0] + b[0]) * k, v[1] - (a[1] + b[1]) * k]; }); };
    const { p, n, c, i: I } = this, quad = (a, b, za, zb, na, nb, h, inA, inB) => { const s = this.count; for (const [q, z, m] of [[a, za, na], [b, za, nb], [inB, zb, nb], [inA, zb, na]]) { p.push(q[0], q[1], z); const l = hypot(m[0], m[1], h) || 1; n.push(m[0] / l, m[1] / l, h / l); c.push(...sc); } I.push(s, s + 1, s + 2, s, s + 2, s + 3); };
    const all = [O, ...H], ins = all.map(L => B ? inset(L) : L); all.forEach((L, q) => { const e = en(L), m = L.length, J = ins[q]; for (let i = 0; i < m; i++) { const a = L[i], j = (i + 1) % m, b = L[j], f = e[i], pr = e[(i + m - 1) % m], nx = e[j], na = f[0] * pr[0] + f[1] * pr[1] > .7 ? [f[0] + pr[0], f[1] + pr[1]] : f, nb = f[0] * nx[0] + f[1] * nx[1] > .7 ? [f[0] + nx[0], f[1] + nx[1]] : f; quad(a, b, z0 + B, z1 - B, na, nb, 0, a, b); if (B) { quad(a, b, z1 - B, z1, na, nb, hypot(...na) * .9, J[i], J[j]); if (back) quad(J[i], J[j], z0, z0 + B, na, nb, -hypot(...na) * .9, a, b); } } });
    const flat = ins.flat(), tri = T.ShapeUtils.triangulateShape(ins[0].map(v => new T.Vector2(...v)), ins.slice(1).map(h => h.map(v => new T.Vector2(...v)))); for (const [z, s] of back ? [[z1, 1], [z0, -1]] : [[z1, 1]]) { const b = this.count; for (const v of flat) { p.push(v[0], v[1], z); n.push(0, 0, s); c.push(...col); } for (const t of tri) s > 0 ? I.push(b + t[0], b + t[1], b + t[2]) : I.push(b + t[0], b + t[2], b + t[1]); } return this;
  }
  bolt(x, y, z, r, h, col = C.steel, dir = 1) { const q = [[[0, h * .5], [r * .42, h * .5]], [[r * .46, h], [r * .88, h], [r, 0]]].map(a => dir > 0 ? a : a.map(v => [v[0], -v[1]]).reverse()); for (const [i, s] of q.entries()) this.lathe(px(x), py(y), s, { N: 9, z, col: i === 0 ? dim(col, .35) : col }); return this; }
  mark() { return [this.count, this.i.length]; }
  /* add a copy mirrored across the bike's centre plane of everything since the mark */
  mirror([v0, i0] = [0, 0]) { const v1 = this.count, i1 = this.i.length; for (let v = v0; v < v1; v++) { const k = v * 3; this.p.push(this.p[k], this.p[k + 1], -this.p[k + 2]); this.n.push(this.n[k], this.n[k + 1], -this.n[k + 2]); this.c.push(this.c[k], this.c[k + 1], this.c[k + 2]); } const o = v1 - v0; for (let i = i0; i < i1; i += 3) this.i.push(this.i[i] + o, this.i[i + 2] + o, this.i[i + 1] + o); return this; }
  xf(M, [v0] = [0]) { const v = new T.Vector3(), Q = new T.Matrix3().getNormalMatrix(M); for (let k = v0 * 3; k < this.p.length; k += 3) { v.fromArray(this.p, k).applyMatrix4(M).toArray(this.p, k); v.fromArray(this.n, k).applyMatrix3(Q).normalize().toArray(this.n, k); } return this; }
  build(o = [0, 0, 0]) { const g = new T.BufferGeometry(), P = new Float32Array(this.p); for (let k = 0; k < P.length; k += 3) { P[k] -= o[0]; P[k + 1] -= o[1]; P[k + 2] -= o[2]; } g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(this.c), 3)); g.setIndex(this.count > 65535 ? new T.BufferAttribute(new Uint32Array(this.i), 1) : new T.BufferAttribute(new Uint16Array(this.i), 1)); g.computeBoundingSphere(); return g; }
}
/* M, L, Q, C path string to points */
function outline(d) { const out = [], tk = d.match(/[MLQCZ]|-?[\d.]+/g); let i = 0, cmd, c = [0, 0]; const pt = () => [+tk[i++], +tk[i++]]; while (i < tk.length) { if (/[A-Z]/.test(tk[i])) cmd = tk[i++]; if (cmd === 'Z') break; if (cmd === 'M' || cmd === 'L') out.push(c = pt()); else { const a = pt(), b = pt(), e = cmd === 'C' ? pt() : b, n = 5; for (let k = 1; k <= n; k++) { const t = k / n, s = 1 - t; out.push(cmd === 'C' ? [0, 1].map(j => s * s * s * c[j] + 3 * s * s * t * a[j] + 3 * s * t * t * b[j] + t * t * t * e[j]) : [0, 1].map(j => s * s * c[j] + 2 * s * t * a[j] + t * t * b[j])); } c = e; } } if (hypot(out[0][0] - c[0], out[0][1] - c[1]) < .5) out.pop(); return out; }
const polar = (c, r, a) => [c[0] + r * cos(a * PI / 180), c[1] + r * sin(a * PI / 180)], M4 = () => new T.Matrix4();

/* A Kit sorts what it is given by paint, then becomes one mesh per paint */
class Kit { constructor() { this.g = {}; } get(k) { return this.g[k] ??= new Geo(); }
  both(fn) { const m = Object.fromEntries(Object.entries(this.g).map(([k, g]) => [k, g.mark()])); fn(); for (const [k, g] of Object.entries(this.g)) g.mirror(m[k]); return this; }
  xf(M) { for (const g of Object.values(this.g)) g.xf(M); return this; } }
for (const k of ['gloss', 'satin', 'matt', 'metal', 'cloth', 'cyan', 'lamp', 'screen', 'spoke', 'wheel']) Object.defineProperty(Kit.prototype, k, { get() { return this.get(k); } });

/* ---------- key points, drawing units ---------- */
const REAR = [400, 600], FRONT = [1184, 600], BB = [719, 656], ARM = 20, CRANK = 138, PITCH = 12.7, Z_RING = 44, Z_COG = 35; // z in mm
const toMM = v => v * S / MM, fromMM = v => v * MM / S;
const thq = (q, e = 2) => Math.acos(sign(q) * abs(q) ** (e / 2)); // section angle at depth fraction q

/* ---------- frame ---------- */
function frameBodies() {
  const top = Body.tube([[624, 304, 17, 16], [760, 286, 17, 16], [900, 268, 19, 18], [1036, 250, 22, 22]], 34, keys([14, 15, 16, 17.5, 21]), { e: 2.7, k: .009 });
  const down = Body.tube([[719, 656, 30, 30], [860, 500, 29, 28], [960, 389, 28, 27], [1040, 300, 28, 26]], 40, keys([33, 25, 22.5, 22.5, 22.5, 24]), { e: 2.6, sk: .14, k: .024 });
  const seat = Body.tube([644, 620, 600, 580, 560, 540, 520, 500, 480, 460, 440, 420, 390, 350, 310, 296].map(y => { const ax = 719 - 109 * (656 - y) / 368, gap = 400 + sqrt(277 * 277 - min(277 * 277, (y - 600) ** 2)); return [ax, y, min(27, (ax - gap) * .959), 27]; }), 34, keys([22, 16, 15, 15, 15]), { e: 2.6, k: .016 });
  const head = Body.tube([[1027, 220, 22, 26], [1036, 250, 20, 27], [1048, 290, 21, 27], [1061, 331, 27, 28]], 24, keys([24, 23, 23, 25, 28]), { e: 2.25, sk: .24, k: .014 });
  const web = Body.edges(...[[[1036, 244], [1042, 262], [1047, 280], [1051, 296], [1055, 312], [1058, 324]], [[912, 262], [936, 282], [957, 300], [965, 322], [961, 345], [957, 370], [957, 396]]].map(r => resample(r, 16)), 15.5, { e: 2.4, k: .014, fine: 16 });
  const shell = Body.path([-39, -20, 0, 20, 39].map(z => P3(...BB, z)), toMM(33), { k: .02 }), wedge = Body.edges([[738, 590], [752, 646]], [[690, 604], [702, 640]], 17, { k: .02 });
  const stay = s => [Body.tube([[411, 601, 8, 8], [470, 611, 10, 10], [580, 630, 12, 12], [700, 652, 17, 16]], 26, keys([3.3, 5.8, 6.3, 7.2, 9]), { e: 2.5, k: .012, z: u => s * keys([67, 58, 44, 32, 27, 23])(u) }),
    Body.tube([[411, 592, 8, 8], [470, 533, 9, 9], [548, 458, 11, 11], [596, 408, 13, 12], [616, 390, 15, 14], [634, 376, 15, 15]], 28, keys([3.3, 5.5, 6, 6.5, 7.4, 7.4]), { e: 2.4, k: .013, z: u => s * keys([67, 58, 45, 33, 24, 14.5, 3])(u) })];
  const [cs, ss] = stay(1), [cs2, ss2] = stay(-1); return { top, down, seat, head, web, shell, wedge, cs, ss, cs2, ss2 };
}
const lowTint = (c, d = C.deep) => (u, th, p, n) => { const k = clamp(.5 - n[1] * .75) * .75; return [mix(c[0], d[0], k), mix(c[1], d[1], k), mix(c[2], d[2], k)]; }; // airbrushed: undersides sink into the deeper red
function frame(k, B) {
  const all = Object.values(B), g = k.gloss, red = lowTint(C.red), wht = lowTint(C.white, C.grey), o = { list: all, col: red }, noSS = all.filter(b => b !== B.ss && b !== B.ss2);
  const near = a => [...a, ...Array.from({ length: 16 }, (_, i) => .625 + i * .025)]; // rows crowd towards the joints
  g.body(B.top, { ...o, seg: 22, rows: near([0, .02, .05, .09, .15, .3, .5]) }).body(B.down, { ...o, seg: 26, rows: near([0, .03, .06, .09, .13, .18, .26, .38, .5]) }).body(B.seat, { ...o, list: noSS, seg: 20, rows: 28, col: (u, th, p, n) => cos(th) > .1 && u > .17 ? C.ink : red(u, th, p, n) }).body(B.head, { ...o, seg: 32, rows: 18, round: [2.5, 1.5] }).body(B.web, { ...o, seg: 22 }).body(B.shell, { ...o, seg: 24, cap: [1, 1] }).body(B.wedge, { ...o, seg: 16, rows: 5 });
  k.both(() => { g.body(B.cs, { ...o, list: all.filter(b => b !== B.ss && b !== B.ss2), col: wht, seg: 12, rows: 15, round: [3, 0] }).body(B.ss, { ...o, list: undefined, col: wht, seg: 14, rows: [0, .02, .06, .15, .3, .45, .6, .7, .76, .8, .84, .87, .9, .93, .96, 1], round: [3, 0] }); });
  /* paint: thin patches on the skin, crisp at any size */
  const L = { list: all }, band = (b, u0, u1, q0, q1, e, slant = 0) => (v, w) => { const t = mix(thq(q0, e), thq(q1, e), w); return [clamp(mix(u0, u1, v) + slant * cos(t)), t]; };
  for (const [a, b] of [[.12, .34], [.43, .60], [.69, .82]]) g.decal(B.head, band(B.head, a, b, .93, .02, 2.25, .02), 4, 7, { ...L, col: C.white });
  g.decal(B.seat, band(0, .15, .72, 1, -.1, 2.6), 18, 5, { ...L, list: noSS, col: wht }).decal(B.seat, band(0, .72, 1, 1, -.1, 2.6), 9, 5, { ...L, list: noSS, col: C.ink });
  for (let i = 1; i < 6; i++) { const u = .02 + i * .125; g.decal(B.seat, band(0, u, u + .055, 1, -.1, 2.6, -.018), 2, 5, { ...L, list: noSS, col: C.ink, lift: .9 }); }
  const taper = (u0, u1, qa, qb) => (v, w) => { const f = min(1, sin(PI * v) ** .8 * 1.6), m = (qa + qb) / 2; return [mix(u0, u1, v), thq(m + (qa - m) * f * (1 - 2 * w), 2.6)]; };
  g.decal(B.top, taper(.03, .5, .12, -.34), 20, 2, { ...L, col: C.ink }).decal(B.top, taper(.5, .70, .12, -.08), 12, 1, { ...L, col: C.white }).decal(B.down, taper(.06, .62, -.76, -.995), 20, 2, { ...L, col: C.ink }).decal(B.cs, taper(.36, .8, .15, -.35), 12, 2, { ...L, col: C.ink, one: true, lift: .9 }).decal(B.cs2, taper(.36, .8, .15, -.35), 12, 2, { ...L, col: C.ink, one: true, lift: .9 });
  /* dropouts, stay bridge */
  k.both(() => { g.plate('M389 594Q391 582 403 581.5Q415 582 421 591L427 602Q427 612 418 619Q408 625 399 620Q389 613 388 604Z', 62.4, 71.8, { col: C.white, bevel: 2.2, side: C.grey }); });
  g.body(Body.path([-22, 0, 22].map(z => P3(603, 402, z)), 7, {}), { seg: 10, col: C.grey });
  k.satin.lathe(px(400), py(600), [[[0, 78], [6, 78], [9, 75], [9, 69.5]]], { N: 16, col: C.steel }).lathe(px(400), py(600), [[[9, -69.5], [10, -73], [8, -78], [0, -79]]], { N: 16, col: C.steel }).body(Body.path([P3(400, 600, -74), P3(412, 590, -80), P3(428, 570, -82), P3(434, 556, -79)], [5.5, 2.6], { up: [1, 0, 0] }), { seg: 8, round: [2, 2], col: C.dull }); // axle nut, quick release
  k.satin.plate('M392 606L412 604L424 628L418 640L402 636Z', 62, 67, { col: C.black, bevel: 1 }); // gear hanger
  k.both(() => k.satin.lathe(px(BB[0]), py(BB[1]), [[[0, 39.3], [27, 39.3]], [[27, 39.3], [30, 39.8]]], { N: 26, col: [[.03, .025, .04], C.steel] })); // the empty bracket shell, seen when the bearings are out
  /* seatpost clamp, cable ports, brake hose stop */
  k.satin.body(Body.edges([[580, 291], [583, 302], [586.5, 313]], [[637.5, 280], [639.5, 289], [642, 299]], 17.5, { e: 2.7 }), { seg: 26, cap: [1, 1], col: C.black });
  k.satin.bolt(634, 292, 17.5, 3, 2.5); 
}
/* cyan light lines, final bike only */
function frameLines(k, B) {
  const all = Object.values(B), line = (b, u0, u1, q, w, one) => k.cyan.decal(b, (v, x) => { const f = min(1, sin(PI * v) * 3); return [mix(u0, u1, v), thq(q + (x - .5) * w * f, 2.6)]; }, 26, 1, { list: all, lift: 1.1, one });
  line(B.down, .07, .86, -.8, .14); line(B.top, .08, .74, -.78, .19); for (const b of [B.cs, B.cs2, B.ss, B.ss2]) line(b, .1, .85, -.6, .34, true);
}

/* ---------- fork ---------- */
const FORK = [[1057, 322, 30, 28], [1066, 350, 27.5, 28], [1082, 392, 21, 21], [1105, 450, 16, 17], [1137, 520, 12, 13], [1168, 578, 9, 10], [1184, 602, 8, 8]];
function forkBodies() {
  const crown = Body.tube([[1059.6, 332.4, 24, 25.5], [1060.2, 335, 23.5, 25], [1061, 339, 21, 23]], 5, keys([25, 24.5, 22]), { e: 2.7, sk: .12, k: .013 }), blade = s => Body.tube(FORK.map(r => r.slice()).map((r, i) => i ? r : [1060.5, 332, 11, 11]), 40, keys([5, 9.5, 9, 8.2, 7.6, 7, 6]), { e: 2.35, sk: .1, k: .013, fine: 24, z: u => s * keys([12, 31, 37, 42, 47, 52, 56])(u) });
  /* the skin is one arch: up one blade, over the wheel, down the other. The two blades stay as guides for the paint */
  const a = blade(1), b = blade(-1), row = u => { const f = u * (a.n - 1), i = min(a.n - 2, floor(f)); return [...a.mid(u), len(lerp(a.D[i], a.D[i + 1], f - i)) / MM, len(lerp(a.W[i], a.W[i + 1], f - i)) / MM]; }, un = S / MM;
  const over = [[1067.2, 353, 32.4, 28, 9.4], [1063, 341.8, 27, 28.8, 8.6], [1061.4, 339, 14, 28.4, 7.6], [1061.2, 338.6, 0, 28.2, 7]].map(([x, y, z, d, w]) => [px(x), py(y), z * MM, d * un, w]);
  const half = [1, .97, .93, .88, .83, .77, .71, .65, .59, .53, .47, .41, .36, .31, .27, .24].map(row), bend = resample([row(.3), row(.24), ...over, [over[2][0], over[2][1], -over[2][2], over[2][3], over[2][4]]], 24).slice(5, 21), side = [...half, ...bend], line = [...side, ...side.slice(0, -1).reverse().map(v => [v[0], v[1], -v[2], v[3], v[4]])];
  const Cs = line.map(v => v.slice(0, 3)), fw = i => { const t = sub(Cs[min(Cs.length - 1, i + 1)], Cs[max(0, i - 1)]), f = [a.D[12][0], a.D[12][1], 0]; return [t, unit(add(f, t, -dot(f, t) / dot(t, t)))]; }, Ds = [], Ws = []; line.forEach((v, i) => { const [t, d] = fw(i); let w = unit(cross(d, t)); Ds.push(d.map(q => q * v[3] * MM)); Ws.push(w.map(q => q * v[4] * MM)); });
  if (Ws[0][2] < 0) for (const w of Ws) for (let k = 0; k < 3; k++) w[k] = -w[k];
  return { crown, a, b, arch: new Body(Cs, Ds, Ws, { e: 2.4, sk: .1 }) };
}
function fork(k, B) {
  k.satin.body(Body.path([P3(1060, 328), P3(1022, 204)], 13.6), { seg: 16, rows: 1, cap: [0, 1], col: hex('#3a3546') }).body(Body.path([P3(1061, 331.4), P3(1061.6, 333.6)], [toMM(27), 27.5], { e: 2.2, up: [1, 0, 0] }), { seg: 26, col: C.soot }); // steerer, and the dark gap over the crown
  const all = undefined, g = k.gloss, o = { col: lowTint(C.red) }; g.body(B.crown, { ...o, seg: 32, round: [1.5, 0] }).body(B.arch, { col: (u, th, p, n) => u < .012 || u > .988 ? C.ink : o.col(u, th, p, n), seg: 24, round: [7, 7] });
  const yu = y => { const f = FORK.findIndex((r, i) => i && r[1] >= y); return (f - 1 + (y - FORK[f - 1][1]) / (FORK[f][1] - FORK[f - 1][1])) / (FORK.length - 1); };
  for (const [b, s] of [[B.a, 1], [B.b, -1]]) { const m = fn => (v, w) => { const [u, t] = fn(v, w); return [u, s * t]; };
    for (const [y0, y1] of [[382, 409], [421, 451], [464, 493], [505, 532]]) g.decal(b, m((v, w) => { const t = mix(.42, 1.86, w); return [yu(clamp(mix(y0, y1, v) + 5 * cos(t), 330, 600)), t]; }), 3, 7, { list: all, col: C.white, one: true });
    g.decal(b, m((v, w) => [mix(.87, 1, v), w * TAU]), 5, 18, { list: all, col: C.ink, one: true }); // black tips
    g.decal(b, m((v, w) => { const f = min(1, sin(PI * v) * 2.4); return [mix(.24, .88, v), -PI / 2 - .1 + (w - .5) * 2.1 * f]; }), 18, 5, { list: all, col: C.ink, one: true }); } // dark inner faces
  k.metal.lathe(px(1184), py(600), [[[0, 72], [5, 72], [8, 69], [8, 61.5]]], { col: C.steel, N: 18 }).lathe(px(1184), py(600), [[[8, -61.5], [9, -66], [8, -72], [0, -73]]], { col: C.steel, N: 18 });
  k.metal.body(Body.path([P3(1184, 600, -70), P3(1176, 592, -76), P3(1160, 572, -79), P3(1152, 556, -76)], [5.5, 2.6], { up: [1, 0, 0] }), { seg: 10, round: [2, 2], col: C.dull }); // quick release lever
}
function forkLines(k, B) { const all = undefined; for (const [b, s] of [[B.a, 1], [B.b, -1]]) k.cyan.decal(b, (v, x) => { const f = min(1, sin(PI * v) * 3); return [mix(.2, .95, v), s * (1.98 + (x - .5) * .3 * f)]; }, 26, 1, { list: all, lift: 1.1, one: true }); }

/* ---------- wheels, drawn about their own hub (mm, x forward, y up) ---------- */
const neg = a => a.map(v => [v[0], -v[1]]).reverse(), ringCol = f => (i, j) => f(j);
function rimAndHub(k, front, fin) {
  const N = 88, wall = fin ? [[241.5, 0], [243, 5], [250, 9], [264, 12.3], [280, 13], [297, 12.5]] : [[262, 0], [263.2, 4.4], [269, 8.8], [279, 11.8], [288, 12.5], [296, 12.1]], col = fin ? C.carbon : hex('#24212c'), rim = k.wheel;
  rim.lathe(0, 0, neg(wall).concat(wall.slice(1)), { N, col }); const tr = [[296.6, 12.1], [309.5, 11.8]], tk = fin ? 'wheel' : 'metal', tc = fin ? hex('#322f40') : hex('#aca8bb');
  k[tk].lathe(0, 0, [tr, neg(tr)], { N, col: [tc, tc] }); if (!fin) k.metal.lathe(0, 0, [[[303.2, 12.3], [303.8, 12.3]], neg([[303.2, 12.3], [303.8, 12.3]])], { N, col: [C.dull, C.dull] });
  if (fin) { const r = 252.5, w = 4.4, z = 10.4, sl = 1.4, q = [[r - w / 2, z - sl], [r + w / 2, z + sl]]; k.cyan.lathe(0, 0, [q, neg(q)], { N, col: [W1, W1] }); }
  const flange = front ? [[[0, 50.5], [8.5, 50.5], [9, 48], [9, 40]], [[9, 40], [11, 39], [18, 37], [19, 36], [19, 34], [18, 33], [10, 29], [8.5, 22], [8.5, 0]]] : [[[0, 65], [8.5, 65], [9, 62], [9, 57]], [[9, 57], [15, 56], [16, 20], [23, 19.5], [24, 18.5], [24, 16.5], [22, 15.5], [12, 11], [11, 0]]];
  const mir = front ? flange : [[[0, 65], [8.5, 65], [9, 62], [9, 42]], [[9, 42], [12, 41], [21, 38], [22, 37], [22, 35], [21, 34], [12, 28], [11, 0]]], h = fin ? C.black : C.alloy; k.metal.lathe(0, 0, flange, { N: 16, col: [C.steel, h] }).lathe(0, 0, mir.map(neg).reverse(), { N: 16, col: [h, C.steel] });
  k.metal.body(Body.path([[cos(.16) * (fin ? .2415 : .262), sin(.16) * (fin ? .2415 : .262), 0], [cos(.16) * (fin ? .2165 : .237), sin(.16) * (fin ? .2165 : .237), 0]], 2.6, {}), { seg: 7, cap: [0, 1], col: C.steel }); // valve
}
function spokes(g, front, fin) { // bladed: a flat diamond, broad face to the side
  const n = front ? (fin ? 16 : 18) : (fin ? 20 : 24), r1 = fin ? .243 : .2635, col = fin ? hex('#9fb9c4') : hex('#77728a');
  for (let i = 0; i < n; i++) { const a = i / n * TAU + .02, s = i % 2 ? 1 : -1, lean = (floor(i / 2) % 2 ? 1 : -1) * (front ? .5 : .9), z0 = s > 0 ? (front ? .035 : .018) : (front ? -.035 : -.036), r0 = .0185, A = [cos(a + lean) * r0, sin(a + lean) * r0, z0], B = [cos(a) * r1, sin(a) * r1, s * .0015], d = unit(sub(B, A)), side = unit(cross(d, [0, 0, 1])), w = fin ? .0019 : .0016, t = .0006, f = cross(side, d);
    g.skin([[0, .7], [.12, 1], [1, 1]].map(([u, m]) => { const c = lerp(A, B, u); return [add(c, side, w * m), add(c, f, t), add(c, side, -w * m), add(c, f, -t)]; }), { col }); }
}
function tyre(k, kind, seed) {
  const fin = kind !== 'old';
  const R = rng(seed), N = 84, half = [[308.6, 11.4], [314, 12.7], [321.5, 12.5], [328, 9.9], [331.8, 6.3], [333.6, 2.9]], pr = half.concat([[334, 0]], neg(half)), base = fin ? hex('#1f1c27') : hex('#332d29'), wall = fin ? hex('#2a2734') : hex('#443c35');
  const waves = Array.from({ length: 7 }, () => [floor(R() * 9) + 1, R() * TAU, R()]), dirt = a => { let s = 0; for (const [f, p, w] of waves) s += sin(a * f + p) * w; return ease(.2, 1.7, s); }, spots = Array.from({ length: N }, () => R()), cs = Array.from({ length: N }, (_, i) => dirt(i / N * TAU));
  k.matt.lathe(0, 0, pr, { N, col: (i, j) => { const w = abs(pr[i][1]), e = ease(6, 11, w); let c = lerp(base, wall, e); if (!fin) { c = lerp(c, C.dust, cs[j] * (.12 + .5 * e)); if (spots[j] > .84) c = dim(c, .6); } return c; } });
  if (kind === 'gp') for (let i = 0; i < 42; i++) for (const s of [1, -1]) { const a = (i + (s > 0 ? 0 : .5)) / 42 * TAU, pt = (r, z, b) => [cos(b) * (r + .35) * MM, sin(b) * (r + .35) * MM, s * z * MM], w = .0045; k.matt.skin([[pt(325.6, 11.6, a), pt(325.6, 11.6, a + w)], [pt(329.4, 9.2, a + .014), pt(329.4, 9.2, a + .014 + w)], [pt(331.8, 6.3, a + .026), pt(331.8, 6.3, a + .026 + w * .6)]], { wrap: false, col: hex('#0c0a11'), out: [cos(a), sin(a), s * .6] }); } // tread nicks
}
/* soft turning streaks for a wheel at speed */
const STREAK = (fin, un) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { ...U, ...un, uK: { value: 0 }, uR: { value: fin ? .2415 : .262 }, uT: { value: fin ? .8 : 0 } },
  vertexShader: 'varying vec3 vP; varying vec2 vQ; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vQ=position.xy; gl_Position=projectionMatrix*viewMatrix*w; }',
  fragmentShader: `varying vec3 vP; varying vec2 vQ; ${LIGHT_GLSL} uniform float uK,uS,uR,uT; uniform vec4 uHi; float arc(float r,float c,float w,float a,float n,float ph,float o){ float d=(r-c)/w; return exp(-d*d)*smoothstep(-.35+o,.9,cos(a*n+ph)); }
    void main(){ if(uS<-.5 && vP.x>uCut) discard; if(uS>.5 && vP.x<uCut) discard; float r=length(vQ)/uR, a=atan(vQ.y,vQ.x);
      float s=arc(r,.93,.012,a,2.,0.,.1)*.9+arc(r,.80,.016,a,3.,1.7,.2)*.7+arc(r,.66,.012,a,2.,3.9,0.)*.8+arc(r,.52,.016,a,3.,.6,.2)*.6+arc(r,.38,.012,a,2.,2.6,0.)*.7+arc(r,.24,.02,a,1.,5.,-.2)*.6;
      float fan=.5+.5*sin(a*5.+sin(a*2.)*1.3); vec3 V=normalize(cameraPosition-vP), N=vec3(0.,0.,sign(V.z)); vec3 L=lampLight(vP,N,.6);
      vec3 col=mix(vec3(.10,.24,.27),vec3(.20,.62,.70),uT)+L*.55; col=mix(col,uHi.rgb,uHi.w*.8); float al=(.10+.10*fan*r)+s*.42; al*=smoothstep(.07,.14,r)*smoothstep(1.,.97,r)*uK*(.35+.65*abs(V.z)); al*=mix(1.,.25,uLine);
      gl_FragColor=vec4(col*(.55+s*1.1),al); }` });

/* ---------- drivetrain ---------- */
/* toothed ring about (cx, cy) metres. ph = angle of a gap. Only the outer (+z) face, the rim and an optional back are built */
function sprocket(g, cx, cy, z, th, n, ph, rin, { col, face = col, tip = 3.4, root = 3.6, dish = 0, back = false, lip = 0 } = {}) {
  const r = n * PITCH / TAU, A = [], B = []; for (let i = 0; i < n; i++) for (const [o, h] of [[-.2, -root], [.2, -root], [.41, tip], [.59, tip]]) { const a = ph + (i + o) / n * TAU; A.push([cos(a), sin(a), r + h]); }
  const pt = (q, rr, zz) => [cx + q[0] * rr * MM, cy + q[1] * rr * MM, zz * MM], f = z + th / 2, b = z - th / 2;
  g.skin([A.map(q => pt(q, q[2], f)), ...(lip ? [A.map(q => pt(q, r - lip, f)), A.map(q => pt(q, r - lip - .3, f))] : []), A.map(q => pt(q, rin, f + dish))], { col: i => i > (lip ? 1 : 0) ? face : col, out: [0, 0, 1] }); if (back) g.skin([A.map(q => pt(q, q[2], b)), A.map(q => pt(q, rin, b))], { col: dim(face, .7), out: [0, 0, -1] });
  for (let i = 0; i < A.length; i++) { const p = A[i], q = A[(i + 1) % A.length], a = pt(p, p[2], f), c = pt(q, q[2], f), nr = unit([c[1] - a[1], a[0] - c[0], 0]), o = dot(nr, [p[0], p[1], 0]) < 0 ? nr.map(v => -v) : nr; g.skin([[a, c], [pt(p, p[2], b), pt(q, q[2], b)]], { wrap: false, col: dim(col, .8), out: o }); }
}
/* the closed path the chain runs along: cog, chainring, lower and upper jockey wheels, as in the drawing */
const swing = (c, o, a) => { const x = c[0] - o[0], y = c[1] - o[1]; return [o[0] + x * cos(a) - y * sin(a), o[1] + x * sin(a) + y * cos(a)]; }; // turn a drawing point about another
function belt(big) {
  const [U0, L0] = big ? [{ c: [421, 660], n: 11 }, { c: [456, 722], n: 17 }] : [{ c: [417, 655], n: 10 }, { c: [443, 706], n: 10 }], wheel = (c, n, s) => ({ c, r: fromMM(n * PITCH / TAU), s, n });
  const lay = turn => { const W = [wheel(REAR, 17, 1), wheel(BB, 52, 1), wheel(swing(L0.c, U0.c, turn), L0.n, 1), wheel(U0.c, U0.n, -1)];
    const tan = W.map((a, i) => { const b = W[(i + 1) % 4], D = [b.c[0] - a.c[0], b.c[1] - a.c[1]], L = hypot(...D), e = D.map(v => v / L), k = (a.s * a.r - b.s * b.r) / L, q = sqrt(1 - k * k), n = [k * e[0] + q * e[1], k * e[1] - q * e[0]]; return { a: a.c.map((v, j) => v + a.s * a.r * n[j]), b: b.c.map((v, j) => v + b.s * b.r * n[j]) }; });
    const seg = []; let s = 0; for (let i = 0; i < 4; i++) { const w = W[(i + 1) % 4], p = tan[i].b, q = tan[(i + 1) % 4].a, A = P3(...tan[i].a), B = P3(...p), l = hypot(B[0] - A[0], B[1] - A[1]); seg.push([A[0], A[1], (B[0] - A[0]) / l, (B[1] - A[1]) / l, s, l, 0]); s += l;
      const a0 = Math.atan2(p[1] - w.c[1], p[0] - w.c[0]), a1 = Math.atan2(q[1] - w.c[1], q[0] - w.c[0]), sw = (((a1 - a0) * w.s) % TAU + TAU) % TAU, r = w.r * S; seg.push([px(w.c[0]), py(w.c[1]), r, -a0, s, sw * r, -w.s]); w.s0 = s; w.a0 = -a0; s += sw * r; } return { W, seg, len: s, turn }; };
  /* the cage swings about its upper wheel until the chain is a whole number of links long, as the spring in a real one does. So every chain has the same pitch and fits every cog */
  const p = PITCH * MM, n = 2 * round(lay(0).len / (2 * p)), f = a => lay(a).len - n * p; let a = -.45, b = .45; if (f(a) * f(b) > 0) console.error('bike.js: chain length out of reach'); const up = f(b) > f(a); for (let i = 0; i < 40; i++) { const m = (a + b) / 2; (f(m) > 0) === up ? b = m : a = m; }
  const bt = lay((a + b) / 2); bt.links = n; bt.len = n * p; for (const w of bt.W) { const k = Math.ceil(w.s0 / p - 1e-6) * p; w.ph = w.a0 - w.s * (k - w.s0) / (w.r * S); } return bt;
}
/* links are built flat along x and bent onto the path in the vertex shader, so running the chain costs one number a frame */
function chainGeo(links, col) { // col: outer plates, inner plates, rollers, pin heads
  const g = new Geo(), aS = [], ends = [0], p = PITCH, end = (x, d, h, n, a) => Array.from({ length: n + 1 }, (_, i) => { const t = d + (i / n - .5) * 2 * a; return [x + cos(t) * h, sin(t) * h]; }), wide = [...end(p, 0, 4.3, 4, 1.2), [p / 2, 3], ...end(0, PI, 4.3, 4, 1.2), [p / 2, -3]], thin = [[p, -3.7], [p, 3.7], [p / 2, 3], [0, 3.7], [0, -3.7], [p / 2, -3]];
  const plate = (pts, z, half, c, s) => { const R = [z + half * s, z - half * s].map(q => pts.map(v => [v[0] * MM, v[1] * MM, q * MM])); g.skin(R, { col: dim(c, .7) }); g.fan(R[0], [0, 0, s], c); };
  for (let i = 0; i < links; i++) { const a = g.count, out = i % 2; for (const s of [1, -1]) { plate(out ? wide : thin, s * (out ? 2.9 : 1.75), .5, col[out ? 0 : 1], s); if (out) for (const x of [0, p]) g.fan(Array.from({ length: 6 }, (_, j) => [(x + cos(j / 6 * TAU) * 1.75) * MM, sin(j / 6 * TAU) * 1.75 * MM, s * 3.75 * MM]), [0, 0, s], col[3]); }
    if (out) for (const x of [0, p]) g.skin([2.2, -2.2].map(zz => Array.from({ length: 4 }, (_, j) => [(x + cos(j / 4 * TAU) * 3.4) * MM, sin(j / 4 * TAU) * 3.4 * MM, zz * MM])), { col: col[2] }); for (let v = a; v < g.count; v++) aS.push(i * p * MM); ends.push(g.i.length); }
  const geo = g.build(); geo.setAttribute('aS', new T.BufferAttribute(new Float32Array(aS), 1)); geo.boundingSphere = new T.Sphere(new T.Vector3(px(600), py(656), .04), .52); geo.boundingBox = new T.Box3(new T.Vector3(px(355), py(765), .028), new T.Vector3(px(806), py(568), .052)); return { geo, ends };
}
const WAS = 'vec4 p=vec4(position,1.); vec3 n=normal;';
function chainPaint(o, un) {
  const m = paint('#ffffff', { ...o, vertexColors: true }, un), n = 8; Object.assign(m.uniforms, { uShift: { value: 0 }, uSeg: { value: Array.from({ length: n }, () => new T.Vector4()) }, uSeh: { value: Array.from({ length: n }, () => new T.Vector3()) }, uLen: { value: 1 } }); if (!m.vertexShader.includes(WAS)) console.error('bike.js: paint() changed, chain cannot run');
  m.vertexShader = `attribute float aS; uniform vec4 uSeg[8]; uniform vec3 uSeh[8]; uniform float uShift,uLen; vec2 onPath(float s){ s=mod(s,uLen); for(int i=0;i<8;i++){ vec3 h=uSeh[i]; if(s<h.x+h.y||i==7){ vec4 g=uSeg[i]; float d=s-h.x; if(h.z==0.) return g.xy+g.zw*d; float a=g.w+h.z*d/g.z; return g.xy+g.z*vec2(cos(a),sin(a)); } } return vec2(0.); }\n` +
    m.vertexShader.replace(WAS, `vec2 c0=onPath(aS+uShift), c1=onPath(aS+uShift+${(PITCH * MM).toFixed(6)}), dd=normalize(c1-c0), nn=vec2(-dd.y,dd.x), xy=c0+dd*position.x+nn*position.y; float zz=mix(${(Z_COG * MM).toFixed(4)},${(Z_RING * MM).toFixed(4)},smoothstep(${px(440).toFixed(4)},${px(690).toFixed(4)},xy.x)); vec4 p=vec4(xy,position.z+zz,1.); vec3 n=vec3(dd*normal.x+nn*normal.y,normal.z);`).replace('vL=position;', 'vL=position+vec3(aS,0.,0.);');
  return m;
}
const runOn = (mesh, bt, ends) => { const u = mesh.material.uniforms; bt.seg.forEach((s, i) => { u.uSeg.value[i].set(s[0], s[1], s[2], s[3]); u.uSeh.value[i].set(s[4], s[5], s[6]); }); u.uLen.value = bt.len; mesh.geometry.setDrawRange(0, ends[bt.links]); mesh.userData.path = bt; }; // put a chain on a path
/* the chain is bent in the shader, so a finger is tested against its path instead of its triangles */
function chainHit(rc, hits) {
  const M = this.matrixWorld, r = rc.ray.clone().applyMatrix4(M.clone().invert()), t = (.04 - r.origin.z) / r.direction.z; if (!(t > 0)) return; const p = r.at(t, new T.Vector3());
  for (const [a, b, c, d, , l, turn] of this.userData.path.seg) { let e; if (!turn) { const q = clamp((p.x - a) * c + (p.y - b) * d, 0, l); e = hypot(p.x - a - c * q, p.y - b - d * q); } else { const an = ((Math.atan2(p.y - b, p.x - a) - d) * turn % TAU + TAU) % TAU; e = an * c <= l ? abs(hypot(p.x - a, p.y - b) - c) : 1; } if (e < .006) { const point = p.applyMatrix4(M); hits.push({ distance: rc.ray.origin.distanceTo(point), point, object: this }); return; } }
}
function cassette(k, ph, fin) {
  const g = k.metal;
  const t = [11, 12, 13, 14, 15, 16, 17, 19, 21, 23, 25], c = fin ? [hex('#c4c1d2'), hex('#8782a0')] : [hex('#7b5b47'), hex('#54402f')]; t.forEach((n, i) => sprocket(g, 0, 0, Z_COG + (6 - i) * 3.55, 1.7, n, n === 17 ? ph : 0, max(12, (t[i - 1] || 9) * PITCH / TAU - 1), { col: c[i % 2], face: dim(c[1], fin ? .16 : .2), dish: .6, back: n === 25 }));
  g.lathe(0, 0, [[[6, 59], [13, 59], [15, 57.5], [15, 50]]], { N: 20, col: fin ? C.steel : C.dull }).lathe(0, 0, [[[0, 57], [6, 57]]], { N: 12, col: C.soot }).lathe(0, 0, [[[21, 54], [21, 20.2]], [[20.4, 19.7], [20.4, 55]], [[20.4, 55], [0, 55]]], { N: 20, col: [C.soot, dim(c[1], .5), C.soot] });
  g.lathe(0, 0, [[[47, 20.2], [33, 20.2]], [[33, 20.2], [31, 19.6], [21, 19.6]]], { N: 25, col: [dim(c[1], .45), dim(c[0], .8)] }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.lathe(cos(a) * .0398, sin(a) * .0398, [[[4.4, 20], [0, 20]]], { N: 8, col: [.02, .02, .03] }); } // carrier behind the biggest cog
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, q = (rr, da) => [cos(a + da) * rr * MM, sin(a + da) * rr * MM, .05915]; g.skin([[q(8, -.1), q(8, .1)], [q(11.4, -.07), q(11.4, .07)]], { wrap: false, col: C.soot, out: [0, 0, 1] }); } // lock ring splines
}
function crankSet(k, ph, fin) { // drawn at crank angle 0: drive arm ARM degrees below the horizontal
  const [bx, by] = P3(...BB), dk = hex('#2d2938'), ed = fin ? hex('#a9a4bd') : hex('#5f5767'), g = k.satin; sprocket(k.metal, bx, by, Z_RING, 2.6, 52, ph, 92, { col: ed, face: ed, back: true }); sprocket(k.metal, bx, by, Z_RING - 7, 2.2, 36, ph, 60, { col: dim(ed, .7), back: true });
  const ring = (g, r0, r1, z, dz, c) => g.lathe(bx, by, [[[r0, z - dz], [r0 + 1.5, z], [r1 - 1.5, z + dz * .4], [r1, z - dz]]], { N: 48, col: c }); ring(g, 80, 99.5, Z_RING + 2.6, 1.8, dk); ring(g, 55, 66, Z_RING - 5.2, 1, dim(dk, .8));
  const M = (a, z) => (u, v) => { const t = a * PI / 180, x = BB[0] + cos(t) * u - sin(t) * v, y = BB[1] + sin(t) * u + cos(t) * v; return P3(x, y, z); };
  for (const a of [ARM - 38, ARM + 38, ARM + 142, ARM + 218]) { const m = M(a, 0), n = 8, Ce = [], D = [], W = []; for (let i = 0; i <= n; i++) { const u = i / n, p = m(mix(10, 72, u), 0); p[2] = mix(53, 47.5, ease(0, 1, u)) * MM; Ce.push(p); const e = m(mix(10, 72, u), 1), o = unit(sub([e[0], e[1], 0], [p[0], p[1], 0])), w = mix(16, 8.5, ease(0, .8, u)) * S; D.push(o.map(v => v * w)); W.push([0, 0, mix(6, 3.2, u) * MM]); } g.body(new Body(Ce, D, W, { e: 3 }), { seg: 10, round: [0, 4], col: dk }); const b = polar(BB, 70, a); k.metal.bolt(b[0], b[1], 49.5, 4.6, 2.4, C.steel); }
  const arm = (a, s, z) => { const m = M(a, 0), w = [[-18, 13], [0, 20], [16, 18.5], [34, 15], [70, 12.5], [110, 11.5], [CRANK, 11.5]], q = even(w, 26), Ce = [], D = [], W = []; for (const [i, [u, h]] of q.entries()) { const p = m(u, 0), e = m(u, 1); p[2] = s * mix(z[0], z[1], ease(0, .9, i / 26)) * MM; Ce.push(p); D.push(unit(sub([e[0], e[1], 0], [p[0], p[1], 0])).map(v => v * h * S)); W.push([0, 0, mix(8.5, 6.2, ease(.1, .8, i / 26)) * MM]); }
    const B = new Body(Ce, D, W, { e: 3.4 }); k.gloss.body(B, { seg: 14, rows: 14, round: [5, 13], col: dk }); k.gloss.decal(B, (v, x) => [mix(.2, .93, v), s * (.72 + (x - .5) * .3 * min(1, sin(PI * v) * 2))], 14, 1, { col: fin ? hex('#cfc9e2') : C.dull, one: true });
    k.metal.bolt(...BB, s * (z[0] + 7.4), 9.5, 2.6, fin ? C.steel : C.dull, s); const e = polar(BB, CRANK, a); k.metal.bolt(e[0], e[1], s * (z[1] + 5.2), 6, 2, C.steel, s); };
  arm(ARM, 1, [59, 68]); arm(ARM + 180, -1, [58, 68]);
}
const PEDAL_Z = 112;
function pedal(k, s) { // about its own axle, level
  const o = [BB[0] - 0, BB[1]], top = [[-27, -5], [-22, -9.5], [0, -11.5], [18, -11], [30, -10], [37, -7.5]], bot = [[-29, 2], [-20, 10], [-4, 12], [10, 12], [23, 4.5], [37, -3.5]]; const f = a => resample(a.map(v => [v[0] + 792, v[1] + 869]), 18);
  const B = Body.edges(f(top), f(bot), keys([17, 24, 27, 29, 25, 13]), { e: 3.2, z: s * PEDAL_Z }); k.satin.body(B, { seg: 18, rows: 12, round: [3, 4], col: C.black }); k.satin.decal(B, (v, w) => [mix(.25, .8, v), mix(-.5, .5, w)], 6, 4, { col: C.dull, one: true, lift: .5 });
  k.satin.lathe(0, 0, s > 0 ? [[[5.5, 88], [5.5, 72]]] : [[[5.5, -72], [5.5, -88]]], { N: 14, col: C.steel }); k.satin.bolt(792, 869, s * 138, 5, 4, C.steel, s); return o;
}

/* ---------- brakes and mechs ---------- */
const BRAKE = { front: [FRONT, 234, 1], rear: [REAR, 311, -1] };
function brake(k, [c, deg, way]) {
  k.both(() => { const st = [[282, 3, 5, 5], [279, 13, 7, 6], [270, 23, 11, 6.5], [258, 26.5, 9, 5.5], [244, 27, 8, 5], [230, 26.5, 10, 5.5], [220, 25.5, 9, 5], [212, 24.5, 6, 4]], tn = [-sin(deg * PI / 180), -cos(deg * PI / 180), 0]; const q = resample(st, 22), pts = q.map(([r, z]) => { const p = polar(c, r, deg); return P3(p[0], p[1], z); });
    k.satin.body(Body.path(pts, u => { const f = q[round(u * 22)]; return [f[2], f[3]]; }, { e: 3.4, up: () => tn }), { seg: 12, rows: 16, round: [2, 5], col: hex('#33303f') });
    const b = polar(c, 221, deg + way), t = polar(c, 268, deg); k.satin.bolt(b[0], b[1], 28.5, 5, 3.5).bolt(t[0], t[1], 29, 4, 3); });
  const a = polar(c, 285, deg); k.satin.body(Body.path([P3(a[0], a[1], -9), P3(a[0], a[1], 12)], 4), { seg: 10, cap: [1, 1], col: C.steel });
}
/* a turned ring with square, slightly eased edges, closed all round (mm) */
const hoop = (g, x, y, r0, r1, z0, z1, col, N = 24, e = .8) => g.lathe(x, y, [[[r0, z1], [r1 - e, z1]], [[r1 - e, z1], [r1, z1 - e]], [[r1, z1 - e], [r1, z0]], [[r1, z0], [r0, z0]], [[r0, z0], [r0, z1]]], { N, col });
/* bearing ball: twenty faces, shaded round */
const PH = (1 + sqrt(5)) / 2, ICO = [[-1, PH, 0], [1, PH, 0], [-1, -PH, 0], [1, -PH, 0], [0, -1, PH], [0, 1, PH], [0, -1, -PH], [0, 1, -PH], [PH, 0, -1], [PH, 0, 1], [-PH, 0, -1], [-PH, 0, 1]].map(unit), ICOF = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
const ball = (g, x, y, z, rad, col) => { const b = g.count; for (const v of ICO) { g.p.push(x + v[0] * rad * MM, y + v[1] * rad * MM, (z + v[2] * rad) * MM); g.n.push(...v); g.c.push(...col); } for (const i of ICOF) g.i.push(b + i); };
/* outline of a link plate: two round ends, drawing units */
const capsule = (a, ra, b, rb, n = 7) => { const d = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / PI, p = []; for (let i = 0; i <= n; i++) p.push(polar(a, ra, d + 90 + 180 * i / n)); for (let i = 0; i <= n; i++) p.push(polar(b, rb, d - 90 + 180 * i / n)); return p; };
const arcBlock = (c, r0, r1, a0, a1, n = 5) => { const p = []; for (let i = 0; i <= n; i++) p.push(polar(c, r1, mix(a0, a1, i / n))); for (let i = n; i >= 0; i--) p.push(polar(c, r0, mix(a0, a1, i / n))); return p; };
function pads(k, fin, end) { // rubber block with water grooves, metal shoe, bolt and washers
  const [c, d0] = BRAKE[end], deg = d0 - (fin ? 0 : .7), L = fin ? 5.2 : 4.6, rub = hex(fin ? '#34303f' : '#5d463b'), shoe = hex(fin ? '#5d5773' : '#5b4a48'), at = polar(c, 242, deg), ax = [px(at[0]), py(at[1])]; const M = fin ? k.satin : k.metal; k.both(() => {
    const cut = fin ? [[-1, -.36], [-.28, .28], [.36, 1]] : [[-1, .3], [.36, .8]]; cut.forEach(([a, b], i) => k.matt.plate(arcBlock(c, fin ? 236.4 : 238.6, 247.4, deg + a * L, deg + b * L, 3), fin ? 13.2 : 13.6 + i * .7, 15.6, { col: dim(rub, 1.12), back: true, bevel: fin ? .5 : 0 })); // on the old ones the grooves are nearly worn away and a corner is gone
    k.matt.plate(arcBlock(c, fin ? 235.6 : 238, 248.2, deg - L, deg + L, 4), 15.4, 17.4, { col: rub }); M.plate(arcBlock(c, fin ? 234.8 : 237.2, 249, deg - L - .5, deg + L + .25, 5), 17.2, 21.5, { col: shoe, side: dim(shoe, .8), bevel: 1.4 }); M.plate(arcBlock(c, fin ? 238 : 240, 246, deg - L * .8, deg + L * .8, 4), 21.4, 22.1, { col: dim(shoe, .55), back: false });
    k.metal.lathe(ax[0], ax[1], [[[0, 27.4], [2, 27.4]], [[2, 27.4], [2.2, 28.4], [4, 28.4], [4.6, 27.6], [4.6, 25.4]], [[4.6, 25.4], [7.4, 25.2], [7.4, 23.9]], [[7.4, 23.9], [5.2, 23.6], [5.2, 21.6]]], { N: 12, col: fin ? [C.soot, C.steel, C.steel, C.black] : [C.soot, C.rust, C.dull, C.black] }); });
}
function frontMech(k) { // motor body on the seat tube, cage over the big ring
  const cage = (a0, a1, rm, h, lift = 0) => { const o = [], q = t => { const f = (1 - abs(2 * t - 1) ** 5) ** .5, m = rm + lift * (t - .5); return [m + h * f * (1 - .25 * t), m - h * f, mix(a0, a1, t)]; }; for (let i = 0; i <= 18; i++) { const [r1, , a] = q((1 - cos(i / 18 * PI)) / 2); o.push(polar(BB, r1, a)); } for (let i = 17; i > 0; i--) { const [, r0, a] = q((1 - cos(i / 18 * PI)) / 2); o.push(polar(BB, r0, a)); } return o; };
  k.satin.plate(cage(-118, -56, 96, 9.5), 50.4, 52.6, { col: C.black, side: C.alloy, bevel: .8 }).plate(cage(-112, -63, 97.5, 4.6), 52.5, 53.3, { col: C.alloy, bevel: .4, back: false }).plate(cage(-116, -58, 95, 8.5), 35.6, 37.4, { col: C.alloy, bevel: .4 }).plate(arcBlock(BB, 98, 102.5, -117, -112, 2), 37, 51, { col: C.black });
  k.satin.plate('M691 548Q692 539 701 537L713 535.5Q721 536 723 544L727 560Q728 573 719 578L707 581Q698 580 695 571Z', 15, 48, { col: C.black, bevel: 4.5 }).plate('M700 547Q702 543 708 542L714 542Q718 544 719 549L721 560Q721 568 715 570L708 571Q704 570 702 565Z', 47.8, 49.4, { col: C.alloy, bevel: 1, back: false }); k.metal.bolt(709, 556.5, 49.2, 4.6, 2.4).bolt(765, 566, 53, 2.6, 1.6).bolt(690, 561, 53, 2.6, 1.6);
}
function mech(k, bt, fin, spin) { // body and cage; the wheels go in spin[0] (lower) and spin[1] (upper)
  const z = Z_COG,  body = 'M393 616Q395 609 405 608.5L419 609.5Q436 616 439 634Q441 652 431 661Q421 669 411 662Q401 652 397 636Z', w = bt.W, [lo, hi] = [w[2].c, w[3].c], cage = capsule(hi, fin ? 11 : 12.5, lo, fin ? 10 : 12.5), slot = capsule(lerp([...hi, 0], [...lo, 0], .3), fin ? 4.6 : 4.8, lerp([...hi, 0], [...lo, 0], .7), fin ? 4 : 4.8, 5);
  k.satin.plate(body, z + 11, z + 27, { col: C.black, bevel: 4.5 }).plate('M404 619Q413 614 421 619Q431 627 431 640Q429 651 421 652Q412 648 408 635Z', z + 26.8, z + 28.6, { col: C.alloy, bevel: 1.2, back: false }).plate('M396 604L412 604L420 622L402 626Z', z + 22, 62, { col: C.black, bevel: 2 }); k.satin.bolt(404, 612, z + 27, 6, 3).bolt(421, 641, z + 28.4, 4.5, 2.2);
  for (const [z0, z1, c, bl] of [[z + 5.5, z + 8, fin ? C.carbon : C.alloy, 1], [z - 8, z - 5.5, C.black, .5]]) k.satin.plate(cage, z0, z1, { col: c, bevel: bl, holes: [slot] }); for (const v of [w[2], w[3]]) k.satin.bolt(v.c[0], v.c[1], z + 8, 4.4, 2, C.steel);
  [2, 3].forEach((i, q) => { const v = w[i], s = spin[q], r = v.n * PITCH / TAU, cl = fin ? hex('#7fc7d2') : C.dull; sprocket(s.satin, 0, 0, z, 4, v.n, v.ph, 3, { col: cl, face: fin ? C.carbon : hex('#3a3546'), tip: 2.6, root: 3.6, back: true, lip: 4.6 });
    if (fin) { const n = i === 2 ? 6 : 5, rr = r * .52; for (let j = 0; j < n; j++) { const a = j / n * TAU; s.satin.lathe(cos(a) * rr * MM, sin(a) * rr * MM, [[[0, .3], [r * .1, .3], [r * .1, 0]]], { N: 8, z: z + 2, col: [hex('#c8f6ff')] }); } } });
}
const TAIL = [555, 226];
function tailLight(k) { // clipped to the post in both lives, so the light trails start here
  k.satin.plate('M600 214L558 214L556 234L602 232Z', -7, 7, { col: C.black, bevel: 1.5 }); k.satin.body(Body.path(even([P3(566, 201), P3(560, 224), P3(558, 246)], 8), u => [7 + 5 * sin(PI * mix(.12, .9, u)), 9 + 4 * sin(PI * mix(.1, .9, u))], { e: 2.3, up: [1, 0, 0] }), { seg: 18, round: [7, 7], col: C.black });
  k.lamp.body(Body.path(even([P3(556, 203), P3(549, 224), P3(547, 244)], 8), u => [4.5 + 3.5 * sin(PI * mix(.1, .9, u)), 6.5 + 4.5 * sin(PI * mix(.1, .9, u))], { e: 2.2, up: [1, 0, 0] }), { seg: 16, round: [7, 7], col: W1 });
}
function seatpost(k) { k.satin.body(Body.tube([[613, 303, 20, 21], [595, 240, 19, 20], [580, 188, 18, 19], [566, 139, 17, 18]], 20, keys([13, 12.5, 12.5, 13]), { e: 2.5, sk: .15 }), { seg: 24, cap: [0, 1], col: C.black }); k.satin.body(Body.edges([[548, 143], [560, 140.5], [576, 139.5], [588, 140]], [[552, 162], [564, 163], [580, 162], [591, 159]], keys([13, 17, 17, 14]), { e: 3.4 }), { seg: 20, round: [4, 4], col: C.alloy }).body(Body.path([P3(562, 150, -30), P3(562, 150, 30)], 9), { seg: 16, cap: [1, 1], col: C.black }); k.satin.bolt(562, 150, 30, 6, 2).bolt(562, 150, -30, 6, 2, C.steel, -1); }

/* ---------- bottle cages: the drawn outline wrapped round a bottle ---------- */
const CAGE = 'M0 4C2 46 20 86 48 82C70 78 54 40 78 30C98 22 112 58 126 4', CAGE2 = 'M20 4C26 34 36 50 60 40';
function cages(k, fin) {
  for (const [ox, oy, deg, sx, sy] of [[836, 484, -48, 1, -1], [717, 562, -106.5, .76, .7]]) { const c = cos(deg * PI / 180), s = sin(deg * PI / 180), R = 39 * abs(sy), at = (u, v, z) => P3(ox + u * sx * c - v * sy * s, oy + u * sx * s + v * sy * c, z);
    const wrap = d => even(outline(d), d === CAGE ? 32 : 10).map(([u, v]) => [u, v, R * sqrt(max(0, 1 - ((v - 43) / 39.5) ** 2))]); // half width in units
    k.both(() => { for (const [d, w, col] of [[CAGE, fin ? 6.2 : 4.8, fin ? hex('#33303f') : C.red], [CAGE2, 2.6, fin ? null : C.white]]) { const q = wrap(d), pts = q.map(([u, v, z]) => at(u, v, z * S / MM)), out = i => { const [, v, z] = q[i], n = at(0, v - 43, z * S / MM), m = at(0, 0, 0); return unit(sub(n, m)); }; (col ? k.satin : k.cyan).body(Body.path(pts, [2.1, w], { e: 3, up: out }), { seg: 8, round: [2, 2], col: col || W1 }); } });
    k.satin.body(Body.path([at(18, 2, 0), at(108, 2, 0)], [2.2, 9], { e: 4, up: unit(sub(at(0, 10, 0), at(0, 0, 0))).map(v => v) }), { seg: 12, round: [3, 3], col: fin ? C.carbon : C.deep }); for (const u of [38, 88]) { const p = at(u, 5, 0); } }
}

/* ---------- saddle ---------- */
function saddle(k, fin) {
  const top = fin ? [[449, 114], [452, 103], [462, 97], [480, 94], [508, 99], [530, 103], [555, 104], [600, 104], [628, 108], [645, 113], [653, 121]] : [[439, 116], [441, 104], [448, 98.5], [470, 95], [500, 100], [526, 103.5], [555, 104], [604, 104.5], [640, 108], [660, 111.5], [673, 119]];
  const low = fin ? [[449, 118], [451, 130], [460, 137], [476, 140], [506, 141], [532, 139.5], [560, 135], [598, 127.5], [626, 126], [645, 126], [653, 123]] : [[439, 120], [442, 132], [450, 139], [474, 142], [504, 143], [530, 142], [560, 137], [606, 127.5], [638, 126.5], [661, 127], [673, 121]];
  const wd = keys(fin ? [44, 62, 72, 73, 66, 50, 34, 24, 21, 19.5, 18] : [40, 62, 71, 71.5, 66, 48, 32, 22.5, 19, 17, 16]), wide = u => wd(u) * sqrt(1 - .6 * ease(.9, 1.02, u) ** 2) * sqrt(1 - .7 * ease(.06, -.02, u) ** 2), n = 30, a = resample(top, n), b = resample(low, n), m = 9, wj = j => sin((j / m - 1) * u2), rows = [0, .008, .025, .05, ...Array.from({ length: 22 }, (_, i) => .085 + i * .0385), .915, .94, .955], R = [], surf = (u, w) => { const f = clamp(u) * n, i = min(n - 1, floor(f)), t = f - i, A = [mix(a[i][0], a[i + 1][0], t), mix(a[i][1], a[i + 1][1], t)], B = [mix(b[i][0], b[i + 1][0], t), mix(b[i][1], b[i + 1][1], t)], dep = max(0, (B[1] - A[1]) - 9), y = A[1] + dep * (.16 * w * w + .84 * abs(w) ** 5) + (u < .5 ? 3.2 * Math.exp(-w * w * 26) * ease(0, .12, u) : 2.5 * Math.exp(-w * w * 14) * ease(1, .8, u)); return P3(mix(A[0], B[0], clamp((y - A[1]) / 40)), y, wide(u) * (abs(w) > .8 ? sign(w) * (.8 + .2 * sin((abs(w) - .8) / .2 * u2)) : w)); };
  for (const u of rows) { const r = []; for (let j = 0; j <= 2 * m; j++) r.push(surf(u, wj(j))); const th = 9 * S * min(1, sin(PI * clamp(u, .02, .98)) * 4 + .25); for (let j = 2 * m - 1; j > 0; j -= 2) { const p = surf(u, wj(j) * .97); r.push([p[0], p[1] - th * (.7 + .5 * (1 - abs(j / m - 1) ** 4)), p[2]]); } R.push(r); }
  { const L = R[R.length - 1], c = L.reduce((a, p) => add(a, p, 1 / L.length), [0, 0, 0]); for (const [f, d] of [[.93, .003], [.76, .0062], [.45, .0086], [.02, .0095]]) R.push(L.map(p => { const q = lerp(c, p, f); return [q[0] + d, q[1] - d * .55, q[2]]; })); } // rounded nose
  const base = fin ? hex('#1b1926') : hex('#24212d'); k.satin.skin(R, { col: (i, j) => j <= 2 * m ? base : C.soot }); k.satin.fan(R[0], [-1, 0, 0], base);
  if (fin) { // printed lattice: two families of fine ribs standing on the shell
    const rib = (u0, w0, u1, w1) => { const L = 9, A = []; for (let i = 0; i <= L; i++) { const u = mix(u0, u1, i / L), w = mix(w0, w1, i / L), p = surf(u, w), q = surf(min(1, u + .012), w), r = surf(u, clamp(w + .04, -1, 1)), s = surf(u, clamp(w - .04, -1, 1)), nn = unit(cross(sub(r, s), sub(q, p))), nr = nn[1] < 0 ? nn.map(v => -v) : nn, d = surf(mix(u0, u1, (i + .5) / L), mix(w0, w1, (i + .5) / L)), t = unit(cross(nr, unit(sub(surf(u + (u1 - u0) * .03, clamp(w + (w1 - w0) * .03, -1, 1)), p)))); A.push([add(add(p, nr, .0011), t, .00095), add(add(p, nr, .0011), t, -.00095), nr]); } k.satin.skin(A.map(a => [a[0], a[1]]), { wrap: false, col: hex('#9a94b4'), nrm: [A.map(a => [a[2], a[2]]), dot(cross(sub(A[1][1], A[0][0]), sub(A[0][1], A[1][0])), A[0][2]) < 0] }); };
    for (let i = -6; i < 27; i++) for (const s of [1, -1]) { let u0 = i / 27, u1 = u0 + .24, w0 = -.84 * s, w1 = .84 * s; const w = u => mix(w0, w1, (u - u0) / (u1 - u0)); const c0 = clamp(u0, .035, .945), c1 = clamp(u1, .035, .945); if (c1 - c0 > .02) rib(c0, w(c0), c1, w(c1)); }
  } else for (const [u0, w0, u1, w1, c] of [[.1, .5, .17, .3, C.gold], [.14, .62, .2, .45, C.gold], [.9, .1, .96, .4, C.gold]]) { const p = [0, 1].map(i => [surf(mix(u0, u1, i), mix(w0, w1, i)), surf(mix(u0, u1, i) + .008, mix(w0, w1, i) + .05)].map(v => add(v, [0, 1, 0], .001))); k.matt.skin(p, { wrap: false, col: dim(c, .8), out: [0, 1, 0] }); }
  k.both(() => k.metal.body(Body.path(even([P3(474, 128, 24), P3(488, 143, 24), P3(510, 151, 22), P3(560, 151, 21), P3(598, 149, 20), P3(622, 141, 13), P3(640, 124, 6)], 18), 3.4), { seg: 6, col: fin ? C.black : hex('#a59a96') }));
  if (!fin) { const B = Body.edges(resample([[444, 146], [462, 138], [500, 141], [540, 146]], 20), resample([[447, 176], [466, 200], [505, 202], [541, 178]], 20), keys([26, 34, 33, 22]), { e: 3 }); k.matt.body(B, { seg: 24, round: [6, 4], col: C.black, mod: (u, t) => 1 + .012 * sin(u * 40) * cos(t * 3) }); k.matt.decal(B, (v, w) => [mix(.05, .95, v), mix(1.95, 2.12, w)], 12, 1, { col: C.steel, lift: .7 }).decal(B, (v, w) => [mix(.42, .5, v), mix(.05, 3.1, w)], 2, 14, { col: C.soot, lift: .8 }); }
}

/* ---------- cockpit ---------- */
const DROP = [[1126, 171, 204], [1153, 173, 209], [1175, 187, 210], [1184, 214, 211], [1177, 245, 213], [1154, 266, 216], [1124, 275, 219], [1092, 278, 221]];
const barPath = (fin, n) => even([...(fin ? [[1111, 169.7, 0], [1111.3, 169.6, 26], [1112, 169.4, 50], [1114, 168, 100], [1117, 167.5, 150], [1121, 169, 184]] : [[1100, 174, 0], [1100, 174, 60], [1100, 173.6, 120], [1103, 173, 165], [1112, 171.6, 192]]), ...DROP].map(p => P3(...p)), n);
const barU = (pts, x, y) => { let b = 0, d = 9; pts.forEach((p, i) => { const e = hypot(p[0] - px(x), p[1] - py(y)) + (p[2] < .15 ? 1 : 0); if (e < d) { d = e; b = i; } }); return b / (pts.length - 1); };
function levers(k) { // hoods, blades, paddles: one pair, used on both bikes
  k.both(() => { const zc = u => mix(210, 204, ease(.3, 1, u)), top = [[1143, 164], [1157, 159.5], [1172, 155], [1185, 149], [1194.5, 141.5], [1201, 133], [1205.5, 125], [1211, 118.5]], bot = [[1150, 190], [1166, 193], [1183, 194.5], [1200, 190], [1214, 179.5], [1226, 163], [1233, 146], [1235.5, 132]];
    const B = Body.edges(resample(top, 30), resample(bot, 30), keys([15.5, 17.5, 18, 17.5, 16.5, 16, 15.5, 13.5]), { e: 2.7, sk: -.06, z: zc }); k.matt.body(B, { seg: 22, rows: 15, round: [2, 9], col: hex('#2b2735') });
    k.matt.decal(B, (v, w) => [mix(.28, .3, v), w * PI], 1, 14, { col: C.soot, lift: .35 }); k.gloss.decal(B, (v, w) => [mix(.52, .97, v), PI + (w - .5) * mix(1.5, 1.1, v)], 10, 6, { col: hex('#1b1823'), lift: 1.1, one: true }); // polished nose plate
    const zl = u => 208 + 7 * u * u, L = Body.edges(resample([[1196, 176], [1202, 190], [1207.5, 210], [1206, 232], [1200, 250], [1194, 264]], 24), resample([[1213, 164], [1221, 181], [1223.5, 206], [1218, 233], [1210, 255], [1203, 268]], 24), keys([9, 10, 9.4, 8, 6.8, 5]), { e: 3.2, z: zl }); k.gloss.body(L, { seg: 14, rows: 14, round: [3, 5], col: hex('#25212e') });
    k.metal.decal(L, (v, w) => [mix(.06, .95, v), PI + (w - .5) * .3 * min(1, sin(PI * v) * 2)], 14, 1, { col: C.steel, lift: .7, one: true }); // bright spine down the blade
    k.satin.body(Body.edges(resample([[1185, 189], [1191, 205], [1192, 222], [1186, 240]], 12), resample([[1197, 184], [1203, 204], [1202, 226], [1196, 244]], 12), keys([8, 10, 10, 7]), { e: 3, z: 204 }), { seg: 10, rows: 7, round: [2, 4], col: C.black }); k.metal.bolt(1203, 172, 225.5, 4, 1.8, C.dull); });
}
function tape(k, fin, wing = fin) { // wing = only the drops of an aero bar, else the round tops of the old bar as well
  const n = 220, pts = barPath(wing, n), u0 = wing ? barU(pts, 1127, 171) : .24, kind = fin ? 'satin' : 'matt', wraps = fin ? (wing ? 27 : 36) : 32, R = rng(21), rings = [], cols = []; const B = Body.path(pts, 1), hood = [barU(pts, 1138, 172), barU(pts, 1182, 200)];
  const fr = (u, t, r, tilt) => { const v = clamp(u + tilt * cos(t) * .008), p = B.at(v, t), m = B.mid(v); return add(m, sub(p, m), r); };
  k.both(() => { const seg = 14, RR = [], CC = [], j = Array.from({ length: wraps + 1 }, () => R()); for (let i = 0; i < wraps; i++) { const uh = mix(u0, .998, (i + .5) / wraps); if (uh > hood[0] + .035 && uh < hood[1] - .035 && i % 4) continue; const wob = fin ? 0 : (j[i] - .5) * 1.1; for (const [f, h, c] of fin ? [[0, .1, .5], [.12, 1, 1], [.9, .3, .92]] : [[0, .1, .5], [.14, 1, 1], [.92, .3, .92]]) { const u = mix(u0, .998, (i + f) / wraps), in0 = ease(hood[0] - .02, hood[0] + .02, u) * (1 - ease(hood[1] - .02, hood[1] + .02, u)), r = mix(15.2, 13.6, in0) + h * (fin ? .8 : 1.1) + wob; RR.push(Array.from({ length: seg }, (_, q) => fr(u, q / seg * TAU, r, 1))); CC.push(c); } }
    const nz = Array.from({ length: RR.length }, () => Array.from({ length: seg }, () => R())); k[kind].skin(RR, { col: (i, q) => { const c = fin ? C.red : C.tape; if (fin) return dim(c, CC[i] < .6 ? .3 : CC[i]); const v = (nz[i][q] + nz[max(0, i - 1)][q] + nz[i][(q + 1) % seg]) / 3; return dim(v > .65 ? C.white : v > .57 ? C.pink : v < .3 ? C.deep : c, CC[i] < .6 ? .4 : CC[i]); } });
    k[kind].fan(RR[0], unit(sub(fr(u0, 0, 0, 0), fr(u0 + .02, 0, 0, 0))), dim(fin ? C.red : C.tape, .12)); const e = B.C[n], t = unit(sub(B.C[n], B.C[n - 3])); if (fin) k.satin.body(Body.path([add(e, t, -.003), add(e, t, .004)], 15.6), { seg: 18, round: [0, 6], col: C.black }); else k.matt.fan(RR[RR.length - 1], t, C.soot); });
  if (!fin) for (const s of [1]) { const a = barU(pts, 1122, 171), q = Array.from({ length: 13 }, (_, i) => Array.from({ length: 18 }, (_, j) => fr(a - .05 + i * .0042, j / 18 * TAU, 17.6, 1))); k.matt.skin(q, { col: i => i % 4 > 1 ? C.yellow : hex('#2e4a22') }); }
}
/* loose ends of tape: ribbons that flutter in the vertex shader */
function rags(un) {
  const g = new Geo(), aR = [], rag = (x, y, z, dir, L, w, c, ph) => { const o = P3(x, y, z), d = unit(dir), s = unit(cross(d, [0, 0, 1])), n = 8, a = g.count, R = []; for (let i = 0; i <= n; i++) { const u = i / n, m = add(add(o, d, L * u * MM), s, .010 * sin(u * 2.4) * L / 50), h = w * (1 - .55 * u) * MM / 2, sd = unit(add(s, [0, 0, .8])); R.push([add(m, sd, h), add(m, sd, -h)]); } g.skin(R, { wrap: false, col: c, out: [0, 0, 1] }); for (let i = 0; i <= n; i++) aR.push(i / n, ph, i / n, ph); };
  rag(1104, 286, 222, [-.35, -1, .1], 62, 17, C.pink, 0); rag(1150, 274, 216, [-.3, -1, .25], 44, 15, C.white, 2.1); rag(1120, 160, 205, [-1, .35, .1], 48, 15, C.pink, 4); rag(1100, 288, -222, [-.5, -1, -.2], 56, 16, C.white, 1.2); rag(1118, 160, -200, [-1, .5, -.2], 40, 14, C.tape, 3.1);
  const m = paint('#ffffff', { gloss: .05, vertexColors: true, doubleSide: true }, un); m.uniforms.uT = { value: 0 }; m.uniforms.uFl = { value: 1 }; m.vertexShader = 'attribute vec2 aR; uniform float uT,uFl;\n' + m.vertexShader.replace(WAS, WAS + ' { float k=aR.x*aR.x*(.12+.88*uFl), w=uT*17.+aR.y*3.-aR.x*3.4; p.xyz+=k*vec3(-.010+.006*sin(w*.7),.006*sin(w),.013*sin(w*1.13+1.)); n=normalize(n+aR.x*uFl*vec3(.5*cos(w),.4*sin(w),0.)); }');
  return { g, aR, m };
}
function stemOld(k) { // steerer clamp to bar clamp
  const B = Body.tube([[1003, 192.5, 18, 17], [1022, 189, 18, 17], [1055, 182, 14.5, 14.5], [1085, 176.5, 15, 15], [1096, 174.5, 17, 17]], 26, keys([20, 19.5, 16.5, 19, 23]), { e: 3 }); k.satin.body(B, { seg: 22, round: [4, 0], cap: [0, 1], col: C.black });
  k.satin.body(Body.path([P3(1101, 174, -23), P3(1101, 174, 23)], 20.5), { seg: 22, cap: [1, 1], col: C.alloy }); k.gloss.decal(B, (v, w) => [mix(.5, .68, v), mix(1.05, 1.35, w)], 3, 2, { col: C.red }); for (const z of [-14, 14]) for (const y of [163, 185]) { const M = Body.path([P3(1112, y, z), P3(1118, y, z)], 3); k.metal.body(M, { seg: 8, cap: [1, 1], col: C.steel }); } k.metal.body(Body.path([P3(1006, 175.5), P3(1004.6, 171)], 15), { seg: 20, cap: [0, 1], round: [0, 0], col: C.alloy });
}
function barOld(k, q) { const B = Body.path(barPath(false, 70), u => mix(15.6, 11.8, ease(.1, .2, u))); k.both(() => k.metal.body(B, { seg: 16, rows: [0, .05, .1, .125, .15, .175, .2, .25, .3], col: C.alloy })); q.both(() => q.metal.body(B, { seg: 12, rows: Array.from({ length: 25 }, (_, i) => mix(.3, 1, i / 24)), cap: [0, 1], col: C.alloy })); } // q = what the tape hides
function wingBodies() {
  const stem = Body.edges(resample([[999, 175.5], [1016, 172], [1040, 166], [1066, 160], [1088, 158.5], [1106, 160.5], [1118, 165]], 26), resample([[1001, 206], [1018, 203], [1042, 199], [1068, 194], [1090, 187], [1108, 180.5], [1119, 175]], 26), keys([19.5, 21, 19, 18.5, 22, 30, 34]), { e: 2.8, k: .03 });
  const pts = barPath(true, 84), f = [[0, 29, 13], [.12, 28, 12.6], [.25, 26.5, 11.8], [.33, 24, 11.6], [.40, 17, 12], [.46, 12.5, 12], [1, 11.8, 11.8]], at = (u, j) => { let i = 1; while (i < f.length - 1 && f[i][0] < u) i++; return mix(f[i - 1][j], f[i][j], ease(f[i - 1][0], f[i][0], u)); };
  const half = s => Body.path(pts.map(p => [p[0], p[1], p[2] * s]), u => [at(u, 1), at(u, 2)], { up: [1, 0, 0], e: u => mix(2.35, 2, ease(.3, .45, u)), sk: u => -.26 * (1 - ease(.3, .44, u)), k: .03 }); return { stem, a: half(1), b: half(-1) };
}
function barNew(k, q, B) {
  const all = Object.values(B), o = { list: all, col: hex('#211e2b') }, wr = [0, .025, .05, .075, .1, .13, .16, .2, .25, .29, .32, .345, .37, .395, .42, .45, .5, .56]; // the rest is under the tape
  k.gloss.body(B.stem, { ...o, seg: 26, rows: 18, round: [6, 3] }).body(B.a, { ...o, seg: 22, rows: wr }).body(B.b, { ...o, seg: 22, rows: wr });
  for (const b of [B.a, B.b]) q.gloss.body(b, { col: o.col, seg: 14, rows: Array.from({ length: 21 }, (_, i) => mix(.56, 1, i / 20)), cap: [0, 1] }); // drops, hidden by the tape while the bar is on the bike
  for (const [b, s] of [[B.a, 1], [B.b, -1]]) k.cyan.decal(b, (v, w) => [mix(0, .36, v), s * (.02 + (w - .5) * .12 * min(1, sin(PI * (.5 + v / 2)) * 4))], 26, 1, { list: all, lift: .8, one: true }); // light line along the leading edge
  k.cyan.decal(B.stem, (v, w) => [mix(.12, .66, v), 1.72 + (w - .5) * .22 * min(1, sin(PI * v) * 2.5)], 16, 1, { list: all, lift: .8 }); k.metal.bolt(1012, 192, 21, 3.4, 1.6).bolt(1012, 192, -21, 3.4, 1.6, C.steel, -1);
}
function clipons(k) {
  k.both(() => { const pts = even([[1003, 153, 46], [1080, 152, 45], [1160, 150, 41], [1214, 142, 37], [1258, 118, 34], [1291, 91, 32]].map(p => P3(...p)), 44), E = Body.path(pts, 11, { e: 2 }); k.satin.body(E, { seg: 12, rows: 20, col: hex('#24212d') }).body(Body.path(pts.slice(0, 5), 11.5), { seg: 16, col: C.black });
    k.gloss.body(Body.path(pts.slice(38, 42), 11.5), { seg: 16, cap: [1, 1], col: C.white }); for (const [p, q] of [[pts[0], pts[1]], [pts[44], pts[43]]]) { const d = unit(sub(p, q)), B = Body.path([add(p, d, -.001), add(p, d, .0004)], 11); k.satin.body(B, { seg: 16, col: C.black }); k.matt.fan(Array.from({ length: 16 }, (_, j) => B.at(1, j / 16 * TAU)), d, [.01, .01, .015]); }
    const pd = Body.edges(resample([[1021, 124], [1030, 118.5], [1060, 118], [1100, 116], [1120, 117], [1129, 123]], 14), resample([[1021, 131], [1031, 138], [1062, 137.5], [1100, 136], [1121, 134], [1129, 129]], 14), keys([22, 37, 42, 41, 36, 20]), { e: 3.4, z: u => 66 - 6 * u }); k.matt.body(pd, { seg: 22, round: [2, 2], col: C.black });
    k.satin.body(Body.path([P3(1078, 140, 62), P3(1086, 156, 50), P3(1098, 172, 47)], [15, 9], { e: 3.5, up: [1, 0, 0] }), { seg: 14, col: C.alloy }).body(Body.path([P3(1099, 174, 37), P3(1099, 174, 57)], 19), { seg: 20, cap: [1, 1], col: C.black }); k.metal.bolt(1090, 158, 60, 3.4, 2); });
}
function computer(k) { // out-front mount, slim body, dark glass with a ride profile on it
  const s = k.satin, B = Body.edges([[1099, 131.5], [1135, 124.5], [1171, 118.5]], [[1101, 144], [1138, 137], [1173, 130]], 25, { e: 7 }); s.body(B, { seg: 32, rows: 6, round: [2.5, 2.5], col: C.black }); const face = (u, w) => [u, sign(w) * Math.asin(min(1, abs(w) ** 3.5))];
  k.screen.decal(B, (v, w) => face(mix(.07, .93, v), mix(-.84, .84, w)), 6, 8, { one: true, lift: .4 });
  const G = [.2, .32, .26, .44, .62, .5, .78, .58, .34, .22], hill = w => { const f = clamp(w) * 9, i = min(8, floor(f)), t = f - i; return mix(G[i], G[i + 1], t * t * (3 - 2 * t)); }; k.cyan.decal(B, (v, w) => face(.16 + .34 * hill(w) + (v - .5) * .022, mix(-.7, .7, w)), 1, 22, { one: true, lift: .8 }); // the climb
  for (const [u, a, b, h] of [[.84, -.7, .05, .05], [.84, .3, .7, .05], [.72, -.7, -.15, .03], [.72, .05, .7, .03], [.62, -.7, .7, .008]]) k.cyan.decal(B, (v, w) => face(u + (v - .5) * h, mix(a, b, w)), 1, 2, { one: true, lift: .8 });
  for (const q of [.3, .7]) s.body(Body.path([lerp(P3(1100, 138, -25), P3(1172, 124.5, -25), q), lerp(P3(1100, 138, -26.4), P3(1172, 124.5, -26.4), q)], [2, 5], { e: 4 }), { seg: 10, rows: 1, cap: [0, 1], col: C.alloy }).body(Body.path([lerp(P3(1100, 138, 25), P3(1172, 124.5, 25), q), lerp(P3(1100, 138, 26.4), P3(1172, 124.5, 26.4), q)], [2, 5], { e: 4 }), { seg: 10, rows: 1, cap: [0, 1], col: C.alloy }); // buttons
  s.body(Body.path([P3(1138, 146.5), P3(1136.6, 137)], [15, 15], { up: [1, 0, 0] }), { seg: 20, rows: 1, cap: [1, 0], col: C.alloy }); s.body(Body.path(even([P3(1112, 166, 0), P3(1121, 158, 0), P3(1131, 149, 0), P3(1140, 145, 0)], 10), [3.6, 10], { e: 3.4, up: [1, 0, 0] }), { seg: 14, cap: [1, 1], round: [1, 2], col: C.black });
}
function headset(k, q, fin) { // q = what is inside the head tube
  // cover, spacers, two open bearings and the bolt that pulls them together. Built upright, z = mm up the steering axis, then laid along it
  const g = q.metal, s = k.satin, race = fin ? C.steel : hex('#8a6048'), dark = fin ? C.black : hex('#4d3930'), bl = fin ? hex('#efeef6') : hex('#7d573f'), R = rng(12);
  s.lathe(0, 0, [[[14, 154.4], [19.4, 154.4]], [[19.4, 154.4], [19.8, 153.6], [21.4, 146.5], [21.4, 143.4]], [[21.4, 143.4], [13, 143.4]]], { N: 28, col: C.black }); hoop(s, 0, 0, 14, 19.6, 154.9, 164.4, fin ? C.alloy : hex('#4b4348'), 28, .7); hoop(s, 0, 0, 14, 19.6, 164.9, 177.5, C.black, 28, .7);
  for (const [z, r0, up] of [[128, 20, 1], [4, 24.6, -1]]) { const w = r0 - 7, zz = (a, b) => up > 0 ? [z + a, z + b] : [z + 13 - b, z + 13 - a]; // cup, balls, cone
    hoop(g, 0, 0, w - .5, r0, ...zz(0, 5), race, 26, 1); hoop(g, 0, 0, w - 1.5, r0 - 1.6, ...zz(9, 13), dark, 26, 1); g.lathe(0, 0, [[[w - .6, zz(4, 10)[1]], [w - .6, zz(4, 10)[0]]]], { N: 20, col: dim(race, .5) }); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; if (!fin && i % 6 === 2) continue; ball(g, cos(a) * (r0 - 3.4) * MM, sin(a) * (r0 - 3.4) * MM, zz(5, 9)[0] + 2 + (fin ? 0 : R() - .5), 2.9, bl); } }
  g.lathe(0, 0, [[[3.4, 143], [3.4, 5]]], { N: 8, col: fin ? hex('#8d88a2') : C.rust });
  const o = P3(1061, 331.5), d = unit(sub(P3(1019.5, 196), o)), M = M4().makeBasis(new T.Vector3(d[1], -d[0], 0), new T.Vector3(0, 0, -1), new T.Vector3(...d)); M.setPosition(...o); k.xf(M); q.xf(M);
}
const hose = (k, pts, r, col, o = {}) => k.satin.body(Body.path(even(pts.map(p => P3(...p)), round((o.n || 30) * .8)), r), { seg: 6, round: [1, 1], col });
function cables(k, kind) {
  if (kind === 'tidy') { const c = hex('#26222f'); hose(k, [[1106, 184, 14], [1102, 206, 19], [1080, 230, 27], [1060, 240, 25.5], [1043, 243, 20]], 2.6, c); hose(k, [[1106, 184, -14], [1102, 208, -19], [1080, 234, -27], [1060, 244, -25.5], [1043, 247, -20]], 2.6, c); hose(k, [[1044, 341, 9], [1038, 352, 8], [1030, 362, 5], [1020, 366, 2]], 2.4, c); hose(k, [[662, 312, 15], [640, 330, 21], [616, 352, 15], [603, 366, 6]], 2.4, c, { n: 18 }); for (const p of [[1043, 243, 20.2, 1], [1043, 247, -20.2, -1], [662, 312, 14, 1]]) k.metal.bolt(p[0], p[1], p[2], 4.2, 2.5, C.steel, p[3]); return; }
  if (kind === 'new') { const c = hex('#211d2a'); // still has to find its way round the clip-ons, but in clean, even curves
    hose(k, [[1112, 176, 88], [1142, 196, 82], [1152, 238, 62], [1122, 276, 40], [1080, 270, 31], [1060, 256, 26.5], [1043, 247, 20]], 2.8, c, { n: 40 }); hose(k, [[1104, 178, -78], [1122, 210, -66], [1130, 258, -38], [1112, 306, -4], [1076, 338, 12], [1046, 352, 10], [1021, 367, 3]], 2.8, c, { n: 40 }); hose(k, [[1106, 178, -104], [1136, 204, -98], [1132, 246, -66], [1090, 264, -34], [1064, 258, -27], [1043, 251, -20]], 2.6, c, { n: 34 }); hose(k, [[690, 308, 15], [660, 326, 22], [622, 350, 17], [602, 368, 7]], 2.8, c, { n: 22 });
    for (const p of [[1043, 247, 20.2, 1], [1043, 251, -20.2, -1], [691, 308, 14, 1]]) k.metal.bolt(p[0], p[1], p[2], 4.2, 2.5, C.steel, p[3]); return; }
  const c = hex('#3b3230'); hose(k, [[1118, 182, 92], [1150, 206, 84], [1165, 250, 62], [1140, 302, 40], [1082, 318, 31], [1030, 308, 27], [1000, 276, 23]], 3, c, { n: 44 }); hose(k, [[1100, 186, -78], [1112, 214, -62], [1128, 262, -34], [1124, 304, -6], [1096, 336, 14], [1058, 350, 30], [1030, 364, 10], [1021, 367, 3]], 3, c, { n: 44 }); hose(k, [[704, 304, 15], [690, 328, 24], [650, 334, 28], [614, 350, 20], [600, 372, 8]], 3, c, { n: 26 }); hose(k, [[1104, 186, -110], [1136, 226, -108], [1120, 286, -70], [1070, 300, -34], [1016, 288, -22]], 2.6, dim(c, .8), { n: 34 });
  for (const [dx, dy] of [[-15, -10], [-19, 1], [-13, 11]]) hose(k, [[1000, 276, 23], [1000 + dx * .6, 276 + dy * .5, 26], [1000 + dx, 276 + dy, 29]], .7, hex('#d9c9b0'), { n: 3 });
}

/* ---------- aero socks: standing on the pedals, nobody in them. Drawn about the pedal axle ---------- */
function sock(k, s) {
  const F = [[16, -155], [14.5, -138], [13, -119], [11, -99], [9, -80], [9.5, -64], [15, -52], [25, -45], [36, -39.5], [48, -34], [56.5, -30], [61, -27.5]], H = [[-35, -152.5], [-34, -136], [-32, -118], [-29.5, -96], [-27.5, -74], [-29.5, -53], [-36, -35], [-32.5, -15.5], [-14, -11.5], [11, -11.5], [36, -11.5], [61, -12]], w = [33, 31.5, 28.5, 24, 19.5, 18.5, 20.5, 24.5, 28.5, 32, 32.5, 27.5], o = a => a.map(v => [v[0] + 792, v[1] + 870]);
  const B = Body.edges(resample(o(F), 34), resample(o(H), 34), keys(w), { e: 2.25, z: u => s * (PEDAL_Z + 7 * ease(.5, 1, u)) }), legs = u => 1 - ease(.46, .6, u), seg = 40, wht = C.white, low = hex('#c3c9d6');
  k.cloth.body(B, { seg, rows: 19, round: [0, 13], mod: (u, t) => 1 + legs(u) * ease(.085, .1, u) * .024 * cos(round(t / TAU * seg) * PI), col: (u, t, p, n) => { const rib = round(t / TAU * seg) % 2 ? 1 - .22 * legs(u) * ease(.085, .1, u) : 1, h = clamp(.5 - n[1] * .8), c = lerp(wht, low, h * .8); return dim(c, rib * (.86 + .14 * ease(0, .5, u))); } });
  const rim = (u, m) => Array.from({ length: 22 }, (_, j) => { const p = B.at(u, j / 22 * TAU), c = B.mid(u); return add(c, sub(p, c), m); }), inn = [rim(0, 1), rim(0, .95).map(p => add(p, [0, .0012, 0])), rim(.004, .9), rim(.16, .86)]; k.cloth.skin(inn.slice(0, 3), { col: wht }); { const R = inn.slice(2), N = R.map(r => { const m = r.reduce((a, p) => add(a, p, 1 / 22), [0, 0, 0]); return r.map(p => unit(sub(m, p))); }); k.cloth.skin(R, { nrm: [N, dot(cross(sub(R[1][1], R[0][0]), sub(R[0][1], R[1][0])), N[0][0]) < 0], col: [.05, .07, .09] }); k.cloth.fan(R[1], [0, 1, 0], [.02, .03, .04]); }
  k.cyan.decal(B, (v, x) => [mix(.012, .078, v), x * TAU], 2, 30, { col: W1, one: true, lift: .7 }); // cuff
}
function grime(k, F, K) { // old bike only: black tape holding things together, road dirt on the undersides
  const all = Object.values(F), R = rng(33), fk = undefined; k.matt.decal(F.head, (v, w) => { const t = (w - .5) * 3.5; return [mix(.40, .55, v) - .05 * cos(t) + .02 * sin(t), t]; }, 3, 22, { list: all, col: C.soot, one: true, lift: 1.2 }).decal(K.a, (v, w) => [mix(.655, .70, v) - .012 * cos(w * TAU), w * TAU], 3, 18, { list: fk, col: C.soot, one: true, lift: 1.2 });
  for (let i = 0; i < 22; i++) { const b = [F.down, F.top, F.cs, F.seat][i % 4], u = mix(.1, .8, R()), t = thq(mix(-.8, .5, R()), 2.6), a = .2 + .4 * R(), c = i % 3 ? hex('#3a1116') : C.grey; k.matt.decal(b, (v, w) => { const f = w * TAU; return [clamp(u + a * .012 * v * cos(f)), t + a * .06 * v * sin(f)]; }, 1, 6, { list: all, col: c, one: true, lift: 1.1 }); } // chips in the paint
}
function bracket(k, q, fin) { // threaded cups, open bearings, sleeve and axle. q = what is inside the frame
  const [x, y] = P3(...BB), g = k.metal, f = fin ? k.satin : g, R = rng(8), cup = hex(fin ? '#37323f' : '#6d4a36'), race = fin ? C.steel : hex('#96705a'), thread = fin ? C.steel : hex('#7a563f'); k.both(() => {
    f.lathe(x, y, [[[26.5, 47], [32.6, 47]], [[32.6, 47], [34, 45.6]], [[34, 45.6], [34, 40.5]]], { N: 28, col: cup }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, p = (rr, da) => [x + cos(a + da) * rr * MM, y + sin(a + da) * rr * MM, .04715]; f.skin([[p(30, -.08), p(30, .08)], [p(32.6, -.08), p(32.6, .08)]], { wrap: false, col: dim(cup, .2), out: [0, 0, 1] }); } // tool notches
    f.lathe(x, y, [[[13, 43.2], [26.6, 43.2]]], { N: 16, col: C.soot }); g.lathe(x, y, [[[12, 47.6], [17, 47.6]], [[17, 47.6], [17.6, 47], [17.6, 43]]], { N: 20, col: race }).lathe(x, y, [[[24.6, 43], [24.6, 47.4], [26.8, 47.4]]], { N: 24, col: race }); // floor, inner and outer race
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; if (!fin && (i === 3 || i === 7)) continue; ball(g, x + cos(a) * .0211, y + sin(a) * .0211, 45.6 - (fin ? 0 : R() * .8), 3.1, fin ? hex('#efeef6') : hex(i % 3 ? '#8f5f3e' : '#6e5a50')); }
    g.lathe(x, y, [[[8, 62], [12, 62]], [[12, 62], [12, 42]], [[0, 59], [8, 59]]], { N: 16, col: [C.steel, fin ? hex('#8d88a2') : hex('#6b5a55'), C.soot] }); });
  q.both(() => { const g = q.metal, f = fin ? q.satin : g; f.lathe(x, y, [[[34, 40.5], [30, 40.5]]], { N: 28, col: dim(cup, .7) });
    for (let i = 0; i < 5; i++) { const z = 40.5 - i * 3.6; g.lathe(x, y, [[[30.4, z], [30.4, z - 1.9]], [[30.4, z - 1.9], [29, z - 2.3], [29, z - 3.2], [30.4, z - 3.6]]], { N: 22, col: [thread, dim(thread, .3)] }); } f.lathe(x, y, [[[30.4, 22.5], [19, 22.5]]], { N: 22, col: dim(cup, .6) }).lathe(x, y, [[[19.5, 23], [19.5, 0]]], { N: 20, col: fin ? C.black : hex('#4a3a34') }); });
}
function battery(k, fin) { // a round cell pack for the electronic gears, with its lead. Lives inside the seatpost
  const s = k.satin, a = P3(603, 276), b = P3(579, 191), at = t => lerp(a, b, t), shell = fin ? hex('#34303f') : hex('#4a4440'), B = Body.path([0, .06, .12, .3, .5, .7, .86, .93, 1].map(at), u => fin ? 9.6 : 9.6 + 1.7 * Math.exp(-(((u - .56) / .16) ** 2)), {}); // the old one has swollen
  s.body(B, { seg: 20, rows: 14, round: [2.5, 2.5], col: shell }); const band = (u0, u1, col, lift = .3) => s.decal(B, (v, w) => [mix(u0, u1, v), w * TAU], 3, 20, { col, one: true, lift }); band(.1, .13, C.steel); band(.88, .9, C.steel); band(.2, .47, fin ? C.red : hex('#7b3a34'));
  if (fin) for (let i = 0; i < 4; i++) s.decal(B, (v, w) => { const f = w * TAU; return [.56 + i * .06 + .016 * v * cos(f), u2 + .2 * v * sin(f)]; }, 1, 10, { col: hex('#d9fbf0'), lift: .5 }); // charge lights
  else { for (const [u, t, q] of [[.02, 1.2, .5], [.05, 1.9, .4], [.97, 1.5, .5], [.94, .7, .35]]) s.decal(B, (v, w) => { const f = w * TAU, e = v * (1 + .25 * sin(f * 3 + q * 9)); return [clamp(u + .05 * e * cos(f)), t + q * e * sin(f)]; }, 2, 10, { col: hex('#a9c0a0'), lift: .5 }); band(.5, .53, C.soot, .7); band(.62, .65, C.soot, .7); } // crusted ends, held with string
  const c = fin ? C.black : hex('#3b3230'); s.body(Body.path([at(-.03), at(-.1)], fin ? 6 : 5.4), { seg: 14, round: [0, 1], cap: [0, 1], col: C.steel }); hose(k, fin ? [[605.4, 285, 0], [608, 294, 2], [612, 303, -2], [615, 312, 0]] : [[605.4, 285, 0], [608, 293, 4], [611, 300, -4], [613, 306, 3]], 2.4, c, { n: 14 }); s.body(Body.path(fin ? [P3(615, 312), P3(618, 321)] : [P3(613, 306, 3), P3(614, 309, 3)], fin ? 4.2 : 1.2), { seg: 10, cap: [1, 1], round: [1, 0], col: fin ? C.steel : C.gold });
}

/* Tier 2 bar: plain black aluminium. Round where the stem holds it (so the clip-ons still fit), then flat wing tops, then the same drops */
function barAlloy(k, hid) { // hid = the drops, which the tape hides while the bar is on the bike
 
  const pts = even([[1100, 174, 0], [1100, 174, 30], [1100.5, 173.8, 58], [1105, 171.6, 90], [1110.5, 169.6, 130], [1115, 169, 162], [1121, 169.8, 188], ...DROP].map(p => P3(...p)), 96), z = p => abs(p[2]) / MM, q = pts.map(z), wing = p => ease(62, 92, p) * (1 - ease(172, 200, p)), at = u => { const f = u * 96, i = min(95, floor(f)), v = mix(q[i], q[i + 1], f - i), w = u < .5 ? wing(v) : 0, e = u < .5 ? ease(60, 190, v) : 1; return [mix(mix(15.9, 11.9, e), 21.5, w), mix(mix(15.9, 11.9, e), 7.6, w)]; }, uw = barU(pts, 1153, 173);
  k.both(() => { const B = Body.path(pts, at, { up: [1, 0, 0], e: u => { const f = u * 96, i = min(95, floor(f)); return u < .5 ? mix(2, 2.5, wing(mix(q[i], q[i + 1], f - i))) : 2; } }); k.satin.body(B, { seg: 20, rows: Array.from({ length: 25 }, (_, i) => i / 24 * uw), col: hex('#242029') }); hid.both(() => hid.satin.body(B, { seg: 14, rows: Array.from({ length: 23 }, (_, i) => mix(uw, 1, i / 22)), cap: [0, 1], col: hex('#242029') })); k.satin.body(Body.path([P3(1100, 174, 24.5), P3(1100, 174, 27)], 16.8), { seg: 24, cap: [1, 1], col: C.steel }); });
  const B = Body.tube([[1003, 192.5, 17, 16], [1020, 189.4, 17, 16], [1052, 183, 13.5, 13.5], [1082, 177.4, 14, 14], [1096, 174.6, 16.5, 16.5]], 26, keys([19.5, 19, 16, 18.5, 23]), { e: 2.8 }); k.satin.body(B, { seg: 24, round: [5, 0], cap: [0, 1], col: hex('#201c27') });
  k.satin.body(Body.path([P3(1101, 174, -23), P3(1101, 174, 23)], 20.2), { seg: 26, cap: [1, 1], col: hex('#2b2733') }); for (const z of [-14, 14]) for (const y of [163.5, 184.5]) k.metal.body(Body.path([P3(1112, y, z), P3(1117.6, y, z)], 3), { seg: 8, cap: [1, 1], col: C.steel });
  k.satin.body(Body.path([P3(1005.6, 175.8), P3(1004.4, 171.6)], 15), { seg: 22, cap: [0, 1], col: C.black }); k.metal.body(Body.path([P3(1004.4, 171.6), P3(1004.1, 170.6)], 4), { seg: 8, cap: [0, 1], col: C.steel });
}

/* ---------- which items make up a bike ----------
   set = the ids bought so far (parts.js), as a Set or a list. Every mix gives one of everything, joined up */
export function itemsFor(set) {
  const has = id => set.has ? set.has(id) : set.includes(id), v = (id, name) => name + (has(id) ? '-new' : '-old'), wing = has('carbonbar') || has('handlebar'), clip = !has('clipons') && !has('carbonbar'); // nothing can be clamped to the one-piece carbon bar
  const rim = has('wheels') ? 'deep' : 'old', rubber = has('gp5000') ? 'gp' : has('tyres') ? 'new' : 'old', out = ['frame', 'fork', 'seatpost', 'brakes', 'mechF'];
  if (has('wheels')) out.push('lines'); if (!has('tape')) out.push('grime');
  out.push(v('pads', 'padF'), v('pads', 'padR'), clip ? v('cables', 'cables') : 'cables-tidy', !has('chain') ? 'chain-old' : has('pulleys') ? 'chain-big' : 'chain-new', v('cassette', 'cassette'), v('bb', 'bb'), v('crank', 'crank'));
  out.push('tyreF-' + rubber, 'tyreR-' + rubber, 'wheelF-' + rim, 'wheelR-' + rim, has('carbonbar') ? 'bar-carbon' : wing ? 'bar-alloy' : 'bar-old', wing ? 'levers' : 'levers-old', wing ? 'tape-aero' : v('tape', 'tape'));
  if (clip) out.push('clipons'); out.push(v('headset', 'headset'), v('battery', 'battery'), v('saddle', 'saddle'), v('cages', 'cages'), has('pulleys') ? 'mech-big' : 'mech-old'); if (has('computer')) out.push('computer'); if (has('socks')) out.push('socks'); return out;
}

/* ---------- assembly ----------
   items[name] = { group, c, show, move, hi, side, xray, box }. An item's group sits at its centre; pose() only turns things inside it, so moving, spinning and scaling an item always works.
   Items share no paint, so each glows, hides and gets dusty on its own. */
const PAINTS = { gloss: { gloss: .85, rim: .8 }, satin: { gloss: .5, rim: .9 }, matt: { gloss: .16, rim: .75 }, wheel: { gloss: .5, rim: .32 }, metal: { gloss: .8, metal: .7, rim: .8 }, cloth: { gloss: .04, rim: .9 }, spoke: { gloss: .7, metal: .4, rim: .6, opacity: .999 } }, GLOWS = { cyan: ['#63e6f7', 1], lamp: ['#ff2d1f', .92], screen: ['#2b7f8d', .8] };
const nearer = R => R.getContext().depthRange(0, .1), normalDepth = R => R.getContext().depthRange(0, 1), plain = () => {}; // x-ray: this item's depth is squeezed in front of everything else
const IDS = ['pads', 'cables', 'chain', 'cassette', 'bb', 'tyres', 'tape', 'crank', 'handlebar', 'clipons', 'gp5000', 'headset', 'battery', 'saddle', 'wheels', 'carbonbar', 'computer', 'cages', 'pulleys', 'socks'];
export function makeBike() {
  const group = new T.Group(), items = {}, list = [], spin = [], turn = [], orbit = [], fades = [], chains = [], flags = [], v3 = new T.Vector3();
  const kit = fn => { const k = new Kit(); fn(k); return k; };
  /* c = centre in drawing units, g8 = how much road dust it takes, build gets { add(kit, to, matrix), hub(at, kit), body, un } */
  const item = (name, c, g8, build) => {
    const un = itemUniforms(), g = new T.Group(), body = new T.Group(), mats = {}, meshes = []; let inn = [], out = false, ray = false; const bare = () => { for (const m of inn) m.visible = out || ray; }; un.uG8.value = g8; g.name = name; g.visible = false; g.add(body); group.add(g);
    const mat = kind => mats[kind] ??= GLOWS[kind] ? paint(GLOWS[kind][0], { glow: GLOWS[kind][1], rim: 0, gloss: .3 }, un) : paint('#ffffff', { ...PAINTS[kind], vertexColors: true }, un);
    const put = (m, to = body, M) => { if (M) m.applyMatrix4(M); m.updateMatrix(); m.matrixAutoUpdate = false; to.add(m); meshes.push(m); return m; };
    const add = (k, to, M) => { let m; for (const [kind, q] of Object.entries(k.g)) if (q.i.length) m = put(new T.Mesh(q.geo ??= q.build(), mat(kind)), to, M); return m; };
    const inside = (k, M) => { const n = meshes.length; add(k, body, M); inn = meshes.slice(n); }; // parts buried in the frame: only drawn while the item is out of its place or x-rayed
    const hub = (at, k) => { const h = new T.Group(); h.position.set(px(at[0]), py(at[1]), 0); add(k, h); body.add(h); return h; };
    build({ add, put, hub, inside, body, un, mat });
    const it = items[name] = { group: g, c, box: new T.Box3(), show(on) { g.visible = !!on; },
      move({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1 } = {}) { g.position.set(home.x + x * S, home.y - y * S, home.z + z * S); g.rotation.set(rx, ry, rz); g.scale.setScalar(s); out = !!(x || y || z || rx || ry || rz || s !== 1); bare(); },
      hi(rgb, w = 1) { if (!rgb) { un.uHi.value.w = 0; return; } if (typeof rgb === 'string') rgb = tint[rgb] ??= hex(rgb); un.uHi.value.set(rgb[0] ?? rgb.r, rgb[1] ?? rgb.g, rgb[2] ?? rgb.b, w); },
      side(v = 0) { un.uS.value = v; }, xray(on) { if (ray === !!on) return; ray = !!on; bare(); for (const m of meshes) { m.onBeforeRender = ray ? nearer : plain; m.onAfterRender = ray ? normalDepth : plain; } } };
    const home = new T.Vector3(px(c[0]), py(c[1]), 0); list.push(it); it.settle = () => { g.updateMatrixWorld(true); const b = new T.Box3(); for (const m of meshes) { if (m.userData.free) continue; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); it.box.union(b.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld)); } it.box.getCenter(v3); if (abs(v3.z) > .012) home.z = v3.z; body.position.set(-home.x, -home.y, -home.z); it.move(); };
    return it;
  }, tint = {};

  const F = frameBodies(), K = forkBodies(), pv = P3(1018, 191), bent = M4().makeTranslation(...pv).multiply(M4().makeRotationY(.042)).multiply(M4().makeRotationX(-.026)).multiply(M4().makeTranslation(-pv[0], -pv[1], -pv[2]));
  /* always there */
  item('frame', [792, 430], 1, o => o.add(kit(k => frame(k, F)))); item('fork', [1110, 450], 1, o => o.add(kit(k => fork(k, K)))); item('seatpost', [590, 220], .8, o => o.add(kit(k => { seatpost(k); tailLight(k); })));
  item('brakes', [800, 410], .9, o => o.add(kit(k => { brake(k, BRAKE.front); brake(k, BRAKE.rear); }))); item('mechF', [725, 555], .9, o => o.add(kit(frontMech)));
  item('lines', [792, 430], 0, o => o.add(kit(k => { frameLines(k, F); forkLines(k, K); }))); item('grime', [900, 420], .4, o => o.add(kit(k => grime(k, F, K))));
  /* drivetrain */
  const small = belt(false), big = belt(true), pedals = [1, -1].map(s => kit(k => pedal(k, s)));
  const links = max(small.links, big.links), oldChain = chainGeo(links, [hex('#a06d45'), hex('#694228'), hex('#7d5136'), hex('#57361f')]), newChain = chainGeo(links, [hex('#d6d3e2'), hex('#827d97'), hex('#a5a0ba'), hex('#5a5569')]), twin = g => { const n = new T.BufferGeometry(); for (const a in g.attributes) n.setAttribute(a, g.attributes[a]); n.setIndex(g.index); n.boundingBox = g.boundingBox; n.boundingSphere = g.boundingSphere; return n; };
  const chain = (name, ch, bt, g8, look) => { let mesh; item(name, [590, 656], g8, o => { mesh = o.put(new T.Mesh(ch.geo, chainPaint(look, o.un))); mesh.raycast = chainHit; runOn(mesh, bt, ch.ends); chains.push(mesh.material.uniforms.uShift); }); return mesh; };
  const oldRun = chain('chain-old', oldChain, small, .5, { gloss: .35, metal: .15, rim: .7 }); chain('chain-new', newChain, small, .04, { gloss: .85, metal: .6, rim: .7 }); chain('chain-big', { geo: twin(newChain.geo), ends: newChain.ends }, big, .04, { gloss: .85, metal: .6, rim: .7 });
  for (const fin of [false, true]) {
    const v = fin ? '-new' : '-old', g8 = fin ? .05 : 1;
    item('cassette' + v, REAR, fin ? .05 : .7, o => turn.push([o.hub(REAR, kit(k => cassette(k, small.W[0].ph, fin))), 52 / 17])); item('bb' + v, BB, g8, o => { const a = new Kit(), b = new Kit(); bracket(a, b, fin); o.add(a); o.inside(b); });
    item('crank' + v, BB, g8, o => { const h = o.hub(BB, new Kit()), inner = new T.Group(); inner.position.set(-px(BB[0]), -py(BB[1]), 0); h.add(inner); o.add(kit(k => crankSet(k, small.W[1].ph, fin)), inner); turn.push([h, 1]); for (const i of [0, 1]) { const p = o.hub(BB, pedals[i]); orbit.push([p, i ? -1 : 1]); } });
    item('mech' + (fin ? '-big' : '-old'), [440, 690], fin ? .05 : .9, o => { const bt = fin ? big : small, lo = new Kit(), up = new Kit(); o.add(kit(k => mech(k, bt, fin, [lo, up]))); [lo, up].forEach((k, i) => { const w = bt.W[2 + i]; turn.push([o.hub(w.c, k), w.s * 52 / w.n]); }); });
    ['front', 'rear'].forEach((key, i) => item((i ? 'padR' : 'padF') + v, i ? [566, 416] : [1040, 403], g8, o => o.add(kit(k => pads(k, fin, key)))));
    /* wheels: rim, hub, spokes and their streaks */
    for (const front of [true, false]) item((front ? 'wheelF' : 'wheelR') + (fin ? '-deep' : '-old'), front ? FRONT : REAR, fin ? .05 : .9, o => { const at = front ? FRONT : REAR, h = o.hub(at, kit(k => rimAndHub(k, front, fin))), sp = o.add(kit(k => spokes(k.spoke, front, fin)), h); spin.push(h);
      const m = new T.Mesh(new T.RingGeometry(.02, fin ? .2415 : .262, 72, 1), STREAK(fin, o.un)), sg = o.hub(at, new Kit()); m.renderOrder = 1; o.put(m, sg); fades.push({ sg, k: m.material.uniforms.uK, a: sp.material.uniforms.uA }); });
  }
  const rubber = { new: kit(k => tyre(k, 'new', 5)), gp: kit(k => tyre(k, 'gp', 5)) };
  for (const kind of ['old', 'new', 'gp']) for (const front of [true, false]) item((front ? 'tyreF-' : 'tyreR-') + kind, front ? FRONT : REAR, kind === 'old' ? 1 : .06, o => spin.push(o.hub(front ? FRONT : REAR, rubber[kind] || kit(k => tyre(k, 'old', front ? 5 : 11)))));
  /* cockpit */
  const lv = kit(levers), wb = wingBodies(); let flap;
  item('bar-old', [1140, 215], 1, o => { const a = new Kit(), b = new Kit(); barOld(a, b); stemOld(a); o.add(a, undefined, bent); o.inside(b, bent); }); item('bar-alloy', [1140, 215], .05, o => { const a = new Kit(), b = new Kit(); barAlloy(a, b); o.add(a); o.inside(b); }); item('bar-carbon', [1130, 176], .05, o => { const a = new Kit(), b = new Kit(); barNew(a, b, wb); o.add(a); o.inside(b); });
  item('levers-old', [1190, 190], .9, o => o.add(lv, undefined, bent)); item('levers', [1190, 190], .3, o => o.add(lv));
  item('tape-old', [1145, 230], .6, o => { o.add(kit(k => tape(k, false)), undefined, bent); const rg = rags(o.un), geo = rg.g.build(); geo.setAttribute('aR', new T.BufferAttribute(new Float32Array(rg.aR), 2)); o.put(new T.Mesh(geo, rg.m), undefined, bent); flap = rg.m.uniforms; });
  item('tape-new', [1145, 230], .06, o => o.add(kit(k => tape(k, true, false)), undefined, bent)); item('tape-aero', [1145, 230], .05, o => o.add(kit(k => tape(k, true, true))));
  item('clipons', [1150, 128], .9, o => o.add(kit(clipons), undefined, bent)); item('computer', [1146, 132], .05, o => o.add(kit(computer)));
  for (const kind of ['old', 'new', 'tidy']) item('cables-' + kind, [1060, 270], kind === 'old' ? .9 : .05, o => o.add(kit(k => cables(k, kind))));
  for (const fin of [false, true]) { const v = fin ? '-new' : '-old', g8 = fin ? .05 : .8; item('headset' + v, [1044, 275], g8, o => { const a = new Kit(), b = new Kit(); headset(a, b, fin); o.add(a); o.inside(b); }); item('battery' + v, [589, 230], g8 * .6, o => o.inside(kit(k => battery(k, fin)))); item('saddle' + v, [555, 140], g8, o => o.add(kit(k => saddle(k, fin)))); item('cages' + v, [800, 540], g8, o => o.add(kit(k => cages(k, fin)))); }
  item('socks', [858, 640], 0, o => { for (const s of [1, -1]) orbit.push([o.hub(BB, kit(k => sock(k, s))), s]); });

  const A0 = ARM * PI / 180, R52 = 52 * PITCH / TAU * MM;
  /* a pure function of its arguments. wheel and crank are forward turns in radians, blur and loose 0 to 1, time in seconds */
  function pose({ time = 0, wheel = 0, crank = 0, blur = 0, loose = 1 } = {}) {
    for (const g of spin) g.rotation.z = -wheel % TAU; for (const [g, k] of turn) g.rotation.z = -(crank * k) % TAU; for (const u of chains) u.value = crank * R52;
    for (const [g, s] of orbit) { const a = -A0 - crank + (s > 0 ? 0 : PI); g.position.set(px(BB[0]) + cos(a) * CRANK * S, py(BB[1]) + sin(a) * CRANK * S, 0); g.rotation.z = .05 - .13 * sin(a + .5); }
    const b = clamp(blur); for (const f of fades) { f.a.value = 1 - .8 * b; f.k.value = b; f.sg.visible = b > .01; f.sg.rotation.z = -(wheel * .11) % TAU; } flap.uT.value = time; flap.uFl.value = clamp(loose);
  }
  { const it = items['mech-big'], show = it.show; it.show = on => { show(on); runOn(oldRun, on ? big : small, oldChain.ends); }; } // an old chain on big pulleys: the same chain, a longer way round
  pose(); for (const it of list) { it.settle(); delete it.settle; }
  /* shows exactly the bike that this set of parts makes, everything home and plain */
  const known = new Map();
  function fit(set) {
    const has = id => set.has ? set.has(id) : set.includes(id); let key = 0; for (let i = 0; i < IDS.length; i++) if (has(IDS[i])) key |= 1 << i; let on = known.get(key); if (!on) { const names = itemsFor(set); known.set(key, on = list.map(it => names.includes(it.group.name))); }
    for (let i = 0; i < list.length; i++) { const it = list[i]; it.show(on[i]); it.move(); it.hi(); it.side(0); it.xray(false); }
  }
  fit([]); return { group, items, fit, pose };
}
