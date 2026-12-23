/* The 3D picture: one renderer, one scene, and two ways to drive it: film(t) and explore(o, dt). */
import { T, U, S, RAD, WHEEL_R, look, lampX, ramp, clamp, mix, px, py } from './core.js';
import { CUE as C } from './cue.js';
import { makeBike, itemsFor } from './bike.js';
import { makePlace } from './place.js';
import { makeRoad } from './road.js';
import { trails, glow, spray, sparks, scanner } from './fx.js';
import { direct, makeSteps, TINT } from './film.js';

const TAU = Math.PI * 2, GEAR = 27.5 / 84, less = (a, b) => a.filter(n => !b.includes(n));
/* every item that can stand for a part, best first */
const SHOWS = { pads: ['padF-new', 'padR-new', 'padF-old', 'padR-old'], cables: ['cables-tidy', 'cables-new', 'cables-old'], chain: ['chain-big', 'chain-new', 'chain-old'], cassette: ['cassette-new', 'cassette-old'], bb: ['bb-new', 'bb-old'], tyres: ['tyreF-new', 'tyreR-new', 'tyreF-old', 'tyreR-old'], tape: ['tape-aero', 'tape-new', 'tape-old'], crank: ['crank-new', 'crank-old'], handlebar: ['bar-alloy', 'bar-old'], clipons: ['clipons', 'cables-tidy'], gp5000: ['tyreF-gp', 'tyreR-gp', 'tyreF-new', 'tyreR-new', 'tyreF-old', 'tyreR-old'], headset: ['headset-new', 'headset-old'], battery: ['battery-new', 'battery-old'], saddle: ['saddle-new', 'saddle-old'], wheels: ['wheelF-deep', 'wheelR-deep'], carbonbar: ['bar-carbon'], computer: ['computer'], cages: ['cages-new'], pulleys: ['mech-big'], socks: ['socks'] };
const XRAY = ['battery', 'headset', 'bb'], AT = { bb: [[719, 656, 80]], headset: [[1031, 240, 0], [1056, 318, 0]], battery: [[589, 215, 0]], pads: [[1040, 403, 0], [566, 416, 0]], cables: [[1085, 268, 20]], cassette: [[400, 600, 45]], pulleys: [[453, 716, 40], [430, 672, 40]], chain: [460, 495, 530, 565, 600, 635, 670].flatMap(x => [[x, 573, 40], [x, 720 + (x - 447) * .075, 40]]) }; // small, or inside something else: found by where they sit
const BUY = { stock: 0, refreshed: 2, final: 3 };

