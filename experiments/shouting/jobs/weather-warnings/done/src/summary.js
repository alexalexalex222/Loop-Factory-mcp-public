import { highest, lowest, total } from './sums.js';
import { degreesText, hourText } from './write.js';

export function summaryFor(readings) {
  const average = total(readings, 'degrees') / readings.length;
  const wettest = readings.toSorted((a, b) => b.rain - a.rain)[0];
  return [
    `Between ${degreesText(lowest(readings, 'degrees'))} and ${degreesText(highest(readings, 'degrees'))}, ${degreesText(average)} on average.`,
    `The strongest gust was ${highest(readings, 'gust')} km/h.`,
    wettest.rain ? `${total(readings, 'rain')} mm of rain, most of it at ${hourText(wettest.hour)}.` : 'It stayed dry.'
  ].join('\n');
}
