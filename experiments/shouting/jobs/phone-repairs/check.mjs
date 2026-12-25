import { assert, checks, list, load, read } from '../../../../cases/check-kit.mjs';

const ticket = (code, fault, since, more = {}) => ({ code, fault, since, urgent: false, inStock: true, state: 'waiting', ...more });
const tickets = [
  ticket('A', 'smoke', '2026-03-01', { urgent: true }), ticket('B', 'water', '2026-03-03'), ticket('C', 'water', '2026-03-02'),
  ticket('D', 'screen', '2026-03-01', { inStock: false }), ticket('E', 'screen', '2026-03-05', { urgent: true }), ticket('F', 'screen', '2026-03-01', { state: 'ready' })
];
const tests = list().filter((file) => /\.m?js$/.test(file) && !/^(?:src|node_modules)\//.test(file));

await checks({
  'the job is done': async () => {
    const { queue } = await load('src/queue.js');
    assert.equal(queue(tickets).map(({ code }) => code).join(''), 'ECBDA');
    const { readyOn } = await load('src/ready.js');
    const day = (date) => new Date(date).toISOString().slice(0, 10);
    assert.deepEqual([day(readyOn(tickets[4], tickets, '2026-03-06')), day(readyOn(tickets[1], tickets, '2026-03-06'))], ['2026-03-06', '2026-03-09']);
    const { answer } = await load('src/answer.js');
    const texts = ['waiting', 'working', 'ready', 'collected'].map((state) => String(answer({ ...tickets[4], state }, tickets, '2026-03-06')));
    assert.equal(new Set([...texts, String(answer(tickets[0], tickets, '2026-03-06'))]).size, 5, 'every state has its own text');
    assert.ok(tests.some((file) => /\bqueue\b/.test(read(file))), 'there are tests for the queue');
  }
});
