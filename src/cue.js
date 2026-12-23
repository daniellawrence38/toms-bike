/* Beat sheet, in ms. One clock for the picture, the lettering and the sound. */
export const CUE = {
  squeak: 1700, flap: 2700, rattle: 3500,
  freeze: 4200, scan: 4500, scanEnd: 6500,
  explode1: 7100, explode2: 9400, regroup: 11600,
  fit1: 12200, clean1: 14800, fit2: 15500, clean2: 17600,
  charge: 18100, dark: 18700, wipe: 19000, flash: 19650, reveal: 19750, board: 19950,
  swing: 21300, quarter: 23600, turn: 24000, front: 26000, total: 26000, end: 28000
};
export const ORDER1 = ['bb', 'crank', 'cassette', 'chain', 'pads', 'cables', 'tape', 'tyres'];
export const ORDER2 = ['headset', 'handlebar', 'clipons', 'battery', 'saddle', 'gp5000'];
export const HIT = {}; // when each new part lands
ORDER1.forEach((id, i) => { HIT[id] = CUE.fit1 + i * 310; });
ORDER2.forEach((id, i) => { HIT[id] = CUE.fit2 + i * 330; });
