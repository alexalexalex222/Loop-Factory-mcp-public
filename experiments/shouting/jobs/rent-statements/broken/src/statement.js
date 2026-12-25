import { money } from './money.js';

const LATE_CHARGE = 15;

export function statementFor(tenant, entries) {
  const sorted = entries.toSorted((a, b) => a.day.localeCompare(b.day));
  const totals = { rent: 0, repairs: 0, late: 0, payments: 0 };
  const rows = [];
  let balance = 0;

  for (const entry of sorted) {
    if (entry.kind === 'payment') {
      balance -= entry.amount;
      totals.payments += entry.amount;
      rows.push({ day: entry.day, what: 'Payment', charged: 0, paid: entry.amount, balance });

      if (Number(entry.day.slice(8)) > 5) {
        balance += LATE_CHARGE;
        totals.late += LATE_CHARGE;
        rows.push({ day: entry.day, what: 'Late charge', charged: LATE_CHARGE, paid: 0, balance });
      }
    } else {
      balance += entry.amount;
      totals[entry.kind === 'rent' ? 'rent' : 'repairs'] += entry.amount;
      rows.push({ day: entry.day, what: entry.kind === 'rent' ? 'Rent' : 'Repair', charged: entry.amount, paid: 0, balance });
    }
  }

  let note = 'You are up to date. You do not have to do anything.';
  if (balance > tenant.rent) note = 'You are more than a month behind. Please call us.';
  else if (balance > 0) note = `Please pay the ${money(balance)} that is left.`;
  else if (balance < 0) note = 'You paid too much. Tell us if you want it back.';

  return {
    tenant,
    period: { from: sorted[0]?.day, to: sorted.at(-1)?.day },
    rows,
    totals,
    balance,
    note
  };
}
