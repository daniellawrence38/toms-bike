/* The page round the film: layout, lettering, controls. */
import { BEAT as B, ramp } from './core.js';
import { makeFilm } from './film.js';
const $ = q => document.querySelector(q), stage = $('#stage'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const CALLS = [['GP5000 tyres', 9], ['Carbon aero bar', 2], ['Deep wheels', 1.6]];
$('#sg').innerHTML = CALLS.map(([n, w]) => `<div class="sg"><i></i><div><b>${n}</b><span>${w} W</span></div></div>`).join('');
const HOLD = { side: 5000, quarter: 8000, front: 11900 };
let sharp = 1, slow = [], film = null, t = calm ? HOLD.front : 0, last = 0, playing = !calm, W = 0, H = 0;

const T3 = (e, x, y) => { e.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; }, vis = (e, v) => { if (e._v !== v) { e._v = v; e.style.visibility = v ? 'visible' : 'hidden'; } }, op = (e, v) => { v = +v.toFixed(3); if (e._o !== v) { e._o = v; e.style.opacity = v; } };
const board = $('#board'), sg = $('#sg'), signs = [...document.querySelectorAll('.sg')], tot = $('#tot'), veil = $('#veil');
let tall = true;
function text(t) {
  const a = ramp(t, B.title - 60, B.title + 230, 'out'), z = ramp(t, B.quarter - 1150, B.quarter - 750, 'in'), on = a > 0 && z < 1, sw = t > B.title + 230 ? Math.exp(-(t - B.title - 230) / 160) * Math.sin((t - B.title - 230) / 52) : 0;
  vis(board, on); vis(sg, on);
  if (tall) { T3(board, (W + 20) * (1 - a) - sw * 5, -(board.offsetTop + board._h + 20) * z); T3(sg, (W + 60) * (1 - ramp(t, B.title + 20, B.title + 330, 'out')) - sw * 5, -(sg._y + sg._h + 20) * z); }
  else { T3(board, 0, -(board._y + board._h + 20) * (1 - a + z) + sw * 5); T3(sg, (sg._w + 40) * (1 - a + z) - sw * 4, 0); }
  signs.forEach((e, i) => { const u = t - B.calls[i]; e.classList.toggle('on', u >= 0); e.style.transform = u > 0 && u < 700 ? `rotate(${(Math.exp(-u / 120) * Math.sin(u / 38) * 1.6).toFixed(3)}deg)` : ''; });
  const i = ramp(t, B.total, B.total + 260, 'out'); vis(tot, i > 0); op(tot, ramp(t, B.total, B.total + 120)); T3(tot, tall ? (W * .5) * (1 - i) : -(tot._w + 30) * (1 - i), 0);
  op(veil, Math.max(1 - ramp(t, 0, 260), ramp(t, B.out, B.end - 40)));
}
function draw() { if (!film) return; text(t); film.render(t); }
function size() {
  W = stage.clientWidth; H = stage.clientHeight; if (!film || !W || !H) return; tall = H > W * 1.05; document.body.classList.toggle('tall', tall); const low = !tall && H < 420;
  for (const e of [board, sg, tot]) { e.style.transform = ''; e._y = e.offsetTop; e._h = e.offsetHeight; e._w = e.offsetWidth; }
  const top = tall ? (sg._y + sg._h + 14) / H : .05;
  film.size(W, H, Math.min(window.devicePixelRatio || 1, W > 700 ? 1.5 : 2) * sharp, tall ? { side: { cx: .5, cy: Math.max(.6, top + .24), w: .95, h: .5 }, front: { cx: .5, cy: Math.min(.495, (H - 26 - tot._h) / H - .368), w: .9, h: .5 } } : { side: { cx: .5, cy: .53, w: low ? .5 : .54, h: .74 }, front: { cx: .5, cy: .5, w: .54, h: .74 } }); draw();
}
function press(on) { playing = on; last = 0; $('#play').setAttribute('aria-label', on ? 'Pause' : 'Play'); if (on) mark(null); }
function mark(k) { document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k)); }
$('#play').onclick = () => { if (!playing && t >= B.end - 60) t = 0; press(!playing); };
$('nav').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (!k || !film) return; press(false); mark(k); t = HOLD[k]; draw(); };
/* if a phone cannot keep up, draw fewer pixels rather than drop frames */
function ease(ms) { if (ms > 250) return; slow.push(ms); if (slow.length < 45) return; const m = slow.sort((a, b) => a - b)[22]; slow = []; if (m > 21 && sharp > .5) { sharp = Math.max(.5, sharp * (m > 32 ? .7 : .84)); size(); } }
function tick(now) { if (playing && !document.hidden) { if (last) { ease(now - last); t = (t + Math.min(50, now - last)) % B.end; draw(); } last = now; } else last = 0; requestAnimationFrame(tick); }
(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(() => requestAnimationFrame(() => {
  try { film = makeFilm($('canvas'), { keep: location.hash === '#keep' }); } catch (e) { console.warn('3D could not start', e); document.body.classList.add('no3d'); $('#wait').textContent = 'This needs 3D graphics, which are switched off in this browser.'; window.READY = true; return; }
  size(); for (const w of [1000, 3000, 3900, 8000, 11900]) film.render(w); draw(); // meet every shader and shape once now, so nothing stalls mid-film
  stage.classList.add('ready'); press(playing); if (calm) mark('front'); let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(size, 100); }); $('canvas').addEventListener('webglcontextlost', e => { e.preventDefault(); film = null; $('#wait').textContent = 'The 3D view stopped. Reload the page to start it again.'; stage.classList.remove('ready'); }); requestAnimationFrame(tick); window.READY = true;
})));
window.CB = { seek(ms) { press(false); t = ms; draw(); return film && film.R.info.render; }, get t() { return t; }, get playing() { return playing; }, get film() { return film; }, get sharp() { return sharp; } };
