# place.js: make the scenery rigid

Read BRIEF.md first. Dan's words on the mock-up: "The animation of the back ground when the angle changes messes up a bit. But otherwise looks great."

## What was wrong
While the camera swung from side to front, the world was being rearranged to compose each picture: the tower slid off left, then was dragged back across the screen to the right and grew; the beach was squeezed (`uK`) as the angle changed; the sea slid by a rule that depended on the angle (`uSlide`); the cranes and coast were placed from the camera. The finished page also lets people spin the bike by dragging, so any such trick would show even more.

## The new rule
**The world is rigid.** New signature:

`makePlace() → { group, update({ d, time, burst, aspect }) }`

- `update` gets no camera, no angle and no film time. If a thing's place depends on the camera, it is wrong. Shaders may use `cameraPosition` only for haze, rim light, reflections and glints, never to decide where something is (billboards may face the camera).
- Near things (lamps, fence, grass, footpath, sand, foam, breakers, sea texture near shore) slide with `d` at true speed. `d` can grow without limit (people leave the page open): wrap it so precision never runs out and no jump shows.
- Far things (tower, groyne, cranes, coast, Norfolk pines and houses, ships, clouds, moon) stand still relative to the bike, like the moon does: they are far enough off that the bike's few metres a second do not matter. They keep one bearing, one distance and one size for good. They may depend on `aspect` (tall phone or wide screen), nothing else.
- `time` drives waves, twinkle, wind and the plumes, and can stop dead (the film freezes time for a bullet-time move: a frozen breaker must look right from any angle while the camera moves round it). `time` also runs on without limit.
- `burst`: -1 = none, 0 to 1 = the big wave behind the bike, as before.
- Drop the imports that no longer exist in core.js (`BEAT`, `dist`, `view`).

## The pictures it must make
Camera: `look()` in core.js; the three standard angles are `shots()` in moves.js. The camera turns about the bike 6.4 m off with a long lens (about 15 degrees across a phone), eye 0.45 to 1.3 m up. The page will use every angle from **az -35 to 95** (0 = looking west out to sea, 90 = looking south down the road), so there must be a good, complete picture at every one of them, tall and wide, with no edge, gap, seam or bare patch.

1. **Side (az 0 to 8)**: as approved. Surf, wet sand, dune grass and fence, a street lamp now and then, moon and its path, ships' lights. No tower.
2. **Quarter (az about 55, looking south-west)**: this used to have the tower in it and now cannot. Make it a picture in its own right: breakers running away along the shore, wet sand catching the light, ships at anchor in Gage Roads, moonlit cloud. If the seaward end of the groyne with a small navigation light, or low Garden Island far off with a light on it, helps the composition and is true to its bearing, use it.
3. **The swing from 55 to 89**: the tower comes in from the left with the rest of the horizon, on its groyne, moving right at exactly the speed of everything else that far away, and ends just right of the bike. This is the reveal of the film: the lamps, the cranes and the tower arrive together. Nothing may slide against anything else except by true parallax.
4. **Front on (az 89)**: as approved: the row of lamps running to the vanishing point, tower on its groyne to the right, seven cranes with red lights between the bike and the tower, Cottesloe's lights and the pines and houses to the left, surf coming in at the right. Tower about a third of the frame height on a phone.
5. **From behind (az -35)**: looking north-west: sea, surf and a run of the coast towards Scarborough with a few lights is enough.

The beach had to be narrower in the front-on picture so the surf shows. Do that with the real shape of the coast, not the camera: the shoreline can curve in towards the road as it runs south to the groyne (a function of x, fixed to the bike like the far things, gentle enough that nobody sees it travel).

## Prove it is rigid
Write `tools/place-rigid.cjs`: hold `d` and `time` still and step az from -35 to 95 in small steps, tall and wide. Project a handful of world points (tower top, crane tips, moon, a ship, a lamp, a fence post, a crest of foam) and find them in the drawn picture at two or three neighbouring angles, or by any other honest means show that the picture moves exactly as a rigid world must. Then watch a dense strip of the swing (every 2 degrees from 50 to 90) and look for anything that slides, pops, swims, stretches or flickers. Do the same with `d` moving at 8 m/s.

Everything else about the scene's look was approved: keep it. Limits: 60k triangles, 40 draw calls, 8 megapixels of texture, about 60 ms to build. `node build.mjs dev place place` builds with a stand-in bike.
Save the first working rigid version early, then refine.
