const letters = [['harvest', 'H'], ['flower', 'F'], ['plantOut', 'P'], ['sow', 'S']];

function letterFor(plant, month) {
  const found = letters.find(([job]) => plant[job].includes(month));
  return found ? found[1] : '.';
}

export function yearTable(plants) {
  const width = Math.max(0, ...plants.map((plant) => plant.name.length));
  return plants
    .map((plant) => {
      const year = Array.from({ length: 12 }, (_, i) => letterFor(plant, i + 1));
      return `${plant.name.padEnd(width)}  ${year.join(' ')}`;
    })
    .join('\n');
}
