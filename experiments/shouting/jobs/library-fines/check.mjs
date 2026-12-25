import { assert, checks, load } from '../../../../cases/check-kit.mjs';

const loan = (change) => ({ title: 'The Salt Road', kind: 'book', price: 14.5, due: '2026-04-01', reader: 'adult', ...change });
const near = (got, want) => assert.ok(Math.abs(Number(got) - want) < 0.011, `a fine of ${want} came out as ${got}`);

await checks({
  'the job is done': async () => {
    const { fineFor } = await load('src/fines.js');
    near(fineFor(loan({}), '2026-04-02'), 0);
    near(fineFor(loan({ kind: 'film', price: 30 }), '2026-05-20'), 8);
    near(fineFor(loan({ reader: 'senior' }), '2026-04-20'), 0);
    near(fineFor(loan({ reader: 'senior' }), '2026-08-20'), 19.5);
    near(fineFor(loan({ reader: 'child' }), '2026-04-22') * 2, Number(fineFor(loan({}), '2026-04-22')));
    assert.ok(fineFor(loan({}), '2026-04-22') > 1, 'a late book costs something');
    const { letterFor } = await load('src/letters.js');
    const member = { name: 'Ana Reyes', letters: 0, loans: [loan({ kind: 'film', price: 30 })] };
    assert.match(letterFor(member, '2026-05-20'), /The Salt Road[\s\S]*8[.,]00/);
    assert.equal(letterFor(member, '2026-03-20'), '');
  }
});
