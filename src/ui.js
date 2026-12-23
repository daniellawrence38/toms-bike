/* The page round the 3D: layout, the build picker, tiles, cards, watts list, spinning the bike, sound, and the clock that runs the film. */
import { CUE, HIT } from './cue.js';
import { MOVES, EXPLODED, BOX, PART_VIEW, spotOf, shots } from './moves.js';
import { makeStage } from './stage.js';
import { Sound } from './sound.js';
import { $, $$, T1, T2, T3, byId, money, cost, sum, kept, costOf, wattsOf, watt, priceLabel, openText, planCallouts, drawCallouts, makeLettering, SOUNDS, LOOPS, SURF } from './overlay.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)'), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, u) => a + (b - a) * u;
const st = { mode: 'film', t: 0, playing: false, build: 'final', tier: 0, part: null, az: 5, L: null, story: 0 };
const BUILDS = { stock: 0, refreshed: 2, final: 3 };
let stage = null, words = null, still = 0; // still: with reduced motion, draw until this time and then rest

/* ---------- Markup made from the data ---------- */
$('#tiers').innerHTML = [1, 2, 3].map(k => `<button id="tier-${k}" class="tier" data-tier="${k}" aria-pressed="false"></button>`).join('');
$('#note').textContent = `Prices checked ${PRICES_CHECKED}.`;
$$('.sq svg').forEach(e => { for (const [k, v] of [['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', 3], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round']]) e.setAttribute(k, v); });

/* ---------- Layout ---------- */
let sharp = 1; const density = () => Math.min(devicePixelRatio || 1, st.L.W > 700 ? 1.5 : 2), floor = () => Math.min(1, (st.L.wide ? .8 : 1) / density()); // sharp: share of the full pixel density in use
const sizeStage = () => { const L = st.L; stage?.size(L.W, L.H, density() * sharp, L); };
function layout() {
  document.body.classList.remove('tiered'); $('#turnbar').hidden = false;
  const el = $('#stage'), W = el.clientWidth, H = el.clientHeight, side = W > H && H < 520, wide = W >= 860 && !side; if (!W || !H) return;
  document.body.dataset.form = side ? 'side' : wide ? 'wide' : 'tall';
  const css = getComputedStyle($('#top')), l = parseFloat(css.paddingLeft), r = parseFloat(css.paddingRight), head = $('#top').offsetHeight + (side ? 0 : 2), panel = $('#panel'), pw = panel.offsetWidth, room = () => H - head - panel.offsetHeight;
  const film = { x: l, y: head, w: W - l - r, h: H - head - $('#filmbar').offsetHeight - parseFloat(getComputedStyle($('#filmbar')).bottom) - 8 };
  const ex = side ? { x: l, y: head, w: W - pw - l - 10, h: H - head - 10 } : { x: l, y: head, w: W - l - r, h: room() };
  const L = { W, H, film, ex, side, wide, tall: H > W * 1.05, turnH: stage ? $('#turnbar').offsetHeight : 0 };
  L.rest = { ...ex, h: ex.h - L.turnH }; $('#turnbar').style.cssText = `left:${ex.x}px;width:${ex.w}px;top:${ex.y + ex.h - L.turnH}px`;
  /* on tall screens the build total folds away while a tier is open, which gives that space to the bike */
  L.exTier = ex; if (!side && !wide) { document.body.classList.add('tiered'); L.exTier = { ...ex, h: room() - 5 }; document.body.classList.remove('tiered'); }
  const list = $('#list').style; list.left = ex.x + 'px'; list.top = ex.y + 'px'; list.width = ex.w + 'px'; list.height = ex.h - 8 + 'px';
  /* both exploded beats share one camera: the first beat's labels set it, the second's lines are aimed again to suit */
  const K = L.tall ? 't' : 'd', X = EXPLODED[K], box = { x0: X[0], y0: X[1], w: X[2] - X[0], h: X[3] - X[1] }, spots = Object.fromEntries(PARTS.map(p => [p.id, spotOf(p.id, K)]));
  const p1 = planCallouts(T1.map(p => p.id), spots, film, box), p2 = planCallouts(T2.map(p => p.id), spots, film, box), v = L.explodeView = p1.view;
  if (Math.abs(p2.view.s - v.s) > 1e-6 || Math.abs(p2.view.cy - v.cy) > .5) { p2.view = v; p2.labels.forEach(q => { q.p = q.line[q.line.length - 1] = [v.cx + (spots[q.id][0] - v.ux) * v.s, v.cy + (spots[q.id][1] - v.uy) * v.s]; }); }
  const gap = i => MOVES[i].q || 0; drawCallouts($('#calls1'), p1, 'div', gap); drawCallouts($('#calls2'), p2, 'div', gap);
  st.L = L; sizeStage(); words.place(L);
  if (st.mode === 'film') render(st.t); else applyExplore(true);
}

/* ---------- Drawing one moment of the film ---------- */
function render(t) { st.t = t; words.film(t, st.playing); stage?.film(t); }

/* ---------- Film control ---------- */
let sfxAt = 0; const loopOn = {};
function loops(t) { // t: film time, or null for none
  for (const name of new Set(LOOPS.map(q => q[0]))) { const q = t == null ? null : LOOPS.find(([n, a, b]) => n === name && t >= a && t < b) || null; if ((loopOn[name] || null) === q) continue; Sound.loop(name, false); if (q) Sound.loop(name, true, q[3]); loopOn[name] = q; }
}
const hush = () => { Sound.stopAll(); for (const k in loopOn) delete loopOn[k]; };
function setMode(m) {
  st.mode = m; document.body.dataset.mode = m; const film = m === 'film';
  $('#btn-skip').hidden = !film; $('#btn-replay').hidden = film || !stage; $('#panel').inert = $('#turnbar').inert = film; $('#filmbar').setAttribute('aria-hidden', !film); if (!film) $('#lock').style.visibility = 'hidden';
}
function clearOpen() { clearTimeout(st.story); st.story = 0; document.body.classList.remove('tiered'); st.tier = 0; st.part = null; closeCard(); $('#calls').innerHTML = ''; spin = null; }
function play(from = 0) {
  if (!stage) return; if (calm.matches) return calmStory();
  clearOpen(); hush(); setMode('film'); st.playing = true; sfxAt = SOUNDS.findIndex(s => s[0] >= from); if (sfxAt < 0) sfxAt = SOUNDS.length; render(from);
}
function seek(t) { if (st.mode !== 'film') { clearOpen(); setMode('film'); } hush(); st.playing = false; render(clamp(t, 0, CUE.end)); }
function finish(jump, focus = jump) { // hand over to the page: jump for Skip, otherwise the camera swings home from where the film left it
  clearTimeout(st.story); st.story = 0; st.playing = false; if (jump || st.t < CUE.front) hush(); words.clear(!jump); setMode('explore'); st.build = 'final'; st.az = 5; if (jump) stage?.snap(); loops(1e8); applyExplore(!!jump);
  if (focus) $('#btn-replay').focus({ preventScroll: true });
}
/* reduced motion: the same story as a set of stills */
const endStory = () => { if (st.story) { clearTimeout(st.story); st.story = 0; setMode('explore'); } };
function calmStory() {
  clearTimeout(st.story); words.clear(); setMode('explore'); st.az = 5; $('#btn-skip').hidden = false; $('#btn-replay').hidden = true;
  const steps = [['stock', 0], ['stock', 1], ['stock', 2], ['refreshed', 0], ['refreshed', 3], ['final', 0]]; let i = 0;
  const next = () => { const [b, t] = steps[i++]; st.build = b; st.tier = t; st.part = null; applyExplore(true); if (i < steps.length) st.story = setTimeout(next, 3000); else { st.story = 0; $('#btn-skip').hidden = true; $('#btn-replay').hidden = false; } };
  next();
}

/* ---------- Where the camera stands after the film ---------- */
const AZ0 = -35, AZ1 = 92, NAMES = { side: 'Side on', quarter: 'Quarter', front: 'Front on' };
function restView(az) { // the three framings, blended by angle so the bike always fits its space
  const R = st.L.rest, S = shots(R, false), low = (v, under) => ({ ...v, cy: Math.min(R.y + R.h - under * v.s - 4, R.y + R.h * .64) }), A = low(S.side, 394), B = low(S.quarter, 418), C = S.front;
  const [a, b, u] = az <= B.az ? [A, B, clamp((az - A.az) / (B.az - A.az), 0, 1)] : [B, C, clamp((az - B.az) / (C.az - B.az), 0, 1)], v = {}; for (const k in a) v[k] = mix(a[k], b[k], u); v.az = az; return v;
}
/* where a tier's labels point */
const SPOTS = { pads: [1036, 408], tyres: [174, 456], gp5000: [1410, 730], chain: [540, 572], headset: [1030, 232], clipons: [1240, 128], wheels: [1350, 460], cables: [1088, 232], crank: [830, 696], socks: [846, 590] };
let view = null;
function aim() {
  const L = st.L; if (st.part) { const [ux, uy, w, az, eye] = PART_VIEW[st.part], R = L.wide ? { ...L.ex, w: L.ex.w - 410 } : L.ex; return { az, eye, ux, uy, s: Math.min(R.w / w, R.h / (w * .8)), cx: R.x + R.w / 2, cy: R.y + R.h / 2 }; }
  return st.tier ? view : restView(st.az);
}

/* ---------- Explore mode ---------- */
const inBuild = (p, b) => b === 'stock' ? p.tier < 3 : b === 'refreshed' ? p.id !== 'clipons' && p.id !== 'tyres' : !['clipons', 'tyres', 'handlebar'].includes(p.id);
const bought = () => new Set(kept(PARTS.filter(p => p.tier <= BUILDS[st.build])).map(p => p.id));
function applyExplore(now) {
  const { build, tier, part } = st, p = part && byId(part), flat = !stage;
  document.body.classList.toggle('tiered', !!tier && !part); $('#calls').innerHTML = '';
  if (tier && !part && !flat) {
    const spots = Object.fromEntries(PARTS.map(q => [q.id, SPOTS[q.id] || MOVES[q.id].at])), plan = planCallouts(PARTS.filter(q => q.tier === tier).map(q => q.id), spots, st.L.exTier, BOX), has = bought();
    view = plan.view; drawCallouts($('#calls'), plan, 'button', i => ({ pads: 26 })[i] ?? 0, q => has.has(q.id));
  }
  if (flat) fillList(tier);
  if (now || calm.matches) stage?.snap(); still = performance.now() + 700; view = tier && !part ? view : null;
  $$('[data-build]').forEach(b => b.setAttribute('aria-pressed', b.dataset.build === build)); $$('.tier').forEach(b => b.setAttribute('aria-pressed', +b.dataset.tier === tier));
  totals(); $('#turnbar').hidden = flat || !!(tier || part); nameTurn();
  if (p) fillCard(p); else closeCard();
}
/* The tiles follow the build above them. A bought tier is lit and counts only what is really on the bike,
   so the tiles add up to the total. A tier still to buy is dark and shows what it would add. */
const TICK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8.5l4 4L14 3.5"/></svg>', PLUS = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v12M2 8h12"/></svg>';
function tile(k, top) {
  const on = k <= top, upTo = n => PARTS.filter(p => p.tier <= n), own = PARTS.filter(p => p.tier === k), mine = on ? kept(upTo(top)).filter(p => p.tier === k) : own;
  const s = sum(mine), w = on ? wattsOf(mine) : wattsOf(upTo(k)) - wattsOf(upTo(k - 1));
  return { on, s, w, html: `<b>${TIERS[k].short}</b><span class="cost"><span class="aud">${money(s.aud)}</span><span class="usd">${money(s.usd, 'US$')}</span></span><span class="unpriced">${openText(s.open)}</span><span class="tw">${on ? TICK : PLUS}${watt(w)} ${on ? 'saved' : 'more'}</span><span class="sr">${on ? 'Bought in this build' : 'Not bought in this build'}</span>` };
}
function totals() {
  const build = st.build, top = BUILDS[build], list = PARTS.filter(q => q.tier <= top), s = costOf(list), w = wattsOf(list);
  $$('.tier').forEach((b, i) => {
    const t = tile(i + 1, top), was = b.classList.contains('on'); b.innerHTML = t.html; b.classList.toggle('on', t.on);
    if (t.on && !was && st.mode === 'explore' && !calm.matches) b.animate([{ opacity: .25, transform: 'scale(1.05)' }, { opacity: 1, offset: .3 }, { opacity: .45, offset: .45 }, { opacity: 1, transform: 'none' }], { duration: 280, delay: i * 70, fill: 'backwards' }); // a tube light catching
  });
  $('#build-watts').textContent = w ? `Saves about ${watt(w)} at ${WATT_SPEED}` : `What each part saves at ${WATT_SPEED}`; $('#btn-watts').classList.toggle('on', w > 0);
  $('#build-aud').textContent = money(s.aud); $('#build-usd').textContent = money(s.usd, 'US$'); $('#build-open').textContent = list.length ? openText(s.open) : '';
  $('#build-name').textContent = { stock: 'Stock build', refreshed: 'Refreshed build', final: 'Final form build' }[build];
  $('#build-why').textContent = { stock: 'Nothing bought yet', refreshed: 'Everything but the upgrades', final: 'The lot, minus the alloy bar' }[build];
}
function fillCard(p) {
  const c = $('#card'); if (c.hidden || c.dataset.part !== p.id) $('#card .body').scrollTop = 0; c.hidden = false; c.dataset.tier = p.tier; c.dataset.part = p.id; document.body.classList.add('carded');
  $('#card-tier').textContent = `Tier ${p.tier}: ${TIERS[p.tier].name.toLowerCase()}`; $('#card-name').textContent = p.name; $('#card-spec').textContent = p.spec || ''; $('#card-spec').hidden = !p.spec;
  $('#card-price').textContent = priceLabel(p); $('#card-why').textContent = p.why; $('#card-status').textContent = p.status;
  const q = p.qty ?? 1, k = cost(p), per = p.watts > 0 && (k.aud || k.usd) ? (k.aud || k.usd) / p.watts : 0;
  $('#card-qty').textContent = q > 1 && p.aud != null ? `${money(p.aud * q)} for ${q}` : '';
  $('#card-watts').textContent = p.watts === 0 ? '0 W' : p.watts == null ? 'TBC' : p.watts < 0 ? `Loses ${watt(-p.watts)}` : `Saves ${watt(p.watts)}`; $('#card-watts').className = p.watts > 0 ? 'on' : '';
  $('#card-basis').textContent = p.basis; $('#card-per').textContent = per ? `${k.aud ? 'A$' : 'US$'}${per < 10 ? per.toFixed(2) : Math.round(per)} a watt` : ''; $('#card-wnote').textContent = p.wattsNote;
}
function closeCard() { $('#card').hidden = true; document.body.classList.remove('carded'); $('#lock').style.visibility = 'hidden'; lockFor = null; }
/* no 3D: the parts as a plain list where the picture would be */
function fillList(tier) {
  const has = bought(), row = p => `<button class="call t${p.tier}${has.has(p.id) ? ' on' : ''}" data-open="${p.id}"><b>${p.short}</b><span>${priceLabel(p)}${p.watts ? `<i>${watt(p.watts)}</i>` : ''}</span></button>`;
  $('#list').innerHTML = `<p>${st.why}</p>` + [1, 2, 3].filter(k => !tier || k === tier).map(k => `<h2>${TIERS[k].name}</h2><div>${PARTS.filter(p => p.tier === k).map(row).join('')}</div>`).join('');
}
/* the watts list: every bar on one scale, clip-ons included */
function buildWatts() {
  const rows = PARTS.filter(p => p.watts > 0).sort((a, b) => b.watts - a.watts || a.tier - b.tier), lost = PARTS.filter(p => p.watts < 0), max = Math.max(...PARTS.map(p => Math.abs(p.watts || 0)));
  const row = p => `<button class="wrow" data-open="${p.id}" data-tier="${p.tier}"><span class="wn">${p.short}<small>Tier ${p.tier}, ${p.basis.toLowerCase()}</small></span><span class="wb"><i style="width:${(Math.abs(p.watts) / max * 100).toFixed(1)}%"></i></span><b>${watt(p.watts)}</b></button>`;
  const names = f => PARTS.filter(f).map(p => p.short.toLowerCase().replace('di2', 'Di2')).join(', '), cap = t => t[0].toUpperCase() + t.slice(1);
  const b2 = wattsOf(T1.concat(T2)), b3 = wattsOf(PARTS);
  $('#watts-body').innerHTML = `<p class="wsum">Refreshed saves about <b>${watt(b2)}</b>. Final form saves about <b>${watt(b3)}</b>.</p><p>Only one handlebar counts towards each total.</p><div class="wlist">${rows.map(row).join('')}</div>` +
    `<h3>But the clip-ons come off</h3><div class="wlist lost">${lost.map(row).join('')}</div><p>That’s only while Tom would be down on them, so it isn’t in the totals. It’s still more than the ${watt(b3)} the whole final form saves.</p>` +
    `<h3>No watts to save</h3><p>${cap(names(p => p.watts === 0))}.</p><h3>No test found</h3><p>${cap(names(p => p.watts == null))}.</p>` +
    `<h3>Where the figures come from</h3><p>Published tests, scaled to ${WATT_SPEED} on the flat where they were run faster. That takes roughly 160 W, so drivetrain tests done at 250 W are scaled down to suit. Treat it all as a guide: Tom’s own bike hasn’t been tested.</p><ul>${WATT_SOURCES.map(([k, n, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${k}: <span>${n}</span></a></li>`).join('')}</ul>`;
}
function openWatts(on) {
  if (on) { if (st.mode === 'film') finish(); endStory(); if (st.part) openPart(null); }
  $('#watts').hidden = !on; $('#panel').inert = $('#top').inert = $('#scene').inert = $('#list').inert = $('#turnbar').inert = on; if (on) $('#watts-body').scrollTop = 0; (on ? $('#watts-close') : $('#btn-watts')).focus({ preventScroll: true });
}
function setBuild(b) {
  if (st.mode === 'film') finish(); endStory(); const was = st.build; st.build = b; applyExplore(false); if (b !== was) Sound.play(b === 'final' ? 'chord' : b === 'stock' ? 'squeak' : 'slam', { gain: .7 });
}
function showTier(k) { if (st.mode === 'film') finish(); endStory(); st.part = null; st.tier = st.tier === k ? 0 : k || 0; spin = null; applyExplore(false); Sound.play('blip'); }
function openPart(id) {
  if (st.mode === 'film') finish(); endStory(); const had = st.part, from = document.activeElement?.dataset?.open || null; st.part = id; if (id && st.tier) st.tier = byId(id).tier; spin = null; applyExplore(false); Sound.play(id ? 'whoosh' : 'tap', { gain: .6 });
  if (id && !had) { st.from = from; $('#card-close').focus({ preventScroll: true }); }
  if (!id && st.from) { $(`#calls [data-open="${st.from}"], #list [data-open="${st.from}"]`)?.focus({ preventScroll: true }); st.from = null; }
}
const step = d => { const i = PARTS.findIndex(p => p.id === st.part); openPart(PARTS[(i + d + PARTS.length) % PARTS.length].id); };

/* ---------- Lock-on brackets round the open part ---------- */
let lockFor = null; const corners = $$('#lock i');
function brackets() {
  const g = $('#lock'), b = stage.box(st.part), R = st.L.ex, M = 9, X0 = R.x - 4, X1 = R.x + R.w + 4 - (st.L.wide ? 410 : 0), Y0 = R.y + 2, Y1 = R.y + R.h - 6, inside = b && b.x - M > X0 && b.x + b.w + M < X1 && b.y - M > Y0 && b.y + b.h + M < Y1;
  const ok = b && (inside || !['tyres', 'gp5000', 'wheels'].includes(st.part)); // a wheel bigger than the picture needs no pointing out
  g.style.visibility = ok ? 'visible' : 'hidden'; if (!ok) return;
  if (lockFor !== st.part) { lockFor = st.part; g.dataset.tier = byId(st.part).tier; if (!calm.matches) corners.forEach((e, i) => e.animate([{ opacity: 0 }, { opacity: 0, offset: .5 }, { opacity: 1 }], { duration: 420 })); }
  const x0 = Math.max(X0, b.x - M), y0 = Math.max(Y0, b.y - M), x1 = Math.min(X1, b.x + b.w + M), y1 = Math.min(Y1, b.y + b.h + M), k = Math.min(1, (x1 - x0) / 60, (y1 - y0) / 60).toFixed(3);
  corners.forEach((e, i) => { e.style.transform = `translate3d(${(i % 2 ? x1 : x0).toFixed(1)}px,${(i > 1 ? y1 : y0).toFixed(1)}px,0) scale(${i % 2 ? -k : k},${i > 1 ? -k : k})`; });
}

/* ---------- Spinning the bike ---------- */
const ORDER = ['side', 'quarter', 'front'], azOf = k => shots(st.L.rest, false)[k].az;
let spin = null, grab = null; // spin: { v } gliding after a drag, or { from, to, t, ms } turning to a set view
const nextView = () => ORDER.find(k => azOf(k) > st.az + 8) || 'side';
function nameTurn() { if (!st.L) return; const k = nextView(); if ($('#btn-turn').dataset.to !== k) { $('#btn-turn').dataset.to = k; $('#btn-turn span').textContent = NAMES[k]; $('#btn-turn').setAttribute('aria-label', `Turn the bike: ${NAMES[k].toLowerCase()}`); } }
function turnTo(az, ms = 700) { az = clamp(az, AZ0, AZ1); if (calm.matches) { st.az = az; spin = null; stage?.snap(); still = performance.now() + 200; } else spin = { from: st.az, to: az, t: 0, ms }; const was = st.az; st.az = az; nameTurn(); if (spin) st.az = was; }
function steer(dt) {
  if (!spin) return;
  if ('v' in spin) { st.az = clamp(st.az + spin.v * dt, AZ0, AZ1); spin.v *= Math.exp(-dt / 260); if (Math.abs(spin.v) < .004 || st.az === AZ0 || st.az === AZ1) spin = null; nameTurn(); }
  else { spin.t += dt; const u = Math.min(1, spin.t / spin.ms); st.az = mix(spin.from, spin.to, .5 - .5 * Math.cos(Math.PI * u)); if (u === 1) spin = null; }
}
const resting = () => st.mode === 'explore' && !st.story && !st.tier && !st.part && stage;
/* a finger that moves less than 8 px is a tap. What it landed on is worked out as it goes down, because the bike is moving */
const pool = () => { const pref = { stock: [1, 2, 3], refreshed: [2, 1, 3], final: [3, 2, 1] }[st.build]; return PARTS.filter(p => st.tier ? p.tier === st.tier : inBuild(p, st.build) || p.id === st.part).sort((a, b) => pref.indexOf(a.tier) - pref.indexOf(b.tier)).map(p => p.id); };
const scene = $('#scene'), xy = e => { const r = $('#stage').getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
scene.addEventListener('pointerdown', e => {
  if (grab || !e.isPrimary || e.button || st.mode !== 'explore' || !stage || e.target.closest('button')) return; const [x, y] = xy(e);
  grab = { id: e.pointerId, x0: x, y0: y, hit: stage.pick(x, y, pool()), kind: 'tap', log: [] };
  if (resting() && spin) { spin = null; } // a touch stops the glide
});
scene.addEventListener('pointermove', e => {
  if (!grab || e.pointerId !== grab.id) return; const [x, y] = xy(e), dx = x - grab.x0, dy = y - grab.y0;
  if (grab.kind === 'tap') { if (Math.hypot(dx, dy) < 8) return; grab.kind = Math.abs(dx) > Math.abs(dy) && resting() ? 'spin' : 'none'; if (grab.kind === 'spin') { grab.x0 = x; grab.az = st.az = clamp(stage.view?.az ?? st.az, AZ0, AZ1); scene.setPointerCapture?.(e.pointerId); document.body.classList.add('turning'); } return; }
  if (grab.kind !== 'spin' || !resting()) return;
  st.az = clamp(grab.az - (x - grab.x0) * 118 / Math.min(st.L.ex.w, 620), AZ0, AZ1); grab.log.push([e.timeStamp, st.az]); while (grab.log.length > 2 && e.timeStamp - grab.log[0][0] > 90) grab.log.shift();
  if (calm.matches) { stage.snap(); still = performance.now() + 200; } nameTurn();
});
const drop = e => {
  if (!grab || e.pointerId !== grab.id) return; const g = grab; grab = null; document.body.classList.remove('turning'); if (e.type === 'pointercancel') return;
  if (g.kind === 'spin') { const a = g.log[0], b = g.log.at(-1), dt = a && b ? b[0] - a[0] : 0; if (dt > 8 && e.timeStamp - b[0] < 60 && !calm.matches && resting()) spin = { v: clamp((b[1] - a[1]) / dt, -.45, .45) }; return; }
  if (g.kind !== 'tap' || st.mode !== 'explore') return; if (g.hit) openPart(g.hit); else if (st.part) openPart(null); else if (st.tier) showTier(st.tier);
};
scene.addEventListener('pointerup', drop); scene.addEventListener('pointercancel', drop);

/* ---------- Main loop ---------- */
let prev = 0;
/* If a phone cannot keep up, draw fewer pixels rather than fewer frames, but never under one for each CSS pixel. When frames are quick again, sharpen up a step;
   if that proves too much, step back and wait twice as long before trying again. Resizing wipes the picture, so this runs just before a frame is drawn. */
let gaps = [], tried = null, easing = true, quick = 0, patience = 4000;
function ease(ms) {
  if (!easing || ms > 250) return; gaps.push(ms); if (gaps.length < 45) return; const m = gaps.sort((a, b) => a - b)[22], was = tried, set = v => { tried = { m, sharp, up: v > sharp }; sharp = v; sizeStage(); }; gaps = []; tried = null;
  if (was && !was.up && was.m > 31 && was.m < 36 && Math.abs(m - was.m) < 1) { easing = false; sharp = was.sharp; return sizeStage(); } // held at 30 a second by the phone itself, so fewer pixels do not help
  if (m > 21) { quick = 0; if (was?.up) patience = Math.min(120000, patience * 2); if (sharp > floor()) set(Math.max(floor(), sharp * (m > 32 ? .7 : .84))); }
  else if (sharp < 1 && (quick += m * 45) > patience) { quick = 0; set(Math.min(1, sharp * 1.2)); }
}
/* resizing also makes the camera jump to where it is going, so after the film it waits until the camera has arrived */
const arrived = a => { const v = stage.view; return !!v && !spin && Math.abs(v.az - a.az) < .5 && Math.abs(v.cx - a.cx) < 1.5 && Math.abs(v.cy - a.cy) < 1.5 && Math.abs(Math.log(v.s / a.s)) < .01; };
function tick(now) {
  requestAnimationFrame(tick); if (document.hidden) { prev = 0; return; } const gap = prev ? now - prev : 16, dt = Math.min(50, gap); prev = now;
  if (st.mode === 'film' && st.playing) {
    ease(gap); const t = st.t + dt; while (sfxAt < SOUNDS.length && SOUNDS[sfxAt][0] <= t) { const [, n, o] = SOUNDS[sfxAt++]; Sound.play(n, o); } loops(t);
    if (t >= CUE.end) { render(CUE.end); finish(); } else render(t);
  } else if (st.mode === 'explore' && stage) {
    if (!$('#watts').hidden && !st.L.wide && !st.L.side) return; // the list covers the picture
    steer(dt); if (calm.matches && now > still) return;
    const to = aim(); if (calm.matches) stage.snap(); else if (arrived(to)) ease(gap); stage.explore({ build: st.build, tier: st.part ? 0 : st.tier, part: st.part, view: to, calm: calm.matches }, dt); if (st.part) brackets();
  }
}

/* ---------- Wiring ---------- */
$('#btn-watts').onclick = () => openWatts(true); $('#watts-close').onclick = () => openWatts(false);
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; if (b.classList.contains('wrow')) openWatts(false);
  if (b.dataset.build) setBuild(b.dataset.build); else if (b.dataset.open) openPart(b.dataset.open); else if (b.dataset.tier) showTier(+b.dataset.tier);
});
$('#btn-skip').onclick = () => finish(true);
$('#btn-replay').onclick = () => { play(0); if (!$('#btn-skip').hidden) $('#btn-skip').focus({ preventScroll: true }); };
$('#btn-turn').onclick = () => { if (!resting()) return; turnTo(azOf(nextView()), 750); Sound.play('whoosh', { gain: .4, rate: .7 }); };
$('#btn-mute').onclick = e => { const on = !Sound.on; Sound.setOn(on); const b = e.currentTarget; b.setAttribute('aria-pressed', Sound.on); b.setAttribute('aria-label', Sound.on ? 'Turn sound off' : 'Turn sound on'); $('#mute-text').textContent = Sound.on ? 'Sound on' : 'Sound off'; };
$('#card-close').onclick = () => openPart(null); $('#card-prev').onclick = () => step(-1); $('#card-next').onclick = () => step(1);
addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey) return; const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (e.key === 'Escape') { if (!$('#watts').hidden) openWatts(false); else if (st.mode === 'film') finish(true); else if (st.part) openPart(null); else if (st.tier) showTier(st.tier); }
  else if (d && $('#watts').hidden) { if (st.part) step(d); else if (resting()) { e.preventDefault(); turnTo((spin && 'to' in spin ? spin.to : st.az) + 15 * d, 260); } }
});
addEventListener('pointerdown', () => { document.body.dataset.by = 'finger'; }, true); addEventListener('keydown', () => { document.body.dataset.by = 'keys'; }, true); // the focus ring is for the keyboard
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(layout, 120); });
document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); else { still = performance.now() + 300; if (st.mode === 'explore') loops(1e8); } });
calm.addEventListener?.('change', () => { if (calm.matches && st.mode === 'film') finish(true); else if (st.mode === 'explore') applyExplore(true); });

