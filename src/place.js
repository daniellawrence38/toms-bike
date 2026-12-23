/* City Beach, Perth, at night: sky, sea, surf, sand, lamps, the groyne and its lookout tower, Fremantle's cranes on the horizon.
   Everything is painted by code. update() only moves uniforms: nothing is drawn, allocated or uploaded while the film runs.
   The world is rigid. Near things slide past with the distance ridden; far things stand still about the bike. Nothing is ever placed by where the camera is. */
import { T, U, LAMP_GAP, LAMP_Y, LAMP_Z, LAMP0, RAD, S, px, rng, mix, clamp, mod } from './core.js';
import { shots } from './moves.js';

const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const MOON = [-1.6, 5.4], KEYDIR = new T.Vector3(.34, .42, .84).normalize(), MOONDIR = new T.Vector3(.05, .5, -.86).normalize();
/* The near world repeats every LOOP metres and every SPAN seconds, so distance and time can run on for ever without losing precision and without a jump.
   Every pattern below is rounded to fit a whole number of times: pm() textures per metre, wm() waves per metre, ps() textures per second, ws() waves per second */
const LOOP = 1300, SPAN = 275.2, TAU = Math.PI * 2, pm = f => (Math.round(f * LOOP) / LOOP).toFixed(8), wm = f => (Math.round(f * LOOP / TAU) * TAU / LOOP).toFixed(8), ps = f => (Math.round(f * SPAN) / SPAN).toFixed(8), ws = f => (Math.round(f * SPAN / TAU) * TAU / SPAN).toFixed(8);

/* ---------- uniforms shared by everything here ---------- */
const G = { ...U, uNz: { value: null }, uD: { value: 0 }, uT: { value: 0 }, uSea: { value: -.7 }, uL0: { value: 0 }, uCran: { value: new T.Vector4() }, uRise: { value: new T.Vector2(1, 1) } };

/* ---------- brushes ---------- */
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rgb = h => { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); }, rgba = (h, a) => `rgba(${rgb(h).join()},${a})`;
const makeBrushes = () => { const puffs = {}; const puff = col => { let c = puffs[col]; if (!c) { c = puffs[col] = cv(64, 64); const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); for (let i = 0; i <= 10; i++) { const u = i / 10; g.addColorStop(u, rgba(col, (.5 + .5 * Math.cos(Math.PI * u)) ** 1.5)); } x.fillStyle = g; x.fillRect(0, 0, 64, 64); } return c; };
  return (x, X, Y, rx, ry, col, a) => { const k = x.globalAlpha; x.globalAlpha = k * a; x.drawImage(puff(col), X - rx, Y - ry, rx * 2, ry * 2); x.globalAlpha = k; }; };
const tex = (c, wrap) => { const t = new T.CanvasTexture(c); t.premultiplyAlpha = true; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; if (wrap) t.wrapS = t.wrapT = T.RepeatWrapping; return t; };

/* r = soft cloud, g = foam lace, b = sideways brush marks, a = fine grain. Tiles both ways */
function noise() {
  const n = 256, D = new Uint8Array(n * n * 4), r = rng(7), lat = (a, b) => { const f = new Float32Array(a * b); for (let i = 0; i < f.length; i++) f[i] = r(); return { a, b, f }; };
  const val = (L, x, y) => { x *= L.a / n; y *= L.b / n; const i = x | 0, j = y | 0, u = x - i, v = y - j, s = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v), i1 = (i + 1) % L.a, j1 = (j + 1) % L.b * L.a, j0 = j * L.a, f = L.f; return (f[j0 + i] * (1 - s) + f[j0 + i1] * s) * (1 - q) + (f[j1 + i] * (1 - s) + f[j1 + i1] * s) * q; };
  const A = [lat(5, 5), lat(11, 11), lat(23, 23), lat(47, 47)], B = [lat(6, 40), lat(13, 90), lat(24, 128)], c = 15, W = lat(c, c), W2 = lat(c, c), m = n / c;
  for (let y = 0, o = 0; y < n; y++) for (let x = 0; x < n; x++, o += 4) {
    const f = val(A[0], x, y) * .46 + val(A[1], x, y) * .28 + val(A[2], x, y) * .16 + val(A[3], x, y) * .1;
    const X = x / m + (f - .5) * 1.6, Y = y / m + (val(A[1], y, x) - .5) * 1.1, I = Math.floor(X), J = Math.floor(Y); let d1 = 9, d2 = 9;
    for (let j = -1; j < 2; j++) { const row = ((J + j + c * 2) % c) * c; for (let i = -1; i < 2; i++) { const k = row + (I + i + c * 2) % c, dx = I + i + W.f[k] - X, dy = J + j + W2.f[k] - Y, e = dx * dx + dy * dy; if (e < d1) { d2 = d1; d1 = e; } else if (e < d2) d2 = e; } }
    const l = Math.sqrt(d2) - Math.sqrt(d1);
    D[o] = clamp((f - .5) * 1.7 + .5) * 255; D[o + 1] = clamp(1 - l / .42) ** 1.5 * 255; D[o + 2] = (val(B[0], x, y) * .4 + val(B[1], x, y) * .35 + val(B[2], x, y) * .25) * 255; D[o + 3] = r() * 255;
  }
  const t = new T.DataTexture(D, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/* long low cloud streaks. red = body, green = moonlit edge, blue = edge lit from under by the city. 192 degrees round by 20 up, starting in the north */
const SKY0 = -66, SKYW = 192, SKYH = 20;
function clouds(dab) {
  const W = 3072, H = 512, c = cv(W, H), x = c.getContext('2d'), R = rng(31); x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.scale(W / SKYW, H / SKYH); x.globalCompositeOperation = 'screen';
  const N = 30; for (let i = 0; i < N; i++) {
    const cx = (i + R()) / N * SKYW, e = mix(1.2, 18.5, ((i * .618) % 1) ** .85), L = mix(5, 15, R()) * mix(.7, 1.15, e / 18), th = mix(.28, .85, e / 18) * (.7 + R() * .6), n = 34, ph = R() * 6;
    for (let j = 0; j < n; j++) {
      const v = R() * 2 - 1, u = 1 - v * v, X = cx + v * L, base = SKYH - e + Math.sin(v * 5 + ph) * th * .3, rx = mix(.9, 3.6, R()) * (.5 + u * .6), up = R();
      dab(x, X, base - th * up * u * 1.3, rx, th * mix(.3, .75, R()) * (.4 + .6 * u), '#ff0000', .30);
      if (j % 2) dab(x, X + .4, base + th * .30, rx * .9, th * .17, '#0000ff', .42 * u); else dab(x, X, base - th * (.5 + up * u * 1.25), rx * .8, th * .16, '#00ff00', .40 * u);
    }
  }
  /* two banks of heaped cloud, lit from the moon's side: one out over Gage Roads for the quarter view, a lower one up the coast for the view from behind. b = bearing, side = which way the moon lies */
  x.globalCompositeOperation = 'source-over'; const balls = {}, firm = (X, Y, rx, ry, col, a) => { let c = balls[col]; if (!c) { c = balls[col] = cv(64, 64); const g2 = c.getContext('2d'), g = g2.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, rgba(col, 1)); g.addColorStop(.62, rgba(col, 1)); g.addColorStop(.80, rgba(col, .55)); g.addColorStop(1, rgba(col, 0)); g2.fillStyle = g; g2.fillRect(0, 0, 64, 64); } x.globalAlpha = a; x.drawImage(c, X - rx, Y - ry, rx * 2, ry * 2); x.globalAlpha = 1; };
  const bank = (b, half, towers, side, n, seed) => { const Q = rng(seed), prof = v => Math.max(...towers.map(([o, w, h]) => h * Math.exp(-(((v - o) / w) ** 2)))), L = [];
    for (let i = 0; i < n; i++) { const v = (i + Q()) / n * 2 * half - half, h = prof(v), y = h * (i % 3 ? Q() ** .8 : 1); if (h < .45) continue; L.push([b - SKY0 + v, y, mix(.38, 1.05, Q()) * Math.min(1, .35 + h / 4), h]); } L.sort((p, q) => q[1] - p[1]);
    x.save(); x.beginPath(); x.rect(0, 0, SKYW, SKYH - 1.62); x.clip(); // a flat foot, as real ones have
    for (const [X, y, r, h] of L) { const u = Math.round(clamp(y / h) * 9) / 9, Y = SKYH - 1.0 - y; firm(X + side * r * .17, Y - r * .17, r * 1.08, r * .98, `#7a${Math.round(mix(40, 255, u ** 1.4)).toString(16).padStart(2, '0')}00`, 1); firm(X - side * r * .06, Y + r * .10, r * 1.06, r * .98, `#8a${Math.round(mix(0, 70, u)).toString(16).padStart(2, '0')}00`, .92); dab(x, X - side * r * .3, Y + r * .4, r * 1.1, r * .9, '#aa0800', .55); } // a lit edge, the body over it, shade underneath
    x.restore(); for (let i = 0; i < 18; i++) { const v = (Q() * 2 - 1) * half * .92; if (prof(v) > .8) dab(x, b - SKY0 + v, SKYH - 1.56 - Q() * .12, 1.6 + Q() * 2.6, .16 + Q() * .14, '#8a0600', .75); }
    x.globalCompositeOperation = 'screen'; for (let i = 0; i < 9; i++) dab(x, b - SKY0 + (Q() * 2 - 1) * half * .8, SKYH - 1.1 - Q() * .7, 3 + Q() * 3, .30, '#0000ff', .30); x.globalCompositeOperation = 'source-over'; };
  bank(57, 16, [[-10.5, 3.2, 3.4], [-3.5, 3.0, 7.6], [2.0, 2.6, 5.0], [8, 4.6, 6.0], [14, 2.6, 2.6]], -1, 170, 8); bank(-45, 13, [[6, 3.0, 2.2], [-1, 2.8, 4.4], [-7, 3.4, 3.0]], 1, 110, 15);
  const t = tex(c); t.premultiplyAlpha = false; t.wrapS = T.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = T.LinearFilter; return t;
}

/* ---------- shader words used everywhere ---------- */
const GL = `
uniform float uD,uT,uSea,uL0,uLampI,uDim,uFlash; uniform sampler2D uNz;
const vec3 WARM=vec3(1.,.60,.26);
float hs(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float bearing(vec2 q){ q=normalize(q); return .785398+2.*atan((q.y-q.x)*.707107/(1.0001-(q.x+q.y)*.707107)); } // 0 = west, 90 degrees = south. No join anywhere the camera looks
float grit(){ return (hs(gl_FragCoord.xy+floor(uT*12.)*7.)-.5)*.018; }
float lampE(float x){ return mod(x+uD-${LAMP0.toFixed(2)}+${(LAMP_GAP / 2).toFixed(2)},${LAMP_GAP.toFixed(2)})-${(LAMP_GAP / 2).toFixed(2)}; }
float lampPool(vec3 P){ float e=lampE(P.x), z=P.z+3.0; return exp(-e*e/4.6)*exp(-z*z/3.4)+.26*exp(-e*e/24.)*exp(-z*z/42.); }
/* the shoreline: level with the bike the water is 15 m off; it curves in towards the road as it runs south to the groyne. A fixed shape about the bike. q = distance west before the curve */
float coastZ(float x,float q){ float k=smoothstep(12.,150.,-x), a=max(q,-20.)+4.9, b=min(q+20.,0.); return q>-4.9?q:-4.9+a*mix(1.,.34,k)+b*mix(1.,.52,k); }
vec3 skyLow(float b){ return mix(vec3(.075,.205,.215),vec3(.20,.225,.185),smoothstep(.9,1.75,b)); } // haze on the horizon, b = bearing from west to south, radians
`;
const GLV = GL.replace(/float grit[^\n]*\n/, ''); // the same words for the vertex half, less the one that needs a pixel
const mat = (o, vs, fs, extra) => new T.ShaderMaterial({ uniforms: { ...G, ...o }, vertexShader: GLV + vs, fragmentShader: GL + fs, ...extra });

