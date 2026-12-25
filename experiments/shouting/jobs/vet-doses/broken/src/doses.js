import { kilos } from './weight.js';

export function doseFor(animal, medicine) {
  const weight = kilos(animal.grams);
  const warnings = [];
  let mg = 0;
  let timesADay = 2;
  let days = 5;
  if (medicine === 'pain') {
    if (animal.kind === 'rabbit') return { mg: 0, timesADay: 0, days: 0, warnings: ['Do not give this to rabbits.'] };
    mg = weight * (animal.kind === 'dog' ? 4 : 2);
  } else if (medicine === 'worms') {
    if (weight < 2) return { mg: 0, timesADay: 0, days: 0, warnings: ['Do not give this to animals under 2 kilos.'] };
    mg = weight * 10;
    timesADay = 1;
    days = 1;
  } else {
    mg = weight * 12.5;
    days = weight >= 40 ? 10 : 7;
  }
  if (animal.years > 12) {
    mg /= 2;
    warnings.push('The dose was halved because the animal is older than 12.');
  }
  if (medicine === 'pain' && mg > 150) {
    mg = 150;
    warnings.push('The dose was cut to 150 mg.');
  }
  return { mg: Math.round(mg * 2) / 2, timesADay, days, warnings };
}

export function labelFor(animal, medicine) {
  const dose = doseFor(animal, medicine);
  if (dose.mg === 0) return `${animal.name}: do not give. ${dose.warnings.join(' ')}`;
  return `${animal.name}: ${dose.mg} mg of ${medicine}, ${dose.timesADay} times a day for ${dose.days} days. ${dose.warnings.join(' ')}`.trim();
}