window.PROPEL = { PARTS, BOX, EXPLODED, tile, BUILDS, CUE, HIT, wattsOf, costOf, openWatts, state: st, duration: CUE.end, play, seek, skip: () => finish(true, false), setBuild, showTier, openPart, turnTo, restView, pool: () => pool(), ready: false, get stage() { return stage; }, get sharp() { return sharp; } };

/* ---------- Start ---------- */
function noPicture(why) { stage = null; st.why = why; document.body.classList.add('flat'); $('#list').hidden = false; if (st.L) layout(); }
const frame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r)));
async function boot() {
  words = makeLettering(); setMode('film'); totals(); buildWatts(); await frame(); await frame();
  const c = $('#scene canvas');
  try { stage = makeStage(c); c.addEventListener('webglcontextlost', e => { e.preventDefault(); if (st.mode === 'film') finish(); noPicture('The 3D picture stopped. Reload the page to start it again. The parts and prices still work.'); setMode('explore'); applyExplore(true); }); }
  catch (e) { console.warn('3D could not start', e); noPicture('There’s no picture because 3D graphics are switched off in this browser. The parts and prices still work.'); }
  layout(); document.body.classList.add('ready'); if (!stage || calm.matches) finish(true, false); else play(0); window.READY = PROPEL.ready = true; requestAnimationFrame(tick);
}
Promise.all([500, 700].map(w => document.fonts?.load(`${w} 16px Barlow`)).concat(document.fonts?.load('40px Dela'))).then(boot, boot);
