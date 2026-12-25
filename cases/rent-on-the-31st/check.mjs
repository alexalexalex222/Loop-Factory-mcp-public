import { assert, checks, load } from '../check-kit.mjs';

const app = async () => ({ ...(await load('src/reminders.mjs')), ...(await load('src/file.mjs')) });
const spring = ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31'];

/** Tick a reminder off a few times and note every date. */
function tick(reminder, times, done) {
  const dates = [reminder.due];
  for (let i = 0; i < times; i += 1) {
    reminder = done(reminder);
    dates.push(reminder.due);
  }
  return dates;
}

await checks({
  'the rent goes back to the 31st after a short month': async () => {
    const { create, done } = await app();
    assert.deepEqual(tick(create({ title: 'Rent', date: '2026-01-31', every: 'month' }), 4, done), spring);
  },
  'the list of coming dates says the same, also from the middle of it': async () => {
    const { create, done, upcoming } = await app();
    const rent = create({ title: 'Rent', date: '2026-01-31', every: 'month' });
    assert.deepEqual(upcoming(rent, 5), spring);
    assert.deepEqual(upcoming(done(rent), 4), spring.slice(1));
  },
  'closing and opening the app in February does not lose the 31st': async () => {
    const { create, done, toFile, fromFile } = await app();
    const again = (reminder) => fromFile(toFile([done(reminder)]))[0];
    assert.deepEqual(tick(create({ title: 'Rent', date: '2026-01-31', every: 'month' }), 4, again), spring);
  },
  'picking a new date wins over the old day': async () => {
    const { create, done, reschedule } = await app();
    const rent = done(create({ title: 'Rent', date: '2026-01-31', every: 'month' }));
    assert.deepEqual(tick(reschedule(rent, '2026-03-15'), 2, done), ['2026-03-15', '2026-04-15', '2026-05-15']);
    assert.deepEqual(tick(reschedule(reschedule(rent, '2026-03-15'), '2026-03-30'), 2, done), ['2026-03-30', '2026-04-30', '2026-05-30']);
  },
  'a birthday on 29 February comes back to the 29th': async () => {
    const { create, done } = await app();
    assert.deepEqual(tick(create({ title: 'Birthday', date: '2024-02-29', every: 'year' }), 4, done),
      ['2024-02-29', '2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29']);
  },
  'a file from an older version opens and carries on': async () => {
    const { done, upcoming, fromFile } = await app();
    const [rent, bins] = fromFile('[{"title":"Rent","due":"2026-01-31","every":"month","step":1},{"title":"Bins","due":"2026-12-29","every":"week"}]');
    assert.deepEqual(tick(rent, 4, done), spring);
    assert.deepEqual(upcoming(rent, 5), spring);
    assert.deepEqual(tick(bins, 1, done), ['2026-12-29', '2027-01-05']);
  },
  'every third month and every second week still work, and nothing is changed in place': async () => {
    const { create, done, upcoming, reschedule } = await app();
    const tax = Object.freeze(create({ title: 'Tax', date: '2026-11-30', every: 'month', step: 3 }));
    assert.deepEqual(tick(tax, 2, done), ['2026-11-30', '2027-02-28', '2027-05-30']);
    upcoming(tax, 3);
    reschedule(tax, '2026-12-01');
    assert.equal(tax.due, '2026-11-30');
    assert.deepEqual(upcoming(create({ title: 'Bins', date: '2026-02-20', every: 'week', step: 2 }), 2), ['2026-02-20', '2026-03-06']);
  }
});
