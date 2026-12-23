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

/* ---------- light ---------- */
export const COL = { ink: '#02080b', night: '#06161b', teal: '#0f3a42', sea: '#0a2a31', sodium: '#ff9a3c', lamp: '#ffd9a0', cyan: '#63e6f7', red: '#e5142c', white: '#fbf7f4' };
export const LAMP_GAP = 13, LAMP_Y = 3.3, LAMP_Z = -3.4; // street lamps: one every 13 m on the ocean side, 3.3 m tall
export const U = { // shared by every painted surface
  uLamps: { value: [0, 0, 0] },   // x of the three nearest lamps, metres
  uLampI: { value: 1 },           // street lamps 0 (blackout) to 1
  uLine: { value: 0 },            // 0 = painted, 1 = only the glowing outline
  uCut: { value: 9 },             // plane x = uCut: the old bike shows behind it (x < uCut), the new bike ahead of it (x > uCut)
  uHot: { value: 0 },             // band of light along the cut
  uHotC: { value: new T.Color(1, .74, .42) }, // its colour
  uFlash: { value: 0 },           // warm burst
  uDim: { value: 0 },             // 0 = the night as normal, 1 = blackout: only the moon and far lights are left
  uGrime: { value: 0 },           // road dust on the bike, 0 clean to 1 filthy
  uKey: { value: 0 },             // steady work light on the bike for the still scenes, 0 to 1
  uTime: { value: 0 }              // seconds
};
export const LAMP0 = 5.53; // where the first lamp stands
export const lampX = d => { const f = mod(LAMP0 - d, LAMP_GAP); return [f - LAMP_GAP, f, f + LAMP_GAP].sort((a, b) => Math.abs(a) - Math.abs(b)); };
const GL = `
uniform float uLamps[3], uLampI, uLine, uCut, uHot, uFlash, uDim, uGrime, uKey, uTime; uniform vec3 uHotC;
vec3 lampLight(vec3 P, vec3 N, float wrap){ float s=0.; for(int i=0;i<3;i++){ vec3 L=vec3(uLamps[i],3.4,1.3)-P; float e=L.x; L=normalize(L); float a=exp(-e*e/3.2)+.22*exp(-e*e/26.); s+=a*max(0.,(dot(N,L)+wrap)/(1.+wrap)); } return vec3(1.,.62,.28)*s*uLampI*1.3; }
float lampSpec(vec3 P, vec3 N, vec3 V, float g){ float s=0.; for(int i=0;i<3;i++){ vec3 L=vec3(uLamps[i],3.4,1.3)-P; float e=L.x; vec3 H=normalize(normalize(L)+V); s+=(exp(-e*e/7.)+.12)*pow(max(dot(N,H),0.),g); } return s*uLampI; }
vec3 nightEnv(vec3 R){ float h=exp(-R.y*R.y*26.); vec3 c=mix(vec3(.008,.03,.036),vec3(.05,.17,.19),smoothstep(-.15,.75,R.y)); c+=h*mix(vec3(.10,.30,.33),vec3(.62,.33,.12),smoothstep(.1,.95,-R.x*.75+R.z*.45)); return c; }
`;
/* What one item of the bike (a part that can move, glow, appear or be swapped on its own) shares across all its paints. Change the values at any time.
   uS  : -1 = shows only behind the cut (x < uCut), 1 = only ahead of it (x > uCut), 0 = always
   uHi : rgb = tier colour, w = how strongly the item glows in it (0 to 1). White at w near 1 is the flash as a part lands
   uG8 : how much of the road dust (uGrime) settles on this item, 0 to 1 */
export const itemUniforms = () => ({ uS: { value: 0 }, uHi: { value: new T.Vector4(1, 1, 1, 0) }, uG8: { value: 1 } });
/* The bike's paint. Everything on the bike uses this so one light falls across all of it.
   color  : hex. gloss 0..1. metal 0..1 (tints the reflection). rim 0..2 (edge light). glow 0..1 (gives off its own colour)
   vertexColors: true reads a 'color' attribute (0..1 rgb) and multiplies it in, so one mesh can carry several colours.
   item : itemUniforms() shared by every paint of one item */
