import { test } from 'node:test';
import assert from 'node:assert/strict';
import { confirmationFor, errorsIn, priceFor } from '../src/booking.js';
import { bookings } from '../src/bookings.js';

const [family, school] = bookings;
const today = '2026-05-01';

test('a good booking has no errors', () => {
  assert.deepEqual(errorsIn(family, today), []);
});

const wrong = {
  'no name': { name: ' ' },
  'an email without a sign': { email: 'ana' },
  'a tour we do not have': { tour: 'cellar' },
  'a language we do not have': { language: 'Latin' },
  'a day that is too soon': { day: '2026-05-02' },
  'a day that is too late': { day: '2026-12-01' },
  'a Monday': { day: '2026-05-11' },
  'too many people': { adults: 26 },
  'too many in the tower': { tour: 'tower', adults: 13, children: 0 },
  'a small child in the tower': { tour: 'tower' },
  'too few adults': { adults: 1, children: 11 }
};

for (const [name, change] of Object.entries(wrong)) {
  test(`finds ${name}`, () => {
    assert.equal(errorsIn({ ...family, ...change }, today).length, 1);
  });
}

test('a school has to book earlier', () => {
  assert.equal(errorsIn({ ...school, day: '2026-05-12' }, today).length, 1);
});

test('prices depend on the group and the language', () => {
  assert.equal(priceFor(family), 109);
  assert.equal(priceFor(school), 113.4);
});

test('the confirmation has the tour and the price', () => {
  assert.match(confirmationFor(family), /The highlights[\s\S]*7 people[\s\S]*109\.00/);
});
