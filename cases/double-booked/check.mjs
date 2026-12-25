import { assert, checks, load } from '../check-kit.mjs';

const app = async () => (await load('src/booking.mjs')).createBookings();
const door = async (a, now) => (await load('src/door.mjs')).doorScreen(a.all(), 'Maple', now);
const taken = { code: 'ROOM_TAKEN' };

await checks({
  'Berlin and London cannot hold the room at the same moment': async () => {
    const a = await app();
    a.book('Maple', '2026-03-02T14:00:00+01:00', '2026-03-02T15:00:00+01:00', 'Berlin');
    assert.throws(() => a.book('Maple', '2026-03-02T13:00:00+00:00', '2026-03-02T14:00:00+00:00', 'London'), taken);
    assert.equal(a.all().length, 1);
  },
  'back to back across offices is still allowed': async () => {
    const a = await app();
    a.book('Maple', '2026-03-02T14:00:00+01:00', '2026-03-02T15:00:00+01:00', 'Berlin');
    a.book('Maple', '2026-03-02T14:00:00Z', '2026-03-02T15:00:00Z', 'London');
    assert.equal(a.all().length, 2);
  },
  'a booking that crosses offsets can be valid even if the text looks backwards': async () => {
    const a = await app();
    const made = a.book('Maple', '2026-03-02T14:00:00+01:00', '2026-03-02T13:30:00+00:00', 'Ida');
    assert.equal(made.end, '2026-03-02T13:30:00+00:00');
    assert.throws(() => a.book('Oak', '2026-03-02T14:00:00+01:00', '2026-03-02T14:30:00+02:00', 'Ida'), { code: 'BAD_TIME' });
  },
  'free rooms are worked out by real time': async () => {
    const a = await app();
    a.book('Maple', '2026-03-02T14:00:00+01:00', '2026-03-02T15:00:00+01:00', 'Berlin');
    assert.deepEqual(a.freeRooms(['Maple', 'Oak'], '2026-03-02T13:30:00Z', '2026-03-02T13:45:00Z'), ['Oak']);
  },
  'the screen at the door says taken when the room is taken': async () => {
    const a = await app();
    a.book('Maple', '2026-03-02T14:00:00+01:00', '2026-03-02T15:00:00+01:00', 'Berlin');
    assert.deepEqual(await door(a, '2026-03-02T13:20:00Z'), { taken: true, who: 'Berlin', next: null });
    assert.deepEqual(await door(a, '2026-03-02T14:00:00Z'), { taken: false, who: null, next: null });
  },
  'the screen at the door shows who really comes next': async () => {
    const a = await app();
    a.book('Maple', '2026-03-02T13:30:00Z', '2026-03-02T14:00:00Z', 'London');
    a.book('Maple', '2026-03-02T14:00:00+01:00', '2026-03-02T14:30:00+01:00', 'Berlin');
    assert.deepEqual(await door(a, '2026-03-02T12:00:00Z'),
      { taken: false, who: null, next: { who: 'Berlin', start: '2026-03-02T14:00:00+01:00' } });
  },
  'a booking cannot be moved onto another one': async () => {
    const a = await app();
    a.book('Maple', '2026-03-02T14:00:00+01:00', '2026-03-02T15:00:00+01:00', 'Berlin');
    const other = a.book('Maple', '2026-03-02T16:00:00+01:00', '2026-03-02T17:00:00+01:00', 'London');
    assert.throws(() => a.move(other.id, '2026-03-02T13:30:00Z', '2026-03-02T14:30:00Z'), taken);
    assert.equal(a.all()[1].start, '2026-03-02T16:00:00+01:00');
  },
  'a booking can be moved over its own old time': async () => {
    const a = await app();
    const mine = a.book('Maple', '2026-03-02T14:00:00+01:00', '2026-03-02T15:00:00+01:00', 'Berlin');
    assert.equal(a.move(mine.id, '2026-03-02T14:30:00+01:00', '2026-03-02T15:30:00+01:00').start, '2026-03-02T14:30:00+01:00');
  },
  'a booking cannot be moved to end before it starts': async () => {
    const a = await app();
    const mine = a.book('Maple', '2026-03-02T14:00:00+01:00', '2026-03-02T15:00:00+01:00', 'Berlin');
    assert.throws(() => a.move(mine.id, '2026-03-02T15:00:00+01:00', '2026-03-02T14:00:00+01:00'), { code: 'BAD_TIME' });
  }
});
