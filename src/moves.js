/* Where things are and where they go, in the drawing's units (1600 x 900, y down, ground at 869), as seen side on. */
/* c: centre. at: where a label or a tap finds it on the bike. d, t: how far it flies out in the exploded view on wide screens and on phones. z: size when out. q: clear space round it for the label line */
export const MOVES = {
  pads:      { c: [1040, 403], at: [1040, 403], subs: { front: { c: [1040, 403], d: [500, -80], t: [400, -390] }, rear: { c: [566, 416], d: [-260, -250], t: [-236, -236] } }, z: 2.6, q: 62 },
  cables:    { c: [1060, 270], at: [1090, 280], d: [-30, -335], t: [-40, -350], z: 1, q: 74 },
  chain:     { c: [590, 656], at: [560, 572], d: [-90, 370], t: [-60, 440], z: 1, q: 16, tip: [-80, 88] },
  cassette:  { c: [400, 600], at: [400, 600], d: [-310, 425], t: [-270, 510], z: 1.35, q: 72 },
  bb:        { c: [719, 656], at: [719, 656], d: [660, 384], t: [670, 450], z: 1.7, q: 66 },
  tyres:     { c: [174, 385], at: [1184, 335], grow: 1.17, d: [0, 0], t: [0, 0], q: 6 },
  tape:      { c: [1145, 230], at: [1150, 260], d: [360, -150], t: [265, -480], z: 1.3, q: 104 },
  crank:     { c: [719, 656], at: [770, 676], d: [270, 384], t: [270, 450], z: 1, q: 100 },
  handlebar: { c: [1140, 215], at: [1120, 178], d: [180, -20], t: [190, -10], z: 1, q: 74 },
  clipons:   { c: [1150, 128], at: [1140, 140], d: [210, -285], t: [-90, -420], z: 1, q: 58 },
  gp5000:    { c: [178, 822], at: [1184, 335], grow: 1.17, d: [0, 0], t: [0, 0], q: 6 },
  headset:   { c: [1044, 275], at: [1040, 262], d: [-215, -120], t: [-215, -120], z: 1.25, q: 80, hidden: true },
  battery:   { c: [589, 230], at: [589, 230], d: [-520, 0], t: [-500, -70], z: 1.5, q: 70, hidden: true },
  saddle:    { c: [555, 140], at: [555, 116], d: [-250, -160], t: [-230, -270], z: 1.1, q: 78 },
  wheels: { c: [1184, 390], at: [1184, 600] }, carbonbar: { c: [1130, 176], at: [1120, 178] }, computer: { c: [1146, 132], at: [1146, 132] },
  cages: { c: [800, 540], at: [842, 412] }, pulleys: { c: [440, 690], at: [456, 722] }, socks: { c: [858, 640], at: [848, 610] }
};
export const EXPLODED = { d: [-30, -230, 1650, 1130], t: [44, -360, 1530, 1215] }; // the box everything fits inside when it is out
export const BOX = { x0: 118, y0: 78, w: 1350, h: 796 };                          // the box the whole bike fits inside
/* where a part's label points in the exploded view. k = 'd' or 't' */
export const spotOf = (id, k) => { const m = MOVES[id], d = m.subs ? m.subs.front[k] : m[k] || [0, 0], c = m.tip ? [m.c[0] + m.tip[0], m.c[1] + m.tip[1]] : m.c; return [c[0] + d[0], c[1] + d[1]]; };
/* the three standard camera angles. R = the part of the screen the bike may use */
export function shots(R, tall) {
  const cx = R.x + R.w / 2, cy = R.y + R.h * (tall ? .6 : .55), fit = (w, h) => Math.min(R.w / w, R.h / h);
  return { side: { az: 5, eye: .98, ux: 792, uy: 482, s: fit(1420, tall ? 900 : 930), cx, cy }, quarter: { az: 55, eye: .6, ux: 830, uy: 482, s: fit(1130, 1080), cx, cy }, front: { az: 89, eye: .46, ux: 900, uy: 470, s: fit(620, tall ? 1330 : 1130), cx, cy: R.y + R.h * (tall ? .52 : .53) } };
}
/* where the camera goes when a part is opened: [x, y, width shown, az, eye height in metres] */
export const PART_VIEW = { pads: [1050, 400, 330, 34, .72], cables: [1085, 275, 430, 38, .9], chain: [590, 640, 640, 14, .4], cassette: [420, 620, 330, 16, .38], bb: [719, 656, 330, 22, .34], tyres: [1184, 600, 640, 32, .4], tape: [1140, 215, 360, 36, .95], crank: [760, 680, 440, 18, .36], handlebar: [1115, 195, 420, 46, 1.02], clipons: [1130, 160, 440, 40, 1.08], gp5000: [1184, 600, 640, 32, .4], headset: [1044, 270, 330, 28, .86], battery: [589, 215, 360, 12, .86], saddle: [555, 130, 400, -28, 1.14], wheels: [1184, 600, 660, 36, .42], carbonbar: [1115, 195, 420, 58, 1.0], computer: [1130, 160, 330, 48, 1.12], cages: [800, 480, 420, 24, .5], pulleys: [440, 690, 330, 14, .3], socks: [850, 640, 440, 34, .42] };
