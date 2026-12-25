import { highest, lowest, total } from './sums.js';
import { degreesText, hourText } from './write.js';

const order = ['red', 'orange', 'yellow'];

const firstHour = (readings, isBad) => hourText(readings.find(isBad).hour);

function frost(readings) {
  const coldest = lowest(readings, 'degrees');
  if (coldest >= 0) return null;
  const from = firstHour(readings, (one) => one.degrees < 0);
  const level = coldest < -8 ? 'orange' : 'yellow';
  return { level, text: `Frost from ${from}, down to ${degreesText(coldest)}. Cover your plants and water pipes.` };
}

function heat(readings) {
  const warmest = highest(readings, 'degrees');
  if (warmest <= 30) return null;
  const from = firstHour(readings, (one) => one.degrees > 30);
  const level = warmest > 36 ? 'red' : 'yellow';
  return { level, text: `Heat from ${from}, up to ${degreesText(warmest)}. Stay in the shade and drink water.` };
}

function windLevel(gust) {
  if (gust > 100) return 'red';
  return gust > 80 ? 'orange' : 'yellow';
}

function wind(readings) {
  const strongest = highest(readings, 'gust');
  if (strongest <= 60) return null;
  const from = firstHour(readings, (one) => one.gust > 60);
  return { level: windLevel(strongest), text: `Strong wind from ${from}, gusts up to ${strongest} km/h. Tie things down and stay out of the woods.` };
}

function rain(readings) {
  const fallen = total(readings, 'rain');
  if (fallen <= 30) return null;
  const from = firstHour(readings, (one) => one.rain > 0);
  const level = fallen > 60 ? 'orange' : 'yellow';
  return { level, text: `Heavy rain from ${from}, ${fallen} mm in the day. Keep away from the river.` };
}

function ice(readings) {
  const isIcy = (one) => one.rain > 0 && one.degrees < 0;
  if (!readings.some(isIcy)) return null;
  const hours = readings.filter(isIcy).length;
  return { level: 'orange', text: `Ice on the roads from ${firstHour(readings, isIcy)}, for ${hours} hours. Please don't drive.` };
}

function coldTurn(readings) {
  const isDrop = (one, place) => highest(readings.slice(Math.max(0, place - 3), place + 1), 'degrees') - one.degrees > 10;
  if (!readings.some(isDrop)) return null;
  return { level: 'yellow', text: `It turns cold fast around ${firstHour(readings, isDrop)}, by more than 10 degrees. Take a warm coat.` };
}

export function warningsFor(readings) {
  return [frost, heat, wind, rain, ice, coldTurn]
    .map((look) => look(readings))
    .filter(Boolean)
    .toSorted((a, b) => order.indexOf(a.level) - order.indexOf(b.level));
}
