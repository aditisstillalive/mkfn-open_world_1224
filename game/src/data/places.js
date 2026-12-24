// The upland as data: 6 regions, 30 places (6 villages, 24 landmarks), 2 rivers, fords and bridge sites.
// Coordinates are metres on a 2048 m square; z grows southward, so the map's top is north.

export const WORLD_SIZE = 2048;

// base: ground height; relief: hill height; rough: crag share; wet: bog share; trees: woodland share.
export const REGIONS = [
  { id: 'commons', name: 'The Low Commons', x: 1000, z: 1680, base: 34, relief: 38, rough: 0.1, wet: 0.08, trees: 0.35,
    grass: [0.47, 0.62, 0.27], dry: [0.66, 0.66, 0.36], blurb: 'Soft meadows where you wake, with the village of Wendlow.' },
  { id: 'fen', name: 'Sallow Fen', x: 1700, z: 1320, base: 10, relief: 9, rough: 0, wet: 0.7, trees: 0.2,
    grass: [0.45, 0.55, 0.32], dry: [0.6, 0.58, 0.38], blurb: 'Reed beds and black bog; the short line is rarely the quick one.' },
  { id: 'downs', name: 'Greywether Downs', x: 400, z: 1480, base: 60, relief: 75, rough: 0.15, wet: 0.02, trees: 0.12,
    grass: [0.58, 0.66, 0.34], dry: [0.78, 0.76, 0.52], blurb: 'Bare chalk swells crowned with old stones.' },
  { id: 'bracken', name: 'Brackenrise', x: 430, z: 760, base: 95, relief: 120, rough: 0.55, wet: 0.12, trees: 0.25,
    grass: [0.5, 0.48, 0.28], dry: [0.62, 0.42, 0.26], blurb: 'Rust-red moor and broken crags above the Wend.' },
  { id: 'tarns', name: 'The Tarnlands', x: 1580, z: 680, base: 70, relief: 70, rough: 0.25, wet: 0.2, trees: 0.45,
    grass: [0.38, 0.55, 0.36], dry: [0.5, 0.6, 0.42], blurb: 'Pine knolls ringed by cold still lakes.' },
  { id: 'fells', name: 'Highcairn Fells', x: 1000, z: 260, base: 180, relief: 175, rough: 0.5, wet: 0.05, trees: 0.08,
    grass: [0.52, 0.56, 0.42], dry: [0.6, 0.6, 0.55], blurb: 'High grey fells past the Skell gorge, crowned by Highcairn.' },
];

