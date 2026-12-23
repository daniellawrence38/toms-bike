/* The nine beats: tired bike, blackout, change, launch, signs, camera swing, front on. render(t) is a pure function of t. */
import { T, U, BEAT as B, WHEEL_R, dist, lampX, view, aim, ramp, clamp, mix, rng, px, py } from './core.js';
import { makeBike } from './bike.js';
import { makePlace } from './place.js';
import { makeRoad } from './road.js';

const speed = t => (dist(t + 20) - dist(Math.max(0, t - 20))) / ((Math.min(t, 20) + 20) / 1000);

/* red and cyan light left behind the final bike: thin ribbons that widen as they fall back */
function trails() {
  const g = new T.Group(), mats = [], add = (x, y, z, len, w0, w1, col, a, flat, lift = 0) => {
    const geo = new T.PlaneGeometry(1, 1, 24, 1), p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) { const u = uv.getX(i), v = uv.getY(i) - .5, w = mix(w0, w1, u); p.setXYZ(i, -u * len, (flat ? 0 : v * w) + lift * u * u, flat ? v * w : 0); }
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uC: { value: new T.Color(col) }, uA: { value: a }, uK: { value: 0 }, uTime: U.uTime }, vertexShader: 'uniform float uK; varying vec2 vU; void main(){ vU=uv; vec3 p=position; p.x*=uK; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }', fragmentShader: 'uniform vec3 uC; uniform float uA,uTime; varying vec2 vU; void main(){ float v=abs(vU.y-.5)*2., core=exp(-v*v*22.), soft=exp(-v*v*4.)*(1.-v); float f=pow(1.-vU.x,1.35)*smoothstep(0.,.02,vU.x+.012)*(.82+.18*sin(vU.x*23.+uTime*31.)); gl_FragColor=vec4((uC*(soft*.55+core*.6)+vec3(1.)*core*core*.35)*f*uA,1.); }' });
    m.base = a; const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.renderOrder = 6; g.add(o); mats.push(m); return o; };
  const tx = px(536) - .02, ty = py(227); add(tx, ty, 0, 6.5, .035, .62, '#ff2414', .85, false, -.16); add(tx, ty, 0, 5, .03, .2, '#ff4a26', .75, false, .16); add(tx, ty, 0, 6, .03, .2, '#ff2414', .7, false, -.42); add(tx, ty, 0, 6, .03, .5, '#ff2414', .4, true, -.1);
  for (const [x, y, z, l] of [[px(400) - .3, .42, .02, 3.4], [px(400) - .2, .12, .02, 2.6], [px(1184) - .3, .5, .02, 1.5]]) add(x, y, z, l, .008, .02, '#63e6f7', .7, false, 0);
  return { group: g, set(k, a) { g.visible = a > .003 && k > .003; for (const m of mats) { m.uniforms.uK.value = k; m.uniforms.uA.value = m.base * a; } } };
}
function glow() { // round soft light: the tail lamp and the water thrown off the tyres
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), k = x.createRadialGradient(32, 32, 0, 32, 32, 32); k.addColorStop(0, 'rgba(255,255,255,1)'); k.addColorStop(.25, 'rgba(255,255,255,.42)'); k.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = k; x.fillRect(0, 0, 64, 64); const tex = new T.CanvasTexture(c);
  const s = new T.Sprite(new T.SpriteMaterial({ map: tex, color: '#ff2a18', transparent: true, blending: T.AdditiveBlending, depthWrite: false })); s.position.set(px(533), py(227), 0); s.renderOrder = 7; return s;
}
function spray() { // fine water off both tyres
  const N = 150, R = rng(9), g = new T.BufferGeometry(), a = new Float32Array(N * 4), pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { a.set([R(), R(), R() * 2 - 1, i % 3 ? 0 : 1], i * 4); } g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('a', new T.BufferAttribute(a, 4)); g.boundingSphere = new T.Sphere(new T.Vector3(), 9);
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { ...U, uA: { value: 0 }, uPx: { value: 1 } }, vertexShader: `attribute vec4 a; uniform float uTime,uPx; varying float vA; void main(){ float l=fract(a.x+uTime*(1.6+a.y)); vec3 p=vec3(mix(${px(400).toFixed(3)},${px(1184).toFixed(3)},a.w)-.10-l*(1.0+a.y*.9),.02+l*(.36+a.y*.5)*(1.-l*.75),a.z*.05*(1.+l*4.)); vA=(1.-l)*smoothstep(0.,.08,l)*(a.w>.5?.55:1.); vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=uPx*(.006+.018*l*a.y)/-v.z; }`, fragmentShader: 'uniform float uA,uLampI; varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(mix(vec3(.4,.72,.76),vec3(1.,.72,.42),.55*uLampI)*(1.-r*r)*vA*uA*step(r,1.),1.); }' });
  const p = new T.Points(g, m); p.renderOrder = 5; p.frustumCulled = false; return { o: p, m };
}

