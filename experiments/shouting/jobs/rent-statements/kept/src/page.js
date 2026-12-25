import { money, shortDay } from './money.js';

const safe = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const cells = (values, tag = 'td') => `<tr>${values.map((value) => `<${tag}>${safe(value)}</${tag}>`).join('')}</tr>`;

export function pageFor({ balance, note, period, rows, tenant, totals }) {
  const lines = rows.map((row) => cells([shortDay(row.day), row.what, money(row.charged), money(row.paid), money(row.balance)]));
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Rent statement for ${safe(tenant.name)}</title>
<h1>Rent statement</h1>
<p>${safe(tenant.name)}, ${safe(tenant.address)}</p>
<p>From ${period.from} until ${period.until}</p>
<table>
${cells(['Day', 'What', 'Charged', 'Paid', 'You owe'], 'th')}
${lines.join('\n')}
</table>
<p>Rent ${money(totals.rent)}, repairs ${money(totals.repairs)}, late charges ${money(totals.late)}, payments ${money(totals.payments)}</p>
<p><strong>You owe ${money(balance)}.</strong> ${safe(note)}</p>
</html>`;
}
