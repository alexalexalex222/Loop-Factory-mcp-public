import test from 'node:test';
import assert from 'node:assert/strict';
import { isOpen } from '../src/hours.mjs';
import { takesOrders } from '../src/kitchen.mjs';
import { sign } from '../src/sign.mjs';

const place = {
  week: { mon: null, tue: ['17:00', '23:00'], wed: ['17:00', '23:00'], thu: ['17:00', '23:00'], fri: ['17:00', '02:00'], sat: ['17:00', '02:00'], sun: ['12:00', '22:00'] },
  special: { '2026-07-08': null }
};

test('open in the evening, closed at closing time', () => {
  assert.equal(isOpen(place, '2026-07-07', '17:00'), true);
  assert.equal(isOpen(place, '2026-07-07', '23:00'), false);
  assert.equal(isOpen(place, '2026-07-03', '23:30'), true);
});

test('the sign', () => {
  assert.equal(sign(place, '2026-07-07', '20:00'), 'Open until 23:00');
  assert.equal(sign(place, '2026-07-07', '12:00'), 'Closed. Opens today at 17:00');
  assert.equal(sign(place, '2026-07-07', '23:30'), 'Closed. Opens Thursday at 17:00');
});

test('last orders are half an hour before closing', () => {
  assert.equal(takesOrders(place, '2026-07-07', '22:29'), true);
  assert.equal(takesOrders(place, '2026-07-07', '22:30'), false);
});
