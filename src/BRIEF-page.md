# The page round the 3D: shell.html, style.css, ui.js, overlay.js

Read BRIEF.md first. The old page (flat drawing, white manga panels) works and Dan likes how it behaves; its look must now become the night neon one. Sources: `/tmp/claude-0/s/165914534456/scratchpad/src/` (`shell.html`, `style.css`, `ui.js`, `film.js` for captions and cost sums), built page `/home/user/toms-bike/toms-propel.html`. Old tests: `/tmp/claude-0/s/165914534456/scratchpad/v_ui.js`.

**Port, do not reinvent.** Every feature of the old page stays: film then hand-over; Skip, Replay, Sound (off by default); caption and running-cost bar during the film (A$ and US$ apart, count of unpriced, watts so far); callouts in the two exploded beats planned so no label ever covers the bike or another label; Stock / Refreshed / Final form; three tier tiles that follow the build (filled = bought and counted, hollow = what it would add); build total; watts list with sources; tap a part for its card (name, spec, why, price, status, watts, cost per watt, basis), previous, next, close; tap a tier for its callouts; Escape and arrow keys; "Prices checked 23 Dec 2026"; reduced motion as stills; focus handling; `window.PROPEL` for tests. All sums stay as they are. Nothing is invented: unknown stays TBC.
`parts.js` is pasted into its own plain `<script>` at the top of the page so Dan can edit it by hand: `PARTS`, `TIERS`, `WATT_SOURCES` and so on are globals to your code.

## The picture comes from the stage
`import { makeStage } from './stage.js'` (the lead writes it; build with the word `stub` to get `standin-stage.js`, a flat sketch with the same API):
- `makeStage(canvas)` throws if there is no WebGL: then the page must still work as a parts list, with a short line where the picture would be.
- `stage.size(W, H, dpr, L)`: L = `{ film, ex, tall, wide, side, explodeView }`, rects `{ x, y, w, h }` in px. `explodeView` = `{ ux, uy, s, cx, cy }`, the camera both exploded beats share.
- `stage.film(t)`: draws the film at t ms. `CUE`, `HIT`, `ORDER1`, `ORDER2` come from `cue.js`.
- `stage.explore(o, dt)`: call it every frame after the film. `o = { build, tier, part, view, calm }`; `view = { az, eye, ux, uy, s, cx, cy }` is where the camera should be, the stage eases to it. `stage.snap()` makes the next one a jump.
- `stage.pick(x, y, ids)` → the part under the finger or null. `stage.box(id)` → `{ x, y, w, h }` px on screen now, or null: draw the lock-on brackets from it every frame while a card is open.
- At az 0 the drawing maps straight to the screen: `x = cx + (X - ux) * s`, `y = cy + (Y - uy) * s` with positions from `moves.js` (`MOVES`, `EXPLODED`, `BOX`, `spotOf`, `PART_VIEW`), so your old callout planner carries over. Exploded beats and tier views use az 0, eye .95.
- Build the whole scene behind a short loading line, then start. Pause drawing when the tab is hidden. If frames run slow, draw fewer pixels (the `ease()` idea in the mock-up's `page.js`), never fewer frames.

## New
- **Spin the bike**: at rest in explore mode, dragging sideways turns it, az -35 to 92, with a little glide at the end. Vertical drags do nothing. A tap is still a tap (under 8 px). Also a button (44 px) that steps side, quarter, front, and left/right arrow keys when no card is open. The hint says both things in few words. `shots()` in moves.js gives the three framings; blend `ux, uy, s, cx, cy, eye` between them by angle so the bike always fits its space.
- **Final form board and signs**, as approved in the mock-up (`neon3d/page.html`, `page.js`): amber LED board "FINAL FORM" from `CUE.board`, then watt signs switching on one by one, sliding away by about `CUE.swing + 1100`. The signs are the Tier 3 parts that save watts beyond Refreshed, taken from `PARTS` (now: Deep wheels 1.6 W, Aero socks 1.3 W, Big pulleys 1.1 W).
- **Total**: "About 18 W saved / at 30 km/h, estimated" from `CUE.total`, computed from `PARTS`.
- Film captions: as before, timed by the new `CUE`. The lead's shots: 0 to `squeak` wide; `squeak` chain close-up; `flap` bar tape close-up; `rattle` wide; `freeze` time stops, camera drifts round, scanner sweeps `scan` to `scanEnd`; `explode1`, `explode2`; `regroup`; hits at `HIT[id]`; `clean1`, `clean2`; `charge` lamps die, `wipe` light runs through the outline, `flash` launch and wave; `swing` side to quarter (`quarter`), hold, `turn` to front on (`front`), hold to `end`. The caption bar steps aside for the board and total where they would compete.
- The old onomatopoeia and white panels go. If you want lettering for the hits, make it part of this world (light, signs), sparing, and never over the bike.
- Sound: keep `sound.js`; you may add a wave crash for `flash` and a low surf loop. Off by default.

## Look
Night neon: near-black teal ground (#02080b), sodium amber, tier colours red #e5142c, amber #ffae00, cyan #00d2ff (tune for contrast on black), road-sign green for the watts, warm off-white text. LED board lettering in Dela, everything else Barlow, both already in `fonts/fonts.css` (cut down to certain characters: check every character you use is in there; if you need more, say which). It should feel like the instruments and signs of a night drive, one family with the mock-up's board and signs, not white boxes painted black. No glassmorphism, no gradient text, no emoji. Filled and hollow tiles must be unmistakable. Text contrast 4.5:1 or better, also over the moving picture.

## Must hold
Portrait 390x844 and 360x640 first, then 844x390, 820x1180, 1280x720. Targets 44 px or more. Labels never overlap the bike or each other. Nothing scrolls the page. Text 13 px or larger. Animate transform and opacity only.
Write `test/ui.cjs` (Playwright, all five sizes in parallel, under a minute, plus reduced motion and no-WebGL): every button, every part card, tiles and totals against `PARTS`, overlap of callouts with each other and with the bike's box, targets, clipping, drag to spin, rotation, film captions at each cue. `node build.mjs page ui stub` builds `out/ui.html`. Look at screenshots at every size yourself and be harsh.
