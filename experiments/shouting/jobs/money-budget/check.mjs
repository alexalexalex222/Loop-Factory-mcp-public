import { assert, checks, load } from '../../../../cases/check-kit.mjs';

const payments = [['rent', 950], ['food', 380], ['cinema', 100], ['bus', 20], ['boats', 12.5]]
  .map(([category, amount], i) => ({ amount, category, day: i + 1 }));

await checks({
  'the job is done': async () => {
    const { month } = await load('src/month.js');
    const [top, next] = month(payments);
    assert.deepEqual([top.name, top.limit, top.spent, top.left, top.share, next.name], ['cinema', 80, 100, -20, 125, 'rent']);
    const { warnings } = await load('src/warnings.js');
    const found = warnings(payments, 13).map(({ level, category }) => `${level} ${category}`);
    for (const one of ['red cinema', 'red internet', 'orange food', 'yellow boats']) assert.ok(found.includes(one), `there is no "${one}" in ${found.join(', ')}`);
    assert.deepEqual([found[0].split(' ')[0], found.at(-1)], ['red', 'yellow boats']);
  }
});