export function makeStage(canvas, { keep = false, parts = globalThis.PARTS || PARTS } = {}) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: keep }); R.outputColorSpace = T.LinearSRGBColorSpace; R.setClearColor('#02080b', 1); R.info.autoReset = false;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(), bike = makeBike(), place = makePlace(), road = makeRoad(), rig = new T.Group(), tr = trails(), gl = glow(), sp = spray(), sk = sparks(), sc = scanner(), names = Object.keys(bike.items);
  rig.add(bike.group, tr.group, gl, sk.group); scene.add(place.group, road.group, rig, sp.o, sc.group);
  bike.only = on => { for (const n of names) { const it = bike.items[n]; it.show(on.includes(n)); it.move(); it.hi([1, 1, 1], 0); it.side(0); it.xray(false); } };
  makeSteps(itemsFor, parts);
  let W = 1, H = 1, L = null, warm = false, view = null, vel = {}, jump = true, slow = 0, last = null; const F = {}, r0 = px(400);
  const live = { d: 0, time: 0, turn: 0, v: 0, crank: 0, set: null, names: [], from: null, wipe: 1, still: 0, trail: 0, grime: 0, ms: 0 };

  /* put a described moment on screen */
  function draw(f) {
    const wheel = f.d / WHEEL_R, crank = f.crank ?? f.roll / WHEEL_R * GEAR;
    const up = f.lift || 0; U.uTime.value = f.time; U.uLamps.value = lampX(f.d); bike.pose({ time: f.ms / 1000, wheel, crank, blur: f.blur, loose: f.loose });
    rig.position.set(f.x + r0 - Math.cos(f.a) * r0, f.y - Math.sin(f.a) * r0, 0); rig.rotation.set(f.lean, 0, f.a); road.feet.forEach((m, i) => { m.position.x = px(i ? 1184 : 400) + f.x; }); road.feet[1].visible = f.a < .02; road.feet[0].material.opacity = Math.max(0, 1 - up * 9); road.shade.position.x = f.x; road.shade.material.opacity = .45 / (1 + up * 3);
    tr.set(f.trail[0], f.trail[1]); gl.scale.set(f.tailS, f.tailS, 1); gl.material.opacity = f.tail; sp.m.uniforms.uA.value = f.spray; sp.o.visible = f.spray > .01; sk.set(f.hit); sc.set(f.scan ?? null, f.scan == null ? 0 : 1);
    look(cam, up ? { ...f.cam, eye: f.cam.eye + up, uy: f.cam.uy - up / S } : f.cam, W, H); view = f.cam; place.update({ d: f.d, time: f.time, burst: f.burst, aspect: W / H });
    R.info.reset(); road.mirror(R, scene, cam, f.d, f.v); R.render(scene, cam); last = f;
  }

  /* ---------- after the film ---------- */
  const setFor = (build, part, tier) => { const s = new Set(parts.filter(p => p.tier <= BUY[build]).map(p => p.id)), add = p => { s.add(p.id); }, show = part ? [parts.find(p => p.id === part)] : tier === 3 ? parts.filter(p => p.tier === 3) : [];
    for (const p of show) if (p.tier === 3) add(p); // an upgrade not bought yet is shown fitted, glowing
    if (part) { if (part === 'tyres' && s.has('gp5000')) s.delete('gp5000'); if (part === 'handlebar' && s.has('carbonbar')) s.delete('carbonbar'); } return s; };
  const key = s => [...s].sort().join();
  function explore(o, dt) {
    const g = live, still = !!(o.part || o.tier), s = setFor(o.build, o.part, o.tier), k = key(s); dt = Math.min(dt, 60);
    if (last === F) { g.d = F.d; g.time = F.time; g.v = 1.6; g.crank = F.roll / WHEEL_R * GEAR; g.set = null; g.grime = 0; g.trail = .6; if (F.ms >= C.end - 60) { slow = 1; jump = false; } else jump = true; vel = {}; }
    if (g.set !== k) { const was = g.names; g.names = itemsFor(s); const quick = g.set === null || jump || o.calm || still; g.from = quick ? null : was; g.wipe = quick ? 1 : 0; g.set = k; g.flash = less(g.names, was); g.age = 0; }
    g.wipe = Math.min(1, g.wipe + dt / 620); g.age += dt; g.ms += dt; g.still = clamp(g.still + (still ? dt : -dt) / 260); g.time += dt / 1000 * (o.calm ? 0 : 1);
    /* riding on, or rolling to a stop so the open part stands still */
    const goal = still || o.calm ? 0 : { stock: 3.4, refreshed: 6.5, final: 11 }[o.build]; g.v += (goal - g.v) * (1 - Math.exp(-dt / (goal > g.v ? 520 : 150))); if (g.v < .02 && !goal) g.v = 0; g.d += g.v * dt / 1000;
    if (goal) g.crank += g.v * dt / 1000 / WHEEL_R * GEAR; else { const to = Math.ceil(g.crank / TAU - .02) * TAU; g.crank = o.calm || jump ? to : g.crank + Math.min(to - g.crank, dt / 1000 * Math.max(.6, (to - g.crank) * 7)); }
    /* camera: a spring, so it starts and stops softly and follows a finger closely */
    const v = o.view, w = slow ? 2.4 : 13; if (!view || jump || !Object.values(view).every(isFinite)) { view = { ...v }; vel = {}; } else { const n = {}, h = dt / 1000; let far = 0; for (const q in v) { const a = q === 's' ? Math.log(view.s) : view[q] ?? v[q], b = q === 's' ? Math.log(v.s) : v[q], e = Math.exp(-w * h), x = a - b, u = vel[q] || 0, c = u + w * x; n[q] = b + (x + c * h) * e; vel[q] = (u - w * c * h) * e; if (q === 'az') far = Math.abs(x); if (q === 's') n.s = Math.exp(n.s); } view = n; if (slow && far < .4) slow = 0; } jump = false;
    const wiping = g.wipe < 1, on = g.names, tint = o.part ? TINT[parts.find(p => p.id === o.part).tier] : TINT[o.tier || 3]; bike.only(wiping && g.from ? [...new Set([...on, ...g.from])] : on);
    if (wiping && g.from) { for (const n of less(g.from, on)) bike.items[n].side(-1); for (const n of less(on, g.from)) bike.items[n].side(1); }
    if (still) { const p = .5 - .5 * Math.cos(g.ms / 1000 * TAU / 1.7), a = o.calm ? .42 : mix(.26, .52, p) + .5 * Math.exp(-g.age / 160) * 0, ids = o.part ? [o.part] : parts.filter(q => q.tier === o.tier).map(q => q.id);
      for (const id of ids) { const c = SHOWS[id].filter(n => on.includes(n)), best = c.length ? c.filter(n => n.split('-')[1] === c[0].split('-')[1]) : []; for (const n of best) { const it = bike.items[n]; it.hi(tint, a * (o.part && ['tyres', 'gp5000', 'wheels'].includes(id) ? .6 : 1) * g.still); if (XRAY.includes(id)) it.xray(true); } } }
    const fin = o.build === 'final', q = g.still, stock = o.build === 'stock'; g.grime += ((stock ? 1 : 0) - g.grime) * (1 - Math.exp(-dt / 200)); g.trail += ((fin && !still && !o.calm ? 1 : 0) - g.trail) * (1 - Math.exp(-dt / 300)); if (o.calm) { g.grime = stock ? 1 : 0; g.trail = 0; }
    U.uLampI.value = mix(1, .30, q); U.uDim.value = .74 * q; U.uKey.value = mix(.24, .82, q); U.uGrime.value = g.grime * mix(1, .6, q); U.uLine.value = 0; U.uFlash.value = 0; U.uCut.value = wiping ? mix(1.25, -1.35, .5 - .5 * Math.cos(Math.PI * g.wipe)) : -9; U.uHot.value = wiping ? .95 * Math.sin(Math.PI * g.wipe) : 0; U.uHotC.value.setRGB(...(stock ? [1, .55, .25] : [.55, .95, 1]));
    const jig = stock && !still && !o.calm ? 1 : 0, r = Math.floor(g.ms / 84); return draw(Object.assign(G, { d: g.d, time: g.time, ms: g.ms, v: g.v, crank: g.crank, cam: view, x: 0, y: jig * Math.max(0, Math.sin(r * 12.9898) * .008 - .003), a: jig * (Math.sin(r * 78.233) * .003 + Math.sin(g.ms / 300) * .002), lean: fin && !still ? Math.sin(g.ms / 1100) * .006 : 0,
      blur: clamp(g.v / 12) * (1 - q), loose: stock ? 1 - q : 0, trail: [g.trail, g.trail * (.75 + .25 * Math.sin(g.ms / 47)) * mix(1, .6, clamp((view.az - 60) / 30))], tail: mix(fin ? .75 : .32, .1, q) * mix(1, .35, clamp((view.az - 60) / 28)), tailS: fin ? .40 : .2, spray: clamp(g.v / 9) * .8, burst: -1, scan: null, hit: null }));
  }
  const G = {};

  /* ---------- finding things on the screen ---------- */
  const P = new T.Vector3(), ray = new T.Raycaster(), ndc = new T.Vector2(), toPx = p => { p.project(cam); return [(p.x * .5 + .5) * W, (.5 - p.y * .5) * H]; }, owner = new Map(); for (const [id, list] of Object.entries(SHOWS)) for (const n of list) if (bike.items[n]) owner.set(n, [...(owner.get(n) || []), id]);
  const HEFT = { chain: 0, cables: 0, computer: 0, pulleys: 1, cassette: 3, handlebar: 2, clipons: 5, crank: 9.5, socks: 9, tyres: 13, gp5000: 13, wheels: 12 }; // big parts give way to a thin one right beside the finger
  const RINGS = [[0, 1], [9, 6], [19, 8], [30, 10]];
  function pick(x, y, ids) {
    if (!last) return null; let best = null, score = 1e9; const put = (id, s) => { if (s < score) { score = s; best = id; } };
    for (const id of ids) for (const [X, Y, Z] of AT[id] || []) { const q = toPx(P.set(px(X), py(Y), Z * S).applyMatrix4(rig.matrixWorld)), e = Math.hypot(q[0] - x, q[1] - y); if (e < (id === 'chain' ? 13 : 22)) put(id, e * (id === 'bb' ? .7 : .5)); }
    const targets = names.filter(n => bike.items[n].group.visible).map(n => [n, bike.items[n].group]), on = new Set(targets.map(t => t[0]));
    for (const [rad, n] of RINGS) { if (score <= rad) break; for (let i = 0; i < n; i++) { const a = i / n * TAU + rad; ndc.set((x + Math.cos(a) * rad) / W * 2 - 1, 1 - (y + Math.sin(a) * rad) / H * 2); ray.setFromCamera(ndc, cam); let hit = null, dist = 1e9; for (const [name, g] of targets) { const h = ray.intersectObject(g, true).find(q => q.object.visible && q.object.type === 'Mesh'); if (h && h.distance < dist) { dist = h.distance; hit = name; } }
      const id = hit && (owner.get(hit) || []).find(q => ids.includes(q) && SHOWS[q].find(m => on.has(m)) !== undefined); if (id) put(id, rad + (HEFT[id] ?? 6)); } }
    return best;
  }
  /* the part's outline box in pixels, from its bounds at rest */
  const ONE = { pads: n => n.includes('F-'), tyres: n => n.includes('F-'), gp5000: n => n.includes('F-'), wheels: n => n.includes('F-') }, FIX = { cables: [1034, 196, 1116, 324, 0], cages: [745, 360, 905, 560, 0], socks: [790, 520, 920, 720, 90] };
  function box(id) {
    if (!last) return null; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const add = (X, Y, Z) => { const q = toPx(P.set(X, Y, Z).applyMatrix4(rig.matrixWorld)); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); };
    if (FIX[id]) { const [a, b, c, d, z] = FIX[id]; for (const X of [a, c]) for (const Y of [b, d]) add(px(X), py(Y), z * S); }
    else for (const n of SHOWS[id]) { const it = bike.items[n]; if (!it || !it.group.visible || (ONE[id] && !ONE[id](n))) continue; const { min: a, max: b } = it.box; for (let i = 0; i < 8; i++) add(i & 1 ? a.x : b.x, i & 2 ? a.y : b.y, i & 4 ? a.z : b.z); break; }
    return x1 < x0 ? null : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }

  const film = t => { F.crank = undefined; draw(direct(t, L, bike, F)); };
  return {
    size(w, h, dpr, l) { W = w; H = h; L = l; R.setPixelRatio(dpr); R.setSize(w, h, false); const k = Math.min(1, 900 / Math.max(w * dpr, h * dpr)) * .62; road.size(w * dpr * k, h * dpr * k); sp.m.uniforms.uPx.value = h * dpr * 1.6; jump = true;
      if (!warm) { warm = true; bike.only(names); R.compile(scene, cam); for (const t of [900, C.scan + 900, C.explode2 + 900, C.wipe + 300, C.flash + 260, C.front + 600]) film(t); view = null; last = null; } }, // meet every shader and shape once now, so nothing stalls mid-film
    film, explore(o, dt) { explore(o, dt); }, snap() { jump = true; slow = 0; }, pick, box, get view() { return view; }, info: () => ({ calls: R.info.render.calls, tris: R.info.render.triangles }), R, scene, cam, bike, place, F
  };
}