export function paint(color, { gloss = .6, metal = 0, rim = 1, glow = 0, vertexColors = false, opacity = 1, doubleSide = false } = {}, item = itemUniforms()) {
  return new T.ShaderMaterial({
    uniforms: { ...U, ...item, uC: { value: new T.Color(color) }, uG: { value: gloss }, uM: { value: metal }, uR: { value: rim }, uE: { value: glow }, uA: { value: opacity } },
    vertexColors, transparent: opacity < 1, depthWrite: opacity >= 1, side: doubleSide ? T.DoubleSide : T.FrontSide,
    vertexShader: `varying vec3 vP,vN,vL; ${vertexColors ? 'varying vec3 vCol;' : ''}
      void main(){ vec4 p=vec4(position,1.); vec3 n=normal; vL=position;
      #ifdef USE_INSTANCING
      p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
      #endif
      vec4 w=modelMatrix*p; vP=w.xyz; vN=mat3(modelMatrix)*n; ${vertexColors ? 'vCol=color;' : ''} gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vP,vN,vL; ${vertexColors ? 'varying vec3 vCol;' : ''} ${GL}
      uniform vec3 uC; uniform vec4 uHi; uniform float uG,uM,uR,uE,uS,uA,uG8;
      float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1.,0.,0.)),f.x),mix(h3(i+vec3(0.,1.,0.)),h3(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(h3(i+vec3(0.,0.,1.)),h3(i+vec3(1.,0.,1.)),f.x),mix(h3(i+vec3(0.,1.,1.)),h3(i+vec3(1.,1.,1.)),f.x),f.y),f.z); }
      void main(){
        if(uS<-.5 && vP.x>uCut) discard; if(uS>.5 && vP.x<uCut) discard;
        vec3 N=normalize(vN), V=normalize(cameraPosition-vP); if(!gl_FrontFacing) N=-N; float nv=clamp(dot(N,V),0.,1.), gloss=uG;
        vec3 alb=uC${vertexColors ? '*vCol' : ''};
        if(uGrime*uG8>.004){ float q=n3(vL*38.)*.6+n3(vL*130.)*.4, low=smoothstep(1.05,.15,vP.y), k=uGrime*uG8*clamp(smoothstep(.12,.95,q)*.62+.16+.34*low+.16*N.y,0.,1.)*.74; alb=mix(alb,vec3(.40,.33,.25)*(.72+.5*q),k); gloss*=1.-.8*k; }
        vec3 amb=mix(vec3(.10,.16,.17),vec3(.30,.44,.46),N.y*.5+.5);
        vec3 c=alb*(amb+lampLight(vP,N,.16)+uFlash*vec3(1.,.72,.4)*(.35+.65*max(0.,-N.x*.3+.6)));
        float F=.05+.95*pow(1.-nv,5.); vec3 env=nightEnv(reflect(-V,N));
        c+=env*mix(vec3(1.),alb*2.2,uM)*mix(F*gloss*1.5,.9,uM);
        c+=vec3(1.,.8,.52)*lampSpec(vP,N,V,mix(9.,90.,gloss))*(.12+.95*gloss)*mix(1.,.7,uM);
        if(uKey>.004){ vec3 L=normalize(V+vec3(-.25,.85,0.)), H=normalize(L+V); c+=uKey*(alb*vec3(1.,.95,.88)*(.10+.78*max(0.,dot(N,L)))+vec3(1.,.96,.9)*pow(max(0.,dot(N,H)),mix(8.,70.,gloss))*(.06+.5*gloss)); }
        float e=1.-nv; c+=vec3(.22,.68,.74)*pow(e,2.6)*uR*(.45+.55*clamp(N.y+.35,0.,1.));
        c=mix(c,uC${vertexColors ? '*vCol' : ''},uE*.92);
        vec3 ln=mix(vec3(1.,.62,.24),vec3(.39,.9,.97),(uS>.5?1.:uS<-.5?0.:step(uCut,vP.x))*.75)*(max(1.-smoothstep(.9,3.2,nv/max(fwidth(nv),1e-4)),smoothstep(.4,.95,e)*.7)*(1.05+.7*exp(-pow((vP.x-uCut)/.30,2.)))+.03);
        c=mix(c,ln+uC*uE*.9,uLine);
        c+=uHotC*uHot*exp(-pow((vP.x-uCut)/.045,2.))*1.6;
        c=mix(c,c*.42+uHi.rgb*(.34+.95*pow(e,1.6)+.30*max(0.,N.y)),uHi.w);
        c/=pow(vec3(1.)+c*c*c,vec3(.3333)); // film shoulder: bright paint keeps its shape instead of clipping flat
        gl_FragColor=vec4(c,uA);
      }`
  });
}
export { GL as LIGHT_GLSL };

/* ---------- camera ----------
   v = { az, eye, ux, uy, s, cx, cy }: the drawing's point (ux, uy) on the bike's centre plane lands on screen pixel (cx, cy), at s pixels to the drawing unit.
   az 0 = side on from the drive side, 90 = dead ahead of the bike looking back, negative = from behind. The camera turns about that point, 6.4 m off, eye metres above the road.
   It is always level, so uprights stay upright. At az 0 the drawing maps straight to the screen: x = cx + (X - ux) * s, y = cy + (Y - uy) * s. */
export const CAM_D = 6.4, RAD = Math.PI / 180;
export function look(cam, v, W, H) {
  const m = v.s / S, tx = px(v.ux), ty = py(v.uy), a = v.az * RAD, eye = v.eye ?? .95;
  cam.fov = 2 * Math.atan(H / m / 2 / CAM_D) / RAD; cam.aspect = W / H; cam.near = .3; cam.far = 4000;
  cam.position.set(tx + Math.sin(a) * CAM_D, eye, Math.cos(a) * CAM_D); cam.up.set(0, 1, 0); cam.lookAt(tx, eye, 0);
  cam.setViewOffset(W, H, W / 2 - v.cx, H / 2 - (ty - eye) * m - v.cy, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}
export { T };
