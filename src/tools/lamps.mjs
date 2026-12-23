// node tools/lamps.mjs   where the nearest street lamp is (metres ahead of the bike) at moments of the film
globalThis.document = { createElement: () => ({ getContext: () => ({}) }) };
const f = await import('../film.js'), c = await import('../core.js');
console.log([0, 300, 600, 900, 1200, 1700, 2100, 2700, 3100, 3500, 3800, 4200, 19600, 19750, 19900, 20200, 20600, 21300, 22000, 22500, 23000, 23600, 24000, 24500, 25000, 25500, 26000, 27000, 28000].map(t => `${t}:${c.lampX(f.distAt(t))[0].toFixed(1)}`).join('  '));
