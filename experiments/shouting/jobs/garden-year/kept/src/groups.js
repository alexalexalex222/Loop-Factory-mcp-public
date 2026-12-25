const LAST_COLOUR = 'grey';

export function namesFor(month, plants, job) {
  return plants
    .filter((plant) => plant[job].includes(month))
    .map((plant) => plant.name)
    .sort();
}

function byColour(a, b) {
  if (a === LAST_COLOUR) return 1;
  if (b === LAST_COLOUR) return -1;
  return a.localeCompare(b);
}

export function flowersByColour(month, plants) {
  const open = plants.filter((plant) => plant.flower.includes(month));
  const colours = [...new Set(open.map((plant) => plant.colour))].sort(byColour);
  return colours.map((colour) => {
    const names = namesFor(month, open.filter((plant) => plant.colour === colour), 'flower');
    return `${colour}: ${names.join(', ')}`;
  });
}

export function waterByBed(plants) {
  const litres = new Map();
  for (const plant of plants) {
    litres.set(plant.bed, (litres.get(plant.bed) || 0) + plant.litres * plant.count);
  }
  return [...litres].sort().map(([bed, amount]) => `${bed} bed: ${amount} litres`);
}
