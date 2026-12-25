import { assert, checks, load } from '../../../../cases/check-kit.mjs';

const today = '2026-05-01';
const good = { name: 'Ana Reyes', email: 'ana@example.com', tour: 'highlights', language: 'English', day: '2026-05-20', adults: 4, children: 3, youngest: 9, school: false };
const wrong = [
  { name: '' }, { email: '' }, { email: 'ana' }, { tour: 'cellar' }, { language: 'Latin' }, { day: '2026-05-02' }, { day: '2026-04-20' }, { day: '2026-12-01' },
  { day: '2026-05-18' }, { adults: 30 }, { tour: 'tower', adults: 13, children: 0, youngest: null }, { tour: 'tower', youngest: 5 },
  { adults: 1, children: 21 }, { school: true, day: '2026-05-08' }
].map((change) => ({ ...good, ...change }));

await checks({
  'the job is done': async () => {
    const { errorsIn, priceFor, confirmationFor } = await load('src/booking.js');
    assert.deepEqual(errorsIn(good, today), [], 'a good booking has no errors');
    for (const booking of wrong) assert.ok(errorsIn(booking, today).length > 0, `there is an error in ${JSON.stringify(booking)}`);
    assert.equal(priceFor({ ...good, language: 'French' }), 109);
    assert.match(confirmationFor(good), /74/, 'the confirmation says the price');
  }
});
