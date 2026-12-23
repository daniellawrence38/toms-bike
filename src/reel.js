/* Test page for the stage on its own. REEL.film(t), REEL.explore(o, seconds) */
import { makeStage } from './stage.js';
import { shots, EXPLODED, PART_VIEW } from './moves.js';
const c = document.querySelector('canvas'), stage = makeStage(c, { keep: true, parts: globalThis.PARTS_T });
let S; window.REEL = {
  stage, size(w, h) { const tall = h > w, film = { x: 10, y: 58, w: w - 20, h: h - 58 - 118 }, X = EXPLODED[tall ? 't' : 'd'], room = { x: 10, y: film.y + (tall ? 108 : 0), w: film.w, h: film.h - (tall ? 216 : 0) }, side = tall ? 0 : 200, s = Math.min((room.w - 2 * side) / (X[2] - X[0]), room.h / (X[3] - X[1])); c.style.width = w + 'px'; c.style.height = h + 'px'; S = shots(film, tall); stage.size(w, h, 1, { film, ex: film, tall, explodeView: { ux: (X[0] + X[2]) / 2, uy: (X[1] + X[3]) / 2, s, cx: room.x + room.w / 2, cy: room.y + room.h / 2 } }); },
  film(t) { stage.film(t); return stage.info(); },
  explore({ sec = 1.2, ...o }) { let v = S[o.at || 'side']; if (o.part) { const [ux, uy, w, az, eye] = PART_VIEW[o.part]; v = { az, eye, ux, uy, s: Math.min(innerWidth / w, innerHeight * .5 / (w * .8)), cx: innerWidth / 2, cy: innerHeight * .4 }; } if (o.az !== undefined) v = { ...v, az: o.az }; for (let i = 0; i < sec * 25; i++) stage.explore({ build: 'final', tier: 0, part: null, ...o, view: v }, 40); return stage.info(); }
};
