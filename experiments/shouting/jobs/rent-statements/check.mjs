import { assert, checks, load } from '../../../../cases/check-kit.mjs';

const tenant = { name: 'Ana Reyes', address: '4 Mill Lane', rent: 850 };
const entry = (day, kind, amount) => ({ day, kind, amount });

await checks({
  'the job is done': async () => {
    const { statementFor } = await load('src/statement.js');
    const owes = statementFor(tenant, [entry('2026-05-01', 'rent', 850), entry('2026-04-01', 'rent', 850), entry('2026-04-03', 'payment', 850), entry('2026-04-20', 'repair', 60)]);
    assert.deepEqual(owes.rows.map((row) => row.balance), [850, 0, 60, 910], 'the rows are in order of day, each with the balance after it');
    assert.equal(owes.balance, 910);
    const late = statementFor(tenant, [entry('2026-04-01', 'rent', 850), entry('2026-04-09', 'payment', 850)]);
    assert.deepEqual([late.rows.length, late.balance], [3, 15], 'a late payment adds a charge');
    assert.notEqual(late.note, owes.note);
    const { pageFor } = await load('src/page.js');
    assert.match(pageFor(owes), /<table[\s\S]*910/);
  }
});
