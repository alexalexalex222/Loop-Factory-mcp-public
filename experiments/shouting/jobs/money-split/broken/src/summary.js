import { shares } from './balances.js';
import { pounds } from './pounds.js';
import { settle } from './settle.js';

export function summary(trip) {
  const total = trip.costs.reduce((sum, cost) => sum + cost.pence, 0);
  const lines = [`Total: ${pounds(total)}`];
  for (const [name, { paid, part }] of Object.entries(shares(trip))) {
    lines.push(`${name} paid ${pounds(paid)}, own part ${pounds(part)}`);
  }
  if (trip.costs.length > 0) {
    const dearest = trip.costs.reduce((most, cost) => (cost.pence > most.pence ? cost : most));
    lines.push(`Most expensive: ${dearest.what} (${pounds(dearest.pence)})`);
  }
  const payments = settle(trip);
  if (payments.length === 0) lines.push('Nobody owes anything.');
  for (const { from, to, pence } of payments) lines.push(`${from} pays ${to} ${pounds(pence)}`);
  return lines;
}
