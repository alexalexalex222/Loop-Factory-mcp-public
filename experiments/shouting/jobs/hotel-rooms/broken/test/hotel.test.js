import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assign } from '../src/assign.js';
import { cleaning } from '../src/cleaning.js';
import { bookings } from '../src/bookings.js';
import { rooms } from '../src/rooms.js';

const stay = (guests, from, to, wishes = []) => ({ guests, from: `2026-05-${from}`, to: `2026-05-${to}`, wishes });

test('every booking gets the smallest room that suits it', () => {
  const { placed, waiting } = assign(bookings, rooms);
  assert.deepEqual(placed.map(({ booking, room }) => [booking.code, room.number]), [['H202', 2], ['H201', 11], ['H203', 1]]);
  assert.deepEqual(waiting, []);
});

test('the guest hears why there is no room', () => {
  const [small] = rooms;
  const wait = (list) => assign(list, [small]).waiting[0].why;
  assert.match(wait([stay(6, '04', '05')]), /6 guests/);
  assert.match(wait([stay(1, '04', '05', ['quiet'])]), /everything/);
  assert.match(wait([stay(2, '04', '08'), stay(1, '06', '09')]), /taken/);
});

test('a room with a new guest is cleaned first', () => {
  const [one, two, three] = rooms;
  const placed = [
    { room: one, booking: stay(1, '01', '04') },
    { room: two, booking: stay(1, '01', '09') },
    { room: three, booking: stay(1, '02', '04') },
    { room: three, booking: stay(1, '04', '06') }
  ];
  assert.deepEqual(cleaning(placed, '2026-05-04'), [
    { room: three, work: 'full' }, { room: one, work: 'full' }, { room: two, work: 'towels' }
  ]);
});
