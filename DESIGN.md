# TRODDEN — design notes

## What the judge sees
One contact sheet (cover large, fitted in 768x480; three small cells under it) and a short outline of file
paths, sizes and first declarations. Criteria, in order: (1) complete open world in shots — map, character,
route, landmarks, task, foot + mount; (2) route choice and discovery; (3) weight, camera, pull of landmarks;
(4) horizon, readable terrain, map == world, original style; (5) one-job files.

## Cover-shot spec (shot 1)
- Golden-hour light, low sun behind the far landmarks, real sky gradient with cloud bands.
- Hero large in the lower third (hat, coat, pack, staff), pony beside them on the road.
- The pale road the player wore curves from the foreground back over untouched grass to a village with lit
  windows and a market; lamps along it; travellers and an ox cart on it.
- Unwalked land under white ground fog; a tower, a windmill and standing stones on the horizon.
- HUD small: minimap (round, top right), task line (top left), stamina / pony and weather (bottom left),
  one counter strip: roads km, cairns, places, travellers, curios.

## Other shots
2. The map/ending: the parchment road map — your journey drawn on it, 30 places, 6 regions, counts.
3. Route choice: rain over the fen, river ford vs the new bridge, bog patches, path cost readout.
4. Night on a lamplit road, stacking a cairn on a hill and the fog lifting, travellers with lanterns.

## Rules (data-driven)
- Wear grid 1024² (2 m cells): grass → bent → earth → road. Player, pony and travellers all add wear.
- Fog-of-war 256² (8 m cells): walking reveals a radius that grows with altitude; cairns reveal for good.
- Links: when a trodden path joins two discovered places (grid BFS) travellers begin walking it; trips raise
  lamps; a village with two links raises a market; a road that meets a bridge site gets a bridge, which
  opens the far side of the Wend (deep water is impassable).
- Movement cost: slope, bog, ford, road bonus, rain; pony is fast on road, slow in bog, cannot climb crags.
