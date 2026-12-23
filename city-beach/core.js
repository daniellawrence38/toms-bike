/* Shared base for the City Beach scene: scale, timing, light, camera, paint.
   World: metres. +X = north = the way the bike rides. +Y = up. +Z = east = the drive side, where the side-on camera stands.
   -Z = west = the Indian Ocean. The bike never moves: the world slides past it in -X. Ground is y = 0. */
import * as T from 'three';
T.ColorManagement.enabled = false; // colours are painted straight in display space

/* ---------- scale: the flat drawing's units (1600 x 900, ground at y = 869) to metres ---------- */
export const S = .334 / 269, px = x => (x - 792) * S, py = y => (869 - y) * S, WHEEL_R = .334;

/* ---------- small helpers ---------- */
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, u) => a + (b - a) * u, mod = (a, b) => ((a % b) + b) % b;
export const E = { lin: u => u, in: u => u * u * u, out: u => 1 - (1 - u) ** 3, io: u => u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2, sine: u => .5 - .5 * Math.cos(Math.PI * u), expo: u => u >= 1 ? 1 : 1 - 2 ** (-10 * u) };
export const ramp = (t, a, b, e = 'lin') => E[e](clamp((t - a) / (b - a)));
export const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* ---------- timing, ms ---------- */
export const BEAT = { dark: 2600, swap: 3150, burst: 3650, title: 3950, calls: [4300, 4600, 4900], swing: 5300, quarter: 7600, turn: 8300, front: 10000, total: 9900, out: 12600, end: 13000 };
/* metres a second. Ground covered is the exact integral, so any moment can be sought. */
const SPEED = [[0, 5], [2500, 5], [3450, 16.8], [3900, 15.6], [5200, 9], [8300, 8], [9600, 1.6], [13000, 1.6]];
export const dist = t => { let d = 0; for (let i = 1; i < SPEED.length; i++) { const [a, v] = SPEED[i - 1], [b, w] = SPEED[i], e = clamp(t, a, b) - a; d += (v * e + (w - v) * e * e / (2 * (b - a))) / 1000; if (t <= b) break; } return d; };

/* ---------- light ---------- */
export const COL = { ink: '#02080b', night: '#06161b', teal: '#0f3a42', sea: '#0a2a31', sodium: '#ff9a3c', lamp: '#ffd9a0', cyan: '#63e6f7', red: '#e5142c', white: '#fbf7f4' };
export const LAMP_GAP = 13, LAMP_Y = 3.3, LAMP_Z = -3.4; // street lamps: one every 13 m on the ocean side, 3.3 m tall
export const U = { // shared by every painted surface
  uLamps: { value: [0, 0, 0] },   // x of the three nearest lamps, metres
  uLampI: { value: 1 },           // street lamps 0 (blackout) to 1
  uLine: { value: 0 },            // 0 = painted, 1 = only the glowing outline
  uCut: { value: 9 },             // plane x = uCut: the old bike shows behind it (x < uCut), the new bike ahead of it (x > uCut)
  uHot: { value: 0 },             // heat along the cut
  uFlash: { value: 0 },           // warm burst
  uDim: { value: 0 },             // 0 = the night as normal, 1 = blackout: only the moon and far lights are left
  uTime: { value: 0 }              // seconds
};
export const LAMP0 = 5.53; // where the first lamp stands
export const lampX = d => { const f = mod(LAMP0 - d, LAMP_GAP); return [f - LAMP_GAP, f, f + LAMP_GAP].sort((a, b) => Math.abs(a) - Math.abs(b)); };
const GL = `
uniform float uLamps[3], uLampI, uLine, uCut, uHot, uFlash, uDim, uTime;
vec3 lampLight(vec3 P, vec3 N, float wrap){ float s=0.; for(int i=0;i<3;i++){ vec3 L=vec3(uLamps[i],3.4,1.3)-P; float e=L.x; L=normalize(L); float a=exp(-e*e/3.2)+.22*exp(-e*e/26.); s+=a*max(0.,(dot(N,L)+wrap)/(1.+wrap)); } return vec3(1.,.62,.28)*s*uLampI*1.3; }
float lampSpec(vec3 P, vec3 N, vec3 V, float g){ float s=0.; for(int i=0;i<3;i++){ vec3 L=vec3(uLamps[i],3.4,1.3)-P; float e=L.x; vec3 H=normalize(normalize(L)+V); s+=(exp(-e*e/7.)+.12)*pow(max(dot(N,H),0.),g); } return s*uLampI; }
vec3 nightEnv(vec3 R){ float h=exp(-R.y*R.y*26.); vec3 c=mix(vec3(.008,.03,.036),vec3(.05,.17,.19),smoothstep(-.15,.75,R.y)); c+=h*mix(vec3(.10,.30,.33),vec3(.62,.33,.12),smoothstep(.1,.95,-R.x*.75+R.z*.45)); return c; }
`;
/* The bike's paint. Everything on the bike uses this so one light falls across all of it.
   color  : hex. gloss 0..1. metal 0..1 (tints the reflection). rim 0..2 (edge light). glow 0..1 (gives off its own colour)
   side   : 0 = on both bikes, -1 = old bike only, 1 = final bike only. The change is a wipe along X at uCut:
            old shows where x < uCut, new shows where x > uCut.
   vertexColors: true reads a 'color' attribute (0..1 rgb) and multiplies it in, so one mesh can carry several colours. */
