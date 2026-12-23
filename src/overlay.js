/* Everything written over the picture: the sums, the film's captions and signs, and the labels that point at parts. */
import { ramp } from './core.js';
import { CUE, HIT, ORDER1, ORDER2 } from './cue.js';
import { BOX, shots } from './moves.js';

export const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const n1 = v => +v.toFixed(1), clip = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- sums ---------- */
export const T1 = PARTS.filter(p => p.tier === 1), T2 = PARTS.filter(p => p.tier === 2), T3 = PARTS.filter(p => p.tier === 3), byId = id => PARTS.find(p => p.id === id);
export const money = (v, c = 'A$') => c + v.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const cost = p => ({ aud: (p.aud ?? 0) * (p.qty ?? 1), usd: (p.usd ?? 0) * (p.qty ?? 1), open: p.aud == null && p.usd == null ? 1 : 0 });
export const sum = list => list.reduce((a, p) => { const c = cost(p); return { aud: a.aud + c.aud, usd: a.usd + c.usd, open: a.open + c.open }; }, { aud: 0, usd: 0, open: 0 });
export const priceLabel = p => p.usd != null ? money(p.usd, 'US$') : p.aud != null ? (p.onTop ? '+' : '') + money(p.aud) + ((p.qty ?? 1) > 1 ? ' each' : '') : p.priceText || 'TBC';
/* what a build actually costs: anything replaced by a higher-tier part in the same build is left out */
export const kept = list => list.filter(p => !list.some(q => q.replaces === p.id)), costOf = list => sum(kept(list));
/* watts add up the same way, less any figure that only applies some of the time */
export const wattsOf = list => kept(list).reduce((a, p) => a + (p.skipWatts ? 0 : p.watts || 0), 0);
export const watt = w => w == null ? 'TBC' : (w < 0 ? '−' : '') + (Math.abs(w) < 10 ? +Math.abs(w).toFixed(1) : Math.round(Math.abs(w))) + ' W';
export const openText = n => n ? `${n} not priced` : 'all priced';

/* ---------- captions and running cost ---------- */
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, tierLine = L => { const s = sum(L); return `${plural(L.length, 'item')}, ${s.open ? s.open + ' without a price' : 'all priced'}`; };
export const CAPS = [
  [0, 0, 'Tom’s Propel', 'Rattling, dusty and overdue'],
  [CUE.squeak, 0, 'Squeaking chain', 'Dry, rusty and worn'],
  [CUE.flap, 0, 'Flapping tape', 'Electrical tape is doing the work'],
  [CUE.rattle, 0, 'Tom’s Propel', 'Rattling, dusty and overdue'],
  [CUE.freeze, 0, 'Scanning', plural(PARTS.length, 'item') + ' in three tiers'],
  [CUE.explode1, 1, 'Needs replacing', tierLine(T1)],
  [CUE.explode2, 2, 'Nice to replace', tierLine(T2)],
  [CUE.regroup + 250, 1, 'Fitting Tier 1', 'Safety and drivetrain first'],
  ...ORDER1.concat(ORDER2).map(id => { const p = byId(id); return [HIT[id], p.tier, p.name.length > 20 ? p.short : p.name, [p.spec, priceLabel(p), p.watts ? `${p.watts > 0 ? 'saves' : 'loses'} ${watt(Math.abs(p.watts))}` : ''].filter(Boolean).join(', ')]; }),
  [CUE.clean1, 1, 'Tier 1 done', 'Quiet, grippy and a lot cleaner'],
  [CUE.clean2, 2, 'Tier 2 done', `No clip-ons, and about ${watt(wattsOf(T1.concat(T2)))} saved`],
  [CUE.charge, 3, 'Unnecessary upgrades', 'And doing them anyway'],
  [CUE.reveal, 3, 'Unnecessary upgrades', `${money(sum(T3).aud)} for about ${Math.round(wattsOf(PARTS) - wattsOf(T1.concat(T2)))} W more`],
  [CUE.swing, 0, 'Tom’s Propel', 'Final form, at speed']
].sort((a, b) => a[0] - b[0]);
export const fittedAt = t => PARTS.filter(p => p.tier === 3 ? t >= CUE.flash : t >= HIT[p.id]);
/* the Tier 3 parts that save watts beyond the Refreshed build */
const SIGN_NAME = { wheels: 'Deep wheels' };
export const SIGNS = T3.map(p => ({ id: p.id, name: SIGN_NAME[p.id] || p.short, w: (p.skipWatts ? 0 : p.watts || 0) - (p.replaces ? byId(p.replaces)?.watts || 0 : 0) })).filter(s => s.w > 0).sort((a, b) => b.w - a.w).slice(0, 3);