/* ---------- sky ---------- */
function sky(dab) {
  const g = new T.SphereGeometry(3400, 40, 20), m = mat({ uC: { value: clouds(dab) } }, 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', `
    uniform sampler2D uC; varying vec3 vD;
    void main(){
      vec3 d=normalize(vD); float el=degrees(asin(d.y)), b=bearing(d.xz), az=degrees(b), heap=smoothstep(30.,41.,az)+smoothstep(-26.,-32.,az);
      vec4 q=texture2D(uC,vec2(texture2D(uNz,vec2(az,el)*.13).r-.5,texture2D(uNz,vec2(az,el)*.13+.4).r-.5)*vec2(.0026,.020)*heap+vec2((az+${(-SKY0).toFixed(1)})/${SKYW.toFixed(1)}+.004*sin(uT*${ws(.03)}),clamp(el/${SKYH.toFixed(1)},0.,1.))); float hi=smoothstep(20.,17.,el); q*=hi;
      vec4 n=texture2D(uNz,vec2(az*.021,el*.11)); q.rgb*=.72+.56*n.b;
      vec3 c=mix(vec3(.052,.178,.198),vec3(.030,.112,.134),smoothstep(1.,7.,el)); c=mix(c,vec3(.014,.052,.068),smoothstep(6.,17.,el));
      c=mix(c,skyLow(b),exp(-max(el,0.)/1.5)*.85);
      float so=smoothstep(1.05,2.1,b), city=exp(-max(el,0.)/mix(1.3,2.9,so))*smoothstep(.95,1.9,b); c+=vec3(.42,.20,.06)*city*mix(1.,.45,uDim); // the city's glow, south and east
      vec2 mo=vec2((az-(${MOON[0].toFixed(2)}))*cos(radians(el)),el-${MOON[1].toFixed(2)}); float r=length(mo);
      c+=vec3(.10,.235,.235)*exp(-r*r/14.)*.75+vec3(.07,.155,.16)*exp(-r/7.)*.62;
      float nm=exp(-r*r/70.);
      c=mix(c,vec3(.010,.040,.052),q.r*(.80-.25*nm)); c+=vec3(.13,.27,.27)*q.g*(.32+1.9*nm+.42*heap); c+=mix(vec3(.05,.12,.12)*(1.+nm),vec3(.62,.33,.13),smoothstep(.9,1.7,b)*exp(-el/11.))*q.b*(.55+.3*nm);
      float disc=smoothstep(1.0,.90,r); vec3 mc=mix(vec3(.80,.90,.86),vec3(.98,.985,.91),smoothstep(-1.,1.,mo.y+mo.x*.5))*mix(vec3(1.),vec3(.80,.86,.86),smoothstep(.40,.78,texture2D(uNz,mo*.13+.3).r)); c=mix(c,mc,disc*(1.-.82*smoothstep(.12,.75,q.r)));
      c+=grit()*1.2+(n.a-.5)*.006; gl_FragColor=vec4(c*mix(1.,.55,uDim*(1.-nm)),1.);
    }`, { side: T.BackSide, depthWrite: false });
  const o = new T.Mesh(g, m); o.renderOrder = 40; o.frustumCulled = false; return o;
}

/* ---------- open sea ---------- */
function sea() {
  const g = new T.PlaneGeometry(7000, 3600, 14, 14).rotateX(-Math.PI / 2).translate(0, 0, -1808), H = '1.7', o = new T.Mesh(g, mat({}, 'varying vec3 vP; void main(){ vP=position+vec3(0.,uSea,0.); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }', `
    varying vec3 vP;
    /* one sheet of short level strokes lying on the water, laid out about the bike: rows lie along the shore, each stroke points away from the bike, and the strokes of a row slide south together
       by exactly the ground covered. c = how many fit in one LOOP */
    vec2 stroke(float u,float f,float i,float c,float N){ u+=hs(vec2(i,N))*40.; float j=mod(floor(u),c), a=hs(vec2(j,i+N)), k=hs(vec2(i,j+N*2.)), x=abs(fract(u)-.5-(a-.5)*.4), s=smoothstep(.16+.34*k,.02,x)*smoothstep(0.,.35,f)*smoothstep(1.,.55,f);
      return vec2(s*(.5+.5*sin(uT*floor((.7+a*2.1)*(N>70.?1.:1.3)*${(SPAN / TAU).toFixed(4)}+.5)*${(TAU / SPAN).toFixed(8)}+k*40.)),a); }
    float cellW(float wr){ return .005+.62*wr; }
    vec2 west(vec2 q,float N){ float r=sqrt(${H}/q.y)*N, i=floor(r), wr=(i+.5)*(i+.5)/(N*N), z=${H}/wr, c=max(1.,floor(${LOOP}./(cellW(wr)*z)+.5)); return stroke((q.x*z/q.y+uD)*c/${LOOP}.,fract(r),i,c,N); }
    vec2 south(float b,float D,float N){ float r=sqrt(${H}/D)*N, i=floor(r), wr=(i+.5)*(i+.5)/(N*N), z=${H}/wr, cw=cellW(wr), c=max(1.,floor(${LOOP}.*.21/(cw*z)+.5)); return stroke(-b/cw+uD*c/${LOOP}.,fract(r),i,c,N); } // towards the south the shore runs away from us, so the strokes ring the bike and creep sideways at the speed the water there really has
    float swell(vec2 q,float r,float i,float v){ float z=${H}*81./max(i*i,.5), c=max(1.,floor(${LOOP}.*1.7/z+.5)); return texture2D(uNz,vec2((q.x*z/q.y+uD)*c/${LOOP}.,v)).b; }
    void main(){
      vec2 q=vP.xz-cameraPosition.xz, o=vec2(vP.x,-vP.z); float h=max(.2,cameraPosition.y-uSea), w=h/length(q), b=bearing(q), D=length(o), bo=bearing(vP.xz), W=${H}/D; // q, w, b: from the eye, for haze and shine. o, W, bo: from the bike, for where things are
      vec3 far=skyLow(b)*.62, c=mix(far,vec3(.030,.105,.122),smoothstep(0.,.012,w)); c=mix(c,vec3(.016,.066,.082),smoothstep(.01,.06,w));
      float so=smoothstep(1.08,1.31,bo), v=sqrt(W)*3.1-uT*${ps(.012)}, rr=sqrt(${H}/o.y)*9., tri=abs(mod(rr,2.)-1.), v2=sqrt(${H}/o.y)*3.1-uT*${ps(.012)}; // slow swell in broad bands
      float sw=mix(mix(swell(o,rr,floor(rr*.5)*2.+1.,v2),swell(o,rr,floor(rr*.5+.5)*2.,v2),tri),texture2D(uNz,vec2(bo*1.7,v)).b,so); c*=.72+.62*smoothstep(.35,.7,sw);
      float px=smoothstep(.0008,.006,w); vec2 a=vec2(0.,1.), e=a; if(so<1.){ a=west(o,88.); e=west(o,57.); a.x*=1.-so; e.x*=1.-so; } if(so>0.){ vec2 a2=south(bo,D,88.), e2=south(bo,D,57.); a2.x*=so; e2.x*=so; if(a2.x>a.x) a=a2; if(e2.x>e.x) e=e2; }
      c=mix(c,vec3(.010,.045,.058),a.x*step(.42,a.y)*.62*px); c+=vec3(.05,.125,.125)*(a.x*step(a.y,.30)+e.x*step(e.y,.34))*px;
      float mb=b-(${(MOON[0] * RAD).toFixed(4)}), pw=.016+w*1.15, gl=exp(-mb*mb/(pw*pw)), wide=exp(-mb*mb/(pw*pw*9.)); // the moon's path
      c+=vec3(.10,.20,.19)*wide*.55; c+=vec3(.74,.90,.82)*(gl*(.16+a.x*step(.28,a.y)*1.0+e.x*.8*step(.4,e.y))+wide*(e.x*step(.72,e.y)+a.x*step(.8,a.y))*.55)*mix(.5,1.,px)*mix(1.,.30,smoothstep(.022,.05,w));
      float ci=smoothstep(1.2,1.62,b), col=b*260., cc=hs(vec2(floor(col),3.)); // lights of the south coast, drawn down the water
      c+=mix(vec3(1.,.66,.32),vec3(.82,.95,.90),step(.62,cc))*ci*step(.45,cc)*smoothstep(.5,.15,abs(fract(col)-.5))*exp(-w/(.0022+.006*cc))*(.25+.6*a.x+.5*e.x)*.62;
      c*=mix(1.,mix(.30,.20,max(wide*.6,smoothstep(.12,.5,c.g))),uDim); c+=grit(); gl_FragColor=vec4(c,1.);
    }`)); o.renderOrder = 20; o.frustumCulled = false; return o;
}

/* ---------- the shore, from the kerb out under the water. q = how far west each point was before the shoreline curves ---------- */
const SHORE = -20;
const nodes = (a, b, n, k) => Array.from({ length: n + 1 }, (_, i) => { const u = mix(-1, 1, i / n), s = Math.sinh(k * u) / Math.sinh(k); return s < 0 ? -s * a : s * b; }); // close together near the bike, far apart in the distance
const DUNE = `
  float duneY(float x,float q){ float k=smoothstep(-3.72,-4.1,q)*smoothstep(-5.6,-4.4,q); return k*(.035+.03*sin(x*${wm(.9)})+.02*sin(x*${wm(1.45)}+1.)); }`;
const SH = `attribute vec3 aQ; varying vec3 vP; varying float vQ;` + DUNE;
function shore() {
  const rows = [[-2.2, 0], [-2.2, .07], [-2.36, .07], [-3.74, .06], [-3.76, .0], [-4.1, .0], [-4.5, -.03], [-4.9, -.12], [-5.8, -.27], [-8, -.42], [-11, -.53], [-15, -.62], [-20, -.72], [-26, -1.1], [-34, -1.8]], X = [...nodes(-900, 900, 150, 5.4)].filter(x => x < 460), p = [], q = [], ix = [];
  for (const x of X) for (const [z, y] of rows) { p.push(x, y, z); q.push(z, 0, 0); } const n = rows.length; for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('aQ', new T.Float32BufferAttribute(q, 3)); g.setIndex(ix);
  const m = mat({}, SH + `void main(){ vec3 P=position; vQ=aQ.x; P.y+=duneY(P.x+uD,vQ); P.z=coastZ(P.x,vQ); vP=P; gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`, `
    varying vec3 vP; varying float vQ;
    void main(){
      float X=vP.x+uD, q=vQ, far=length(vP-cameraPosition), pool=lampPool(vP)*uLampI, b=bearing(vP.xz-cameraPosition.xz); vec2 p=vec2(X,q);
      vec4 n1=texture2D(uNz,p*vec2(${pm(.13)},.31)), n2=texture2D(uNz,p*vec2(${pm(.021)},.09)+.3), n3=texture2D(uNz,p*vec2(${pm(.9)},1.7)); vec3 c;
      vec3 cool=vec3(.125,.180,.182), warm=vec3(1.,.655,.34)*(pool*.92+uFlash*exp(-vP.x*vP.x/50.)*.55);
      if(q>-3.75){ // footpath
        float j=smoothstep(.03,.0,abs(fract(X*${pm(1 / 1.6)})-.5)*1.6)*smoothstep(60.,20.,far); vec3 al=vec3(.40,.45,.44)*(.78+.30*n1.b); if(q<-2.37) al*=.90+.2*(n3.a-.5); c=al*(cool*.72+warm*.80)*(1.-j*.5*step(q,-2.37));
        c+=q>-2.37?vec3(.03,.055,.053)+warm*.13:vec3(0.); }
      else {
        vec3 al=mix(vec3(.84,.75,.61),vec3(.94,.86,.74),n1.r)*(.80+.30*n1.b+.10*(n3.a-.5)); al*=mix(1.,.55,smoothstep(.45,.75,n2.r)*smoothstep(-6.5,-4.2,q)); // dune edge has scrub and shade in it
        c=al*(cool*vec3(1.28,1.14,1.14)*(1.25+1.15*smoothstep(-4.6,-9.,q))+warm);
        /* waves running up the sand */
        float wb=(texture2D(uNz,vec2(X*${pm(.018)},.11)).r-.5)*5.+(texture2D(uNz,vec2(X*${pm(.09)},.63)).r-.5)*1.4, cyc=uT/4.3+.22, ci=mod(floor(cyc),64.), k=fract(cyc), s=pow(sin(3.1416*pow(k,.55)),1.25);
        wb+=(hs(vec2(ci,2.))-.5)*1.2*s; float f=${SHORE.toFixed(1)}-1.+6.6*s+wb*(.45+.55*s), wetTo=-14.6+wb*.75, fw=max(.06,fwidth(q)*.9);
        float wet=smoothstep(wetTo+1.1,wetTo-.5,q); vec3 sky=skyLow(b)*1.05+vec3(.02,.06,.06); c=mix(c,c*.42+sky*(.42+.20*n2.b),wet*.92);
        float in1=smoothstep(f+fw,f-fw,q), d=f-q; vec3 film=mix(sky*.75+vec3(.01,.05,.055),vec3(.035,.13,.145),smoothstep(0.,5.,d)); c=mix(c,film,in1*mix(.55,.9,smoothstep(0.,3.,d)));
        float lace=texture2D(uNz,vec2(X*${pm(.10)},(q-f*.6)*.16)).g, lace2=texture2D(uNz,vec2(X*${pm(.27)}+.4,(q-f*.8)*.36)).g, foam=in1*(smoothstep(.55+fw,.0,d)*1.0+smoothstep(.30,.75,lace*.7+lace2*.45)*exp(-d/3.4)*(1.15-k*.7));
        float oldL=smoothstep(.16,.0,abs(q-(wetTo+.1)))*.22*smoothstep(.35,.7,lace2+.2);
        c=mix(c,vec3(.70,.83,.78)*(.78+.22*n1.b)+warm*.35,clamp(foam+oldL,0.,1.)*mix(.92,.6,uDim)); c*=mix(1.,.20,uDim);
      }
      if(q>-3.75) c*=mix(1.,.16,uDim);
      c=mix(c,skyLow(b)*.55,smoothstep(90.,900.,far)*.75); c+=grit(); gl_FragColor=vec4(c,1.);
    }`, { side: T.DoubleSide });
  const o = new T.Mesh(g, m); o.renderOrder = 10; o.frustumCulled = false; return o;
}

/* ---------- breakers: four swells at a time, rearing up, toppling into white water and dissolving up the beach ---------- */
function surf() {
  const N = 4, V = [0, .3, .55, .72, .8, .86, .93, 1], X = nodes(-900, 260, 130, 4.6), a = [], ix = [], nV = V.length;
  for (let i = 0; i < N; i++) { const o = a.length / 3; for (const x of X) for (const v of V) a.push(x, v, i); for (let k = 0; k < nV - 1; k++) for (let j = 0; j < X.length - 1; j++) { const p = o + j * nV + k, q = p + nV; ix.push(p, p + 1, q, p + 1, q + 1, q); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); g.setIndex(ix);
  const m = mat({}, `varying vec4 vS; varying vec3 vP;
    void main(){
      float sw=uT/4.3+.36, x=position.x, v=position.y, i=mod(position.z-floor(sw),64.), X=x+uD, fade=1./(1.+abs(x)*.006); // slot 0 is always the farthest swell, so they paint back to front
      float p=(position.z+fract(sw))*.25; p=clamp(p+(.085*sin(X*${wm(.071)}+i*2.1)+.05*sin(X*${wm(.21)}+i*4.)+.022*sin(X*${wm(.53)}+i))*fade*sin(3.1416*p),0.,1.);
      float bk=smoothstep(.40,.56,p), A=mix(.30,1.12,smoothstep(.05,.42,p))*mix(1.,.34,smoothstep(.46,.86,p))*smoothstep(0.,.10,p)*smoothstep(1.,.86,p)*(.80+.20*sin(X*${wm(.11)}+i*3.)*fade);
      float q=mix(-74.,-20.4,1.-pow(1.-p,1.25)), back=mix(5.,3.2,bk), front=mix(2.6,.75,smoothstep(.1,.42,p))+bk*1.5;
      float cr=v<.8?v/.8:1.-(v-.8)/.2, y=v<.8?cr*cr*(3.-2.*cr):pow(cr,mix(1.2,.62,bk)); // long back, steep face
      float z=q+(v<.8?-(1.-v/.8)*back:(v-.8)/.2*front+ (1.-bk)*smoothstep(.25,.42,p)*.55*sin(3.14*cr)*-1.);
      z=coastZ(x,z); float gr=mix(1.,.62,smoothstep(12.,150.,-x));
      vS=vec4(X,v,p,q+(v-.8)*3.); vP=vec3(x,uSea+A*y*gr+.015,z); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
    }`, `varying vec4 vS; varying vec3 vP;
    void main(){
      float X=vS.x, v=vS.y, p=vS.z, far=length(vP-cameraPosition), b=bearing(vP.xz-cameraPosition.xz), bk=smoothstep(.40,.54,p+(texture2D(uNz,vec2(X*${pm(.013)},.4)).r-.5)*.10), face=smoothstep(.80,.84,v), up=v<.8?v/.8:1.-(v-.8)/.2;
      vec2 fp=vec2(X*${pm(.21)},v*.62-uT*${(20 / SPAN).toFixed(8)}+p*1.3); float en=smoothstep(.55,.95,abs(vP.x)/length(vP)); vec2 fq=vec2(X*${pm(.035)},fp.y*1.5); float n=mix(texture2D(uNz,fp).r,texture2D(uNz,fq).r,en), n0=mix(texture2D(uNz,fp+vec2(.012,.045)).r,texture2D(uNz,fq+vec2(.0,.06)).r,en), fine=mix(texture2D(uNz,vec2(X*${pm(.567)},fp.y*2.7)+.2).r,texture2D(uNz,fq*2.+.2).r,en), l=texture2D(uNz,vec2(X*${pm(.13)}+p,v*1.1-uT*${ps(.05)})).g, br=texture2D(uNz,vec2(X*${pm(.05)},v*1.3+p*2.)).b;
      float puff=clamp(.5+(n-n0)*2.6+(fine-.5)*.35,0.,1.); // light from above on each billow
      vec3 c=mix(vec3(.008,.046,.058),vec3(.045,.205,.205),face*up*up*(.55+.6*br)); c+=vec3(.06,.20,.18)*face*smoothstep(.62,1.,up)*(1.-bk); c=mix(c,skyLow(b)*.55+.01,(1.-face)*.45*up);
      float thin=.055+.10*n*n, lip=smoothstep(thin,.0,abs(v-.808))*smoothstep(.16,.36,p), roll=face*bk*smoothstep(.40,.62,up*.62+n*.52+fine*.16+.10*(1.-p)), back=(1.-face)*bk*smoothstep(.50,.86,l*.60+n*.45+up*.44-.12-smoothstep(.55,1.,p)*.25);
      float foam=clamp(max(lip*(.6+.6*fine),max(roll,back*.85)),0.,1.);
      float mg=exp(-pow((b-(${(MOON[0] * RAD).toFixed(4)}))/.10,2.)), lit=clamp(puff*.75+up*.42-.12,0.,1.); vec3 white=mix(vec3(.13,.29,.31),vec3(.46,.64,.62),smoothstep(.12,.48,lit)); white=mix(white,vec3(.84,.95,.90),smoothstep(.42,.86,lit)); white*=1.+.12*mg; white+=WARM*.05*uLampI+WARM*uFlash*.10;
      c=mix(c,white,foam); float edge=smoothstep(0.,.35,v)*smoothstep(1.,.93,v+.10*(n-.4)), a=mix(edge*(face>.5?1.:up)*smoothstep(.02,.2,p)*(1.-smoothstep(.62,.9,p)),1.,foam)*smoothstep(0.,.08,v)*smoothstep(1.,.97,v)*smoothstep(1.,.88,p);
      c*=mix(1.,mix(.16,.17,foam),uDim); c+=grit(); gl_FragColor=vec4(c,a*smoothstep(900.,500.,far)*smoothstep(255.,170.,vP.x));
    }`, { transparent: true, depthWrite: false, side: T.DoubleSide });
  const o = new T.Mesh(g, m); o.renderOrder = -30; o.frustumCulled = false; return o;
}

/* ---------- solid things: a small mesh builder. Every corner carries its own colour and glow, so one draw holds a whole object ---------- */
class Build {
  constructor() { this.p = []; this.n = []; this.c = []; }
  tri(a, b, c, k, g = 0, n, kb, kc) { if (!n) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; n = [x / l, y / l, z / l]; } this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); this.n.push(n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2]); kb = kb || k; kc = kc || k; this.c.push(k[0], k[1], k[2], g, kb[0], kb[1], kb[2], g, kc[0], kc[1], kc[2], g); }
  quad(a, b, c, d, k, g, n, kt) { this.tri(a, b, c, k, g, n, k, kt || k); this.tri(a, c, d, k, g, n, kt || k, kt || k); } // kt = colour of the c-d edge
  /* n-sided ring from radius r0 at y0 to r1 at y1. smoothN rounds the shading */
  ring(cx, cz, y0, r0, y1, r1, n, k, { g = 0, kt, rot = 0, flip = false, from = 0, to = n, round = false, s0 = 1, s1 = 1 } = {}) {
    for (let i = from; i < to; i++) { const a = (i / n) * Math.PI * 2 + rot, b = ((i + 1) / n) * Math.PI * 2 + rot, A = [cx + Math.cos(a) * r0, y0, cz + Math.sin(a) * r0 * s0], B = [cx + Math.cos(b) * r0, y0, cz + Math.sin(b) * r0 * s0], C = [cx + Math.cos(b) * r1, y1, cz + Math.sin(b) * r1 * s1], D = [cx + Math.cos(a) * r1, y1, cz + Math.sin(a) * r1 * s1];
      if (flip) this.quad(A, B, C, D, k, g, null, kt); else if (round) { const o = this.n.length; this.tri(B, A, D, k, g, null, k, kt); this.tri(B, D, C, k, g, null, kt, kt); const sl = (r0 - r1) / Math.max(1e-6, Math.hypot(y1 - y0, r0 - r1)), h = Math.sqrt(1 - sl * sl), na = [Math.cos(a) * h, sl, Math.sin(a) * h], nb = [Math.cos(b) * h, sl, Math.sin(b) * h];[nb, na, na, nb, na, nb].forEach((q, j) => { this.n[o + j * 3] = q[0]; this.n[o + j * 3 + 1] = q[1]; this.n[o + j * 3 + 2] = q[2]; }); } else { this.tri(B, A, D, k, g, null, k, kt || k); this.tri(B, D, C, k, g, null, kt || k, kt || k); } }
  }
  /* straight bar between two points */
  bar(a, b, r, k, { n = 4, r2 = r, g = 0, kb } = {}) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, z = d.map(v => v / l), up = Math.abs(z[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; let x = [up[1] * z[2] - up[2] * z[1], up[2] * z[0] - up[0] * z[2], up[0] * z[1] - up[1] * z[0]]; const xl = Math.hypot(...x); x = x.map(v => v / xl); const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    for (let i = 0; i < n; i++) { const P = (q, e, R) => { const f = (e + .5) / n * Math.PI * 2, u = Math.cos(f) * R, v = Math.sin(f) * R; return [q[0] + x[0] * u + y[0] * v, q[1] + x[1] * u + y[1] * v, q[2] + x[2] * u + y[2] * v]; }; this.quad(P(a, i, r), P(a, i + 1, r), P(b, i + 1, r2), P(b, i, r2), k, g, null, kb); } }
  box(x, y, z, w, h, d, k, g = 0) { const q = (i, j, l) => [x + w * (i - .5), y + h * j, z + d * (l - .5)]; this.quad(q(0, 0, 1), q(1, 0, 1), q(1, 1, 1), q(0, 1, 1), k, g); this.quad(q(1, 0, 0), q(0, 0, 0), q(0, 1, 0), q(1, 1, 0), k, g); this.quad(q(1, 0, 1), q(1, 0, 0), q(1, 1, 0), q(1, 1, 1), k, g); this.quad(q(0, 0, 0), q(0, 0, 1), q(0, 1, 1), q(0, 1, 0), k, g); this.quad(q(0, 1, 1), q(1, 1, 1), q(1, 1, 0), q(0, 1, 0), k, g); this.quad(q(0, 0, 0), q(1, 0, 0), q(1, 0, 1), q(0, 0, 1), k, g); }
  geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('aC', new T.Float32BufferAttribute(this.c, 4)); return g; }
}
const hx = (h, m = 1) => rgb(h).map(v => v / 255 * m);

/* ---------- the groyne and the lookout tower. Units: the tower is 100 tall, water at y = 0, +x = out to sea along the groyne, +z = towards whoever is looking at it from the north ---------- */
const crest = u => u < -13 ? mix(4, 5.6, smooth(-190, -13, u)) : u < 5 ? mix(5.6, 15, smooth(-13, 5, u)) : u < 40 ? 15 + Math.sin(u * .21) * 1.2 : 15.5 * (1 - smooth(40, 92, u) * .86);
function rocks() {
  /* boulder: a ball cut by random flat planes, so it has true facets and worn edges */
  const ico = new T.IcosahedronGeometry(1, 1), q = ico.attributes.position, R = rng(77), B = new Build(), P = q.count, V = Array.from({ length: P }, (_, i) => [q.getX(i), q.getY(i), q.getZ(i)]), shapes = [];
  for (let s = 0; s < 5; s++) { const pl = Array.from({ length: 9 }, () => { const y = R() * 2 - 1, a = R() * 6.283, r = Math.sqrt(1 - y * y); return [r * Math.cos(a), y, r * Math.sin(a), .46 + R() * .36]; });
    shapes.push(V.map(v => { let m = 1.12; for (const c of pl) { const e = v[0] * c[0] + v[1] * c[1] + v[2] * c[2]; if (e > .05) m = Math.min(m, c[3] / e); } return [v[0] * m, v[1] * m, v[2] * m]; })); }
  const cols = ['#4c5250', '#5e5c54', '#3c4444', '#6c6353', '#4a5557', '#78736a', '#574a3e', '#858a84'], put = (x, y, z, r, seed) => {
    const S = shapes[seed % 5], a = R() * 6.28, ca = Math.cos(a), sa = Math.sin(a), sx = r * (1.0 + R() * .45), sy = r * (.62 + R() * .22), sz = r * (.9 + R() * .3), t = (R() - .5) * .5, ct = Math.cos(t), st = Math.sin(t), k = hx(cols[(R() * cols.length) | 0], .72 + R() * .5);
    const f = v => { let X = v[0] * sx, Y = v[1] * sy, Z = v[2] * sz; const X2 = X * ct - Y * st; Y = X * st + Y * ct; X = X2; return [x + X * ca - Z * sa, y + Y, z + X * sa + Z * ca]; }, sh = w => { const e = clamp((w[1] - y) / sy * .5 + .5), wet = smooth(1.5, 6, w[1]); return k.map(c => c * (.16 + .95 * e) * (.45 + .55 * wet)); };
    for (let i = 0; i < P; i += 3) { const A = f(S[i]), Bb = f(S[i + 1]), C = f(S[i + 2]); if ((A[1] + Bb[1] + C[1]) < -7) continue; B.tri(A, Bb, C, sh(A), 0, null, sh(Bb), sh(C)); } };
  let s = 0; for (let u = -190; u < 96;) { const h = crest(u), big = u > -15, r = big ? mix(4.6, 7.4, R()) : mix(4, 6, R()), half = 5 + h * 1.25;
    const m = Math.max(1, Math.round(h / (r * .82))); for (let l = 0; l < m; l++) { const y = r * .1 + (m > 1 ? l / (m - 1) : .5) * (h - r * .62), w = half * (1 - (y / (h + 2)) * .82), jx = () => u + (R() - .5) * r * .9; put(jx(), y, w + (R() - .5) * 2, r * (l ? 1 : 1.12), s++); if (big) put(jx(), y, -w + (R() - .5) * 2, r, s++); if (l === m - 1) put(jx(), h - r * .55, (R() - .5) * w, r * .92, s++); }
    u += r * (big ? 1.5 : 1.7); }
  for (let i = 0; i < 12; i++) { const a = R() * 3.14 - 1.57; put(88 + Math.cos(a) * (6 + R() * 10), R() * 2 - .5, Math.sin(a) * 16, 3 + R() * 3.4, s++); }
  return B.geo();
}
function tower() {
  const B = new Build(), w = hx('#dfe6df'), w2 = hx('#c4d0cb'), wd = hx('#8fa29f'), teal = hx('#15788c'), tealT = hx('#1f93a8'), tealD = hx('#0d596c'), aqua = hx('#86d3da'), aquaD = hx('#69b7c2'), warm = hx('#ffcf86'), dark = hx('#16282c'), f = 14; // f = height of the rocks at its foot
  const Y = v => f - 3 + v * (100 + 3) / 100; const oct = { rot: 0 };
  /* column, with the wider sleeve at the foot */
  B.ring(0, 0, Y(-6), 3.5, Y(9), 2.9, 14, wd, { kt: w2, round: true }); B.ring(0, 0, Y(9), 2.35, Y(69.5), 1.95, 14, w, { kt: w, round: true }); B.ring(0, 0, Y(65), 1.95, Y(69.5), 4.2, 14, w2, { round: true });
  /* cabin: floor slab, teal panels leaning out, white cap rail */
  B.ring(0, 0, Y(69), 10.4, Y(69), .1, 8, wd, { ...oct, flip: true }); B.ring(0, 0, Y(69), 10.6, Y(70.6), 11, 8, w, oct); B.ring(0, 0, Y(70.6), 10.4, Y(84.4), 13.3, 8, tealD, { ...oct, kt: tealT }); B.ring(0, 0, Y(84.4), 13.5, Y(85.2), 13.6, 8, teal, oct); B.ring(0, 0, Y(84.4), 13.0, Y(75), 11, 8, tealD, { ...oct, flip: true }); B.ring(0, 0, Y(74.8), 11.2, Y(74.8), .1, 8, dark, oct); B.ring(0, 0, Y(85.2), 13.6, Y(85.2), 12.7, 8, teal, oct);
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832, c = Math.cos(a), s = Math.sin(a); B.bar([c * 13.1, Y(85), s * 13.1], [c * 14.1, Y(92.6), s * 14.1], .23, w, { n: 4 }); B.bar([c * 10.55, Y(70.7), s * 10.55], [c * 13.45, Y(84.4), s * 13.45], .13, teal, { n: 3 }); }
  /* roof: lit underneath by the cabin light, wide brim, low point */
  B.ring(0, 0, Y(92.4), 16.2, Y(94.4), .1, 8, hx('#e7b87c'), { ...oct, g: .62, kt: hx('#fff0c8') , flip: true }); B.ring(0, 0, Y(92.1), 16.4, Y(92.9), 16.5, 8, aquaD, oct); B.ring(0, 0, Y(92.9), 16.5, Y(100), .25, 8, aqua, { ...oct, kt: hx('#a8e4de') }); B.ring(0, 0, Y(92.1), 16.4, Y(92.1), 15.4, 8, aquaD, { ...oct, flip: true }); B.ring(0, 0, Y(99.6), .5, Y(100.6), .2, 6, w);
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832, c = Math.cos(a), s = Math.sin(a); B.bar([c * 16.5, Y(92.95), s * 16.5], [c * .3, Y(100.1), s * .3], .13, hx('#b9ece6'), { n: 3 }); }
  /* what hangs and stands inside: two horn speakers, a lamp, a post */
  B.box(-.6, Y(89), 1.5, 1.9, 3.4, 1.9, dark); B.box(7.6, Y(90), 3, 3.4, 1.4, 1.6, w2); B.bar([7, Y(85), 3], [7, Y(91), 3], .22, w2); B.bar([-6.5, Y(84), -2], [-6.5, Y(92), -2], .3, dark); B.ring(0, 0, Y(91.2), 1.5, Y(92.2), 1.2, 8, warm, { g: 1 });
  /* ladder up the seaward side, in its cage */
  const lx = 2.6, lz = 1.9; for (const o of [-.85, .85]) B.bar([lx + 1.0 + o * .62, Y(11), lz + 1.1 - o * .7], [lx + .6 + o * .62, Y(70), lz + .9 - o * .7], .17, w, { n: 3 }); for (let i = 0; i < 38; i++) { const y = Y(12 + i * 1.54); B.bar([lx + .46, y, lz + 1.6], [lx + 1.5, y, lz + .5], .11, w2, { n: 3 }); }
  const cage = [[-.1, 1.9], [1.1, 3.0], [2.6, 2.7], [3.3, 1.4], [2.9, .1], [1.8, -.5]].map(p => [lx + p[0] - .1, lz + p[1]]); for (const y of [22, 29.5, 37, 44.5, 52, 59.5, 66]) for (let i = 0; i < 5; i++) B.bar([cage[i][0], Y(y), cage[i][1]], [cage[i + 1][0], Y(y), cage[i + 1][1]], y === 37 || y === 52 || y === 66 ? .24 : .15, w, { n: 3 }); for (const i of [1, 2, 3, 4]) B.bar([cage[i][0], Y(22), cage[i][1]], [cage[i][0], Y(67), cage[i][1]], .13, w2, { n: 3 });
  /* platform near the foot */
  const x0 = -15.6, x1 = 8.4, z0 = -3.6, z1 = 4.6, y0 = Y(9.4), yt = Y(20.6), ym = Y(16); B.box((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, 1.2, z1 - z0, w2); for (const [x, z] of [[x0, z0], [x0, z1], [-11.6, z1], [-11.6, z0], [-3, z1], [x1, z0], [x1, z1], [-3, z0]]) B.bar([x, y0, z], [x, yt, z], .28, w, { n: 4 });
  for (const y of [yt, ym]) { B.bar([x0, y, z0], [x0, y, z1], .26, w); B.bar([x1, y, z0], [x1, y, z1], .26, w); B.bar([x0, y, z1], [x1, y, z1], .26, w); B.bar([x0, y, z0], [x1, y, z0], .26, w); }
  for (const [x, z] of [[x0 + .6, z1 - .5], [x0 + .6, z0 + .5], [-11.8, z1 - .5]]) B.bar([x, Y(-8), z], [x, y0, z], .42, w2);
  return B.geo();
}
/* light on the groyne and tower: warm from the shore lamps, a cold edge from the moon, brushwork over both */
const heroMat = rock => mat({ uKey: { value: KEYDIR }, uMn: { value: MOONDIR }, uS: { value: 1 } }, 'attribute vec4 aC; varying vec3 vP,vN,vL; varying vec4 vC; void main(){ vL=position; vC=aC; vec4 w=modelMatrix*vec4(position,1.); w.y-=smoothstep(-7.,-2.5,w.z)*30.; vP=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }', `
  uniform vec3 uKey,uMn; varying vec3 vP,vN,vL; varying vec4 vC;
  void main(){
    vec3 N=normalize(vN), V=normalize(cameraPosition-vP); if(!gl_FrontFacing) N=-N; float nv=clamp(dot(N,V),0.,1.);
    vec4 n=texture2D(uNz,vL.xy*${rock ? '.055+vL.z*.03' : '.02+vL.z*.01'}), m=texture2D(uNz,vL.zy*${rock ? '.13' : '.06'}); float br=${rock ? '.62+.52*n.r+.42*(m.b-.5)' : '.90+.14*n.b+.05*m.r'};
    float k=max(0.,dot(N,uKey)), mk=max(0.,dot(N,uMn)), sky=.5+.5*N.y; vec3 al=vC.rgb*br;
    vec3 c=al*(vec3(.115,.205,.215)*(.45+.75*sky)+${rock ? 'vec3(1.,.70,.44)' : 'vec3(1.,.83,.64)'}*k*${rock ? '.50' : '.66'}*mix(.12,1.,uLampI)+vec3(.30,.62,.64)*mk*${rock ? '.85' : '.62'}+uFlash*vec3(.35,.24,.13));
    ${rock ? 'c+=vec3(.16,.36,.36)*pow(1.-nv,2.4)*smoothstep(.0,.8,N.y+.3)*(.35+.65*smoothstep(2.,12.,vL.y));' : `float fl=exp(-max(0.,vL.y-14.)/26.)*.55+exp(-max(0.,80.-vL.y)/11.)*step(vL.y,81.)*.0; c+=al*vec3(1.,.82,.60)*fl*(.35+.65*k)*mix(.15,1.,uLampI); c+=vec3(.20,.50,.52)*pow(1.-nv,2.2)*(.25+.75*mk);`}
    c=mix(c,vC.rgb,vC.a); c*=mix(1.,mix(.16,.8,vC.a),uDim); c+=grit(); gl_FragColor=vec4(c,1.);
  }`, { side: T.DoubleSide });

/* Where the tower stands: due south but for a few degrees, 360 m off, for good. Seen front on it is just right of the bike, in the gap between two lamp posts. Only the shape of the
   screen changes it, so that it is about a third of the picture tall on phones and wide screens alike. The frame is the one the film ends on */
export function farPlaces(aspect) {
  const tall = aspect < 1, f = shots({ x: 0, y: 0, w: aspect * .96, h: tall ? .77 : .70 }, tall).front, V = S / f.s / 2 / 6.4, b0 = 89.4 * RAD, cx = px(f.ux) + 6.4, hero = b0 - (tall ? .058 : .140), port = b0 - (tall ? .036 : .070), D = 360, P = 2200, high = V * (tall ? .69 : .80), h = V * (tall ? .172 : .125) * P, wide = clamp((aspect - .7) / 1.4);
  return { x: cx - Math.sin(hero) * D, z: -Math.cos(hero) * D, s: high * D / 114, turn: b0 - .16, port: [cx - Math.sin(port) * P, -Math.cos(port) * P, h * 836 / 420 * (tall ? .82 : 1.15), h], rise: [mix(.92, 1.35, wide), mix(1.1, 2.6, wide)] }; // 114 = water to roof
}
/* ---------- the promenade: lamps, pine fence, dune grass. All instanced; x wraps round so a short run of each never ends ---------- */
const PROM = `attribute vec4 aC; attribute vec4 aI; varying vec3 vP,vN; varying vec4 vC;`;
const promFS = `varying vec3 vP,vN; varying vec4 vC;
  void main(){ vec3 N=normalize(vN), V=normalize(cameraPosition-vP); if(!gl_FrontFacing) N=-N; float nv=clamp(dot(N,V),0.,1.), e=lampE(vP.x), far=length(vP-cameraPosition);
    vec3 L=normalize(vec3(-e,3.1-vP.y,${(LAMP_Z + .5).toFixed(2)}-vP.z)); float near=exp(-e*e/9.)+.16; vec3 warm=vec3(1.,.66,.36)*near*(.30+.70*max(0.,dot(N,L)))*uLampI+uFlash*vec3(1.,.7,.4)*exp(-vP.x*vP.x/30.)*(.3+.6*max(0.,N.z));
    vec3 c=vC.rgb*(vec3(.13,.23,.24)*(.6+.5*N.y)+warm*1.05)+vec3(.10,.28,.29)*pow(1.-nv,2.5)*.6; c=mix(c,vC.rgb*mix(.12,1.,uLampI),vC.a);
    c=mix(c,skyLow(1.4)*.6,smoothstep(120.,700.,far)*.6*(1.-vC.a)); c*=mix(1.,.16,uDim*(1.-vC.a)); c+=grit(); gl_FragColor=vec4(c,1.); }`;
const many = (g, list) => { const i = new T.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'aC']) i.setAttribute(k, g.getAttribute(k)); i.setAttribute('aI', new T.InstancedBufferAttribute(new Float32Array(list.flat()), 4)); i.instanceCount = list.length; return i; };
const LAMPS = 36;
function lamps() {
  const B = new Build(), k = hx('#2a4a4e'), kd = hx('#1a3236'), lit = hx('#fff2d2'), Z = LAMP_Z, y = LAMP_Y; // slim steel post with a flat round canopy, lit underneath
  B.ring(0, Z, .05, .09, .20, .08, 10, kd, { round: true }); B.ring(0, Z, .20, .044, y - .20, .030, 10, k, { round: true }); B.ring(0, Z, y - .20, .030, y - .10, .075, 10, k, { round: true });
  B.ring(0, Z, y - .105, .235, y - .10, .07, 20, lit, { g: 1, flip: true }); B.ring(0, Z, y - .11, .25, y - .075, .255, 20, k, { round: true }); B.ring(0, Z, y - .075, .255, y - .015, .10, 20, k, { round: true }); B.ring(0, Z, y - .015, .10, y, .001, 20, k, { round: true });
  const o = new T.Mesh(many(B.geo(), Array.from({ length: LAMPS }, (_, i) => [i, 0, 0, 0])), mat({}, PROM + `void main(){ vC=aC; vN=normal; vP=position; vP.x+=uL0-aI.x*${LAMP_GAP.toFixed(1)}; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`, promFS, { side: T.DoubleSide })); o.frustumCulled = false; return o;
}
const FZ = -5.0;
function fence() {
  const B = new Build(), pine = hx('#a88a5e'), cap = hx('#cdb07e'), wire = hx('#8a9a98'), gap = LOOP / 560, n = 56; B.ring(0, 0, -.5, .05, .47, .046, 7, hx('#6f5a3c'), { kt: pine, round: true }); B.ring(0, 0, .47, .046, .485, .03, 7, cap); B.ring(0, 0, .485, .03, .485, .001, 7, cap);
  for (const [y, s] of [[.40, .035], [.22, .05]]) { const p = [0, .25, .5, .75, 1].map(u => [u * gap, y - s * 4 * u * (1 - u), .05]); for (let i = 0; i < 4; i++) B.bar(p[i], p[i + 1], .0065, wire, { n: 3 }); }
  const R = rng(5), o = new T.Mesh(many(B.geo(), Array.from({ length: n }, (_, i) => [i * gap, (R() - .5) * .07, (R() - .5) * .10, 0])), mat({}, PROM + `void main(){ float L=${(gap * n).toFixed(4)}; vC=aC; vN=normal; vec3 p=position; p.x+=mod(aI.x-uD+L-22.,L)-L+22.; p.x+=aI.z*max(0.,p.y)*step(abs(position.x),.2); p.y+=-.12+aI.y; p.z+=${FZ.toFixed(2)}; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, promFS, { side: T.DoubleSide })); o.frustumCulled = false; return o;
}
function grass() { // coastal tussocks: a fan of curved blades each
  const B = new Build(), R = rng(12), lo = hx('#23392e'), md = hx('#5d7350'), hi = hx('#c2bd86'); for (let i = 0; i < 10; i++) { const a = R() * 6.283, l = .5 + R() * .5, b = .22 + R() * .5, w = .013 + R() * .008, dx = Math.cos(a), dz = Math.sin(a), sx = -dz * w, sz = dx * w, P = u => [dx * b * u * u + dx * .05, l * (u - .32 * b * u * u), dz * b * u * u + dz * .05], p0 = P(0), p1 = P(.45), p2 = P(.78), p3 = P(1), nn = [0, .8, .6];
    const o = (p, k, s) => [p[0] + sx * k * s, p[1], p[2] + sz * k * s]; B.quad(o(p0, 1, -1), o(p0, 1, 1), o(p1, 1, 1), o(p1, 1, -1), lo, 0, nn, md); B.quad(o(p1, 1, -1), o(p1, 1, 1), o(p2, .7, 1), o(p2, .7, -1), md, 0, nn, hi); B.tri(o(p2, .7, -1), o(p2, .7, 1), p3, hi, 0, nn); }
  const n = 303, L = 130, list = Array.from({ length: n }, (_, i) => { const back = i % 3 === 0; return [(i + R() * .9) / n * L, back ? -5.4 - R() * 1.6 : -4.05 - R() * .75, (back ? .30 : .22) + R() * R() * .30, R() * 6.28]; });
  const o = new T.Mesh(many(B.geo(), list), mat({}, PROM + DUNE + `void main(){ float L=${L.toFixed(1)}; vC=aC; vN=normal; float s=aI.z, a=aI.w; vec3 p=vec3(position.x*cos(a)-position.z*sin(a),position.y,position.x*sin(a)+position.z*cos(a))*s*1.55; float X=mod(aI.x-uD+L-22.,L)-L+22.;
    p.x+=(.05+.05*sin(uT*${ws(2.1)}+aI.x*1.7)+.03*sin(uT*${ws(5.3)}+aI.x*4.))*position.y*position.y; p.x+=X; p.y+=(aI.y>-5.?duneY(X+uD,aI.y)-.03:mix(-.13,-.30,smoothstep(-5.,-6.4,aI.y)))-.02; p.z+=aI.y; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, promFS, { side: T.DoubleSide })); o.frustumCulled = false; return o;
}

/* ---------- every small light and glow in one draw ----------
   a = x, y, z, size (m). c = colour, k: 0 fixed far light, 1 street lamp (x = its number), 2 star, 3 on the groyne (placed by uniforms) */
function lights() {
  const a = [], c = [], R = rng(44), add = (x, y, z, s, col, m, k) => { a.push([x, y, z, s]); c.push([...hx(col, m), k]); }, dir = (b, e, D) => [-Math.sin(b * RAD) * D, Math.tan(e * RAD) * D, -Math.cos(b * RAD) * D];
  for (let i = 0; i < 250; i++) { const b = -64 + R() * 188, e = 5 + 15 * Math.sqrt(R()); if (Math.hypot(b - MOON[0], e - MOON[1]) < 4.5) continue; add(...dir(b, e, 3000), mix(2.1, 6.2, R() ** 4), R() < .25 ? '#ffe2ae' : '#d6f2ee', mix(.35, 1.05, R()), 2); }
  for (const [b, w] of SHIPS) for (let i = 0; i < 9; i++) { const u = i / 8 - .5, top = i === 1 || i === 7; add(...dir(b + u * w, top ? .30 : .075 + .05 * (i < 3), 2400), top ? 11 : 7.5, i % 4 === 1 ? '#fff0cf' : '#ffc878', top ? 1.1 : .8, 0); }
  for (let i = 0; i < LAMPS; i++) { const y = LAMP_Y - .13, z = LAMP_Z; add(i, y, z, .27, '#fff3da', 1.2, 1); add(i, y, z, .92, '#ff9a3c', .55, 1); add(i, y - .05, z, 2.9, '#ff7a1a', .115, 1); }
  /* Scarborough and beyond, the light on Rottnest, two on Garden Island */
  for (let i = 0; i < 16; i++) { const b = -35.5 - i * 1.55 - R() * .9; add(...dir(b, .10 + R() * .30 * i / 16, 2450), mix(5, 9, R()), R() < .25 ? '#d8f4ec' : '#ffb45c', mix(.45, .95, R()), 0); } add(...dir(-48.7, .93, 2450), 7, '#ff5a3c', .7, 0);
  add(...dir(16.7, .24, 2600), 15, '#fff0cf', 1.1, 4); add(...dir(77.2, .16, 2500), 8, '#ffc878', .8, 0); add(...dir(72.4, .10, 2500), 6, '#d8f4ec', .6, 0);
  add(0, 0, 0, 26, '#ffb45c', .34, 3); add(0, 0, 0, 7, '#ffe2ae', .55, 3);
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aP', new T.InstancedBufferAttribute(new Float32Array(a.flat()), 4)); g.setAttribute('aC', new T.InstancedBufferAttribute(new Float32Array(c.flat()), 4)); g.instanceCount = a.length;
  const m = mat({ uCab: { value: new T.Vector4() } }, `attribute vec4 aP,aC; uniform vec4 uCab; varying vec2 vU; varying vec3 vC;
    void main(){ vU=position.xy; vec3 p=aP.xyz; float s=aP.w, k=aC.w; vec3 c=aC.rgb; vec2 e=vec2(1.);
      if(k<.5){ c*=.86+.14*sin(uT*${ws(3)}+aP.x); } else if(k<1.5){ p.x=uL0-aP.x*${LAMP_GAP.toFixed(1)}; c*=uLampI; float far=length(p); c*=s>.5?mix(1.,.22,smoothstep(30.,150.,far)):mix(1.,.55,smoothstep(120.,330.,far)); s*=1.+(s<.5?far*.0022:0.); e=vec2(1.42,.90); } else if(k<2.5){ c*=(.75+.25*sin(uT*${ws(2.3)}+aP.x*.7))*mix(1.,.8,uDim); } else if(k<3.5){ p=uCab.xyz; s*=uCab.w; c*=mix(1.,.55,uDim); } else { float w=fract(uT/6.88); c*=.10+1.2*smoothstep(0.,.05,w)*smoothstep(.16,.05,w); } // the lighthouse: one slow flash
      vC=c; vec4 v=viewMatrix*vec4(p,1.); if(k>.5&&k<1.5) v.z+=.12; v.xy+=position.xy*s*e; gl_Position=projectionMatrix*v; }`, `varying vec2 vU; varying vec3 vC;
    void main(){ float r=length(vU); if(r>1.) discard; float f=.5+.5*cos(3.1416*r); gl_FragColor=vec4(vC*(f*f*f*.65+f*f*.35)+(hs(gl_FragCoord.xy)-.5)*.010*f,1.); }`, { transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 1; o.cab = m.uniforms.uCab.value; return o;
}
const SHIPS = [[9.2, 1.7], [27, 2.0], [41, 1.5], [50.2, 1.15], [61.6, 1.8], [-22, 1.5]];

/* ---------- far things painted flat: Fremantle's cranes, the coast to Cottesloe, the rise with houses and Norfolk pines, ships at anchor ---------- */
const AT = [2048, 1024];
function farPaint(dab) {
  const c = cv(...AT), x = c.getContext('2d'), R = rng(63), rect = (X, Y, w, h, k) => { x.fillStyle = k; x.fillRect(X, Y, w, h); }, line = (p, w, k) => { x.strokeStyle = k; x.lineWidth = w; x.beginPath(); p.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.stroke(); }; x.lineCap = 'round'; x.lineJoin = 'round';
  /* 1. the port: 0..1024 x 0..470, water line at y = 430, one crane about 250 to its folded boom tip */
  x.save(); x.beginPath(); x.rect(0, 0, 1024, 470); x.clip(); const W = 430; dab(x, 420, W - 20, 470, 190, '#c98444', .26); dab(x, 400, W - 24, 380, 80, '#eaf6ea', .34);
  const crane = (X, s, up) => { const P = (u, v) => [X + u * s, W - 20 - v * s], body = '#b4d2cc', dk = '#5d8a88', lt = '#f0fff6', L = 4.6 * s;
    line([P(1, 0), P(5, 58)], L, body); line([P(23, 0), P(20, 58)], L, body); line([P(3, 24), P(22, 24)], L * .9, body); line([P(4, 25), P(20, 57)], L * .45, dk); line([P(-9, 58), P(28, 58)], L * 1.15, lt); { const q = P(1, 70); rect(q[0], q[1], 11 * s, 10 * s, dk); } // legs, portal, girder, machine house
    line([P(7, 58), P(16, 88)], L * .8, body); line([P(23, 58), P(16, 88)], L * .8, body); line([P(16, 88), P(-8, 60)], L * .4, dk);
    if (up) { line([P(26, 58), P(38, 128)], L * 1.1, lt); line([P(16, 88), P(33, 98)], L * .4, body); line([P(16, 88), P(37, 119)], L * .35, dk); } else { line([P(26, 58), P(92, 58)], L * 1.1, lt); line([P(16, 88), P(56, 60)], L * .4, body); line([P(16, 88), P(88, 60)], L * .4, body); { const q = P(64, 56); rect(q[0], q[1], 9 * s, 5 * s, dk); } line([P(68, 52), P(68, 34)], L * .3, dk); }
    for (const q of [up ? P(38, 131) : P(92, 62), P(16, 91)]) { dab(x, ...q, 15 * s, 15 * s, '#ff3b26', .95); dab(x, ...q, 6 * s, 6 * s, '#ff9a88', 1); } for (const u of [-5, 7, 21]) dab(x, ...P(u, 53), 12 * s, 11 * s, '#f4fff4', .95); dab(x, ...P(12, 14), 26 * s, 26 * s, '#fff0cf', .34); };
  const box = ['#b8604a', '#4a8290', '#cc9a55', '#9ab4ae', '#7d463c', '#386672', '#d8c69a']; for (let X = 8; X < 800;) { const n = 2 + (R() * 4 | 0), w = 24 + R() * 10; if (X < 470) for (let j = 0; j < n; j++) { rect(X, W - 16 - (j + 1) * 13, w, 12, box[R() * 7 | 0]); rect(X, W - 16 - (j + 1) * 13, w, 2.5, 'rgba(255,240,210,.45)'); } X += w + (R() < .3 ? 14 : 2); }
  crane(24, 2.72, 1); crane(112, 2.86, 1); crane(204, 2.9, 1); crane(292, 2.86, 1); crane(384, 2.9, 1); crane(474, 2.95, 0); crane(700, 2.75, 1);
  x.fillStyle = '#143640'; x.beginPath(); x.moveTo(520, W - 40); x.lineTo(812, W - 44); x.lineTo(796, W + 2); x.lineTo(540, W + 2); x.fill(); rect(522, W - 43, 290, 4, '#7fb0aa'); for (let i = 0; i < 8; i++) { const X = 540 + i * 26, n = 2 + (R() * 3 | 0); for (let j = 0; j < n; j++) rect(X, W - 44 - (j + 1) * 12, 24, 11, box[R() * 7 | 0]); } rect(756, W - 106, 32, 64, '#d6e8e0'); for (let i = 0; i < 3; i++) rect(760, W - 98 + i * 14, 24, 5, '#ffdf9a');
  rect(0, W - 20, 516, 22, '#0f3038'); for (let i = 0; i < 20; i++) { const X = 14 + i * 26 + R() * 12; dab(x, X, W - 26 - R() * 12, 14, 12, i % 3 ? '#fff2d0' : '#ffb45c', .95); } x.restore();
  /* 2. ship at anchor: 1040..1440 x 20..120 */
  { const w = 112; x.fillStyle = '#06181d'; x.beginPath(); x.moveTo(1050, w - 32); x.lineTo(1432, w - 38); x.lineTo(1414, w + 4); x.lineTo(1068, w + 4); x.fill(); rect(1072, w - 66, 52, 40, '#0c262c'); rect(1088, w - 82, 12, 20, '#0c262c'); for (const X of [1176, 1236, 1296, 1356]) { rect(X, w - 66, 5, 34, '#0a2026'); line([[X, w - 62], [X + 32, w - 46]], 3, '#0a2026'); } for (let i = 0; i < 5; i++) rect(1076 + i * 9, w - 58, 5, 5, '#ffd08a'); rect(1050, w - 32, 382, 2, 'rgba(120,180,175,.35)'); }
  /* 3. the coast to Cottesloe: 0..2048 x 500..660, water at 640 */
  { const w = 640, h = X => (15 + 26 * smooth(1500, 500, X) + 8 * Math.sin(X * .006) + 4 * Math.sin(X * .021 + 1)) * (1 - smooth(1640, 2040, X) * .9); x.save(); x.beginPath(); x.rect(0, 500, 2048, 142); x.clip(); dab(x, 700, w + 10, 1250, 120, '#b8752e', .42); x.fillStyle = '#0b262c'; x.beginPath(); x.moveTo(0, w + 4); for (let X = 0; X <= 2048; X += 8) x.lineTo(X, w - h(X)); x.lineTo(2048, w + 4); x.fill();
    for (let i = 0; i < 54; i++) { const X = R() * 1700, bw = 9 + R() * 20, bh = 6 + R() ** 3 * 46; rect(X, w - h(X) - bh * .7, bw, bh, '#0d2a30'); for (let q = 0; q < bw * bh / 80; q++) rect(X + 1 + R() * (bw - 4), w - h(X) - bh * .6 + R() * bh * .7, 2.4, 2.8, R() < .25 ? '#a9cfc8' : '#e0a860'); }
    for (let X = 10; X < 2030; X += 10 + R() * 15) { const y = w - 3 - h(X) * R() ** 1.7 * .8, b = .45 + R() * .5; dab(x, X, y, 8, 7, R() < .16 ? '#d8f4ec' : '#ffa948', b); dab(x, X, y, 2.8, 2.8, '#fff0cf', b); } x.restore(); }
  /* 3b. the hill carried on to the left, down to the ground: 1040..2048 x 236..492, ground line at 496. Its right edge meets the rise's left edge */
  const pine = (X, y, h) => { line([[X, y], [X, y - h]], 3, '#04151a'); for (let i = 0; i < 15; i++) { const u = i / 14, r = h * .235 * (1 - u * .93) * (.8 + R() * .35), Y = y - h * (.13 + .85 * u); for (const s of [-1, 1]) { x.strokeStyle = s < 0 ? '#06191e' : '#0a262b'; x.lineWidth = 3.4 * (1.15 - u * .6); x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + s * r * .6, Y + 3, X + s * r, Y - h * .018); x.stroke(); } } };
  const house = (X, bw, bh, w, top) => { const y = w - top(X + bw / 2) - 7; rect(X, y - bh, bw, bh + 34, '#0c272c'); x.fillStyle = '#071a1f'; x.beginPath(); x.moveTo(X - 6, y - bh); x.lineTo(X + bw * .5, y - bh - 13); x.lineTo(X + bw + 6, y - bh); x.fill(); for (let i = 0; i < bw / 17 - 1; i++) if (R() < .86) { const wx = X + 7 + i * 17, wy = y - bh + 9; dab(x, wx + 4, wy + 5, 20, 16, '#ff9a3c', .5); rect(wx, wy, 9, 10, R() < .8 ? '#ffd08a' : '#ffe9bd'); } };
  const scrub = (a, b, w, top, n) => { x.fillStyle = '#06191d'; x.beginPath(); x.moveTo(a, w); for (let X = a; X <= b; X += 6) x.lineTo(X, w - top(X) - 5 * R()); x.lineTo(b, w); x.fill(); for (let i = 0; i < n; i++) { const X = a + R() * (b - a), u = R(), y = w - top(X) * (.15 + .9 * u); dab(x, X, y, 12 + R() * 22, 6 + R() * 9, R() < .55 ? '#03100f' : u > .7 ? '#1c3a36' : '#0c2627', .7 * (a ? smooth(a, a + 40, X) : 1)); } };
  { const w = 496, top = X => (22 + 114 * smooth(1120, 2010, X) + (6 * Math.sin(X * .019) + 5 * Math.sin(X * .043)) * smooth(2040, 1960, X)) * smooth(1040, 1110, X); x.save(); x.beginPath(); x.rect(1040, 236, 1008, 256); x.clip(); dab(x, 2240, w - 130, 460, 130, '#a8652a', .30);
    pine(1876, w - top(1876), 92); pine(1836, w - top(1836), 104); pine(1566, w - top(1566), 88); pine(1312, w - top(1312), 70); pine(1282, w - top(1282), 60); house(1920, 74, 32, w, top); house(1738, 64, 27, w, top); house(1630, 50, 24, w, top); house(1444, 46, 22, w, top); house(1200, 38, 18, w, top); scrub(1040, 2048, w, top, 230); x.restore(); }
  /* 3c. low strips of land on the horizon, water at the bottom edge: the coast north past Scarborough 1040..2040 x 124..172, Rottnest 1040..1540 x 178..206, Garden Island 1560..2040 x 178..206 */
  { const low = (a, b, y0, w, h, k) => { x.save(); x.beginPath(); x.rect(a, y0, b - a, w - y0); x.clip(); x.fillStyle = k; x.beginPath(); x.moveTo(a, w + 2); for (let X = a; X <= b; X += 4) x.lineTo(X, w - h(X)); x.lineTo(b, w + 2); x.fill(); };
    const hc = X => (4 + 15 * smooth(1060, 1900, X) + 2.5 * Math.sin(X * .021) + 1.2 * Math.sin(X * .06)) * smooth(1040, 1090, X); low(1040, 2040, 124, 172, hc, '#0a282e'); for (let i = 0; i < 40; i++) { const X = 1240 + R() * 790, bw = 5 + R() * 10, bh = 3 + R() ** 3 * 13; rect(X, 172 - hc(X) - bh * .7, bw, bh, '#0b2a30'); } rect(1604, 172 - hc(1604) - 26, 9, 27, '#0c2d33'); for (let i = 0; i < 9; i++) rect(1605.5 + (i % 2) * 3.5, 172 - hc(1604) - 24 + i * 2.6, 2, 1.6, '#ffd79a');
    for (let X = 1120; X < 2036; X += 6 + R() * 13) { const y = 171 - hc(X) * R() ** 1.6 * .85, b = (.35 + R() * .5) * smooth(1080, 1400, X); dab(x, X, y, 6, 5, R() < .2 ? '#d8f4ec' : '#ffa948', b); dab(x, X, y, 2, 2, '#fff0cf', b); } x.restore();
    low(1040, 1540, 178, 206, X => (3 + 5 * Math.exp(-(((X - 1330) / 60) ** 2)) + 3 * Math.exp(-(((X - 1170) / 70) ** 2)) + 1.2 * Math.sin(X * .05)) * smooth(1040, 1090, X) * smooth(1540, 1480, X), '#0c2f36'); x.restore();
    low(1560, 2040, 178, 206, X => (6 + 5 * Math.exp(-(((X - 1720) / 90) ** 2)) + 6 * Math.exp(-(((X - 1900) / 80) ** 2)) + 1.3 * Math.sin(X * .043)) * smooth(1560, 1620, X) * smooth(2040, 1960, X), '#0d2c31'); x.restore(); }
  /* 4. the landward rise: 0..1024 x 680..1016, ground line at 1000. Dark scrub, a few lit houses, Norfolk pines */
  { const w = 1016, top = X => 20 + 116 * smooth(1000, 120, X) + 9 * Math.sin(X * .013) + 5 * Math.sin(X * .047); x.save(); x.beginPath(); x.rect(0, 672, 1024, 346); x.clip(); dab(x, 200, w - 130, 460, 130, '#a8652a', .30);
    pine(92, w - top(92), 150); pine(262, w - top(262), 122); pine(312, w - top(312), 142); pine(560, w - top(560), 92); pine(604, w - top(604), 74); house(24, 62, 34, w, top); house(140, 86, 40, w, top); house(368, 74, 32, w, top); house(470, 58, 27, w, top); house(668, 48, 22, w, top); house(790, 38, 18, w, top);
    scrub(0, 1024, w, top, 260); x.restore(); }
  /* 5. scrub bushes for the near land side: four, 256 wide, 1024..2048 x 760..1016 */
  for (let i = 0; i < 4; i++) { const X = 1152 + i * 256, w = 1012; x.save(); x.beginPath(); x.rect(X - 126, 762, 252, 252); x.clip(); for (let j = 0; j < 150; j++) { const a = R() * 3.1416, r = Math.sqrt(R()), px = X + Math.cos(a) * r * 104, py = w - 6 - Math.sin(a) * r * (120 + 40 * Math.sin(i * 2 + px * .03)), u = 1 - (w - py) / 170; dab(x, px, py, 13 + R() * 16, 10 + R() * 12, j < 110 ? '#041316' : R() < .5 ? '#1d3d38' : '#0c2829', j < 110 ? .9 : .5); }
    for (let j = 0; j < 90; j++) { const a = .15 + R() * 2.84, r = .72 + R() * .36, px = X + Math.cos(a) * r * 100, py = w - 6 - Math.sin(a) * r * (122 + 34 * Math.sin(i * 2 + px * .03)), q = a + (R() - .5) * 1.1, l = 8 + R() * 16; line([[px, py], [px + Math.cos(q) * l, py - Math.abs(Math.sin(q)) * l]], 1.6 + R() * 2, R() < .35 ? '#2b4f47' : '#07191b'); } x.restore(); }
  return tex(c);
}
function cards(map) {
  const p = [], a = [], uv = [], ix = [], quad = (b, w, y0, y1, D, r, kind) => { // b, w = bearing and width in degrees; y in degrees up. kind 1 = the port, whose place and size come from uCran
    const o = p.length / 3; for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { p.push(b + (i - .5) * w, j ? y1 : y0, D); a.push(kind, i - .5, j); uv.push((r[0] + (i ? r[2] : 0)) / AT[0], 1 - (r[1] + (j ? 0 : r[3])) / AT[1]); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  /* bearing grows leftwards in the picture, so widths are negative to keep the paintings the right way round */
  for (const [b, w] of SHIPS) quad(b, -w * 1.12, -.03, .44 * w / 1.7, 2300, [1040, 20, 400, 96], 0);
  quad(-46.5, -30, -.03, 1.30, 2500, [1040, 124, 1000, 48], 0); quad(17.5, -10, -.03, .50, 2700, [1040, 178, 500, 28], 0); quad(74.5, -10, -.03, .58, 2600, [1560, 178, 480, 28], 0);
  quad(107.0, -34, -.02, 2.1, 2600, [0, 500, 2048, 142], 0); quad(0, 0, 0, 0, 2200, [0, 12, 836, 420], 1);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('aA', new T.Float32BufferAttribute(a, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  const o = new T.Mesh(g, mat({ uMap: { value: map } }, `attribute vec3 aA; varying vec2 vU; uniform vec4 uCran; void main(){ vU=uv; float b=radians(position.x), D=position.z; vec3 P=vec3(-sin(b)*D,.6+radians(position.y)*D,-cos(b)*D); if(aA.x>.5){ vec2 n=normalize(uCran.xy); P=vec3(uCran.x+n.y*aA.y*uCran.z,-.7+(aA.z-.004)*uCran.w,uCran.y-n.x*aA.y*uCran.z); } gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`, `
    uniform sampler2D uMap; varying vec2 vU; void main(){ vec4 q=texture2D(uMap,vU); float l=max(q.r,q.g); q.rgb*=mix(1.,.35+.65*smoothstep(.35,.75,l),uDim); gl_FragColor=q; }`, { transparent: true, premultipliedAlpha: true, depthWrite: false, side: T.DoubleSide })); o.renderOrder = -90; o.frustumCulled = false; return o;
}
/* the land side, only in the picture once the camera is nearly ahead: ground, the rise, bushes along the verge */
function land(map) {
  const g = new T.Group(), rows = [[9, 0], [9.05, .1], [10, .22], [13, .6], [20, 1.1], [40, 1.8], [90, 2.4], [240, 3]], X = nodes(-900, 40, 60, 4.4), p = [], ix = []; for (const x of X) for (const [z, y] of rows) p.push(x, y, z); const n = rows.length; for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  p.push(-428, -.03, -4, -428, -.03, 14, -1400, -.03, -4, -1400, -.03, 14); const o = X.length * n; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); // what the road runs away into
  const G1 = new T.BufferGeometry(); G1.setAttribute('position', new T.Float32BufferAttribute(p, 3)); G1.setIndex(ix);
  const m = new T.Mesh(G1, mat({}, 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', `varying vec3 vP; void main(){ vec2 q=vec2(vP.x+uD,vP.z); float far=length(vP-cameraPosition); vec4 n=texture2D(uNz,q*vec2(${pm(.05)},.06)), k=mix(texture2D(uNz,q*vec2(${pm(.31)},.22)),vec4(.5),smoothstep(12.,60.,far)); float e=lampE(vP.x); vec3 c=mix(vec3(.010,.036,.038),vec3(.050,.098,.085),smoothstep(.42,.75,n.r*.6+k.b*.5)); c+=vec3(.15,.085,.036)*exp(-(vP.z-9.)/2.)*(exp(-e*e/14.)+.25)*uLampI*(.3+.8*k.r); c=mix(c,skyLow(1.7)*.5,smoothstep(120.,900.,far)*.8); c*=mix(1.,.3,uDim); gl_FragColor=vec4(c+grit(),1.); }`, { side: T.DoubleSide })); m.frustumCulled = false; g.add(m);
  /* the rise stands still, 430 m off. Bushes along the verge: one in every GAP metres of ground. A slot always holds the same distance from the bike, far ones first, and takes its bush from the ground passing under it, so they paint back to front for ever */
  const N = 66, GAP = 5, v = [], uv = [], ix2 = [], card = (x, y, z, w, r) => { const o = v.length / 4; for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { v.push(x, y, z, w); uv.push(i, j, ...r); } ix2.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  card(-1, -1, 108.4, 68.9, [1040, 236, 1008, 256]); card(-1, -1, 39, 70, [0, 672, 1024, 340]); for (let i = N - 1; i >= 0; i--) card(i, 0, 0, 0, [1026, 762, 250, 250]);
  const G2 = new T.BufferGeometry(); G2.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(v.length / 4 * 3), 3)); G2.setAttribute('aB', new T.Float32BufferAttribute(v, 4)); G2.setAttribute('aU', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new Float32Array(uv), 6), 2, 0)); G2.setAttribute('aR', new T.InterleavedBufferAttribute(G2.attributes.aU.data, 4, 2)); G2.setIndex(ix2);
  const b = new T.Mesh(G2, mat({ uMap: { value: map } }, `attribute vec4 aB,aR; attribute vec2 aU; varying vec2 vU; varying vec3 vP; uniform vec2 uRise; void main(){ float u=aU.x, X=aR.x;
      if(aB.x<0.) vP=vec3(-430.,-1.+aU.y*aR.w*.08824*uRise.y,4.+(aB.z-(aU.x-.5)*aB.w-4.)*uRise.x);
      else { float c=uD/${GAP}., n=mod(floor(c)+aB.x*-1.-3.,${LOOP / GAP}.), x=(-fract(c)-aB.x-2.)*${GAP}., h1=hs(vec2(n,1.)), h2=hs(vec2(n,2.)), h3=hs(vec2(n,3.)), h4=hs(vec2(n,4.)), w=2.4+h1*3.6; X+=floor(h2*4.)*256.; if(h3<.5) u=1.-u; vP=vec3(x+h4*4.,-.15+aU.y*w*(.42+h3*.26),10.6+w*.5+h4*h2*7.-(aU.x-.5)*w); } // seen from up the road: picture right = -z
      vU=vec2((X+u*aR.z)/${AT[0]}.,1.-(aR.y+(1.-aU.y)*aR.w)/${AT[1]}.); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`, `uniform sampler2D uMap; varying vec2 vU; varying vec3 vP; void main(){ vec4 q=texture2D(uMap,vU); float far=-vP.x, near=1.-smoothstep(60.,200.,far); float e=lampE(vP.x); q.rgb+=q.a*(vec3(.16,.085,.03)*smoothstep(12.5,9.5,vP.z)*(exp(-e*e/20.)+.3)*uLampI*near+skyLow(1.7)*.10*smoothstep(100.,420.,far)); float l=max(q.r,q.g); q.rgb*=mix(1.,.3+.7*smoothstep(.4,.8,l),uDim); gl_FragColor=q*smoothstep(-325.,-290.,vP.x>-400.?vP.x:0.); }`, { transparent: true, premultipliedAlpha: true, depthWrite: false, side: T.DoubleSide })); b.renderOrder = -60; b.frustumCulled = false; g.add(b); return g;
}

/* ---------- thrown water: the wave that goes up behind the bike at the change, and the swell breaking on the groyne. One painted plume, a few big quads, one draw ---------- */
function plume(dab) {
  const W = 1024, H = 512, c = cv(W, H), x = c.getContext('2d'), R = rng(17), gauss = () => (R() + R() + R()) / 1.5 - 1; x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'screen'; // red = body of the water, green = bright torn edges, blue = loose drops
  for (let i = 0; i < 46; i++) { const X = 60 + R() * 904, e = Math.sin(Math.PI * clamp((X - 30) / 964)) ** .7, r = 40 + R() * 70; dab(x, X, H - 10 - R() * 190 * e, r * 1.2, r, '#ff0000', .20); } // mist
  for (let i = 0; i < 44; i++) { const X = 70 + i / 43 * 884 + gauss() * 22, e = Math.sin(Math.PI * clamp((X - 30) / 964)) ** .7, lean = (X - 512) * .34 + gauss() * 60, h = (150 + 300 * e) * (.45 + R() * .62), n = 30, w0 = 26 + R() * 18; // jets: thick at the foot, thinning to a point as they climb and lean out
    for (let j = 0; j < n; j++) { const u = j / n, y = H - 4 - h * u, px = X + lean * u * u, r = w0 * (1 - u * .86) * (.75 + R() * .5); dab(x, px + gauss() * 5, y, r, r * 1.9, '#ff0000', .30 * (1 - u * .35)); if (j % 2) dab(x, px - r * .25 + gauss() * r * .4, y, r * .30, r * 1.0, '#00ff00', .42); }
    for (let j = 0; j < 14; j++) { const u = .7 + R() * .5, px = X + lean * u * u + gauss() * 20, y = H - h * u, r = 1.1 + R() * R() * 3.8; dab(x, px, y, r, r * 1.5, '#ff6000', .8); } }
  for (let i = 0; i < 900; i++) { const u = R() ** 1.3, X = 30 + R() * 964, q = Math.sin(Math.PI * clamp((X - 20) / 984)) ** .6, y = H - (20 + 470 * u * q), r = .8 + R() * R() * 2.0; dab(x, X, y, r, r * 1.4, '#0000ff', 1); }
  const t = tex(c); t.premultiplyAlpha = false; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; return t;
}
/* aA = which (0 wave behind the bike, 1 splash on the groyne), lag, u, v.  aB = x, z, width, height */
function water(dab) {
  const p = [], a = [], b = [], ix = [], add = (kind, lag, x, z, w, h, fl) => { const o = p.length / 3; for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { p.push(0, 0, 0); a.push(kind, lag, fl ? 1 - i : i, j); b.push(x + (i - .5) * w, z, w, j * h); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  add(0, .06, -.2, -4.9, 9.4, 4.1, 1); add(0, .03, .7, -4.3, 8.2, 3.1, 0); add(0, 0, -.9, -3.6, 6.6, 1.9, 1);
  add(1, .95, 74, 25, 62, 44, 1); add(1, .75, 37, 29, 54, 36, 0); add(1, .35, 10, 28, 40, 18, 1); add(1, .58, 96, 14, 56, 36, 0); // lags chosen so one is up when the film is held at any of its three stops
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('aA', new T.Float32BufferAttribute(a, 4)); g.setAttribute('aB', new T.Float32BufferAttribute(b, 4)); g.setIndex(ix);
  const o = new T.Mesh(g, mat({ uMap: { value: plume(dab) }, uB: { value: -1 }, uHero: { value: new T.Matrix4() } }, `attribute vec4 aA,aB; uniform float uB; uniform mat4 uHero; varying vec2 vU; varying vec4 vI; varying vec3 vP;
    void main(){ vU=aA.zw; vec3 P; float l, seed=0.;
      if(aA.x<.5){ l=uB<0.?-1.:clamp((uB-aA.y)/(1.-aA.y),0.,1.); l=min(1.,l*1.45); float up=1.-pow(1.-min(1.,l*2.6),2.6), dn=smoothstep(.36,1.,l); P=vec3(aB.x*(.72+.38*sqrt(max(l,0.)))-1.6*l,-.10+aB.w*(up*1.0-dn*dn*.45)-dn*dn*.5,0.); vec2 f=normalize(cameraPosition.xz-vec2(0.,aB.y)); P=vec3(P.x*f.y,P.y,aB.y-P.x*f.x); if(uB<0.) P=vec3(0.,-50.,0.); }
      else { float c=uT/3.44+aA.y; seed=mod(floor(c),80.); l=fract(c); float up=1.-pow(1.-min(1.,l*3.2),2.4), dn=smoothstep(.22,1.,l), big=.55+.6*fract(sin(seed*12.9+aA.y*78.2)*437.5); P=(uHero*vec4(aB.x,aB.w*big*(up-dn*dn*.55)-1.5-dn*4.,aB.y,1.)).xyz; if(P.z>-8.5) P.y-=30.; }
      vI=vec4(aA.x,l,seed,aA.y); vP=P; gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`, `
    uniform sampler2D uMap; varying vec2 vU; varying vec4 vI; varying vec3 vP;
    void main(){ float l=vI.y; if(l<=0.||l>=1.) discard; vec2 u=vU; float foot=vI.x<.5?smoothstep(.0,.05,u.y-.10*texture2D(uNz,vec2(u.x*2.3+vI.w*7.,.7)).r+.012):1.; vec4 n=texture2D(uNz,u*vec2(1.1,.5)+vec2(vI.w,l*.18)), m=texture2D(uNz,u*vec2(3.1,1.3)+vec2(vI.w+.3,l*.4)); u+=(vec2(n.r,m.r)-.5)*vec2(.016,.03)*(.5+l*2.); u.y=clamp(u.y,.004,.996);
      vec3 q=texture2D(uMap,u).rgb; float gone=mix(0.,.95,smoothstep(.12,1.,l)), rag=m.r*.5+n.r*.5; // it thins from the top and tears as it falls
      float body=smoothstep(gone*.9,gone*.9+.62,q.r*(1.15-.35*rag)), edge=smoothstep(gone,gone+.5,q.g), dr=q.b*smoothstep(.02,.16,l)*smoothstep(1.,.5,l), a=clamp(body*1.02+edge*.42+dr*.85,0.,1.)*smoothstep(1.,.62,l)*smoothstep(0.,.10,vU.x)*smoothstep(1.,.90,vU.x)*smoothstep(1.,.93,vU.y)*foot;
      float lit=clamp(q.r*.52+edge*.55+dr*.6+(m.r-.5)*.55+.06,0.,1.); vec3 c=mix(vec3(.10,.245,.265),vec3(.47,.66,.66),smoothstep(.05,.52,lit)); c=mix(c,vec3(.95,.985,.94),smoothstep(.45,.98,lit));
      if(vI.x<.5){ float w=exp(-pow((vP.x+.1)/2.3,2.))*smoothstep(2.6,.1,vP.y)*smoothstep(.72,.12,l); vec3 o=mix(vec3(.30,.16,.10),vec3(.90,.54,.28),smoothstep(.0,.55,lit)); o=mix(o,vec3(1.,.93,.80),smoothstep(.45,.95,lit)); c=mix(c,o,w*.66*max(uLampI,uFlash)); c+=vec3(1.,.66,.34)*uFlash*.20*w; } else { c*=.92*mix(1.,.6,uDim); a*=.9; }
      gl_FragColor=vec4(c+grit(),a); }`, { transparent: true, depthWrite: false, side: T.DoubleSide })); o.renderOrder = -20; o.frustumCulled = false; return o;
}
/* white water washing round the foot of the groyne: a flat skirt in the groyne's own units */
function skirt() {
  const n = 96, p = [], a = [], ix = [], out = (s, k) => { const L = 98, u = -190 + s * (L + 190) * 2; // down one side, round the end, back up the other
      const r = v => (6 + crest(v) * 1.22) * (v < 60 ? 1 : 1) + k; if (s < .47) { const v = mix(-190, 84, s / .47); return [v, r(v)]; } if (s > .53) { const v = mix(84, -190, (s - .53) / .47); return [v, -r(v)]; } const t = (s - .47) / .06 * Math.PI, e = r(84); return [84 + Math.sin(t) * (18 + k), Math.cos(t) * e]; };
  for (let i = 0; i <= n; i++) for (const [j, k] of [[0, -9], [.4, 1], [.7, 8], [1, 19]]) { const [x, z] = out(i / n, k); p.push(x, .25, z); a.push(i / n * 40, j); }
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const o = i * 4 + j; ix.push(o, o + 1, o + 4, o + 1, o + 5, o + 4); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('aS', new T.Float32BufferAttribute(a, 2)); g.setIndex(ix);
  const o = new T.Mesh(g, mat({}, 'attribute vec2 aS; varying vec2 vS; varying vec3 vP,vL; void main(){ vS=aS; vL=position; vec4 w=modelMatrix*vec4(position,1.); w.y-=smoothstep(-8.5,-6.,w.z)*30.; vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', `varying vec2 vS; varying vec3 vP,vL;
    void main(){ float l=texture2D(uNz,vL.xz*.018+vec2(0.,uT*${ps(.02)})).g, n=texture2D(uNz,vL.xz*.011-uT*${ps(.012)}).r, s=.5+.5*sin(uT*${ws(1.85)}+vS.x*.55), reach=.42+.34*s+.5*(n-.5), a=smoothstep(reach+.10,reach-.22,vS.y)*smoothstep(.10,.55,l*.75+n*.5+.35*(1.-vS.y))+smoothstep(.09,.0,abs(vS.y-reach))*.7;
      vec3 c=mix(vec3(.30,.48,.48),vec3(.82,.94,.89),smoothstep(.2,.8,l*.6+n*.5)); c*=mix(1.,.55,uDim); gl_FragColor=vec4(c+grit(),clamp(a,0.,1.)*.92); }`, { transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); o.renderOrder = -25; o.frustumCulled = false; return o;
}

export function makePlace() {
  const group = new T.Group(), dab = makeBrushes(); G.uNz.value = noise();
  group.add(sky(dab), sea(), shore(), surf());
  const hero = new T.Group(); hero.add(new T.Mesh(rocks(), heroMat(true)), new T.Mesh(tower(), heroMat(false)), skirt()); hero.children.forEach(o => { o.frustumCulled = false; }); group.add(hero);
  const map = farPaint(dab), li = lights(), wt = water(dab); group.add(lamps(), fence(), grass(), cards(map), land(map), li, wt);
  let shape = 0;
  return {
    group,
    /* d = metres ridden, time = seconds, burst = the wave behind the bike (-1 none, 0 to 1), aspect = the screen's width over its height */
    update({ d, time, burst, aspect }) {
      if (aspect !== shape) { // a new screen shape: set the far things down once
        shape = aspect; const f = farPlaces(aspect); hero.position.set(f.x, G.uSea.value, f.z); hero.scale.setScalar(f.s); hero.rotation.y = f.turn; hero.updateMatrix(); hero.updateMatrixWorld(true); wt.material.uniforms.uHero.value.copy(hero.matrix);
        li.cab.set(f.x, G.uSea.value + 104 * f.s, f.z, f.s); G.uCran.value.fromArray(f.port); G.uRise.value.fromArray(f.rise);
      }
      G.uD.value = mod(d, LOOP); G.uT.value = mod(time, SPAN); G.uL0.value = mod(LAMP0 - d, LAMP_GAP) + LAMP_GAP; wt.material.uniforms.uB.value = burst ?? -1;
    }
  };
}
