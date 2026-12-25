import { money, shortDay } from './money.js';

export function pageFor(statement) {
  const rows = statement.rows
    .map((row) => `<tr><td>${shortDay(row.day)}</td><td>${row.what}</td><td>${money(row.charged)}</td><td>${money(row.paid)}</td><td>${money(row.balance)}</td></tr>`)
    .join('\n');

  return `<!doctype html>
<html lang="en">
<title>Rent statement</title>
<h1>${statement.tenant.name}, ${statement.tenant.address}</h1>
<table>
<tr><th>Day</th><th>What</th><th>Charged</th><th>Paid</th><th>Balance</th></tr>
${rows}
</table>
<p>${statement.note}</p>
</html>`;
}