/* ---------- labels: planned so none can sit on the bike or on another ---------- */
const crosses = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
/* columns are short, so try every order and keep the one with fewest crossed lines, then the shortest lines */
function bestOrder(items, seat) {
  let best = items, score = Infinity; const go = (done, left) => {
    if (left.length) return left.forEach((q, i) => go([...done, q], left.filter((_, j) => j !== i)));
    let n = 0; done.forEach((a, i) => { n += Math.hypot(a.p[0] - seat(i)[0], a.p[1] - seat(i)[1]); done.forEach((b, j) => { if (j > i && crosses(seat(i), a.p, seat(j), b.p)) n += 1e5; }); });
    if (n < score) { score = n; best = done; } };
  go([], items); return best;
}
/* Labels go in rows above and below the bike, or in columns beside it, whichever leaves the bike biggest.
   The bike is then fitted into what is left. */
export function planCallouts(ids, spots, R, box) {
  const n = ids.length, H = 44, gap = 7, half = Math.ceil(n / 2), above = ids.filter(i => spots[i][1] < box.y0 + box.h * .5).length, opts = [], rowsNeeded = (n, c) => Math.ceil(n / c);
  const fit = (w, h) => Math.min(w / box.w, h / box.h);
  for (const cols of [2, 3, 4]) {
    const cap = cols * (cols === 2 ? 2 : 1), top = Math.max(n - cap, Math.min(cap, n - 1, cols === 2 ? 2 * Math.round(above / 2) : above)), low = n - top;
    const cw = Math.min(210, (R.w - gap * (cols - 1)) / cols), rt = rowsNeeded(top, cols), rb = rowsNeeded(low, cols);
    if (cw < 118 || (cols > 2 && Math.max(rt, rb) > 1)) continue;
    const ht = rt * (H + gap) + 12, hb = rb * (H + gap) + 12;
    opts.push({ kind: 'rows', top, cols, cw, rt, rb, s: fit(R.w, R.h - ht - hb), area: { x: R.x, y: R.y + ht, w: R.w, h: R.h - ht - hb } });
  }
  const sw = clip(R.w * .17, 136, 210);
  if (half * (H + gap) < R.h) opts.push({ kind: 'sides', top: half, cw: sw, s: fit(R.w - 2 * sw - 40, R.h), area: { x: R.x + sw + 20, y: R.y, w: R.w - 2 * sw - 40, h: R.h } });
  const o = opts.sort((a, b) => b.s - a.s)[0], top = o.top, A = o.area, s = o.s, cx = A.x + A.w / 2, cy = A.y + A.h / 2;
  const P2 = id => [cx + (spots[id][0] - box.x0 - box.w / 2) * s, cy + (spots[id][1] - box.y0 - box.h / 2) * s];
  const L = ids.map(id => ({ id, p: P2(id) })), out = [];
  if (o.kind === 'sides') {
    L.sort((a, b) => a.p[0] - b.p[0]);
    [L.slice(0, top), L.slice(top)].forEach((col, k) => { const step = Math.min(R.h / col.length, 96), y0 = R.y + (R.h - step * col.length) / 2;
      col = bestOrder(col, i => [k ? R.x + R.w - o.cw - 14 : R.x + o.cw + 14, y0 + (i + .5) * step]);
      col.forEach((q, i) => { const x = k ? R.x + R.w - o.cw : R.x, y = y0 + i * step + (step - H) / 2, ex = k ? x : x + o.cw; out.push({ ...q, x, y, w: o.cw, h: H, line: [[ex, y + H / 2], [ex + (k ? -14 : 14), y + H / 2], q.p] }); }); });
  } else {
    L.sort((a, b) => a.p[1] - b.p[1]);
    [L.slice(0, top), L.slice(top)].forEach((grp, k) => {
      grp.sort((a, b) => a.p[0] - b.p[0]);
      const rows = k ? o.rb : o.rt, edge = k ? A.y + A.h + 12 : A.y - 12, y = r => k ? edge + r * (H + gap) : edge - (r + 1) * (H + gap) + gap; // row 0 is next to the bike
      if (rows === 1) { const tot = grp.length * o.cw + (grp.length - 1) * gap, x0 = R.x + (R.w - tot) / 2; grp.forEach((q, i) => { const x = x0 + i * (o.cw + gap), yy = y(0); out.push({ ...q, k, x, y: yy, w: o.cw, h: H, run: p => [[clip(p[0], x + 14, x + o.cw - 14), k ? yy : yy + H], p] }); }); return; }
      const mid = Math.ceil(grp.length / 2), sides = [grp.slice(0, mid), grp.slice(mid).reverse()]; // outermost first
      sides.forEach((col, right) => col.forEach((q, i) => {
        const outer = i === 0 && col.length > 1, inset = outer ? 0 : 18, w = o.cw - inset, x = right ? R.x + R.w - w - inset : R.x + inset, yy = y(outer ? 1 : 0), ey = k ? yy : yy + H;
        const side = right ? R.x + R.w - 7 : R.x + 7;
        out.push({ ...q, k, x, y: yy, w, h: H, run: p => outer ? [[side, ey], [side, k ? edge - 5 : edge + 5], p] : [[clip(p[0], x + 14, x + w - 14), ey], p] });
      }));
    });
    /* swap labels in the same group while that leaves fewer crossed lines */
    const count = () => { let n = 0; out.forEach((a, i) => { a.line = a.run(a.p); for (let j = 0; j < i; j++) { const b = out[j].line; for (let m = 1; m < a.line.length; m++) for (let q = 1; q < b.length; q++) if (crosses(a.line[m - 1], a.line[m], b[q - 1], b[q])) n++; } }); return n; }, trade = (a, b) => { [a.id, b.id, a.p, b.p] = [b.id, a.id, b.p, a.p]; };
    for (let best = count(), better = true; best && better;) { better = false; for (const a of out) for (const b of out) if (a !== b && a.k === b.k) { trade(a, b); const n = count(); if (n < best) { best = n; better = true; } else trade(a, b); } } count();
  }
  return { labels: out, view: { az: 0, eye: .95, cx, cy, s, ux: box.x0 + box.w / 2, uy: box.y0 + box.h / 2 } };
}
/* a lit label is a part that is on the bike and in the total; a dark one is still to buy, the same as the tiles */
export function drawCallouts(el, plan, tag, clear, lit = () => false) {
  plan.labels.forEach(l => { const a = l.line.at(-2), b = l.p, D = Math.hypot(b[0] - a[0], b[1] - a[1]), q = Math.min(D - 6, clear(l.id) * plan.view.s); l.p = l.line[l.line.length - 1] = [b[0] - (b[0] - a[0]) / D * q, b[1] - (b[1] - a[1]) / D * q]; });
  el.innerHTML = `<svg class="leads" aria-hidden="true">${plan.labels.map(l => { const d = 'M' + l.line.map(p => p.map(n1).join(' ')).join('L'), x = n1(l.p[0]), y = n1(l.p[1]); return `<g class="lead t${byId(l.id).tier}"><path class="u" d="${d}"/><path d="${d}"/><circle class="u" cx="${x}" cy="${y}" r="6.5"/><circle cx="${x}" cy="${y}" r="4"/></g>`; }).join('')}</svg>` +
    plan.labels.map(l => { const p = byId(l.id); return `<${tag} class="call t${p.tier}${lit(p) ? ' on' : ''}" ${tag === 'button' ? `data-open="${p.id}"` : ''} style="left:${n1(l.x)}px;top:${n1(l.y)}px;width:${n1(l.w)}px;height:${l.h}px"><b>${p.short}</b><span>${priceLabel(p)}${p.watts ? `<i>${watt(p.watts)}</i>` : ''}</span></${tag}>`; }).join('');
}