// kind picks the model in gfx/landmarkModels.js; height is how tall it stands, so far ones read on the horizon.
export const PLACES = [
  { id: 'wendlow', name: 'Wendlow', region: 'commons', kind: 'village', x: 1000, z: 1690, gives: 'bread', wants: 'reeds' },
  { id: 'oldthorn', name: 'The Old Thorn', region: 'commons', kind: 'greattree', x: 1215, z: 1830 },
  { id: 'millrise', name: "Miller's Rise", region: 'commons', kind: 'windmill', x: 800, z: 1560 },
  { id: 'kettle', name: 'The Kettle Stones', region: 'commons', kind: 'stones', x: 1260, z: 1540 },
  { id: 'hollowarch', name: 'Hollow Way Arch', region: 'commons', kind: 'arch', x: 840, z: 1880 },

  { id: 'reedmere', name: 'Reedmere', region: 'fen', kind: 'village', x: 1720, z: 1380, gives: 'reeds', wants: 'chalk' },
  { id: 'drownbell', name: 'The Drowned Bell', region: 'fen', kind: 'belltower', x: 1880, z: 1160 },
  { id: 'heronpost', name: 'Heron Post', region: 'fen', kind: 'beacon', x: 1520, z: 1470 },
  { id: 'eelweir', name: 'Eel Weir Hut', region: 'fen', kind: 'stilthut', x: 1910, z: 1560 },
  { id: 'lanternmound', name: 'Lantern Mound', region: 'fen', kind: 'obelisk', x: 1600, z: 1200 },

  { id: 'chalkcombe', name: 'Chalkcombe', region: 'downs', kind: 'village', x: 400, z: 1520, gives: 'chalk', wants: 'bread' },
  { id: 'longbarrow', name: 'The Long Barrow', region: 'downs', kind: 'barrow', x: 220, z: 1310 },
  { id: 'greywether', name: 'Greywether Ring', region: 'downs', kind: 'stones', x: 560, z: 1300 },
  { id: 'signalhill', name: 'Signal Hill', region: 'downs', kind: 'beacon', x: 230, z: 1720 },
  { id: 'lookout', name: "Shepherd's Lookout", region: 'downs', kind: 'tower', x: 590, z: 1760 },

  { id: 'heatherbield', name: 'Heatherbield', region: 'bracken', kind: 'village', x: 470, z: 820, gives: 'peat', wants: 'fish' },
  { id: 'cragarch', name: 'Crag Arch', region: 'bracken', kind: 'arch', x: 230, z: 640 },
  { id: 'hermit', name: "Hermit's Shrine", region: 'bracken', kind: 'shrine', x: 640, z: 600 },
  { id: 'moortower', name: 'Moor Tower', region: 'bracken', kind: 'tower', x: 260, z: 930 },
  { id: 'peatmill', name: 'Peat Wheel', region: 'bracken', kind: 'windmill', x: 700, z: 900 },

  { id: 'tarnby', name: 'Tarnby', region: 'tarns', kind: 'village', x: 1560, z: 740, gives: 'fish', wants: 'peat' },
  { id: 'tarnlight', name: 'Tarn Light', region: 'tarns', kind: 'lighthouse', x: 1770, z: 560 },
  { id: 'twinfirs', name: 'The Twin Firs', region: 'tarns', kind: 'greattree', x: 1330, z: 820 },
  { id: 'otterstones', name: 'Otter Stones', region: 'tarns', kind: 'stones', x: 1830, z: 830 },
  { id: 'fishershrine', name: "Fisher's Shrine", region: 'tarns', kind: 'shrine', x: 1380, z: 560 },

  { id: 'scarhold', name: 'Scarhold', region: 'fells', kind: 'village', x: 990, z: 290, gives: 'wool', wants: 'fish' },
  { id: 'highcairn', name: 'Highcairn', region: 'fells', kind: 'summit', x: 1010, z: 120 },
  { id: 'skyfold', name: 'Skyfold Arch', region: 'fells', kind: 'arch', x: 730, z: 230 },
  { id: 'oldwatch', name: 'The Old Watch', region: 'fells', kind: 'tower', x: 1280, z: 250 },
  { id: 'frostneedle', name: 'Frost Needle', region: 'fells', kind: 'obelisk', x: 860, z: 440 },
];

// Rivers as centre lines with depth per point (m). Depth over WADE_DEPTH cannot be crossed on foot or by pony.
export const WADE_DEPTH = 1.1;
export const RIVERS = [
  { id: 'wend', name: 'The Wend', width: 22, valley: 130, pts: [
    [0, 1010, 2.2], [260, 1060, 2.0], [470, 1110, 1.6], [700, 1080, 0.7], [900, 1010, 1.8], [1100, 1060, 2.0],
    [1165, 1053, 0.75], [1300, 1040, 1.9], [1480, 990, 1.9], [1700, 1030, 2.1], [1900, 1080, 2.3], [2048, 1060, 2.4]] },
  { id: 'skell', name: 'The Skell', width: 14, valley: 160, rapids: true, pts: [
    [0, 430, 2.4], [300, 470, 2.4], [560, 520, 2.4], [800, 540, 2.6], [1000, 520, 2.8], [1200, 500, 2.6], [1420, 470, 2.4], [1700, 430, 2.4], [2048, 400, 2.4]] },
];

// Fords are the shallow points (named for the map); bridges are raised by villagers once a road meets them.
export const FORDS = [
  { id: 'stepford', name: 'Stepping Ford', x: 700, z: 1080 },
  { id: 'cressford', name: 'Cress Ford', x: 1165, z: 1053 },
];
export const BRIDGE_SITES = [
  { id: 'wendbridge', name: 'Wendlow Bridge', river: 'wend', x: 1000, z: 1032, from: ['wendlow', 'reedmere', 'chalkcombe'] },
  { id: 'fenbridge', name: 'Sallow Bridge', river: 'wend', x: 1640, z: 1012, from: ['reedmere', 'tarnby'] },
  { id: 'skellbridge', name: 'Skell Bridge', river: 'skell', x: 1000, z: 520, from: ['tarnby', 'heatherbield'] },
];

// Tarns: still lakes, flat water with their bed carved below `level` metres above the ground they sit in.
export const TARNS = [
  { x: 1700, z: 640, r: 70 }, { x: 1470, z: 640, r: 45 }, { x: 1660, z: 880, r: 55 }, { x: 1250, z: 680, r: 38 },
  { x: 1850, z: 1300, r: 60 }, { x: 1760, z: 1580, r: 40 },
];

export const placeById = (id) => PLACES.find((p) => p.id === id);
export const regionById = (id) => REGIONS.find((r) => r.id === id);
