/* The wet road and what it mirrors. The scene is drawn once more from under the road into a small texture; the road reads it back, smeared like wet asphalt. */
import { T, U, LAMP_GAP, LAMP0, rng, px, clamp } from './core.js';

const Z0 = -2.2, Z1 = 9;
function asphalt() { // r = grain, g = puddles, b = long worn streaks. Tiles both ways
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), R = rng(21); g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.globalCompositeOperation = 'lighter';
  const dab = (x, y, rx, ry, col, a) => { for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { if (x + ox + rx < 0 || x + ox - rx > n || y + oy + ry < 0 || y + oy - ry > n) continue; g.save(); g.translate(x + ox, y + oy); g.scale(rx, ry); const k = g.createRadialGradient(0, 0, 0, 0, 0, 1); k.addColorStop(0, `rgba(${col},${a})`); k.addColorStop(1, `rgba(${col},0)`); g.fillStyle = k; g.fillRect(-1, -1, 2, 2); g.restore(); } };
  for (let i = 0; i < 60; i++) dab(R() * n, R() * n, 40 + R() * 120, 14 + R() * 36, '0,255,0', .16 + R() * .3);
  for (let i = 0; i < 90; i++) dab(R() * n, R() * n, 60 + R() * 200, 1 + R() * 3, '0,0,255', .2 + R() * .4);
  const d = g.getImageData(0, 0, n, n); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = 70 + R() * 120 + (R() < .04 ? 65 : 0); d.data[i + 3] = 255; } g.putImageData(d, 0, 0);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; return t;
}

