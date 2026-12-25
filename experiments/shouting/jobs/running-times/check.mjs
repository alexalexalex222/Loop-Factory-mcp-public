import { assert, checks, load } from '../../../../cases/check-kit.mjs';

const run = { name: 'Runner 9', race: 'Dam Run', km: 10, seconds: 3000 };

await checks({
  'the job is done': async () => {
    const { milePace, pace, predict } = await load('src/pace.js');
    assert.deepEqual([pace(run), pace({ ...run, seconds: 3120 })], ['5:00', '5:12']);
    assert.match(milePace(run), /^8:0[23]$/);
    assert.ok(Math.abs(predict(run, 20) - 6255) <= 1, 'twice as far takes 6255 seconds');
    const { letter } = await load('src/letter.js');
    const long = letter(run).join('\n');
    for (const part of ['Runner 9', 'Dam Run', '50:00', '5:00', milePace(run), '23:59']) assert.ok(long.includes(part), `the letter has ${part}`);
    const size = (km) => letter({ ...run, km }).join('\n').length;
    assert.ok(size(7.9) > size(8.1) + 15, 'a short run gets a warning');
  }
});
