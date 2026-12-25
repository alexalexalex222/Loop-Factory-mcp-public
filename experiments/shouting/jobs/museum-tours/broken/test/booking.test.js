import { test } from 'node:test';
import assert from 'node:assert/strict';
import { confirmationFor, errorsIn, priceFor } from '../src/booking.js';
import { bookings } from '../src/bookings.js';

test('checks a booking', () => {
  assert.deepEqual(errorsIn(bookings[0], '2026-05-01'), []);
  assert.equal(errorsIn({ ...bookings[0], name: '', email: 'x' }, '2026-05-01').length, 2);
});

test('works out the price', () => {
  assert.equal(priceFor(bookings[0]), 109);
});

test('confirms a booking', () => {
  assert.match(confirmationFor(bookings[0]), /The highlights/);
});
