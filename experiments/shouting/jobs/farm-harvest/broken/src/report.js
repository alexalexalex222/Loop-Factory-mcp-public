import { lastWeek } from './last-week.js';
import { prices } from './prices.js';
import { money, weekDays, weight } from './write.js';

export function weekReport(pickings) {
  if (!pickings.length) return 'Nothing was picked this week.';
  const total = pickings.reduce((sum, p) => sum + p.kg, 0);
  const crops = {};
  const fields = {};
  const pickers = {};
  for (const p of pickings) {
    crops[p.crop] ??= { kg: 0, days: {} };
    crops[p.crop].kg += p.kg;
    crops[p.crop].days[p.day] = (crops[p.crop].days[p.day] || 0) + p.kg;
    fields[p.field] = (fields[p.field] || 0) + p.kg;
    pickers[p.picker] = (pickers[p.picker] || 0) + p.kg;
  }
  const lines = ['CROPS'];
  for (const [crop, c] of Object.entries(crops).sort((a, b) => b[1].kg - a[1].kg)) {
    const best = Object.entries(c.days).sort((a, b) => b[1] - a[1])[0][0];
    lines.push(`${crop}: ${weight(c.kg)}, ${Math.round((c.kg / total) * 100)}%, best day ${best}, ${money(c.kg * prices[crop])}`);
  }
  lines.push('', 'FIELDS');
  for (const [field, kg] of Object.entries(fields)) lines.push(`${field}: ${weight(kg)}`);
  lines.push('', 'BEST PICKERS');
  for (const [name, kg] of Object.entries(pickers).sort((a, b) => b[1] - a[1]).slice(0, 3)) lines.push(`${name}: ${weight(kg)}`);
  lines.push('', 'NOTHING PICKED ON');
  lines.push(weekDays.filter((d) => !pickings.some((p) => p.day === d)).join(', '));
  for (const [crop, kg] of Object.entries(lastWeek)) {
    if ((crops[crop]?.kg || 0) < kg / 2) lines.push(`Warning: ${crop} is under half of last week.`);
  }
  return lines.join('\n');
}
