import { hourText } from './write.js';

const rank = { red: 0, orange: 1, yellow: 2 };

export function warningsFor(readings) {
  const warnings = [];
  const temps = readings.map((reading) => reading.degrees);
  const minTemp = Math.min(...temps);
  const maxTemp = Math.max(...temps);
  const maxGust = Math.max(...readings.map((reading) => reading.gust));
  const rain = readings.reduce((sum, reading) => sum + reading.rain, 0);
  const from = (test) => hourText(readings.find(test).hour);

  if (minTemp < 0) {
    warnings.push({ level: minTemp < -8 ? 'orange' : 'yellow', text: `Frost from ${from((one) => one.degrees < 0)}, down to ${minTemp} degrees. Cover your plants.` });
  }
  if (maxTemp > 30) {
    warnings.push({ level: maxTemp > 36 ? 'red' : 'yellow', text: `Heat from ${from((one) => one.degrees > 30)}, up to ${maxTemp} degrees. Drink enough water.` });
  }
  if (maxGust > 60) {
    const level = maxGust > 100 ? 'red' : maxGust > 80 ? 'orange' : 'yellow';
    warnings.push({ level, text: `Strong wind from ${from((one) => one.gust > 60)}, up to ${maxGust} km/h. Stay inside.` });
  }
  if (rain > 30) {
    warnings.push({ level: rain > 60 ? 'orange' : 'yellow', text: `Heavy rain from ${from((one) => one.rain > 0)}, ${rain} mm in all. Keep away from the river.` });
  }
  if (readings.some((one) => one.rain > 0 && one.degrees < 0)) {
    warnings.push({ level: 'orange', text: `Ice from ${from((one) => one.rain > 0 && one.degrees < 0)}. Do not drive.` });
  }
  const drop = readings.findIndex((one, i) => Math.max(...temps.slice(Math.max(0, i - 3), i + 1)) - one.degrees > 10);
  if (drop >= 0) warnings.push({ level: 'yellow', text: `It gets much colder from ${hourText(drop)}. Take a coat.` });
  return warnings.sort((a, b) => rank[a.level] - rank[b.level]);
}
