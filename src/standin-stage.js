/* STAND-IN for the 3D while the page is built: a flat sketch with the same API. */
import { CUE } from './cue.js';
import { MOVES, shots, BOX } from './moves.js';
export function makeStage(canvas) {
  const g = canvas.getContext('2d'); let W = 1, H = 1, L = {}, k = 1, v = null, snap = true, hot = null;
  const X = x => v.cx + (x - v.ux) * v.s * Math.cos(v.az * Math.PI / 180), Y = y => v.cy + (y - v.uy) * v.s;
  const draw = (label, tone = 0) => { g.setTransform(k, 0, 0, k, 0, 0); const b = g.createLinearGradient(0, 0, 0, H); b.addColorStop(0, '#04141a'); b.addColorStop(.62, '#0f3a42'); b.addColorStop(.63, '#0a1a1c'); b.addColorStop(1, '#02080b'); g.fillStyle = b; g.fillRect(0, 0, W, H);
    g.lineCap = 'round'; const ln = (p, w, c) => { g.strokeStyle = c; g.lineWidth = w * v.s; g.beginPath(); p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](X(q[0]), Y(q[1]))); g.stroke(); }, ca = Math.max(.08, Math.abs(Math.cos(v.az * Math.PI / 180)));
    for (const x of [400, 1184]) { g.strokeStyle = '#1d1926'; g.lineWidth = 30 * v.s; g.beginPath(); g.ellipse(X(x), Y(600), 254 * v.s * ca, 254 * v.s, 0, 0, 7); g.stroke(); }
    ln([[610, 288], [1027, 235], [1061, 331], [719, 656], [610, 288]], 40, '#e5142c'); ln([[590, 330], [400, 600], [719, 656]], 18, '#e9e4dc'); ln([[1061, 331], [1184, 600]], 28, '#e5142c'); ln([[605, 280], [566, 130], [480, 112], [650, 112]], 26, '#1d1926'); ln([[1027, 200], [1110, 171], [1184, 214], [1154, 266]], 22, '#1d1926');
    if (hot) { g.strokeStyle = '#ffae00'; g.lineWidth = 3; const b = api.box(hot); g.strokeRect(b.x, b.y, b.w, b.h); } g.fillStyle = 'rgba(255,255,255,.35)'; g.font = '12px sans-serif'; g.fillText('sketch: ' + label, 8, H * .5); };
  const api = {
    size(w, h, dpr, l) { W = w; H = h; L = l; k = dpr; canvas.width = w * dpr; canvas.height = h * dpr; snap = true; },
    film(t) { const S = shots(L.film, L.tall); hot = null; v = t >= CUE.explode1 && t < CUE.regroup ? { az: 0, ...L.explodeView } : t > CUE.turn ? S.front : t > CUE.swing ? S.quarter : S.side; draw(Object.entries(CUE).filter(([, c]) => c <= t).sort((a, b) => b[1] - a[1])[0]?.[0] || 'ride in'); },
    explore(o, dt) { const u = snap || !v ? 1 : Math.min(1, dt / 120), n = {}; for (const q in o.view) n[q] = snap || !v ? o.view[q] : (v[q] ?? o.view[q]) + (o.view[q] - (v[q] ?? o.view[q])) * u; v = n; snap = false; hot = o.part; draw([o.build, o.tier, o.part].filter(Boolean).join(' ')); },
    snap() { snap = true; }, get view() { return v; },
    pick(x, y, ids) { let best = null, d = 34; for (const id of ids) { const a = MOVES[id].at, e = Math.hypot(x - X(a[0]), y - Y(a[1])); if (e < d) { d = e; best = id; } } return best; },
    box(id) { const a = MOVES[id].at, r = 50 * v.s; return { x: X(a[0]) - r, y: Y(a[1]) - r, w: 2 * r, h: 2 * r }; }
  };
  return api;
}
