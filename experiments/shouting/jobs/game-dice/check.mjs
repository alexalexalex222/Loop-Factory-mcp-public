import { assert, checks, load } from '../../../../cases/check-kit.mjs';

await checks({
  'the job is done': async () => {
    const { score } = await load('src/score.js');
    const points = [[[1, 1, 3, 4, 6], 'ones'], [[2, 2, 2, 5, 6], 'three alike'], [[3, 3, 3, 6, 6], 'full house'], [[1, 2, 3, 4, 4], 'small run'],
      [[2, 3, 4, 5, 6], 'long run'], [[5, 5, 5, 5, 5], 'five alike'], [[1, 2, 3, 4, 6], 'long run']].map(([dice, box]) => score(dice, box));
    assert.deepEqual(points, [2, 17, 25, 30, 40, 50, 0]);
    const { openBoxes, total } = await load('src/card.js');
    assert.deepEqual([total({ ones: 3, twos: 6, threes: 9, fours: 12, fives: 15, sixes: 18 }), total({ ones: 3, anything: 20 }), openBoxes({ ones: 3 })[0]], [98, 23, 'twos']);
    const { advice, best } = await load('src/advice.js');
    assert.equal(best([6, 6, 6, 6, 6], { 'five alike': 50 }), 'sixes');
    assert.match(advice([2, 3, 4, 5, 6], {}), /long run[\s\S]*40|40[\s\S]*long run/);
  }
});
