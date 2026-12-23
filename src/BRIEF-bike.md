# bike.js: every part its own item

Read BRIEF.md first. The bike's look is approved. The mock-up had two whole bikes, old and final. The finished film takes the old bike apart, slams new parts on one at a time, then changes to the final form; and the page shows three builds (Stock, Refreshed, Final form) and lights up single parts. So every part has to be its own item, in each of its versions.

## API
`makeBike() → { group, items, fit(set), pose({ time, wheel, crank, blur, loose }) }`, plus an exported pure function `itemsFor(set) → array of item names`.

**Items.** `items[name] = { group, c, show(on), move({ x, y, z, rx, ry, rz, s }), hi(rgb, w), side(v), xray(on), box }`
- `c` = its centre [X, Y] in drawing units (use `moves.js` `c` where there is one). `move` offsets it from home about that centre: x, y, z in drawing units (y down, z towards the drive side), rx/ry/rz radians, s = scale. `move()` with nothing puts it home. It must work while wheels and cranks are turned.
- `hi`, `side` set `uHi` and `uS` of the item's own `itemUniforms()` (see `paint()` in core.js, which now takes them as its third argument in place of the old `side` option). Each item has its own materials; three.js shares the compiled programs.
- `xray(true)` draws the item through whatever covers it (battery inside the seatpost, headset inside the frame, bottom bracket).
- `box` = its bounds at rest in metres (T.Box3), for lock-on brackets.

**Names**
| Always on | Old and new versions |
|---|---|
| `frame` `fork` `seatpost` `brakes` `mechF` | `padF-old` `padR-old` `padF-new` `padR-new` |
| `lines` (cyan light lines, final form only) | `cables-old` (loose, messy) `cables-new` (fresh, still routed round the clip-ons) `cables-tidy` (clip-ons gone, short and neat; also for the carbon bar) |
| `grime` (black tape and marks: old bike only) | `chain-old` `chain-new` `chain-big` (runs over the big pulleys) |
| | `cassette-old` `cassette-new`, `bb-old` `bb-new`, `crank-old` `crank-new` (pedals included) |
| | `tyreF-old` `tyreR-old`, `tyreF-new` `tyreR-new` (plain black, fresh), `tyreF-gp` `tyreR-gp` (as on the final bike). They must sit on both kinds of wheel |
| | `wheelF-old` `wheelR-old`, `wheelF-deep` `wheelR-deep` (rim, hub, spokes and their blur) |
| | `bar-old` (with stem, a little crooked) `bar-alloy` (Tier 2: a plain black aluminium aero bar with flat wing tops and a stem, straight) `bar-carbon` (one piece, as now) |
| | `levers-old` (crooked) `levers` |
| | `tape-old` (torn, rags) `tape-new` (fresh red, wrapped on the old bar's round tops) `tape-aero` (drops only, for the alloy and carbon bars) |
| | `clipons`, `headset-old` `headset-new`, `battery-old` `battery-new` |
| | `saddle-old` (with its bag) `saddle-new`, `cages-old` `cages-new`, `mech-old` `mech-big`, `computer`, `socks` |

**`itemsFor(set)`**: `set` holds the bought part ids from `parts.js` (tier 1: pads cables chain cassette bb tyres tape crank; tier 2: handlebar clipons gp5000 headset battery saddle; tier 3: wheels carbonbar computer cages pulleys socks). `clipons` bought means the clip-ons are gone and the cables tidy. gp5000 wins over tyres, carbonbar over handlebar, pulleys give `mech-big` and, with a chain, `chain-big`. New tape on a new bar is `tape-aero`. `lines` come with `wheels`. `grime` goes once tier 1's `tape` is bought. Any mix must give a whole, joined-up bike: in the film they are bought one at a time, in the order in `cue.js`.
`fit(set)` shows exactly those, everything home, `hi` off, `side` 0, `xray` off. The lead then overrides single items to fly the old one out and the new one in, and for the last change shows both with `side(-1)` and `side(1)`.

**Dirt.** Dust is now in `paint()`: `uGrime` 0 to 1 dirties the whole bike by the item's `uG8`. Replace the dust film you had drawn on the frame with it, and set `uG8` low on new parts. Check `grime: 1` looks like a neglected bike, `0.35` like a wiped-down one.

**Pose.** `loose` 0 to 1 = how much the torn tape flaps. `blur` as before. Pedal and sock motion as before.

## Quality to add while you are in there
Close-ups are now part of the film and the page: see `PART_VIEW` in moves.js for every part's camera, about 330 to 640 drawing units across a phone. Shoot all twenty at 390x360 device size x2 (use w/h 780x720) with `key: .7, dim: .8` and fix what looks poor that close: pads, bottom bracket, cassette teeth, chain, jockey wheels, headset, battery, saddle lattice. Things that only show when pulled out (battery, headset, bottom bracket, cassette from the side) need to be whole objects.
In the exploded view each item sits alone against the night, up to 2.6 times its size.

Limits: at most 85k triangles and 90 draw calls visible in any one build, 130 calls while both show for the last change, about 350 ms to build everything here. Merge what never moves separately.
`node build.mjs dev bike bike` builds with a plain night. Write `tools/bike-test.mjs` or similar to check: `itemsFor` for every step of the film's buying order and for the three builds gives one version of each part and no gaps; `fit` and `move` leave nothing behind; `pose` is order-free; wheels turn about their hubs; the chain meets chainring, cassette and pulleys in all three versions.
Save a first working version of the new API early (the lead is waiting for it), tell nobody, then refine; keep the file working at every save.
