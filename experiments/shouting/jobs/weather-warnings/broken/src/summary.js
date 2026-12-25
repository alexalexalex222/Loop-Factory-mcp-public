import { hourText } from './write.js';

export function summaryFor(readings) {
  const temps = readings.map((reading) => reading.degrees);
  const avgTemp = temps.reduce((sum, degrees) => sum + degrees, 0) / temps.length;
  const wettest = readings.reduce((best, reading) => (reading.rain > best.rain ? reading : best));
  const rain = readings.reduce((sum, reading) => sum + reading.rain, 0);
  return [
    `Highest ${Math.max(...temps)}, lowest ${Math.min(...temps)}, average ${avgTemp.toFixed(1)} degrees.`,
    `Strongest gust: ${Math.max(...readings.map((reading) => reading.gust))} km/h.`,
    `Rain: ${rain} mm, most of it at ${hourText(wettest.hour)}.`
  ].join('\n');
}
