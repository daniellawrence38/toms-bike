/* The film, as a pure function of time: direct(t, L, show) says where the camera is, what the light does and where every part is at t ms. */
import { U, T, ramp, clamp, mix, rng, px, py, E } from './core.js';
import { CUE as C, HIT, ORDER1, ORDER2 } from './cue.js';
import { MOVES, shots } from './moves.js';

/* ---------- ground covered and time passed: exact sums, so any moment can be sought ---------- */
const area = K => t => { let d = 0; for (let i = 1; i < K.length; i++) { const [a, v] = K[i - 1], [b, w] = K[i], e = clamp(t, a, b) - a; if (b > a) d += (v * e + (w - v) * e * e / (2 * (b - a))) / 1000; if (t <= b) break; } return d; };
const level = K => t => { for (let i = 1; i < K.length; i++) if (t < K[i][0]) { const [a, v] = K[i - 1], [b, w] = K[i]; return mix(v, w, (t - a) / (b - a || 1)); } return K.at(-1)[1]; };
const SPEED = [[0, 7], [C.squeak, 5.7], [C.freeze, 5], [C.freeze, 0], [C.flash - 50, 0], [C.flash + 60, 16.8], [C.flash + 450, 15.6], [C.swing, 9], [C.turn + 200, 8], [C.front - 500, 1.6], [C.end, 1.6]]; // metres a second
const CLOCK = [[0, 1], [C.freeze, 1], [C.freeze, .045], [C.flash - 40, .045], [C.flash, 1], [C.turn + 200, 1], [C.front - 400, .55], [C.end, .55]]; // time all but stops while the bike is taken apart
export const LIFT = .52;
export const D0 = 28.04, T0 = 6.4; // where the ride starts: sets which lamp and which wave are in the picture when time stops
export const distAt = (f => t => D0 + f(t))(area(SPEED)), speedAt = level(SPEED), timeAt = (f => t => T0 + f(t))(area(CLOCK)), D1 = distAt(C.freeze);