export function paint(color, { gloss = .6, metal = 0, rim = 1, glow = 0, side = 0, vertexColors = false, opacity = 1, doubleSide = false } = {}) {
  return new T.ShaderMaterial({
    uniforms: { ...U, uC: { value: new T.Color(color) }, uG: { value: gloss }, uM: { value: metal }, uR: { value: rim }, uE: { value: glow }, uS: { value: side }, uA: { value: opacity } },
    vertexColors, transparent: opacity < 1, depthWrite: opacity >= 1, side: doubleSide ? T.DoubleSide : T.FrontSide,
    vertexShader: `varying vec3 vP,vN; ${vertexColors ? 'varying vec3 vCol;' : ''}
      void main(){ vec4 p=vec4(position,1.); vec3 n=normal;
      #ifdef USE_INSTANCING
      p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
      #endif
      vec4 w=modelMatrix*p; vP=w.xyz; vN=mat3(modelMatrix)*n; ${vertexColors ? 'vCol=color;' : ''} gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vP,vN; ${vertexColors ? 'varying vec3 vCol;' : ''} ${GL}
      uniform vec3 uC; uniform float uG,uM,uR,uE,uS,uA;
      void main(){
        if(uS<-.5 && vP.x>uCut) discard; if(uS>.5 && vP.x<uCut) discard;
        vec3 N=normalize(vN), V=normalize(cameraPosition-vP); if(!gl_FrontFacing) N=-N; float nv=clamp(dot(N,V),0.,1.);
        vec3 alb=uC${vertexColors ? '*vCol' : ''};
        vec3 amb=mix(vec3(.10,.16,.17),vec3(.30,.44,.46),N.y*.5+.5);
        vec3 c=alb*(amb+lampLight(vP,N,.16)+uFlash*vec3(1.,.72,.4)*(.35+.65*max(0.,-N.x*.3+.6)));
        float F=.05+.95*pow(1.-nv,5.); vec3 env=nightEnv(reflect(-V,N));
        c+=env*mix(vec3(1.),alb*2.2,uM)*mix(F*uG*1.5,.9,uM);
        c+=vec3(1.,.8,.52)*lampSpec(vP,N,V,mix(9.,90.,uG))*(.12+.95*uG)*mix(1.,.7,uM);
        float e=1.-nv; c+=vec3(.22,.68,.74)*pow(e,2.6)*uR*(.45+.55*clamp(N.y+.35,0.,1.));
        c=mix(c,uC${vertexColors ? '*vCol' : ''},uE*.92);
        vec3 ln=mix(vec3(1.,.62,.24),vec3(.39,.9,.97),(uS>.5?1.:uS<-.5?0.:step(uCut,vP.x))*.75)*(max(1.-smoothstep(.9,3.2,nv/max(fwidth(nv),1e-4)),smoothstep(.4,.95,e)*.7)*(1.05+.7*exp(-pow((vP.x-uCut)/.30,2.)))+.03);
        c=mix(c,ln+uC*uE*.9,uLine);
        c+=vec3(1.,.74,.42)*uHot*exp(-pow((vP.x-uCut)/.045,2.))*1.6;
        c/=pow(vec3(1.)+c*c*c,vec3(.3333)); // film shoulder: bright paint keeps its shape instead of clipping flat
        gl_FragColor=vec4(c,uA);
      }`
  });
}
export { GL as LIGHT_GLSL };

/* ---------- camera ----------
   az 0 = side on, 90 = dead ahead of the bike looking back. The bike fills the frame the same way on any screen. */
const KEYS = [ // t, azimuth, height of the eye, aim x, aim y, width of the bike the frame must hold (m), height it must hold (m)
  [0, 3, .98, .0, .74, 1.86, 1.5], [2600, 3, .98, .0, .74, 1.86, 1.5], [5200, 6, .95, .0, .74, 1.86, 1.5],
  [7600, 54, .60, .06, .62, 1.30, 1.16], [8300, 57, .58, .06, .62, 1.28, 1.15], [10000, 88.5, .48, .2, .56, .62, 1.0], [13000, 89.5, .45, .2, .56, .60, .98]
];
const herm = (t, k) => { let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++; const [a, b] = [KEYS[i], KEYS[i + 1]], u = clamp((t - a[0]) / (b[0] - a[0])), s = u * u * (3 - 2 * u); return mix(a[k], b[k], s); };
export const view = t => ({ az: herm(t, 1), y: herm(t, 2), ax: herm(t, 3), ay: herm(t, 4), w: herm(t, 5), h: herm(t, 6) });
/* frame = { cx, cy, w, h } in 0..1 of the screen: the box the bike has to sit in */
export function aim(cam, v, aspect, frame = { cx: .5, cy: .62, w: .94, h: .5 }) {
  const D = 6.4, need = Math.max(v.h / frame.h, v.w / frame.w / aspect), a = v.az * Math.PI / 180; // need = metres of height seen at the bike
  cam.fov = 2 * Math.atan(need / 2 / D) * 180 / Math.PI; cam.aspect = aspect; cam.near = .3; cam.far = 4000;
  cam.position.set(v.ax + Math.sin(a) * D, v.y, Math.cos(a) * D); cam.up.set(0, 1, 0); cam.lookAt(v.ax, v.y, 0); // level, so uprights stay upright; the shift does the framing
  const sh = (v.ay - v.y) / need; cam.setViewOffset(1000 * aspect, 1000, (.5 - frame.cx) * 1000 * aspect, (frame.cy - .5) * -1000 - sh * 1000, 1000 * aspect, 1000);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return need;
}
export { T };
