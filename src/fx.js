/* Loose light: trails, tail lamp, tyre spray, sparks, the scanner's sheet of light. All moved by uniforms only. */
import { T, U, clamp, mix, rng, px, py } from './core.js';

/* red and cyan light left behind the final bike: thin ribbons that widen as they fall back */
export function trails() {
  const g = new T.Group(), mats = [], add = (x, y, z, len, w0, w1, col, a, flat, lift = 0) => {
    const geo = new T.PlaneGeometry(1, 1, 24, 1), p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) { const u = uv.getX(i), v = uv.getY(i) - .5, w = mix(w0, w1, u); p.setXYZ(i, -u * len, (flat ? 0 : v * w) + lift * u * u, flat ? v * w : 0); }
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uC: { value: new T.Color(col) }, uA: { value: a }, uK: { value: 0 }, uTime: U.uTime }, vertexShader: 'uniform float uK; varying vec2 vU; void main(){ vU=uv; vec3 p=position; p.x*=uK; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }', fragmentShader: 'uniform vec3 uC; uniform float uA,uTime; varying vec2 vU; void main(){ float v=abs(vU.y-.5)*2., core=exp(-v*v*22.), soft=exp(-v*v*4.)*(1.-v); float f=pow(1.-vU.x,1.35)*smoothstep(0.,.02,vU.x+.012)*(.82+.18*sin(vU.x*23.+uTime*31.)); gl_FragColor=vec4((uC*(soft*.55+core*.6)+vec3(1.)*core*core*.35)*f*uA,1.); }' });
    m.base = a; const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.renderOrder = 6; g.add(o); mats.push(m); return o; };
  const tx = px(536) - .02, ty = py(227); add(tx, ty, 0, 6.5, .035, .62, '#ff2414', .85, false, -.16); add(tx, ty, 0, 5, .03, .2, '#ff4a26', .75, false, .16); add(tx, ty, 0, 6, .03, .2, '#ff2414', .7, false, -.42); add(tx, ty, 0, 6, .03, .5, '#ff2414', .4, true, -.1);
  for (const [x, y, z, l] of [[px(400) - .3, .42, .02, 3.4], [px(400) - .2, .12, .02, 2.6], [px(1184) - .3, .5, .02, 1.5]]) add(x, y, z, l, .008, .02, '#63e6f7', .7, false, 0);
  return { group: g, set(k, a) { g.visible = a > .003 && k > .003; for (const m of mats) { m.uniforms.uK.value = k; m.uniforms.uA.value = m.base * a; } } };
}
export function glow() { // round soft light: the tail lamp and the water thrown off the tyres
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), k = x.createRadialGradient(32, 32, 0, 32, 32, 32); k.addColorStop(0, 'rgba(255,255,255,1)'); k.addColorStop(.25, 'rgba(255,255,255,.42)'); k.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = k; x.fillRect(0, 0, 64, 64); const tex = new T.CanvasTexture(c);
  const s = new T.Sprite(new T.SpriteMaterial({ map: tex, color: '#ff2a18', transparent: true, blending: T.AdditiveBlending, depthWrite: false })); s.position.set(px(533), py(227), 0); s.renderOrder = 7; return s;
}
export function spray() { // fine water off both tyres
  const N = 150, R = rng(9), g = new T.BufferGeometry(), a = new Float32Array(N * 4), pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { a.set([R(), R(), R() * 2 - 1, i % 3 ? 0 : 1], i * 4); } g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('a', new T.BufferAttribute(a, 4)); g.boundingSphere = new T.Sphere(new T.Vector3(), 9);
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { ...U, uA: { value: 0 }, uPx: { value: 1 } }, vertexShader: `attribute vec4 a; uniform float uTime,uPx; varying float vA; void main(){ float l=fract(a.x+uTime*(1.6+a.y)); vec3 p=vec3(mix(${px(400).toFixed(3)},${px(1184).toFixed(3)},a.w)-.10-l*(1.0+a.y*.9),.02+l*(.36+a.y*.5)*(1.-l*.75),a.z*.05*(1.+l*4.)); vA=(1.-l)*smoothstep(0.,.08,l)*(a.w>.5?.55:1.); vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=uPx*(.006+.018*l*a.y)/-v.z; }`, fragmentShader: 'uniform float uA,uLampI; varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(mix(vec3(.4,.72,.76),vec3(1.,.72,.42),.55*uLampI)*(1.-r*r)*vA*uA*step(r,1.),1.); }' });
  const p = new T.Points(g, m); p.renderOrder = 5; p.frustumCulled = false; return { o: p, m };
}

