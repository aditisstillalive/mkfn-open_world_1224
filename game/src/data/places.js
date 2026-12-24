// The upland as data, in metres on a 2048 m square (z grows southward).

export const WORLD_SIZE = 2048;

// base: ground height; relief: hill height; rough: crag share; wet: bog share; trees: woodland share.
const region = (id, name, x, z, base, relief, rough, wet, trees, grass, dry, blurb) => ({ id, name, x, z, base, relief, rough, wet, trees, grass, dry, blurb });
export const REGIONS = [
  region('commons', 'The Low Commons', 1000, 1680, 34, 38, 0.1, 0.08, 0.35, [0.47, 0.62, 0.27], [0.66, 0.66, 0.36],
    'Soft meadows where you wake, with the village of Wendlow.'),
  region('fen', 'Sallow Fen', 1700, 1320, 10, 9, 0, 0.7, 0.2, [0.45, 0.55, 0.32], [0.6, 0.58, 0.38],
    'Reed beds and black bog; the short line is rarely the quick one.'),
  region('downs', 'Greywether Downs', 400, 1480, 60, 75, 0.15, 0.02, 0.12, [0.58, 0.66, 0.34], [0.78, 0.76, 0.52],
    'Bare chalk swells crowned with old stones.'),
  region('bracken', 'Brackenrise', 430, 760, 95, 120, 0.55, 0.12, 0.25, [0.5, 0.48, 0.28], [0.62, 0.42, 0.26],
    'Rust-red moor and broken crags above the Wend.'),
  region('tarns', 'The Tarnlands', 1580, 680, 70, 70, 0.25, 0.2, 0.45, [0.38, 0.55, 0.36], [0.5, 0.6, 0.42],
    'Pine knolls ringed by cold still lakes.'),
  region('fells', 'Highcairn Fells', 1000, 260, 180, 175, 0.5, 0.05, 0.08, [0.52, 0.56, 0.42], [0.6, 0.6, 0.55],
    'High grey fells past the Skell gorge, crowned by Highcairn.'),
];

// Places per region: [id, name, kind (picks the model), x, z, village gives, wants].
const inRegion = (region, rows) => rows.map(([id, name, kind, x, z, gives, wants]) => ({ id, name, region, kind, x, z, ...(gives && { gives, wants }) }));
export const PLACES = [
  ...inRegion('commons', [
    ['wendlow', 'Wendlow', 'village', 1000, 1690, 'bread', 'reeds'],
    ['oldthorn', 'The Old Thorn', 'greattree', 1215, 1830],
    ['millrise', "Miller's Rise", 'windmill', 800, 1560],
    ['kettle', 'The Kettle Stones', 'stones', 1260, 1540],
    ['hollowarch', 'Hollow Way Arch', 'arch', 840, 1880]]),
  ...inRegion('fen', [
    ['reedmere', 'Reedmere', 'village', 1720, 1380, 'reeds', 'chalk'],
    ['drownbell', 'The Drowned Bell', 'belltower', 1880, 1160],
    ['heronpost', 'Heron Post', 'beacon', 1520, 1470],
    ['eelweir', 'Eel Weir Hut', 'stilthut', 1910, 1560],
    ['lanternmound', 'Lantern Mound', 'obelisk', 1600, 1200]]),
  ...inRegion('downs', [
    ['chalkcombe', 'Chalkcombe', 'village', 400, 1520, 'chalk', 'bread'],
    ['longbarrow', 'The Long Barrow', 'barrow', 220, 1310],
    ['greywether', 'Greywether Ring', 'stones', 560, 1300],
    ['signalhill', 'Signal Hill', 'beacon', 230, 1720],
    ['lookout', "Shepherd's Lookout", 'tower', 590, 1760]]),
  ...inRegion('bracken', [
    ['heatherbield', 'Heatherbield', 'village', 470, 820, 'peat', 'fish'],
    ['cragarch', 'Crag Arch', 'arch', 230, 640],
    ['hermit', "Hermit's Shrine", 'shrine', 640, 600],
    ['moortower', 'Moor Tower', 'tower', 260, 930],
    ['peatmill', 'Peat Wheel', 'windmill', 700, 900]]),
  ...inRegion('tarns', [
    ['tarnby', 'Tarnby', 'village', 1560, 740, 'fish', 'peat'],
    ['tarnlight', 'Tarn Light', 'lighthouse', 1770, 560],
    ['twinfirs', 'The Twin Firs', 'greattree', 1330, 820],
    ['otterstones', 'Otter Stones', 'stones', 1830, 830],
    ['fishershrine', "Fisher's Shrine", 'shrine', 1380, 560]]),
  ...inRegion('fells', [
    ['scarhold', 'Scarhold', 'village', 990, 290, 'wool', 'fish'],
    ['highcairn', 'Highcairn', 'summit', 1010, 120],
    ['skyfold', 'Skyfold Arch', 'arch', 730, 230],
    ['oldwatch', 'The Old Watch', 'tower', 1280, 250],
    ['frostneedle', 'Frost Needle', 'obelisk', 860, 440]]),
];

// Rivers as centre lines with depth per point; deeper than WADE_DEPTH is impassable.
export const WADE_DEPTH = 1.1;
export const RIVERS = [
  { id: 'wend', name: 'The Wend', width: 22, valley: 130, pts: [
    [0, 1010, 2.2], [260, 1060, 2.0], [470, 1110, 1.6], [700, 1080, 0.7], [900, 1010, 1.8], [1100, 1060, 2.0],
    [1165, 1053, 0.75], [1300, 1040, 1.9], [1480, 990, 1.9], [1700, 1030, 2.1], [1900, 1080, 2.3], [2048, 1060, 2.4]] },
  { id: 'skell', name: 'The Skell', width: 14, valley: 160, rapids: true, pts: [
    [0, 430, 2.4], [300, 470, 2.4], [560, 520, 2.4], [800, 540, 2.6], [1000, 520, 2.8], [1200, 500, 2.6], [1420, 470, 2.4], [1700, 430, 2.4], [2048, 400, 2.4]] },
];

// Fords are the shallow points; bridges are raised once a road meets them.
export const FORDS = [
  { id: 'stepford', name: 'Stepping Ford', x: 700, z: 1080 },
  { id: 'cressford', name: 'Cress Ford', x: 1165, z: 1053 },
];
export const BRIDGE_SITES = [
  { id: 'wendbridge', name: 'Wendlow Bridge', river: 'wend', x: 1000, z: 1032, from: ['wendlow', 'reedmere', 'chalkcombe'] },
  { id: 'fenbridge', name: 'Sallow Bridge', river: 'wend', x: 1640, z: 1012, from: ['reedmere', 'tarnby'] },
  { id: 'skellbridge', name: 'Skell Bridge', river: 'skell', x: 1000, z: 520, from: ['tarnby', 'heatherbield'] },
];

export const TARNS = [
  { x: 1700, z: 640, r: 70 }, { x: 1470, z: 640, r: 45 }, { x: 1660, z: 880, r: 55 }, { x: 1250, z: 680, r: 38 },
  { x: 1850, z: 1300, r: 60 }, { x: 1760, z: 1580, r: 40 },
];

export const placeById = (id) => PLACES.find((p) => p.id === id);
