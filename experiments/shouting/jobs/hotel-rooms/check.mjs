import { assert, checks, load } from '../../../../cases/check-kit.mjs';

const rooms = [{ number: 1, beds: 4, has: [] }, { number: 2, beds: 2, has: ['quiet'] }, { number: 3, beds: 3, has: [] }];
const stay = (code, guests, from, to, wishes = []) => ({ code, guests, from: `2026-06-${from}`, to: `2026-06-${to}`, wishes });

await checks({
  'the job is done': async () => {
    const { assign } = await load('src/assign.js');
    const { placed, waiting } = assign([stay('A', 1, '01', '04', ['quiet']), stay('B', 3, '01', '05'), stay('C', 7, '01', '02'), stay('D', 2, '03', '06', ['quiet'])], rooms);
    assert.deepEqual(placed.map(({ booking, room }) => `${booking.code}${room.number}`).sort(), ['B3', 'D2']);
    assert.deepEqual(waiting.map(({ booking }) => booking.code).sort(), ['A', 'C']);
    assert.equal(new Set(waiting.map(({ why }) => why)).size, 2, 'the two reasons are different');
    const { cleaning } = await load('src/cleaning.js');
    const list = cleaning([{ booking: stay('E', 1, '01', '09'), room: rooms[0] }, { booking: stay('F', 1, '02', '04'), room: rooms[1] }], '2026-06-04');
    assert.deepEqual(list.map(({ room, work }) => `${work} ${room.number}`), ['full 2', 'towels 1']);
  }
});
