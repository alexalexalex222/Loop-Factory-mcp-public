import { lastWeek } from './last-week.js';
import { prices } from './prices.js';
import { sumBy, total } from './sums.js';
import { money, weekDays, weight } from './write.js';

const BEST_PICKERS = 3;

function cropLine(crop, kilos, pickings) {
  const share = Math.round((kilos / total(pickings)) * 100);
  const [[bestDay]] = sumBy(pickings.filter((row) => row.crop === crop), 'day');
  const worth = money(kilos * (prices[crop] || 0));
  return `${crop}: ${weight(kilos)}, ${share}% of the week, best day ${bestDay}, ${worth}`;
}

function cropLines(pickings) {
  return sumBy(pickings, 'crop').map(([crop, kilos]) => cropLine(crop, kilos, pickings));
}

function fieldLines(pickings) {
  return sumBy(pickings, 'field').map(([field, kilos]) => `${field}: ${weight(kilos)}`);
}

function pickerLines(pickings) {
  return sumBy(pickings, 'picker')
    .slice(0, BEST_PICKERS)
    .map(([picker, kilos], place) => `${place + 1}. ${picker}, ${weight(kilos)}`);
}

function emptyDays(pickings) {
  const missing = weekDays.filter((day) => !pickings.some((row) => row.day === day));
  return missing.length ? missing : ['None'];
}

function warnings(pickings) {
  const sums = new Map(sumBy(pickings, 'crop'));
  const low = Object.keys(lastWeek).filter((crop) => (sums.get(crop) || 0) < lastWeek[crop] / 2);
  return low.map((crop) => `${crop}: ${weight(sums.get(crop) || 0)}, last week ${weight(lastWeek[crop])}`);
}

export function weekReport(pickings) {
  if (!pickings.length) return 'Nothing was picked this week.';
  const parts = [
    ['Crops', cropLines(pickings)],
    ['Fields', fieldLines(pickings)],
    ['Picked the most', pickerLines(pickings)],
    ['Days with nothing picked', emptyDays(pickings)],
    ['Under half of last week', warnings(pickings)]
  ].filter(([, lines]) => lines.length);
  return parts.map(([title, lines]) => [title, ...lines].join('\n')).join('\n\n');
}