export function makeRoad() {
  const rt = new T.WebGLRenderTarget(4, 4, { depthBuffer: true, generateMipmaps: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }), mcam = new T.PerspectiveCamera(), M = new T.Matrix4();
  const u = { ...U, uMap: { value: asphalt() }, uRef: { value: rt.texture }, uM: { value: M }, uD: { value: 0 }, uV: { value: 0 }, uTexel: { value: new T.Vector2() } };
  const mat = new T.ShaderMaterial({
    uniforms: u,
    vertexShader: `uniform mat4 uM; varying vec3 vP; varying vec4 vR; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vR=uM*w; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform sampler2D uMap,uRef; uniform float uD,uV,uLampI,uDim,uFlash; uniform vec2 uTexel; varying vec3 vP; varying vec4 vR;
      float line(float z,float at,float w,float a){ return smoothstep(w+a,w,abs(z-at)); }
      void main(){
        vec2 p=vec2(vP.x+uD,vP.z); float far=length(vP-cameraPosition), aa=fwidth(vP.z)+.004;
        vec3 fine=texture2D(uMap,p*vec2(.55,.9)).rgb, wide=texture2D(uMap,p*vec2(.052,.13)+.37).rgb, run=texture2D(uMap,p*vec2(.03,1.3)).rgb;
        float grain=mix(fine.r,run.b,uV*.75), wet=clamp(.42+wide.g*.85+run.b*.12,0.,1.);
        vec3 V=normalize(cameraPosition-vP); float F=.10+.90*pow(1.-clamp(V.y,0.,1.),4.2);
        /* mirror: broken into short level strokes, softer with distance */
        vec2 uv=vR.xy/vR.w; float k=(1.-wet*.72)*(.6+1.6/(1.+far*.16));
        float n1=run.b-.35, n2=fine.r-.45, n3=texture2D(uMap,p*vec2(.21,2.7)+vec2(.1,.6)).b-.3;
        vec2 off=vec2(n1*.012+n3*.016,n2*.02+n1*.03)*k; vec3 r=vec3(0.); float s=.014*k+uTexel.y;
        r+=texture2D(uRef,uv+off).rgb*.28; r+=texture2D(uRef,uv+off*1.4+vec2(0.,s)).rgb*.22; r+=texture2D(uRef,uv+off*.7-vec2(0.,s)).rgb*.2; r+=texture2D(uRef,uv+off*1.9+vec2(.002,s*2.4)).rgb*.16; r+=texture2D(uRef,uv+off*1.2-vec2(.002,s*2.1)).rgb*.14;
        /* lamp light pooled on the road, one pool per lamp however far off */
        float e=mod(vP.x+uD-${LAMP0.toFixed(2)}+${(LAMP_GAP / 2).toFixed(2)},${LAMP_GAP.toFixed(2)})-${(LAMP_GAP / 2).toFixed(2)}, pool=exp(-e*e/5.5)*exp(-pow((vP.z+2.2)/3.4,2.))+.16*exp(-e*e/22.)*exp(-pow((vP.z+1.)/5.,2.));
        vec3 base=vec3(.012,.030,.036)+vec3(.018,.040,.044)*grain; vec3 lit=vec3(.95,.47,.16)*pool*uLampI*(.30+.55*grain);
        float paint=line(vP.z,-1.72,.05,aa)+line(vP.z,3.1,.06,aa)*smoothstep(.02,.05,abs(fract(p.x/9.)-.5)-.16); paint*=.55+.45*step(.34,fine.r+wide.b*.4)*(1.-uV*.4);
        vec3 c=base+lit*(1.-wet*.35); c=mix(c,vec3(.44,.52,.50)*(.32+pool*uLampI*vec3(1.5,1.,.62)*1.4),clamp(paint,0.,1.)*.62);
        c*=mix(1.,.3,uDim); c+=uFlash*vec3(.5,.3,.12)*exp(-vP.x*vP.x/9.)*exp(-vP.z*vP.z/7.);
        c=mix(c,r*vec3(.9,.97,1.),F*mix(.45,.93,wet)); c+=r*.10*wet;
        gl_FragColor=vec4(c,1.); }`
  });
  const geo = new T.PlaneGeometry(460, Z1 - Z0, 46, 4).rotateX(-Math.PI / 2).translate(-190, 0, (Z0 + Z1) / 2), mesh = new T.Mesh(geo, mat); mesh.renderOrder = -5;
  /* soft dark contact under each tyre */
  const cs = document.createElement('canvas'); cs.width = 128; cs.height = 32; { const g = cs.getContext('2d'); g.scale(64, 16); g.translate(1, 1); const k = g.createRadialGradient(0, 0, 0, 0, 0, 1); k.addColorStop(0, 'rgba(0,3,4,.95)'); k.addColorStop(.4, 'rgba(0,3,4,.55)'); k.addColorStop(1, 'rgba(0,3,4,0)'); g.fillStyle = k; g.fillRect(-1, -1, 2, 2); }
  const st = new T.CanvasTexture(cs), sm = new T.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), group = new T.Group(); group.add(mesh);
  const feet = [400, 1184].map(x => { const m = new T.Mesh(new T.PlaneGeometry(.62, .13).rotateX(-Math.PI / 2), sm); m.position.set(px(x), .002, 0); m.renderOrder = -4; group.add(m); return m; });
  const long = new T.Mesh(new T.PlaneGeometry(1.7, .5).rotateX(-Math.PI / 2), sm.clone()); long.material.opacity = .45; long.position.set(0, .0015, 0); long.renderOrder = -4; group.add(long);

  const plane = new T.Plane(), cp = new T.Vector4(), q = new T.Vector4(), inv = new T.Matrix4(), bias = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
  return {
    group, feet, shade: long, size(w, h) { rt.setSize(Math.max(4, Math.round(w)), Math.max(4, Math.round(h))); u.uTexel.value.set(1 / w, 1 / h); },
    /* draw the mirror picture. cam is level, so the camera under the road is the same one with its height turned over */
    mirror(R, scene, cam, d, speed) {
      u.uD.value = d % 1800; u.uV.value = clamp(speed / 14); mcam.copy(cam, false); mcam.position.y = -cam.position.y; mcam.updateMatrixWorld();
      const P = mcam.projectionMatrix; P.copy(cam.projectionMatrix); P.elements[9] = .94; // horizon sits near the foot of the mirror picture: only what stands above the road is wanted
      plane.set(new T.Vector3(0, 1, 0), .004).applyMatrix4(mcam.matrixWorldInverse); cp.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const e = P.elements; q.set((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(q)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; // cut away everything below the road
      mcam.projectionMatrixInverse.copy(P).invert(); M.copy(bias).multiply(P).multiply(mcam.matrixWorldInverse);
      group.visible = false; const old = R.getRenderTarget(); R.setRenderTarget(rt); R.clear(); R.render(scene, mcam); R.setRenderTarget(old); group.visible = true;
    },
    dispose() { rt.dispose(); geo.dispose(); mat.dispose(); u.uMap.value.dispose(); }
  };
}
