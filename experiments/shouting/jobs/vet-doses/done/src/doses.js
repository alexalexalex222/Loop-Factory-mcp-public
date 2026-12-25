import { kilos } from './weight.js';

const OLD_AGE = 12;
const HALF = 0.5;
const STEP = 0.5;
const HEAVY = 40;

const medicines = {
  pain: { title: 'Pain relief', perKilo: { dog: 4, cat: 2 }, most: 150, timesADay: 2, days: 5 },
  worms: { title: 'Worm tablet', perKilo: { dog: 10, cat: 10, rabbit: 10 }, lightest: 2, timesADay: 1, days: 1 },
  infection: { title: 'Antibiotic', perKilo: { dog: 12.5, cat: 12.5, rabbit: 12.5 }, timesADay: 2, days: 7, daysWhenHeavy: 10 }
};

const timesInWords = { 1: 'once', 2: 'twice a day' };

function whyNot(animal, { perKilo, lightest = 0, title }) {
  if (!perKilo[animal.kind]) return `${title} is not safe for a ${animal.kind}.`;
  if (kilos(animal.grams) < lightest) return `${title} is not for animals under ${lightest} kilos.`;
  return '';
}

export function doseFor(animal, medicine) {
  const rules = medicines[medicine];
  if (!rules) throw new Error(`We have no medicine called ${medicine}`);
  const stop = whyNot(animal, rules);
  if (stop) return { mg: 0, timesADay: 0, days: 0, warnings: [stop] };
  const weight = kilos(animal.grams);
  const warnings = [];
  let mg = weight * rules.perKilo[animal.kind];
  if (animal.years > OLD_AGE) {
    mg *= HALF;
    warnings.push(`Half a dose, because ${animal.name} is older than ${OLD_AGE}.`);
  }
  if (mg > rules.most) {
    mg = rules.most;
    warnings.push(`Cut down to ${rules.most} mg, the most we give at once.`);
  }
  const days = weight >= HEAVY && rules.daysWhenHeavy ? rules.daysWhenHeavy : rules.days;
  return { mg: Math.round(mg / STEP) * STEP, timesADay: rules.timesADay, days, warnings };
}

export function labelFor(animal, medicine) {
  const { mg, timesADay, days, warnings } = doseFor(animal, medicine);
  const { title } = medicines[medicine];
  if (!mg) return `${animal.name}: do not give. ${warnings.join(' ')}`;
  const forDays = days > 1 ? ` for ${days} days` : '';
  return [`${animal.name}: ${title}, ${mg} mg ${timesInWords[timesADay]}${forDays}.`, ...warnings].join(' ');
}
