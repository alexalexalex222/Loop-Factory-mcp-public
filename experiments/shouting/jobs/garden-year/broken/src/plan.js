import { monthName } from './months.js';

const byName = (a, b) => a.name.localeCompare(b.name);

/** One part of the page: a heading and its lines, or a friendly sentence. */
function section(title, lines, empty) {
  return `${title}\n${lines.length ? lines.join('\n') : empty}`;
}

function sowing(month, plants) {
  const names = plants.filter((plant) => plant.sow.includes(month)).sort(byName).map((plant) => plant.name);
  return section('SOW', names, 'Nothing to sow this month. Enjoy the garden!');
}

function planting(month, plants) {
  const names = plants.filter((plant) => plant.plantOut.includes(month)).sort(byName).map((plant) => plant.name);
  return section('PLANT OUT', names, 'Nothing to plant out this month.');
}

function flowering(month, plants) {
  const groups = {};
  for (const plant of plants.filter((one) => one.flower.includes(month)).sort(byName)) {
    groups[plant.colour] ??= [];
    groups[plant.colour].push(plant.name);
  }
  const colors = Object.keys(groups).sort((a, b) => {
    if (a === 'grey') return 1;
    if (b === 'grey') return -1;
    return a.localeCompare(b);
  });
  return section('IN FLOWER', colors.map((color) => `${color}: ${groups[color].join(', ')}`), 'Nothing is in flower.');
}

function harvesting(month, plants) {
  const names = plants.filter((plant) => plant.harvest.includes(month)).sort(byName).map((plant) => plant.name);
  return section('HARVEST', names, 'Nothing to harvest yet.');
}

function watering(plants) {
  const beds = {};
  for (const plant of plants) {
    beds[plant.bed] = (beds[plant.bed] || 0) + plant.litres * plant.count;
  }
  const lines = Object.keys(beds).sort().map((bed) => `${bed}: ${beds[bed]} liters`);
  return section('WATER', lines, 'No beds to water.');
}

function feeding(month, plants) {
  const beds = [...new Set(plants.filter((plant) => plant.feed.includes(month)).map((plant) => plant.bed))].sort();
  return section('FERTILIZER', beds, 'No beds need fertilizer this month.');
}

export function planFor(month, plants) {
  return [
    monthName(month).toUpperCase(),
    sowing(month, plants),
    planting(month, plants),
    flowering(month, plants),
    harvesting(month, plants),
    watering(plants),
    feeding(month, plants)
  ].join('\n\n');
}

export function yearTable(plants) {
  const width = Math.max(...plants.map((plant) => plant.name.length));
  return plants.map((plant) => {
    let row = plant.name.padEnd(width + 2);
    for (let month = 1; month <= 12; month++) {
      if (plant.harvest.includes(month)) row += 'H';
      else if (plant.flower.includes(month)) row += 'F';
      else if (plant.plantOut.includes(month)) row += 'P';
      else if (plant.sow.includes(month)) row += 'S';
      else row += '.';
    }
    return row;
  }).join('\n');
}
