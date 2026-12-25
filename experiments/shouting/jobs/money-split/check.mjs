import { assert, checks, list, load, read } from '../../../../cases/check-kit.mjs';

const people = [{ name: 'Una', child: false }, { name: 'Vic', child: false }, { name: 'Wim', child: true }];
const trip = { people, costs: [{ what: 'cabin', pence: 5000, paidBy: 'Una' }, { what: 'boat', pence: 901, paidBy: 'Vic', for: ['Vic', 'Wim'] }] };
const tests = list().filter((file) => /\.m?js$/.test(file) && !/^(?:src|node_modules)\//.test(file));

await checks({
  'the job is done': async () => {
    const { balances } = await load('src/balances.js');
    assert.deepEqual({ ...balances(trip) }, { Una: 3000, Vic: -1700, Wim: -1300 });
    const { settle } = await load('src/settle.js');
    assert.deepEqual(settle(trip).map(({ from, to, pence }) => `${from} ${to} ${pence}`), ['Vic Una 1700', 'Wim Una 1300']);
    const { summary } = await load('src/summary.js');
    assert.match([summary(trip)].flat().join('\n'), /59\.01[\s\S]*Una[\s\S]*17\.00/, 'the summary has the total and the payments');
    assert.ok(tests.some((file) => /\bsettle\b/.test(read(file))), 'there are tests for it');
  }
});
