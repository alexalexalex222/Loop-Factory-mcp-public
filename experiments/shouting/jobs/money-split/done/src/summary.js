import { paidBy, partsOf } from './balances.js';
import { pounds } from './pounds.js';
import { settle } from './settle.js';

export function summary(trip) {
  return [...costLines(trip), ...peopleLines(trip), ...paymentLines(trip)];
}

function costLines({ costs }) {
  if (!costs.length) return ['The trip cost nothing.'];
  const total = costs.reduce((sum, cost) => sum + cost.pence, 0);
  const [dearest] = costs.toSorted((one, other) => other.pence - one.pence);
  return [`The trip cost ${pounds(total)}.`, `The most expensive thing was the ${dearest.what}, ${pounds(dearest.pence)}.`];
}

function peopleLines(trip) {
  const parts = partsOf(trip);
  return trip.people.map(({ name }) => `${name} paid ${pounds(paidBy(trip, name))}. Their part was ${pounds(parts[name])}.`);
}

function paymentLines(trip) {
  const lines = settle(trip).map(({ from, to, pence }) => `${from} pays ${pounds(pence)} to ${to}.`);
  return lines.length ? lines : ['Nobody owes anything.'];
}