export function makeFilm(canvas, opt = {}) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.keep }); R.outputColorSpace = T.LinearSRGBColorSpace; R.setClearColor('#02080b', 1); R.info.autoReset = false;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(), bike = makeBike(), place = makePlace(), road = makeRoad(), rig = new T.Group(), tr = trails(), gl = glow(), sp = spray();
  rig.add(bike.group, tr.group, gl); scene.add(place.group, road.group, rig, sp.o);
  const J = (r => Array.from({ length: 48 }, () => [r() * 2 - 1, r(), r() * 2 - 1]))(rng(5)); let W = 1, H = 1, frame = {};
  return {
    size(w, h, dpr, fr) { W = w; H = h; frame = fr; R.setPixelRatio(dpr); R.setSize(w, h, false); const k = Math.min(1, 900 / Math.max(w * dpr, h * dpr)) * .62; road.size(w * dpr * k, h * dpr * k); sp.m.uniforms.uPx.value = h * dpr * 1.6; },
    render(t) {
      const d = dist(t), v = speed(t), wheel = d / WHEEL_R, crank = wheel * 27.5 / 84 + .5, both = t > B.dark && t < B.burst, fin = t >= B.swap;
      /* light: the lamps stutter and die, one band of light runs back through the outline, then everything comes back at once */
      const j = J[Math.floor(t / 60) % 48], out = ramp(t, B.dark - 260, B.dark + 40), back = ramp(t, B.burst - 40, B.burst + 60);
      const flick = t > B.dark - 260 && t < B.dark + 40 ? (j[1] > .5 ? 1 : .25) : 1; U.uLampI.value = clamp((1 - out) * flick + back * 1.0); U.uDim.value = ramp(t, B.dark - 160, B.dark + 160) * (1 - back); U.uLine.value = ramp(t, B.dark - 60, B.dark + 220) * (1 - ramp(t, B.burst - 60, B.burst + 60));
      const run = ramp(t, B.dark + 280, B.burst - 170, 'sine'); U.uCut.value = t < B.dark ? 9 : t < B.burst ? mix(1.25, -1.35, run) : -9; U.uHot.value = both ? Math.sin(Math.PI * clamp(run * .98 + .01)) * .95 : 0; U.uFlash.value = t < B.burst - 30 ? 0 : ramp(t, B.burst - 30, B.burst + 30) * Math.exp(-Math.max(0, t - B.burst - 30) / 190); U.uTime.value = t / 1000; U.uLamps.value = lampX(d);
      bike.pose({ t, wheel, crank, final: fin, both, blur: t < B.dark ? ramp(v, 6, 14) * .4 : ramp(v, 3, 12) });
      /* rig: tired rattle, squat, launch and plant */
      let x = 0, y = 0, a = 0; const q = J[Math.floor(t / 84) % 48]; if (t < B.dark + 200) { const k = 1 - ramp(t, B.dark, B.dark + 200); y = Math.max(0, q[1] * .011 - .004) * k; a = (q[2] * .0045 + Math.sin(t / 300) * .003) * k; }
      x -= .05 * ramp(t, B.dark + 200, B.burst - 100, 'io') * (1 - ramp(t, B.burst - 40, B.burst + 130, 'expo')); if (t > B.burst - 40) { const u = (t - B.burst + 40) / 1000; x += .05 * Math.sin(Math.min(1, u * 4) * Math.PI) * Math.exp(-u * 3); a += .055 * ramp(t, B.burst - 40, B.burst + 90, 'out') * (1 - ramp(t, B.burst + 120, B.burst + 330, 'in')); if (t > B.burst + 330) { const s = (t - B.burst - 330) / 1000; a += .009 * Math.exp(-s * 9) * Math.sin(s * 34); } }
      const lean = t > B.swing ? Math.sin((t - B.swing) / 900) * .012 * ramp(t, B.swing, B.swing + 700) : 0, r0 = px(400); rig.position.set(x + r0 - Math.cos(a) * r0, y - Math.sin(a) * r0, 0); rig.rotation.set(lean, 0, a); road.feet[1].visible = a < .02;
      const on = ramp(t, B.burst + 10, B.burst + 90), len = .55 + .45 * ramp(v, 3, 9); tr.set(ramp(t, B.burst + 10, B.burst + 360, 'out') * len, on * (.75 + .25 * Math.sin(t / 47)) * mix(1, .8, ramp(t, 9000, 10000))); const gs = fin ? .42 : .2; gl.scale.set(gs, gs, 1); gl.material.opacity = fin ? mix(.35, .85, on) * mix(1, .3, ramp(t, 7900, 9700)) : .35 + .2 * j[1]; sp.m.uniforms.uA.value = mix(.14, .85, on) * ramp(v, 1, 8);
      /* camera, with a knock at the launch */
      const w = view(t), kick = t > B.burst ? Math.exp(-(t - B.burst) / 130) * Math.cos((t - B.burst) / 27) * .022 : 0; w.ay += kick; w.ax += kick * .5; const f = frame.side ? Object.fromEntries(['cx', 'cy', 'w', 'h'].map(k => [k, mix(frame.side[k], frame.front[k], ramp(t, B.swing, B.quarter, 'sine'))])) : frame; aim(cam, w, W / H, f);
      place.update({ t, d, cam, view: w, aspect: W / H, burst: t > B.burst - 90 && t < B.burst + 1700 ? (t - B.burst + 90) / 1790 : -1 });
      R.info.reset(); road.mirror(R, scene, cam, d, v); R.render(scene, cam); return R.info.render;
    },
    lose() { road.dispose(); R.dispose(); R.forceContextLoss(); }, R, scene, cam, bike, place
  };
}