/* ---------- camera: a list of shots. Each runs from one framing to another, then cuts ---------- */
const blend = (a, b, u) => { const o = {}; for (const k in a) o[k] = k === 's' ? Math.exp(mix(Math.log(a.s), Math.log(b.s), u)) : mix(a[k], b[k] ?? a[k], u); return o; };
function plan(L) {
  const R = L.film, tall = L.tall, S = shots(R, tall), cx = R.x + R.w / 2, cy = R.y + R.h * (tall ? .53 : .5);
  const near = (ux, uy, w, az, eye, k = 1) => ({ az, eye, ux, uy, s: Math.min(R.w / w, R.h / (w * .8)) * k, cx, cy }), whole = (az, eye, k = 1, o) => { const u = clamp(az / 55), v = blend(S.side, S.quarter, az > 0 ? u : 0); return { ...v, az, eye, s: v.s * k, ...o }; };
  const X = { az: 0, eye: .95, ...L.explodeView }, out = [], shot = (a, b, from, to, e = 'lin') => out.push({ a, b, from, to: to || from, e });
  shot(0, C.squeak, whole(-16, .8, .98), whole(4, .95, 1), 'sine');
  shot(C.squeak, C.flap, near(560, 640, 600, 30, .30), near(610, 645, 560, 18, .34));
  shot(C.flap, C.rattle, near(1130, 222, 430, 56, 1.06), near(1140, 226, 390, 42, .98));
  shot(C.rattle, C.freeze, whole(44, .42, 1.02), whole(34, .46, 1.06));
  shot(C.freeze, C.scanEnd, whole(34, .46, 1.06), whole(3, .9, 1), 'io');
  shot(C.scanEnd, C.explode1 + 250, whole(3, .9, 1), X, 'io');
  shot(C.explode1 + 250, C.regroup, X);
  shot(C.regroup, C.fit1 - 190, X, near(590, 610, 780, 20, .4), 'io');
  shot(C.fit1 - 190, HIT.chain + 150, near(590, 610, 780, 20, .4), near(600, 625, 700, 14, .38));
  shot(HIT.chain + 150, HIT.tape + 160, near(1075, 330, 600, 40, .8), near(1090, 310, 540, 30, .84));
  shot(HIT.tape + 160, C.fit2 - 210, whole(40, .42, .98), whole(12, .8, 1.02), 'sine');
  shot(C.fit2 - 210, HIT.clipons + 170, near(1085, 215, 600, 50, 1.02), near(1090, 210, 540, 38, 1.06));
  shot(HIT.clipons + 170, HIT.saddle + 160, near(580, 200, 560, -26, 1.02), near(575, 190, 500, -14, 1.06));
  shot(HIT.saddle + 160, C.clean2, whole(46, .36, 1), whole(38, .4, 1.04), 'sine');
  shot(C.clean2, C.charge, whole(38, .4, 1.04), S.side, 'io');
  shot(C.charge, C.flash - 60, S.side, { ...S.side, s: S.side.s * 1.07, az: 2 }, 'sine');
  shot(C.flash - 60, C.swing, { ...S.side, az: 3 }, { ...S.side, az: 6 });
  shot(C.swing, C.quarter, { ...S.side, az: 6 }, S.quarter, 'io2');
  shot(C.quarter, C.turn, S.quarter, { ...S.quarter, az: 57 });
  shot(C.turn, C.front, { ...S.quarter, az: 57 }, { ...S.front, az: 88.4 }, 'io2');
  shot(C.front, C.end + 1, { ...S.front, az: 88.4 }, { ...S.front, az: 89.4, s: S.front.s * 1.03 });
  return out;
}
const io2 = u => u < .5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u), smoother = u => u * u * u * (u * (u * 6 - 15) + 10);
let planL = null, planS = null;
export function cameraAt(t, L) {
  if (planL !== L) { planL = L; planS = plan(L); } const q = planS.find(s => t < s.b) || planS.at(-1), u = clamp((t - q.a) / (q.b - q.a));
  return blend(q.from, q.to, q.e === 'io2' ? mix(io2(u), smoother(u), .5) : E[q.e](u));
}

/* ---------- which items are out, going or coming at t ---------- */
const J = (r => Array.from({ length: 48 }, () => [r() * 2 - 1, r(), r() * 2 - 1]))(rng(5)), ALL = [...ORDER1, ...ORDER2];
const less = (a, b) => a.filter(n => !b.includes(n));
let steps = null;
export function makeSteps(itemsFor, parts) { // the bike after every purchase, worked out once
  const t3 = parts.filter(p => p.tier === 3).map(p => p.id), fit = new Set(), list = [{ names: itemsFor(new Set()), at: 0 }];
  for (const id of ALL) { fit.add(id); const names = itemsFor(new Set(fit)), was = list.at(-1).names; list.push({ id, at: HIT[id], names, add: less(names, was), gone: less(was, names) }); }
  const last = itemsFor(new Set([...fit, ...t3])); steps = { list, final: last, add3: less(last, list.at(-1).names), gone3: less(list.at(-1).names, last), color: Object.fromEntries(parts.map(p => [p.id, TINT[p.tier]])), tier: Object.fromEntries(parts.map(p => [p.id, p.tier])) }; return steps;
}
export const TINT = { 1: [1, .10, .15], 2: [1, .62, .05], 3: [.16, .82, 1] }, WHITE = [1, .95, .86];
export const OLD = { pads: ['padF-old', 'padR-old'], cables: ['cables-old'], chain: ['chain-old'], cassette: ['cassette-old'], bb: ['bb-old'], crank: ['crank-old'], tyres: ['tyreF-old', 'tyreR-old'], tape: ['tape-old'], handlebar: ['bar-old', 'levers-old'], clipons: ['clipons'], headset: ['headset-old'], battery: ['battery-old'], saddle: ['saddle-old'] };
const HIDDEN = ['battery-old', 'headset-old', 'bb-old'];
/* how far out an old part is in the exploded view, 0 to 1 */
const outAt = (id, t) => { const k = ORDER1.includes(id) ? 1 : 2, i = (k === 1 ? ORDER1 : ORDER2).indexOf(id), a = (k === 1 ? C.explode1 : C.explode2) + i * 45, b = C.regroup + (ALL.length - ALL.indexOf(id)) * 14; return ramp(t, a, a + 620, 'expo') * (1 - ramp(t, b, b + 330, 'in')); };
const flyTo = (id, n, k) => { const m = MOVES[id], q = m.subs ? m.subs[n.includes('R-') ? 'rear' : 'front'][k] : m[k] || [0, 0]; return q; };
const mv = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1 }, home = () => { mv.x = mv.y = mv.z = mv.rx = mv.ry = mv.rz = 0; mv.s = 1; return mv; };

