import { flowersByColour, namesFor, waterByBed } from './groups.js';
import { monthName } from './months.js';

export { yearTable } from './table.js';

function part(title, lines, whenEmpty) {
  return [title.toUpperCase(), ...(lines.length ? lines : [whenEmpty])].join('\n');
}

function bedsToFeed(month, plants) {
  const beds = plants.filter((plant) => plant.feed.includes(month)).map((plant) => plant.bed);
  return [...new Set(beds)].sort().map((bed) => `${bed} bed`);
}

export function planFor(month, plants) {
  return [
    `Your garden in ${monthName(month)}`,
    part('Sow', namesFor(month, plants, 'sow'), 'Nothing to sow. Have a cup of tea.'),
    part('Plant out', namesFor(month, plants, 'plantOut'), 'Nothing to plant out this month.'),
    part('In flower', flowersByColour(month, plants), 'No flowers yet. They are on their way.'),
    part('Harvest', namesFor(month, plants, 'harvest'), 'Nothing is ready to eat yet.'),
    part('Water each week', waterByBed(plants), 'No beds to water.'),
    part('Fertiliser', bedsToFeed(month, plants), 'No bed needs feeding this month.')
  ].join('\n\n');
}
