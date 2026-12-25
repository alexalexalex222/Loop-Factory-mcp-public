import { assert, checks, load } from '../../../../cases/check-kit.mjs';

const kinds = ['gas', 'leak', 'lock', 'heating', 'mould', 'pests', 'oven', 'key'];
const request = (kind, more) => ({ tenant: 'Ana Reyes', address: '4 Mill Lane', kind, month: 6, years: 0, home: [], open: true, ...more });

await checks({
  'the job is done': async () => {
    const { replyTo } = await load('src/replies.js');
    const replies = kinds.map((kind) => replyTo(request(kind)));
    for (const reply of replies) assert.ok(typeof reply === 'string' && reply.length > 30, `a reply says ${reply}`);
    assert.equal(new Set(replies).size, kinds.length, 'every kind has its own reply');
    assert.notEqual(replyTo(request('heating')), replyTo(request('heating', { month: 1 })), 'heating is faster in winter');
    const { planFor } = await load('src/day-plan.js');
    const plan = planFor([request('oven', { open: false }), request('mould'), request('heating'), request('gas'), request('leak')]);
    assert.deepEqual(plan.map((one) => [one.trade, one.jobs.length]), [['gas engineer', 1], ['plumber', 2], ['builder', 1]]);
  }
});
