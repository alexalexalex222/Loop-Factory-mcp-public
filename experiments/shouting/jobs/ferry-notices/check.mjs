import { assert, checks, load } from '../../../../cases/check-kit.mjs';

const states = ['on-time', 'delayed', 'cancelled', 'full', 'moved', 'foot-only'];
const trip = (state, leaves) => ({ to: 'Gull Island', leaves, state, late: 25, pier: 4 });

await checks({
  'the job is done': async () => {
    const { noticeFor } = await load('src/notices.js');
    const notices = states.map((state) => noticeFor(trip(state, '07:05')));
    for (const notice of notices) assert.ok(typeof notice === 'string' && notice.length > 20, `a notice says ${notice}`);
    assert.equal(new Set(notices).size, states.length, 'every notice is different');
    const { board } = await load('src/board.js');
    const lines = board([trip('full', '15:00'), trip('delayed', '06:40')]);
    assert.equal(lines.length, 2);
    assert.match(JSON.stringify(lines[0]), /25|late|delay/i, 'the earliest trip is first');
  }
});