/* ---------- the film's lettering: where it sits, and what it does at time t ---------- */
const vis = (e, v) => { if (e._v !== v) { e._v = v; e.style.visibility = v ? 'visible' : 'hidden'; } }, dim = (e, v) => { v = +v.toFixed(3); if (e._o !== v) { e._o = v; e.style.opacity = v; } }, op = (e, v) => { dim(e, v); vis(e, v > 0); }, tf = (e, v) => { if (e._t !== v) { e._t = v; e.style.transform = v; } }, at = (x, y) => `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
export function makeLettering() {
  const board = $('#board'), signs = $('#signs'), tot = $('#tot'), foot = $('#foot'), bar = $('#filmbar'), veil = $('#veil'), cap = $('#cap'), hud = $('#hud');
  signs.innerHTML = SIGNS.map(s => `<div class="sign"><i></i><div><b>${s.name}</b><span>${watt(s.w)}</span></div></div>`).join('');
  $('#tot b').textContent = `About ${watt(Math.round(wattsOf(PARTS)))} saved`; $('#tot span').textContent = `at ${WATT_SPEED}, estimated`;
  const plates = $$('.sign', signs), words = $$('span', board); let L = null, B = null, G = null, sets = [], capKey = -1, costKey = -1;
  /* the board and signs take the room beside the bike on wide screens, and the sky above it on tall ones */
  function place(l) {
    L = l; const R = L.film, S = shots(R, L.tall).side, put = (e, o) => { for (const k in o) e.style[k] = typeof o[k] === 'number' ? n1(o[k]) + 'px' : o[k]; };
    for (const e of [board, signs, tot, bar]) { e.style.cssText = ''; e._t = e._v = e._o = undefined; } signs.style.setProperty('--n', SIGNS.length || 1);
    board.style.fontSize = '100px'; const em = words.map(e => e.getBoundingClientRect().width / 100);
    if (L.tall) {
      const w = Math.min(R.w, 620), x = R.x + (R.w - w) / 2, h = clip(w * .155, 50, 84); B = { x, y: R.y + 4, w, h };
      put(board, { left: x, top: B.y, width: w, height: h, fontSize: Math.min(h * .78, (w - 34) / (em[0] + em[1] + .3)) }); G = { x, y: B.y + h + 9, w, h: 56 }; put(signs, { left: x, top: G.y, width: w });
      put(tot, { left: '0', right: '0', bottom: 'calc(20px + var(--safe))', textAlign: 'center', fontSize: Math.min(46, L.W * .098) });
    } else {
      const left = S.cx - (S.ux - BOX.x0) * S.s * 1.03, right = S.cx + (BOX.x0 + BOX.w - S.ux) * S.s * 1.03, bw = Math.min(300, left - R.x - 12), gw = Math.min(216, R.x + R.w - right - 12), low = R.h < 330;
      put(board, { left: R.x, top: R.y + 4, width: bw, fontSize: Math.min(R.h * .2, (bw - 26) / Math.max(...em)) }); B = { x: R.x, y: R.y + 4, w: bw, h: board.offsetHeight };
      put(signs, { left: R.x + R.w - gw, top: 0, width: gw, gap: low ? '10px' : '18px' }); const h = signs.offsetHeight; G = { x: R.x + R.w - gw, y: R.y + Math.max(4, (R.h - h) * .42), w: gw, h }; signs.style.top = n1(G.y) + 'px';
      const F = shots(R, false).front, room = F.cx - 230 * F.s * 1.15 - R.x - 20; put(tot, { left: R.x + 6, bottom: 'calc(22px + var(--safe))', textAlign: 'left', fontSize: Math.min(42, room / 7.6) });
    }
    capKey = costKey = -1; sets = [['#calls1', CUE.explode1, CUE.explode2], ['#calls2', CUE.explode2, CUE.regroup]].map(([q, a, b]) => [$(q), a, b, $$(q + ' .call'), $$(q + ' .lead')]);
  }
  function film(t, playing) {
    /* caption and running cost */
    let i = CAPS.length - 1; while (CAPS[i][0] > t) i--;
    if (capKey !== i) { capKey = i; const [, tier, a, b] = CAPS[i]; cap.dataset.tier = tier; $('#cap-title').textContent = a; $('#cap-sub').textContent = b; if (playing) cap.animate([{ transform: 'translateX(-14px)', opacity: .3 }, { transform: 'none', opacity: 1 }], { duration: 180, easing: 'cubic-bezier(.05,.7,.1,1)' }); }
    const f = fittedAt(t); if (costKey !== f.length) { costKey = f.length; const s = costOf(f), w = wattsOf(f), e = $('#hud-watts'); $('#hud-aud').textContent = money(s.aud); $('#hud-usd').textContent = '+ ' + money(s.usd, 'US$'); e.textContent = `${watt(w)} saved`; e.classList.toggle('on', w > 0); if (playing && f.length) hud.animate([{ transform: 'scale(1.06)' }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.05,.7,.1,1)' }); }
    /* labels in the two exploded beats */
    for (const [e, a, b, calls, leads] of sets) {
      const on = t >= a + 300 && t < b; op(e, on ? 1 - ramp(t, b - 130, b, 'in') : 0); if (!on) continue;
      calls.forEach((q, i) => { const u = ramp(t, a + 420 + i * 50, a + 620 + i * 50, 'out'); dim(q, u); tf(q, `scale(${(.8 + .2 * u).toFixed(3)})`); }); leads.forEach((q, i) => dim(q, ramp(t, a + 520 + i * 50, a + 640 + i * 50)));
    }
    /* the board swings in, the watt signs switch on one by one, then both go past like signs on the road */
    const c = CUE.board, a = ramp(t, c - 60, c + 230, 'out'), a2 = ramp(t, c + 20, c + 330, 'out'), z = ramp(t, CUE.swing + 700, CUE.swing + 1100, 'in'), on = a > 0 && z < 1, u = t - c - 230, sway = u > 0 ? Math.exp(-u / 160) * Math.sin(u / 52) * 5 : 0;
    vis(board, on); vis(signs, on && plates.length > 0);
    if (on) { const all = L.W + 24; tf(board, at(L.tall ? all * (1 - a - z) - sway : -(B.x + B.w + 24) * (1 - a + z), 0)); tf(signs, at(L.tall ? all * (1 - a2 - z) - sway : (L.W - G.x + 24) * (1 - a2 + z), 0));
      plates.forEach((e, i) => { const u = t - (c + 380 + i * 240); e.classList.toggle('on', u >= 0); tf(e, u > 0 && u < 700 ? `rotate(${(Math.exp(-u / 120) * Math.sin(u / 38) * 1.6).toFixed(3)}deg)` : 'none'); }); }
    /* the caption bar steps aside and the total takes its place */
    const out = ramp(t, CUE.total - 620, CUE.total - 260, 'in'), inn = ramp(t, CUE.total, CUE.total + 280, 'out'); op(bar, 1 - out); tf(bar, at(0, 60 * out));
    op(tot, ramp(t, CUE.total, CUE.total + 140)); op(foot, inn); tf(tot, at(L.tall ? L.W * .4 * (1 - inn) : -L.W * .3 * (1 - inn), 0));
    op(veil, 1 - ramp(t, 0, 320));
  }
  /* nothing of the film is left showing. fade: let the total go softly */
  function clear(fade) { if (fade && tot._v) for (const e of [tot, foot]) e.animate([{ opacity: 1, visibility: 'visible' }, { opacity: 0, visibility: 'visible' }], { duration: 260 }); for (const e of [board, signs, tot, foot, bar, veil, ...sets.map(s => s[0])]) vis(e, false); capKey = costKey = -1; }
  return { place, film, clear, get spots() { return { board: B, signs: G }; } };
}

/* ---------- when each sound plays ---------- */
export const SOUNDS = [[CUE.squeak + 120, 'squeak'], [CUE.squeak + 440, 'squeak'], [CUE.squeak + 740, 'squeak'], [CUE.flap + 80, 'flap'], [CUE.flap + 290, 'flap'], [CUE.flap + 510, 'flap'],
  [CUE.freeze, 'freeze'], [CUE.scan, 'scan'], ...[.3, .55, .8].map(u => [CUE.scan + (CUE.scanEnd - CUE.scan) * u, 'blip']), [CUE.explode1, 'whoosh'], [CUE.explode2, 'whoosh'], [CUE.regroup, 'whoosh'],
  ...Object.values(HIT).map(t => [t, 'slam']), [CUE.clean1, 'clean'], [CUE.clean2, 'clean'], [CUE.charge, 'charge'], [CUE.wipe, 'whoosh', { rate: .6 }], [CUE.flash, 'flash'], [CUE.flash + 420, 'flash', { rate: .5, gain: .45 }], [CUE.board + 60, 'chord'],
  ...SIGNS.map((_, i) => [CUE.board + 380 + i * 240, 'blip']), [CUE.swing, 'whoosh', { rate: .7 }], [CUE.turn, 'whoosh', { rate: .55, gain: .7 }], [CUE.total, 'clean', { gain: .7 }]].sort((a, b) => a[0] - b[0]);
/* the wind loop slowed right down is the surf. The second, slower 'flash' is the wave breaking */
export const SURF = { rate: .6, gain: .5 };
export const LOOPS = [['rattle', 0, CUE.freeze], ['wind', 0, CUE.freeze, SURF], ['wind', CUE.reveal, CUE.front, { rate: 1, gain: .9 }], ['wind', CUE.front, 1e9, SURF]];
