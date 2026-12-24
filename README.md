# TRODDEN — the world has no roads until you walk them

[![make.fun bounty](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/aditisstillalive/mkfn-open_world_1224/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/aditisstillalive/mkfn-open_world_1224/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

An open world game for the make.fun bounty "Make the best open world game".

A wide, fogged upland with no paths at all. Where you walk, grass bends, then wears to earth, then becomes a
real road. Stack stones at a cairn site to lift the fog for good and mark the map. Travellers follow worn
routes: once a road links two places they start using it, build a bridge, light lamps and raise a market,
and new places become reachable. The finished map is a drawing of your journey.

Play: `node serve.ts`, then open http://localhost:8080 in desktop Chrome.

## Controls
WASD / arrows walk · Shift run (gallop when riding) · mouse drag or click-to-lock to look · wheel zoom ·
F ride Burr the pony (or whistle for him) · hold E beside a place to stack its cairn · Tab change task · M map.

## What is in it
- 6 regions, 30 places (6 villages, 24 landmarks of 14 kinds), the Wend (2 fords) and the Skell (bridge only).
- Ground that wears: grass → trodden → path → road, from your feet, Burr's hooves and every traveller.
- Mist over everything you have not seen; climbing widens your view; a finished cairn clears its hill for good.
- A finished cairn gives a short look-out: the camera rises over the hill and turns to the roads below.
- Travellers you pass say what they carry and where to; each region names itself as you cross into it.
- Paths that join two places become links: 10 traveller types walk them, busy village roads get lamps, a
  village with two roads raises a market, a road that meets the water gets a bridge that opens the fells.
- Route choice: slope, bog, fords, rain (fords run deep, bog softens) and worn road all change your pace.
- Each village has strip fields (wheat, plough, green crop) with hedges that break where a road wears through.
- 80 tasks generated from the place data, 48 curios off the obvious lines, weather and a day cycle,
  a save in localStorage, and a map drawn from the same grids as the world (the ending shows your roads).

## Layout
`game/src/core` maths and noise · `data` places, folk · `world` terrain, wear, mist, road network,
settlements, travellers, curios, fields · `play` rules, player, camera, input, tasks, weather, save · `gfx` WebGL2
renderer, shaders, meshes · `ui` HUD, map · `shots.js` screenshot scenes (loaded only with `?shot=`).
`node --test test/*.test.mjs` runs the rule tests (every link, market, bridge and carry task completable,
network rebuild under 4 ms, damaged saves refused); `tools/shots.sh` renders the screenshots;
`tools/playtest.mjs` plays title → walk → ride → map; `tools/perftest.mjs` times a late-game save in play.
