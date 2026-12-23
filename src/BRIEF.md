# Tom's Propel in 3D at City Beach: shared brief

A single HTML page about Dan's brother Tom's red 2015 aero road bike: a 28-second film (tired bike, scan, exploded view, parts slam in by tier, final form, camera swing to front on), then a bike you can tap around to see each part's price and watts. Dan approved the "night neon at City Beach" look in the mock-up ("otherwise looks great"), with one fault to fix: the background misbehaved while the camera turned.

## Files and who owns them
| File | Owner |
|---|---|
| `core.js` scale, light, `paint()`, camera; `cue.js` timing; `moves.js` where parts go; `road.js`; `film.js`, `stage.js`; `build.mjs`, `dev.js`, `tools/shot.cjs` | lead |
| `bike.js` | bike |
| `place.js` | place |
| `shell.html`, `style.css`, `ui.js`, `overlay.js` | page |
| `parts.js`, `sound.js` | copied from the old page, leave the data alone |

Edit only your own files; put helper scripts in `tools/` with your owner name first (`tools/place-…`). If you need a change in someone else's file, say so in your report. Read `core.js` and `moves.js` first: they are the contract (metres, axes, camera, light uniforms, `paint`).
Lead's folder is a git repository: do not run git, do not touch anything outside `/home/user/toms-bike/src/`. The mock-up Dan approved is `/tmp/claude-0/s/165914534456/scratchpad/neon3d/` (read only; `out/city-beach.html`).

## Look
Airbrushed 90s night-drive anime cel. Dark teal night, sodium-orange street light, one red bike, cyan only as thin light lines on the final bike. Deep blacks, soft airbrush gradients, crisp silhouettes, thin rim light. Never a grey CAD render or a three.js demo. No logos, no brand names on the bike, no existing characters.

## Rules for the 3D
- All made in code: no image files, no network, no new npm packages. Import three only through `./core.js`.
- `update()` and `pose()` are pure functions of their arguments: same input, same picture, in any order. `rng(seed)`, never Math.random or Date.
- Nothing is allocated, painted or uploaded per frame. It must run at 60 fps on a mid-range phone, 390 px wide at device ratio 2.
- Everything is drawn a second time from a mirrored camera for the wet road, so shaders use `cameraPosition`, never a camera handed in.
- Frame rate cannot be measured here (software GPU). Keep to the triangle and draw-call limits.

## Checking
`node build.mjs dev NAME bike|place` then `NAME=NAME node tools/shot.cjs shots/x.png COLS WxH '{"view":"side"}' '{"view":"front","d":80}' …` and look at the PNG. `dev.js` lists every option. Look often, at 390x645, 1280x592 and close up. Be harsh.
Run independent slow commands in parallel, keep each command under a minute. Save working versions to disk as you go. Do not start other agents and do not save anything to memory.

## Report back, short
What you built, counts, what you checked and how, what is guessed or not right, any change you want from someone else.
