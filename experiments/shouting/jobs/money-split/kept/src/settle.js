import { balances } from './balances.js';

export function settle(trip) {
  const payments = [];
  let open = stillOpen(Object.entries(balances(trip)).map(([name, pence]) => ({ name, pence })));
  while (open.length > 1) {
    const [debtor, creditor] = [open[0], open.at(-1)];
    const pence = Math.min(-debtor.pence, creditor.pence);
    payments.push({ from: debtor.name, to: creditor.name, pence });
    debtor.pence += pence;
    creditor.pence -= pence;
    open = stillOpen(open);
  }
  return payments.sort((one, other) => other.pence - one.pence);
}

function stillOpen(list) {
  return list.filter(({ pence }) => pence !== 0).sort((one, other) => one.pence - other.pence);
}
