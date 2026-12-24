// The hero and 10 traveller types (coatLen 0 jerkin … 1 robe; hat and prop pick shapes).

export const HERO = {
  id: 'wayfarer', name: 'You, the Wayfarer', height: 1.82, build: 1.05, coat: [0.16, 0.42, 0.44], coatLen: 0.75,
  legs: [0.25, 0.2, 0.16], skin: [0.86, 0.66, 0.5], hair: [0.3, 0.18, 0.1], hat: 'brim', hatColor: [0.72, 0.5, 0.2],
  scarf: [0.78, 0.2, 0.14], capelet: [0.13, 0.34, 0.36], prop: 'pack', propColor: [0.48, 0.32, 0.18], staff: true, beard: false,
};

const folk = (id, name, height, build, coat, coatLen, legs, skin, hair, hat, hatColor, prop, propColor, beard, speed, companion, goes, wear, says) =>
  ({ id, name, height, build, coat, coatLen, legs, skin, hair, hat, hatColor, prop, propColor, beard, speed, companion, goes, wear, says });
export const FOLK = [
  folk('carter', 'Carter', 1.74, 1.2, [0.66, 0.46, 0.28], 0.4, [0.3, 0.28, 0.24], [0.7, 0.5, 0.36], [0.12, 0.1, 0.08],
    'cap', [0.3, 0.3, 0.32], 'whip', [0.3, 0.2, 0.1], true, 2.4, 'oxcart', 'village', 1.6, 'Carting {goods} to {to}. Smoother since you trod this way.'),
  folk('pedlar', 'Pedlar', 1.66, 0.95, [0.42, 0.6, 0.3], 0.55, [0.4, 0.3, 0.2], [0.9, 0.72, 0.58], [0.6, 0.4, 0.2],
    'kerchief', [0.8, 0.6, 0.2], 'tallpack', [0.55, 0.4, 0.25], false, 2.9, null, 'any', 1, 'Pots and pins! I go where the walking is easy.'),
  folk('shepherd', 'Shepherd', 1.78, 1.0, [0.55, 0.55, 0.52], 0.9, [0.3, 0.3, 0.3], [0.78, 0.58, 0.44], [0.7, 0.7, 0.68],
    'hood', [0.45, 0.45, 0.42], 'crook', [0.42, 0.3, 0.16], true, 2.2, 'sheep', 'landmark', 1.3, 'The flock keeps to your path now. Less bog.'),
  folk('lamplighter', 'Lamplighter', 1.9, 0.85, [0.26, 0.34, 0.6], 0.8, [0.1, 0.1, 0.14], [0.92, 0.78, 0.66], [0.2, 0.15, 0.1],
    'tall', [0.1, 0.1, 0.12], 'ladder', [0.6, 0.45, 0.25], false, 2.6, null, 'lamps', 0.8, 'Every lamp on this road is lit for walkers like you.'),
  folk('mason', 'Mason', 1.7, 1.3, [0.62, 0.5, 0.36], 0.35, [0.36, 0.3, 0.26], [0.74, 0.54, 0.4], [0.25, 0.2, 0.18],
    'none', [0, 0, 0], 'hod', [0.6, 0.6, 0.62], true, 2.3, null, 'bridge', 1.2, 'A road to the water? Then the water gets a bridge.'),
  folk('pilgrim', 'Pilgrim', 1.76, 0.9, [0.88, 0.86, 0.8], 1, [0.5, 0.48, 0.44], [0.6, 0.42, 0.3], [0.1, 0.08, 0.06],
    'hood', [0.82, 0.8, 0.74], 'lantern', [1, 0.8, 0.4], false, 2.0, null, 'shrine', 1, 'I walk to every shrine your roads reach.'),
  folk('messenger', 'Messenger', 1.68, 0.85, [0.72, 0.16, 0.14], 0.2, [0.86, 0.8, 0.7], [0.88, 0.68, 0.52], [0.85, 0.65, 0.3],
    'cap', [0.72, 0.16, 0.14], 'satchel', [0.45, 0.3, 0.15], false, 5.2, null, 'village', 0.7, 'News runs faster on a worn road!'),
  folk('minstrel', 'Minstrel', 1.72, 0.95, [0.5, 0.24, 0.55], 0.5, [0.86, 0.7, 0.2], [0.95, 0.8, 0.68], [0.15, 0.1, 0.05],
    'feather', [0.85, 0.7, 0.15], 'lute', [0.7, 0.45, 0.2], false, 2.5, null, 'village', 0.9, 'They sing of a walker who made the roads.'),
  folk('herbwife', 'Herbwife', 1.6, 1.05, [0.62, 0.5, 0.66], 1, [0.3, 0.25, 0.3], [0.82, 0.62, 0.5], [0.8, 0.8, 0.8],
    'kerchief', [0.6, 0.2, 0.25], 'basket', [0.65, 0.5, 0.28], false, 1.9, null, 'landmark', 0.9, 'Bog myrtle grows by the fords. Mind your feet.'),
  folk('surveyor', 'Surveyor', 1.84, 0.95, [0.42, 0.5, 0.32], 0.85, [0.2, 0.2, 0.2], [0.9, 0.74, 0.6], [0.4, 0.3, 0.2],
    'brim', [0.2, 0.18, 0.15], 'tripod', [0.55, 0.42, 0.26], true, 2.4, null, 'any', 1, 'I mark on my map what you mark on the ground.'),
];

export const CURIO_KINDS = [
  ['Flint arrowhead', [0.4, 0.4, 0.45]], ['Green-glass bead', [0.3, 0.8, 0.5]], ['Bronze buckle', [0.8, 0.55, 0.2]],
  ['Wren\'s nest', [0.6, 0.45, 0.3]], ['Carved antler', [0.9, 0.85, 0.7]], ['Fossil whorl', [0.75, 0.7, 0.6]],
  ['Old boundary coin', [0.9, 0.75, 0.3]], ['Moon-white orchid', [0.95, 0.95, 1]], ['Lost shepherd\'s bell', [0.85, 0.7, 0.35]],
  ['Peat-black jet', [0.1, 0.1, 0.12]], ['Blue heron feather', [0.5, 0.6, 0.85]], ['Painted pebble', [0.85, 0.35, 0.3]],
];

export const GOODS = { bread: 'loaves', reeds: 'thatching reed', chalk: 'chalk blocks', peat: 'peat turves', fish: 'smoked fish', wool: 'fell wool' };