/* sparks thrown out as a part lands, and a ring of light. One draw each */
export function sparks() {
  const N = 46, R = rng(17), g = new T.InstancedBufferGeometry(), a = []; g.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  for (let i = 0; i < N; i++) { const th = R() * 6.283, e = (R() - .5) * 1.5; a.push(th, e, .45 + R() * .75, R()); } g.setAttribute('a', new T.InstancedBufferAttribute(new Float32Array(a), 4)); g.instanceCount = N;
  const u = { uP: { value: new T.Vector3() }, uK: { value: 0 }, uC: { value: new T.Color() }, uB: { value: 1 } }, o = { transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: u };
  const m = new T.Mesh(g, new T.ShaderMaterial({ ...o, vertexShader: `attribute vec4 a; uniform vec3 uP; uniform float uK,uB; varying vec2 vU; varying float vA;
    void main(){ vec3 d=vec3(cos(a.x)*cos(a.y),sin(a.x)*cos(a.y)*.85+.15,sin(a.y)+.35); float k=1.-pow(1.-uK,2.6), r=(.05+k*a.z*.62)*uB, l=(.03+.20*(1.-uK))*a.z*uB; vec3 p=uP+d*r+vec3(0.,-.42*uK*uK,0.), q=p+d*l; vec4 A=viewMatrix*vec4(p,1.), B=viewMatrix*vec4(q,1.); vec2 n=normalize((B.xy-A.xy)+vec2(1e-5,0.)); n=vec2(-n.y,n.x); vec4 v=mix(A,B,position.x); v.xy+=n*position.y*(.0016+.0032*a.w)*(1.-uK*.6)*uB; vU=position.xy; vA=(1.-uK)*(.4+.6*a.w); gl_Position=projectionMatrix*v; }`,
    fragmentShader: 'uniform vec3 uC; varying vec2 vU; varying float vA; void main(){ float f=(1.-abs(vU.y))*vU.x; gl_FragColor=vec4((mix(uC,vec3(1.,.95,.86),f*.8))*f*vA*1.5,1.); }' }));
  const r = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ ...o, vertexShader: 'uniform vec3 uP; uniform float uK,uB; varying vec2 vU; void main(){ vU=position.xy; vec4 v=viewMatrix*vec4(uP,1.); v.xy+=position.xy*(.05+.25*(1.-pow(1.-uK,3.)))*uB; gl_Position=projectionMatrix*v; }',
    fragmentShader: 'uniform vec3 uC; uniform float uK; varying vec2 vU; void main(){ float r=length(vU), w=mix(.30,.05,uK), e=1.-smoothstep(0.,w,abs(r-.86)); float c=exp(-r*r*9.)*pow(1.-uK,5.); gl_FragColor=vec4(uC*e*e*pow(1.-uK,1.6)*.9+vec3(1.,.93,.82)*c*1.2,1.); }' }));
  const group = new T.Group(); for (const q of [m, r]) { q.frustumCulled = false; q.renderOrder = 8; group.add(q); }
  return { group, set(h) { group.visible = !!h; if (!h) return; u.uP.value.set(h.x, h.y, h.z); u.uK.value = clamp(h.u); u.uC.value.setRGB(...h.c); u.uB.value = h.big; } };
}
/* the scanner: an upright sheet of cyan light across the road, brightest at its edges */
export function scanner() {
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uTime: U.uTime, uA: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float uA,uTime; varying vec2 vU; void main(){ vec2 e=min(vU,1.-vU); float edge=exp(-e.x*46.)+exp(-(1.-vU.y)*60.)+exp(-vU.y*70.)*1.4; float grid=smoothstep(.90,1.,abs(fract(vU.y*22.)-.5)*2.)*.10+smoothstep(.93,1.,abs(fract(vU.x*10.)-.5)*2.)*.06; gl_FragColor=vec4(vec3(.30,.88,1.)*(edge*.85+grid+.045)*uA,1.); }' });
  const s = new T.Mesh(new T.PlaneGeometry(.92, 1.16).rotateY(Math.PI / 2).translate(0, .59, 0), m), l = new T.Mesh(new T.PlaneGeometry(.022, 3.4).rotateX(-Math.PI / 2).translate(0, .004, .2), m); s.renderOrder = l.renderOrder = 9; const group = new T.Group(); group.add(s, l);
  return { group, set(x, a = 1) { group.visible = x !== null; if (x !== null) { group.position.x = x; m.uniforms.uA.value = a; } } };
}
