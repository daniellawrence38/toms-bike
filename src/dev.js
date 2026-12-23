/* Test rig. DEV.draw(o) draws one still and returns its cost.
   o.view: 'side' | 'quarter' | 'front', or any look() fields to lay over one of them: { from:'side', az, eye, ux, uy, zoom }
   o.d metres ridden, o.time seconds, o.wheel / o.crank turns in radians, o.fit list of bought part ids, o.burst -1..1, o.show 'all' | 'bike' | 'place'
   light: lampI, dim, line, cut, hot, flash, grime, key. o.items: { name: { show, move, hi, side, xray } } pokes single items */
import { T, U, lampX, look, WHEEL_R } from './core.js';
import { shots } from './moves.js';
import { makeBike } from './bike.js';
import { makePlace } from './place.js';
const c = document.querySelector('canvas'), R = new T.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true }); R.outputColorSpace = T.LinearSRGBColorSpace; R.setPixelRatio(1);
const t0 = performance.now(), bike = makeBike(), t1 = performance.now(), place = makePlace(), t2 = performance.now(), scene = new T.Scene(), cam = new T.PerspectiveCamera(); scene.add(bike.group, place.group);
const floor = new T.Mesh(new T.PlaneGeometry(460, 11.2).rotateX(-Math.PI / 2).translate(-190, 0, 3.4), new T.MeshBasicMaterial({ color: '#050d10' })); scene.add(floor);
window.DEV = {
  build: { bike: t1 - t0, place: t2 - t1 }, bike, place, U, R, cam,
  draw(o) {
    const w = o.w || innerWidth, h = o.h || innerHeight, d = o.d ?? 40, time = o.time ?? 9; R.setSize(w, h);
    const V = typeof o.view === 'object' ? o.view : { from: o.view || 'side' }, base = shots({ x: 0, y: 0, w, h }, h > w)[V.from || 'side'], v = { ...base, ...V }; if (V.zoom) v.s = base.s * V.zoom; look(cam, v, w, h);
    U.uLamps.value = lampX(o.lamp ?? d); U.uTime.value = time; U.uLampI.value = o.lampI ?? 1; U.uDim.value = o.dim ?? 0; U.uLine.value = o.line ?? 0; U.uCut.value = o.cut ?? -9; U.uHot.value = o.hot ?? 0; U.uFlash.value = o.flash ?? 0; U.uGrime.value = o.grime ?? 0; U.uKey.value = o.key ?? 0;
    bike.group.visible = o.show !== 'place'; place.group.visible = o.show !== 'bike'; floor.visible = o.floor !== false;
    bike.fit(new Set(o.fit || [])); const wheel = o.wheel ?? d / WHEEL_R; bike.pose({ time, wheel, crank: o.crank ?? wheel * 27.5 / 84, blur: o.blur ?? 0, loose: o.loose ?? 1 });
    for (const [k, a] of Object.entries(o.items || {})) { const it = bike.items[k]; if (!it) throw new Error('no item ' + k); if ('show' in a) it.show(a.show); if (a.move) it.move(a.move); if (a.hi) it.hi(a.hi[0], a.hi[1]); if ('side' in a) it.side(a.side); if ('xray' in a) it.xray(a.xray); }
    place.update({ d, time, burst: o.burst ?? -1, aspect: w / h });
    R.render(scene, cam); return { calls: R.info.render.calls, tris: R.info.render.triangles };
  }
};
