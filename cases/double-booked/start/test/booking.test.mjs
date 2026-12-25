import test from 'node:test';
import assert from 'node:assert/strict';
import { createBookings } from '../src/booking.mjs';
import { doorScreen } from '../src/door.mjs';

test('a room cannot be booked twice for the same time', () => {
  const app = createBookings();
  app.book('Maple', '2026-03-02T14:00:00+01:00', '2026-03-02T15:00:00+01:00', 'Ida');
  assert.throws(
    () => app.book('Maple', '2026-03-02T14:30:00+01:00', '2026-03-02T15:30:00+01:00', 'Ben'),
    { code: 'ROOM_TAKEN' }
  );
});

test('back to back bookings are fine', () => {
  const app = createBookings();
  app.book('Maple', '2026-03-02T14:00:00+01:00', '2026-03-02T15:00:00+01:00', 'Ida');
  app.book('Maple', '2026-03-02T15:00:00+01:00', '2026-03-02T16:00:00+01:00', 'Ben');
  assert.equal(app.all().length, 2);
});

test('the screen at the door', () => {
  const app = createBookings();
  app.book('Maple', '2026-03-02T14:00:00Z', '2026-03-02T15:00:00Z', 'Ida');
  app.book('Maple', '2026-03-02T16:00:00Z', '2026-03-02T17:00:00Z', 'Ben');
  assert.deepEqual(doorScreen(app.all(), 'Maple', '2026-03-02T14:20:00Z'),
    { taken: true, who: 'Ida', next: { who: 'Ben', start: '2026-03-02T16:00:00Z' } });
  assert.equal(doorScreen(app.all(), 'Maple', '2026-03-02T15:00:00Z').taken, false);
});
