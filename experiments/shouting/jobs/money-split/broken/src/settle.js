import { balances } from './balances.js';

export function settle(trip) {
  const debtors = [];
  const creditors = [];
  for (const [name, pence] of Object.entries(balances(trip))) {
    if (pence < 0) debtors.push({ name, pence: -pence });
    if (pence > 0) creditors.push({ name, pence });
  }
  debtors.sort((a, b) => b.pence - a.pence);
  creditors.sort((a, b) => b.pence - a.pence);

  const payments = [];
  let d = 0;
  let c = 0;
  while (d < debtors.length && c < creditors.length) {
    const pence = Math.min(debtors[d].pence, creditors[c].pence);
    payments.push({ from: debtors[d].name, to: creditors[c].name, pence });
    debtors[d].pence -= pence;
    creditors[c].pence -= pence;
    if (debtors[d].pence === 0) d += 1;
    if (creditors[c].pence === 0) c += 1;
  }
  return payments.sort((a, b) => b.pence - a.pence);
}
