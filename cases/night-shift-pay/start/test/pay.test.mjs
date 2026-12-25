import test from 'node:test';
import assert from 'node:assert/strict';
import { payFor } from '../src/pay.mjs';
import { enoughRest } from '../src/rest.mjs';
import { shiftFromCard } from '../src/card.mjs';

const zone = 'Europe/Berlin';

test('a day shift with a break', () => {
  const shift = { from: '2026-02-10T08:00', to: '2026-02-10T16:30', zone, breakMinutes: 30 };
  assert.deepEqual(payFor(shift, 2000), { minutes: 480, nightMinutes: 0, cents: 16000 });
});

test('a night shift pays a quarter more between 23:00 and 06:00', () => {
  const shift = { from: '2026-02-10T22:00', to: '2026-02-11T06:00', zone };
  assert.deepEqual(payFor(shift, 2000), { minutes: 480, nightMinutes: 420, cents: 19500 });
});

test('eleven hours of rest are enough', () => {
  const before = { from: '2026-02-10T12:00', to: '2026-02-10T20:00', zone };
  assert.equal(enoughRest(before, { from: '2026-02-11T07:00', to: '2026-02-11T15:00', zone }), true);
  assert.equal(enoughRest(before, { from: '2026-02-11T06:59', to: '2026-02-11T15:00', zone }), false);
});

test('a time card becomes a shift', () => {
  const shift = shiftFromCard('2026-02-10 08:00', '2026-02-10 16:30', zone, 30);
  assert.equal(shift.from, '2026-02-10T08:00');
  assert.equal(payFor(shift, 2000).minutes, 480);
});
