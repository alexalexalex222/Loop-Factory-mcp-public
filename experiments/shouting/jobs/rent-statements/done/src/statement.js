import { money } from './money.js';

const LATE_CHARGE = 15;
const LAST_DAY = 5;

const names = { late: 'Late charge', payment: 'Payment, thank you', rent: 'Rent', repair: 'Repair' };

function withLateCharges(entries) {
  return entries.toSorted((a, b) => a.day.localeCompare(b.day)).flatMap((entry) => {
    const late = entry.kind === 'payment' && Number(entry.day.slice(-2)) > LAST_DAY;
    return late ? [entry, { amount: LATE_CHARGE, day: entry.day, kind: 'late' }] : [entry];
  });
}

function rowsFor(entries) {
  let balance = 0;
  return entries.map(({ amount, day, kind }) => {
    const paid = kind === 'payment' ? amount : 0;
    const charged = amount - paid;
    balance += charged - paid;
    return { balance, charged, day, paid, what: names[kind] };
  });
}

function totalOf(entries, kind) {
  return entries.filter((entry) => entry.kind === kind).reduce((sum, entry) => sum + entry.amount, 0);
}

function noteFor(balance, rent) {
  if (balance === 0) return 'You are up to date. There is nothing you have to do.';
  if (balance < 0) return `You paid ${money(-balance)} too much. Would you like it back, or shall we keep it for next month?`;
  if (balance > rent) return `You are more than a month behind, by ${money(balance)}. Please call us so we can make a plan together.`;
  return `Please pay ${money(balance)} before the 5th.`;
}

export function statementFor(tenant, entries) {
  const all = withLateCharges(entries);
  const rows = rowsFor(all);
  const balance = rows.at(-1)?.balance ?? 0;
  return {
    balance,
    note: noteFor(balance, tenant.rent),
    period: { from: rows[0]?.day ?? '', until: rows.at(-1)?.day ?? '' },
    rows,
    tenant,
    totals: {
      late: totalOf(all, 'late'),
      payments: totalOf(all, 'payment'),
      rent: totalOf(all, 'rent'),
      repairs: totalOf(all, 'repair')
    }
  };
}
