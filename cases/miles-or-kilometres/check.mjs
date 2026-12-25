import { assert, checks, load } from '../check-kit.mjs';

const mi = { units: 'mi' };
const run = { metres: 5000, seconds: 1560, climb: 83.6, points: [[0, 0], [2000, 600], [4000, 1240], [5000, 1560]] };
const text = async (file, name, ...args) => (await load(`src/${file}.mjs`))[name](...args);

await checks({
  'the line for a run is in miles, with the pace for a mile': async () => {
    assert.equal(await text('run', 'runLine', run, { ...mi, showClimb: false }), '3.11 mi at 8:22 /mi');
    assert.equal(await text('run', 'runLine', { ...run, metres: 700, seconds: 210 }, { ...mi, showClimb: false }), '0.43 mi at 8:03 /mi');
  },
  'the climb is in feet': async () =>
    assert.equal(await text('run', 'runLine', run, mi), '3.11 mi at 8:22 /mi, 274 ft up'),
  'splits are one mile long, and the rest at the end': async () =>
    assert.deepEqual(await text('run', 'splits', run, mi), [
      { upTo: '1.00 mi', pace: '8:03 /mi' },
      { upTo: '2.00 mi', pace: '8:27 /mi' },
      { upTo: '3.00 mi', pace: '8:35 /mi' },
      { upTo: '3.11 mi', pace: '8:35 /mi' }
    ]),
  'the week and what is left of the goal are in miles': async () => {
    assert.equal(await text('week', 'weekLine', [run, run], { ...mi, weekGoal: 30000 }), '6.21 mi this week, 12.43 mi to go');
    assert.equal(await text('week', 'weekLine', [run, run], { ...mi, weekGoal: 10000 }), '6.21 mi this week, goal reached');
  },
  'the voice says miles, and one mile': async () => {
    assert.equal(await text('voice', 'spoken', run, { ...mi, name: 'Kim' }), 'Well done, Kim. You ran 3.1 miles in 26 minutes.');
    assert.equal(await text('voice', 'spoken', { ...run, metres: 1610, seconds: 480 }, mi), 'You ran 1 mile in 8 minutes.');
  },
  'somebody who types 20 as a goal and runs in miles means 20 miles': async () => {
    const settings = await text('settings-page', 'typeGoal', mi, '20');
    assert.equal(await text('week', 'weekLine', [run, run], settings), '6.21 mi this week, 13.79 mi to go');
    assert.equal(await text('settings-page', 'goalBox', settings), '20');
  },
  'a goal from before is the same distance, shown in miles': async () => {
    const settings = await text('settings-page', 'typeGoal', {}, '30');
    assert.equal(await text('settings-page', 'goalBox', settings), '30');
    assert.equal(await text('settings-page', 'goalBox', { ...settings, ...mi }), '18.64');
    assert.equal(await text('week', 'weekLine', [run, run], { ...settings, ...mi }), '6.21 mi this week, 12.43 mi to go');
  },
  'runners who never picked anything see what they always saw': async () => {
    for (const settings of [{}, { units: 'km' }]) {
      assert.equal(await text('run', 'runLine', run, settings), '5.00 km at 5:12 /km, 84 m up');
      assert.equal((await text('run', 'splits', run, settings)).length, 5);
      assert.deepEqual((await text('run', 'splits', run, settings))[2], { upTo: '3.00 km', pace: '5:20 /km' });
      assert.equal(await text('week', 'weekLine', [run], { ...settings, weekGoal: 20000 }), '5.00 km this week, 15.00 km to go');
      assert.equal(await text('voice', 'spoken', run, settings), 'You ran 5 kilometres in 26 minutes.');
    }
  }
});
