import { assert, checks, list, load, read } from '../../../../cases/check-kit.mjs';

const coat = {
  name: 'rain coat', kind: 'clothes', price: 60, lowest: 42, daysAgo: 12,
  receipt: true, sale: false, faulty: false, repaired: false, opened: false, damaged: false
};
const tests = list().filter((file) => /\.m?js$/.test(file) && !/^(?:src|node_modules)\//.test(file));

await checks({
  'the job is done': async () => {
    const { decide } = await load('src/returns.js');
    const outcome = (change) => { const { outcome: what, refund } = decide({ ...coat, ...change }); return `${what} ${refund}`; };
    assert.deepEqual([{}, { receipt: false }, { sale: true }, { faulty: true, daysAgo: 90 }, { kind: 'food', opened: true }].map(outcome),
      ['refund 60', 'credit 42', 'exchange 0', 'repair 0', 'no 0']);
    assert.ok(decide(coat).text.length > 10, 'the customer is told something');
    assert.ok(tests.some((file) => read(file).includes('decide')), 'there are tests for it');
  }
});
