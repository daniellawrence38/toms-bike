/* ============================================================
   EDIT ME: every part, price and note lives in this one array.
   aud / usd : unit price as a number, or null when there is no price yet (shows TBC)
   qty       : how many are needed (default 1)
   priceText : optional words to show instead of TBC when there is no price
   replaces  : id of a lower-tier part you would skip if you buy this one
   onTop     : true when the price is extra on top of another part, shown as +A$
   watts     : watts saved at WATT_SPEED, or null when no test was found (shows TBC)
   basis     : 'Lab test', 'Estimate', 'No change' or 'No test found'
   wattsNote : where the figure comes from, in one line
   skipWatts : true keeps a figure out of the totals (it only applies some of the time)
   ============================================================ */
const PRICES_CHECKED = '23 Dec 2026';
const WATT_SPEED = '30 km/h';
const WATT_SOURCES = [
  ['Tyres', 'Bicycle Rolling Resistance', 'https://www.bicyclerollingresistance.com/road-bike-reviews/compare/continental-grand-prix-5000-2018-vs-continental-ultra-sport-iii-2020'],
  ['Chain', 'Velo', 'https://velo.outsideonline.com/road/road-racing/how-many-watts-does-a-dirty-chain-steal/'],
  ['Handlebar', 'ENVE and Saddleback', 'https://saddleback.co.uk/blogs/journal/aero-handlebars-how-much-difference-do-they-make'],
  ['Aero socks', 'Rule 28 at Silverstone (paid for by the maker)', 'https://www.rule28.com/blogs/research-and-development/one-aero-sock-testing-vs-competitors'],
  ['Clip-ons', 'BikeRadar', 'https://www.bikeradar.com/features/tech/best-value-aero-upgrades'],
  ['Wheels', 'Cyclingnews', 'https://www.cyclingnews.com/features/wind-tunnel-tested-which-road-wheels-are-the-fastest/'],
  ['Pulleys', 'Friction Facts', 'https://www.bikeradar.com/features/friction-facts-bigger-pulleys-really-are-more-efficient'],
  ['Bottle cages', 'Cyclingnews', 'https://www.cyclingnews.com/features/wind-tunnel-tested-where-should-you-carry-your-bottles/'],
  ['Bottom bracket', 'Enduro Bearings', 'https://themtblab.com/2023/04/enduro-bearings-bottom-bracket-test-report.html']
];
const TIERS = {
  1: { name: 'Needs replacing',         short: 'Needs replacing' },
  2: { name: 'Nice to replace',         short: 'Nice to replace' },
  3: { name: 'Unnecessary upgrades',    short: 'Unnecessary upgrades' }
};
const PARTS = [
  { id: 'pads', tier: 1, name: 'Brake pads', short: 'Brake pads', spec: 'Shimano R55C4', aud: 20, usd: null,
    why: 'Worn pads take longer to stop you and wear the rim’s brake track.', status: 'To buy',
    watts: 0, basis: 'No change', wattsNote: 'This one is about stopping.' },
  { id: 'cables', tier: 1, name: 'Brake cables and housing', short: 'Brake cables', spec: 'Shimano stainless set', aud: 22.99, usd: null,
    why: 'Old cable drags inside its housing, so the brakes feel heavy and vague.', status: 'To buy',
    watts: 0, basis: 'No change', wattsNote: 'This one is about stopping.' },
  { id: 'chain', tier: 1, name: 'Chain', short: 'Chain', spec: 'Shimano CN-HG701-11', aud: 42.99, usd: null,
    why: 'It’s dry and squeaking. A worn chain also chews through a fresh cassette.', status: 'To buy',
    watts: 2.5, basis: 'Estimate', wattsNote: 'At 250 W, a clean chain lost 5 to 7 W and a dirty one 8 to 13 W. Scaled to 30 km/h.' },
  { id: 'cassette', tier: 1, name: 'Cassette', short: 'Cassette', spec: '11-25t', aud: null, usd: null, priceText: 'Matt’s garage',
    why: 'A new chain can skip on worn sprockets, so change both together.', status: 'Matt has one in his garage',
    watts: 0, basis: 'No change', wattsNote: 'It saves nothing by itself, but the new chain needs it.' },
  { id: 'bb', tier: 1, name: 'Bottom bracket', short: 'Bottom bracket', spec: 'Shimano SM-BB72-41B', aud: 55, usd: null,
    why: 'The crank turns on these bearings. Worn ones creak, drag and let it wobble.', status: 'To buy',
    watts: .3, basis: 'Estimate', wattsNote: 'One lab found half a watt between a good and a poor one. Scaled to 30 km/h.' },
  { id: 'tyres', tier: 1, name: 'Tyres and tubes', short: 'Tyres + tubes', spec: 'Continental Grand Sport Race 25 mm', aud: 100, usd: null,
    why: 'Old rubber hardens, cuts easily and loses grip. This is the safety buy.', status: 'To buy',
    watts: null, basis: 'No test found', wattsNote: 'No published test turned up for this tyre.' },
  { id: 'tape', tier: 1, name: 'Bar tape and end plug', short: 'Bar tape + plug', spec: null, aud: 20, usd: null,
    why: 'The tape is shredded and held on with electrical tape. The bar end is open.', status: 'To buy',
    watts: null, basis: 'No test found', wattsNote: 'No published test turned up for flapping tape.' },
  { id: 'crank', tier: 1, name: 'Crank', short: 'Crank', spec: 'Shimano Ultegra 2x', aud: null, usd: null, priceText: 'TBC',
    why: 'Possible Shimano recall. If this crank is covered, the replacement is free.', status: 'Check the recall first',
    watts: 0, basis: 'No change', wattsNote: 'A recall swap is like for like.' },

  { id: 'handlebar', tier: 2, name: 'Handlebar', short: 'Handlebar', spec: 'Vision TriMax Aero alloy', aud: null, usd: 85,
    why: 'An aero bar to suit an aero frame, and a clean start once the clip-ons go.', status: 'Priced in US dollars',
    watts: 2, basis: 'Estimate', wattsNote: 'A tunnel test of an aero bar showed 1 to 3 W at 30 km/h.' },
  { id: 'clipons', tier: 2, name: 'Remove clip-on aero bars', short: 'Clip-ons off', spec: 'Tidy the cables while you’re there', aud: null, usd: null,
    why: 'Less clutter and less weight up front, with shorter, neater cable runs.', status: 'A job, not a part',
    watts: -20, skipWatts: true, basis: 'Estimate', wattsNote: 'Clip-ons save about 20 W whenever Tom is down on them. Taking them off gives that up.' },
  { id: 'gp5000', tier: 2, name: 'Tyre step-up', short: 'Tyre step-up', spec: 'Continental GP5000 25 mm', aud: 50, usd: null, onTop: true,
    why: 'The nicer tyre. This is the extra you’d pay on top of the A$100 for Tier 1 tyres.', status: 'Extra on the Tier 1 tyres',
    watts: 9, basis: 'Lab test', wattsNote: 'Two tyres against the Ultra Sport III, a cheaper training tyre.' },
  { id: 'headset', tier: 2, name: 'Headset bearings', short: 'Headset', spec: null, aud: null, usd: null,
    why: 'Turn the bars with the front wheel up. If it feels notchy, change them.', status: 'Only if rough',
    watts: 0, basis: 'No change', wattsNote: 'This one is about steering.' },
  { id: 'battery', tier: 2, name: 'Di2 battery', short: 'Di2 battery', spec: null, aud: 150, usd: null,
    why: 'It powers the electronic shifting. Test it before spending anything.', status: 'Only if it fails testing',
    watts: 0, basis: 'No change', wattsNote: 'It only runs the shifting.' },
  { id: 'saddle', tier: 2, name: 'Saddle', short: 'Saddle', spec: 'Carbon, 3D printed', aud: 65, usd: null,
    why: 'A printed lattice in place of old foam.', status: 'To buy',
    watts: 0, basis: 'No change', wattsNote: 'This one is about comfort.' },

  { id: 'wheels', tier: 3, name: 'Deep carbon rim-brake wheels', short: 'Carbon wheels', spec: null, aud: 620, usd: null,
    why: 'Deeper, faster, louder. Carbon rims need carbon-specific pads, so check before fitting the R55C4s.', status: 'Pure want',
    watts: 1.6, basis: 'Estimate', wattsNote: 'Tom’s rims are already deep, so the gain is small. From shallow rims it’s about 5 W.' },
  { id: 'carbonbar', tier: 3, name: 'Carbon aero handlebar', short: 'Carbon bar', spec: null, aud: 150, usd: null, replaces: 'handlebar',
    why: 'A one-piece carbon wing. Buy this or the Tier 2 alloy bar, not both.', status: 'Instead of the Tier 2 bar',
    watts: 2, basis: 'Estimate', wattsNote: 'The same as the alloy aero bar. The shape saves the watts, not the carbon.' },
  { id: 'computer', tier: 3, name: 'Bike computer', short: 'Bike computer', spec: null, aud: 100, usd: null,
    why: 'Proof of how fast the other upgrades made it.', status: 'Pure want',
    watts: 0, basis: 'No change', wattsNote: 'It only measures the rest.' },
  { id: 'cages', tier: 3, name: 'Carbon bottle cages', short: 'Carbon cages', spec: 'Price is for the pair', aud: 30, usd: null,
    why: 'They hold a bottle exactly as well as the ones already on there.', status: 'Pure want',
    watts: 0, basis: 'No change', wattsNote: 'Empty cages cost about half a watt in the tunnel, so there’s almost nothing to save.' },
  { id: 'pulleys', tier: 3, name: 'Oversized pulley wheels', short: 'Big pulleys', spec: null, aud: 80, usd: null,
    why: 'Bigger jockey wheels bend the chain less, so it runs with less friction.', status: 'Pure want',
    watts: 1.1, basis: 'Estimate', wattsNote: 'A big-pulley system saved 1.8 W at 250 W. Scaled to 30 km/h. A cheaper set may save less.' },
  { id: 'socks', tier: 3, name: 'Aero socks', short: 'Aero socks', spec: null, aud: 40, usd: null,
    why: 'Ribbed fabric to calm the air around Tom’s ankles. Tom’s ankles not included.', status: 'Pure want',
    watts: 1.3, basis: 'Lab test', wattsNote: 'Two good pairs saved 1.1 and 1.6 W at 30 km/h. Some pairs save almost nothing.' }
];
