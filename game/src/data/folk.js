// Who walks the upland: the hero and 10 traveller types, each with its own silhouette, clothes, face and errand.
// gfx/figures.js builds a body from these fields; world/travellers.js reads goes, speed and companion.
// coatLen 0 = jerkin, 1 = robe to the ankle. hat and prop pick a shape. goes: where their errands take them.

export const HERO = {
  id: 'wayfarer', name: 'You, the Wayfarer', height: 1.82, build: 1.05, coat: [0.16, 0.42, 0.44], coatLen: 0.75,
  legs: [0.25, 0.2, 0.16], skin: [0.86, 0.66, 0.5], hair: [0.3, 0.18, 0.1], hat: 'brim', hatColor: [0.72, 0.5, 0.2],
  scarf: [0.78, 0.2, 0.14], prop: 'pack', propColor: [0.48, 0.32, 0.18], staff: true, beard: false,
};

export const FOLK = [
  { id: 'carter', name: 'Carter', height: 1.74, build: 1.2, coat: [0.5, 0.34, 0.2], coatLen: 0.4, legs: [0.3, 0.28, 0.24],
    skin: [0.7, 0.5, 0.36], hair: [0.12, 0.1, 0.08], hat: 'cap', hatColor: [0.3, 0.3, 0.32], prop: 'whip', propColor: [0.3, 0.2, 0.1],
    beard: true, speed: 2.4, companion: 'oxcart', goes: 'village', wear: 1.6, says: 'Carting {goods} to {to}. Smoother since you trod this way.' },
  { id: 'pedlar', name: 'Pedlar', height: 1.66, build: 0.95, coat: [0.3, 0.46, 0.22], coatLen: 0.55, legs: [0.4, 0.3, 0.2],
    skin: [0.9, 0.72, 0.58], hair: [0.6, 0.4, 0.2], hat: 'kerchief', hatColor: [0.8, 0.6, 0.2], prop: 'tallpack', propColor: [0.55, 0.4, 0.25],
    beard: false, speed: 2.9, companion: null, goes: 'any', wear: 1, says: 'Pots and pins! I go where the walking is easy.' },
  { id: 'shepherd', name: 'Shepherd', height: 1.78, build: 1.0, coat: [0.55, 0.55, 0.52], coatLen: 0.9, legs: [0.3, 0.3, 0.3],
    skin: [0.78, 0.58, 0.44], hair: [0.7, 0.7, 0.68], hat: 'hood', hatColor: [0.45, 0.45, 0.42], prop: 'crook', propColor: [0.42, 0.3, 0.16],
    beard: true, speed: 2.2, companion: 'sheep', goes: 'landmark', wear: 1.3, says: 'The flock keeps to your path now. Less bog.' },
  { id: 'lamplighter', name: 'Lamplighter', height: 1.9, build: 0.85, coat: [0.14, 0.18, 0.36], coatLen: 0.8, legs: [0.1, 0.1, 0.14],
    skin: [0.92, 0.78, 0.66], hair: [0.2, 0.15, 0.1], hat: 'tall', hatColor: [0.1, 0.1, 0.12], prop: 'ladder', propColor: [0.6, 0.45, 0.25],
    beard: false, speed: 2.6, companion: null, goes: 'lamps', wear: 0.8, says: 'Every lamp on this road is lit for walkers like you.' },
  { id: 'mason', name: 'Mason', height: 1.7, build: 1.3, coat: [0.62, 0.5, 0.36], coatLen: 0.35, legs: [0.36, 0.3, 0.26],
    skin: [0.74, 0.54, 0.4], hair: [0.25, 0.2, 0.18], hat: 'none', hatColor: [0, 0, 0], prop: 'hod', propColor: [0.6, 0.6, 0.62],
    beard: true, speed: 2.3, companion: null, goes: 'bridge', wear: 1.2, says: 'A road to the water? Then the water gets a bridge.' },
  { id: 'pilgrim', name: 'Pilgrim', height: 1.76, build: 0.9, coat: [0.88, 0.86, 0.8], coatLen: 1, legs: [0.5, 0.48, 0.44],
    skin: [0.6, 0.42, 0.3], hair: [0.1, 0.08, 0.06], hat: 'hood', hatColor: [0.82, 0.8, 0.74], prop: 'lantern', propColor: [1, 0.8, 0.4],
    beard: false, speed: 2.0, companion: null, goes: 'shrine', wear: 1, says: 'I walk to every shrine your roads reach.' },
  { id: 'messenger', name: 'Messenger', height: 1.68, build: 0.85, coat: [0.72, 0.16, 0.14], coatLen: 0.2, legs: [0.86, 0.8, 0.7],
    skin: [0.88, 0.68, 0.52], hair: [0.85, 0.65, 0.3], hat: 'cap', hatColor: [0.72, 0.16, 0.14], prop: 'satchel', propColor: [0.45, 0.3, 0.15],
    beard: false, speed: 5.2, companion: null, goes: 'village', wear: 0.7, says: 'News runs faster on a worn road!' },
  { id: 'minstrel', name: 'Minstrel', height: 1.72, build: 0.95, coat: [0.5, 0.24, 0.55], coatLen: 0.5, legs: [0.86, 0.7, 0.2],
    skin: [0.95, 0.8, 0.68], hair: [0.15, 0.1, 0.05], hat: 'feather', hatColor: [0.85, 0.7, 0.15], prop: 'lute', propColor: [0.7, 0.45, 0.2],
    beard: false, speed: 2.5, companion: null, goes: 'village', wear: 0.9, says: 'They sing of a walker who made the roads.' },
  { id: 'herbwife', name: 'Herbwife', height: 1.6, build: 1.05, coat: [0.36, 0.3, 0.42], coatLen: 1, legs: [0.3, 0.25, 0.3],
    skin: [0.82, 0.62, 0.5], hair: [0.8, 0.8, 0.8], hat: 'kerchief', hatColor: [0.6, 0.2, 0.25], prop: 'basket', propColor: [0.65, 0.5, 0.28],
    beard: false, speed: 1.9, companion: null, goes: 'landmark', wear: 0.9, says: 'Bog myrtle grows by the fords. Mind your feet.' },
  { id: 'surveyor', name: 'Surveyor', height: 1.84, build: 0.95, coat: [0.24, 0.3, 0.2], coatLen: 0.85, legs: [0.2, 0.2, 0.2],
    skin: [0.9, 0.74, 0.6], hair: [0.4, 0.3, 0.2], hat: 'brim', hatColor: [0.2, 0.18, 0.15], prop: 'tripod', propColor: [0.55, 0.42, 0.26],
    beard: true, speed: 2.4, companion: null, goes: 'any', wear: 1, says: 'I mark on my map what you mark on the ground.' },
];

// Small finds, scattered off the obvious lines (hollows, lee slopes): name and the colour of their glint.
export const CURIO_KINDS = [
  ['Flint arrowhead', [0.4, 0.4, 0.45]], ['Green-glass bead', [0.3, 0.8, 0.5]], ['Bronze buckle', [0.8, 0.55, 0.2]],
  ['Wren\'s nest', [0.6, 0.45, 0.3]], ['Carved antler', [0.9, 0.85, 0.7]], ['Fossil whorl', [0.75, 0.7, 0.6]],
  ['Old boundary coin', [0.9, 0.75, 0.3]], ['Moon-white orchid', [0.95, 0.95, 1]], ['Lost shepherd\'s bell', [0.85, 0.7, 0.35]],
  ['Peat-black jet', [0.1, 0.1, 0.12]], ['Blue heron feather', [0.5, 0.6, 0.85]], ['Painted pebble', [0.85, 0.35, 0.3]],
];

export const GOODS = { bread: 'loaves', reeds: 'thatching reed', chalk: 'chalk blocks', peat: 'peat turves', fish: 'smoked fish', wool: 'fell wool' };