export function direct(t, L, bike, F) {
  const k = L.tall ? 't' : 'd', still = t >= C.freeze && t < C.flash - 50, list = steps.list; let step = 0; while (step < list.length - 1 && list[step + 1].at <= t) step++;
  const both = t >= C.dark && t < C.flash, fin = t >= C.flash, now = fin ? steps.final : list[step].names;
  bike.only(both ? [...now, ...steps.add3] : now);
  if (both) { for (const n of steps.gone3) bike.items[n].side(-1); for (const n of steps.add3) bike.items[n].side(1); }

  /* the scan: each part lights up in its tier's colour as the sheet of light reaches it */
  const run = ramp(t, C.scan, C.scanEnd, 'sine'), sx = mix(-.92, .98, run); F.scan = t > C.scan - 60 && t < C.scanEnd + 120 ? sx : null;
  if (t >= C.scan && t < C.regroup + 500) for (const id of ALL) { const names = OLD[id]; if (!names) continue; const c = steps.color[id], o = outAt(id, t); for (const n of names) { const it = bike.items[n], hx = px(it.c[0]), seen = clamp((sx - hx) / .06), age = t - (C.scan + (C.scanEnd - C.scan) * clamp((hx + .92) / 1.9));
    const lit = t < C.explode1 ? seen * (.30 + .62 * Math.exp(-Math.max(0, age) / 420)) * (1 - .55 * ramp(t, C.scanEnd, C.explode1)) : mix(.14, .36, o) * (1 - ramp(t, C.regroup, C.regroup + 300)) + .5 * Math.sin(Math.PI * clamp(o * 1.02)) * (t < C.regroup ? 1 : .3);
    it.hi(c, clamp(lit)); if (HIDDEN.includes(n) && o < .5) it.xray(seen > .5 && t < C.regroup);
    if (o > 0) { const q = flyTo(id, n, k), m = home(), arc = Math.sin(Math.PI * o) * .10; m.x = q[0] * o + q[1] * arc; m.y = q[1] * o - q[0] * arc; m.z = 260 * Math.sin(Math.PI * Math.min(1, o)) * (MOVES[id].grow ? 0 : 1); m.s = mix(1, MOVES[id].grow || MOVES[id].z || 1, o); m.ry = MOVES[id].grow || id === 'handlebar' ? 0 : (1 - o) * Math.min(1, o * 6) * .9; it.move(m); } } }

  /* fitting: the new part comes in hard along its own line; the old one is knocked off as it lands */
  F.hit = null; let kick = 0, pulse = 0;
  for (let i = 1; i < list.length; i++) { const s = list[i], u = t - s.at, id = s.id; if (u < -210 || u > 700) continue; const q = MOVES[id].subs ? MOVES[id].subs.front[k] : MOVES[id][k] || [0, 0], L0 = Math.hypot(q[0], q[1]) || 1, dir = MOVES[id].grow || L0 < 2 ? [0, -1] : [q[0] / L0, q[1] / L0], c = steps.color[id];
    if (u < 0) { const v = E.in(1 + u / 210), f = 1 - v; for (const n of s.add) { const it = bike.items[n], m = home(); it.show(true); if (MOVES[id].grow) { m.s = 1 + .5 * f; m.z = 500 * f; } else { m.x = dir[0] * 620 * f; m.y = dir[1] * 620 * f; m.z = 420 * f; m.s = 1 + .5 * f; m.rz = .8 * f; m.ry = 1.1 * f; } it.move(m); it.hi(c, .35 + .5 * v); } if (!s.add.length) continue; }
    else { for (const n of s.add) { if (!now.includes(n)) continue; const it = bike.items[n], m = home(), b = Math.exp(-u / 60) * Math.cos(u / 17); m.s = 1 + .05 * b; m.x = dir[0] * 9 * b; m.y = dir[1] * 9 * b; it.move(m); it.hi(u < 70 ? WHITE : c, .95 * Math.exp(-u / 120)); }
      if (u < 380) for (const n of s.gone) { const it = bike.items[n], v = u / 380, m = home(); it.show(true); m.x = -dir[0] * 260 * v - 60 * v; m.y = 900 * v * v - 150 * v; m.z = 520 * v; m.rz = -2.2 * v; m.rx = 1.3 * v; m.s = Math.max(.01, 1 - .5 * v); it.move(m); it.hi(c, .4 * (1 - v)); if (HIDDEN.includes(n)) it.show(false); }
      if (u < 520) { F.hit = { x: px(MOVES[id].at[0]), y: py(MOVES[id].at[1]), z: .10, u: u / 520, c, big: MOVES[id].grow ? 1.7 : 1, dir }; } kick += Math.exp(-u / 62) * Math.cos(u / 15) * (MOVES[id].grow ? .017 : .011); pulse = Math.max(pulse, Math.exp(-u / 90)); } }

  const jolt = t - C.freeze; if (jolt >= 0 && jolt < 900) { pulse = Math.max(pulse, 1.7 * Math.exp(-jolt / 80)); kick += Math.exp(-jolt / 90) * Math.cos(jolt / 19) * .014; } // the moment time stops
  /* light. Riding: street lamps. Time stopped: the night draws back and a steady work light comes up. Each tier leaves the bike cleaner */
  const stop = ramp(t, C.freeze, C.freeze + 260, 'out') * (1 - ramp(t, C.clean2 + 150, C.charge - 60, 'sine')), fit = ramp(t, C.regroup, C.fit1);
  const FL = [0, 90, 200, 300, 390, 520], LV = [1, .25, 1, .15, .7, 0], q = t - (C.dark - 500); let lamp = 1; if (q > 0) { let i = 0; while (i < 5 && FL[i + 1] <= q) i++; lamp = LV[i]; } const back = ramp(t, C.flash - 40, C.flash + 60);
  U.uLampI.value = Math.max(back, lamp * mix(1, mix(.10, .42, fit), stop)); U.uDim.value = Math.max(mix(0, mix(.86, .62, fit), stop), ramp(t, C.dark - 160, C.dark + 160)) * (1 - back); U.uKey.value = stop * mix(mix(.78, 1, ramp(t, C.scanEnd, C.explode1 + 200)), .74, fit) + .22 * (1 - stop) * (t < C.flash ? 1 - ramp(t, C.dark - 400, C.dark) : 1);
  const cl1 = ramp(t, C.clean1, C.clean1 + 420, 'sine'), cl2 = ramp(t, C.clean2, C.clean2 + 380, 'sine'); U.uGrime.value = mix(mix(1, .34, cl1), 0, cl2);
  U.uLine.value = ramp(t, C.dark - 60, C.dark + 200) * (1 - ramp(t, C.flash - 60, C.flash + 60)); U.uFlash.value = t < C.flash - 30 ? pulse * .13 : ramp(t, C.flash - 30, C.flash + 30) * Math.exp(-Math.max(0, t - C.flash - 30) / 190);
  const w = ramp(t, C.wipe, C.flash - 150, 'sine'); U.uCut.value = t < C.dark ? 9 : t < C.flash ? mix(1.25, -1.35, w) : -9; U.uHot.value = both ? Math.sin(Math.PI * clamp(w * .98 + .01)) * .95 : 0; U.uHotC.value.setRGB(1, .74, .42);
  if (F.scan !== null) { U.uCut.value = sx; U.uHot.value = .9; U.uHotC.value.setRGB(.35, .92, 1); } else for (const [a, v, r, g, b] of [[C.clean1, cl1, 1, .82, .62], [C.clean2, cl2, 1, .92, .8]]) if (v > 0 && v < 1) { U.uCut.value = mix(-1.1, 1.1, v); U.uHot.value = .8 * Math.sin(Math.PI * v); U.uHotC.value.setRGB(r, g, b); }

  /* how the bike sits: rolling in, tired rattle, squat, launch and plant */
  let x = -2.15 * (1 - ramp(t, 0, 1500, 'out')), y = 0, a = 0; const r = J[Math.floor(t / 84) % 48], f = t - C.flash + 40;
  if (t < C.freeze) { y = Math.max(0, r[1] * .011 - .004); a = r[2] * .0045 + Math.sin(t / 300) * .003; }
  x -= .05 * ramp(t, C.dark + 200, C.flash - 100, 'io') * (1 - ramp(t, C.flash - 40, C.flash + 130, 'expo')); if (f > 0) { const u = f / 1000; x += .05 * Math.sin(Math.min(1, u * 4) * Math.PI) * Math.exp(-u * 3); a += .055 * ramp(f, 0, 130, 'out') * (1 - ramp(f, 160, 370, 'in')); if (f > 370) { const s = (f - 370) / 1000; a += .009 * Math.exp(-s * 9) * Math.sin(s * 34); } }
  F.x = x; F.y = y; F.a = a; F.lean = t > C.swing ? Math.sin((t - C.swing) / 900) * .012 * ramp(t, C.swing, C.swing + 700) : 0;

  F.lift = LIFT * ramp(t, C.scanEnd - 100, C.explode1 + 200, 'sine') * (1 - ramp(t, C.regroup + 60, C.fit1 - 170, 'in')); y += F.lift; // it floats clear of the road while it is apart, so nothing flies into the ground
  F.y = y; F.d = distAt(t); F.v = speedAt(t); F.time = timeAt(t); F.roll = F.d - D1; F.ms = t; // the crank comes round to its drawn angle just as time stops, so the parts line up
  F.loose = t < C.freeze ? 1 : 0; F.blur = t < C.freeze ? ramp(F.v, 6, 14) * .4 : fin ? ramp(F.v, 3, 12) : 0;
  const on = ramp(t, C.flash + 10, C.flash + 90); F.trail = [ramp(t, C.flash + 10, C.flash + 360, 'out') * (.55 + .45 * ramp(F.v, 3, 9)), on * (.75 + .25 * Math.sin(t / 47)) * mix(1, .8, ramp(t, C.front - 1000, C.front))]; F.tail = fin ? mix(.35, .85, on) * mix(1, .3, ramp(t, C.turn, C.front - 300)) : still ? .12 : .35 + .2 * r[1]; F.tailS = fin ? .42 : .2; F.spray = still ? 0 : mix(.14, .85, on) * ramp(F.v, 1, 8);
  F.burst = t > C.flash - 90 && t < C.flash + 1700 ? (t - C.flash + 90) / 1790 : -1;
  const v = F.cam = cameraAt(t, L); if (f > 0) kick += Math.exp(-f / 130) * Math.cos(f / 27) * .022; const kp = kick * v.s / .00124164; v.cy -= kp; v.cx -= kp * .5; return F;
}
