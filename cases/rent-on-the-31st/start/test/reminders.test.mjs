import test from 'node:test';
import assert from 'node:assert/strict';
import { create, done, reschedule, upcoming } from '../src/reminders.mjs';
import { fromFile, toFile } from '../src/file.mjs';

test('bins every second week', () => {
  const bins = create({ title: 'Bins', date: '2026-12-22', every: 'week', step: 2 });
  assert.deepEqual(upcoming(bins, 3), ['2026-12-22', '2027-01-05', '2027-01-19']);
  assert.equal(done(bins).due, '2027-01-05');
});

test('a short month gets its last day', () => {
  const rent = create({ title: 'Rent', date: '2026-01-31', every: 'month' });
  assert.equal(done(rent).due, '2026-02-28');
});

test('picking another date', () => {
  const rent = create({ title: 'Rent', date: '2026-01-10', every: 'month' });
  assert.deepEqual(upcoming(reschedule(rent, '2026-01-20'), 2), ['2026-01-20', '2026-02-20']);
});

test('the file keeps the reminders', () => {
  const [rent] = fromFile(toFile([create({ title: 'Rent', date: '2026-01-10', every: 'month' })]));
  assert.equal(rent.title, 'Rent');
  assert.equal(done(rent).due, '2026-02-10');
});
