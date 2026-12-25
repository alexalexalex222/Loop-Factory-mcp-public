import { refundFor } from './refunds.js';

export function report(journeys) {
  const byLine = new Map();
  for (const journey of journeys) {
    const refund = refundFor(journey);
    if (!refund) continue;
    const entry = byLine.get(journey.line) ?? { line: journey.line, claims: 0, total: 0 };
    entry.claims += 1;
    entry.total = Math.round((entry.total + refund) * 100) / 100;
    byLine.set(journey.line, entry);
  }
  const lines = [...byLine.values()].sort((a, b) => b.total - a.total);
  const top = journeys
    .filter((j) => refundFor(j) > 0)
    .sort((a, b) => refundFor(b) - refundFor(a) || a.ticket.localeCompare(b.ticket))
    .slice(0, 5);
  return { lines, top };
}
