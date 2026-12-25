import { partPrice, quote } from './quote.js';

export function explain(job) {
  const { labour, extras, total } = quote(job);
  const lines = [
    `Labour: ${pounds(labour)}`,
    ...job.parts.map((part) => `${part.count} x ${part.name}: ${pounds(partPrice(part))}`),
    job.bike === 'electric' && 'An electric bike costs more, because it takes two people.',
    job.sameDay && 'Labour is 20 percent more for a repair on the same day.',
    extras && `Fetching your bike: ${pounds(extras)}`,
    job.member && 'Club members pay 10 percent less for labour and parts.',
    `Total: ${pounds(total)}`
  ];
  return lines.filter(Boolean);
}

function pounds(amount) {
  return `£${amount.toFixed(2)}`;
}
