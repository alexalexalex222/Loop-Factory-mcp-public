import { assert, checks, load } from '../../../../cases/check-kit.mjs';

const day = (change) => Array.from({ length: 24 }, (_, hour) => ({ hour, degrees: 12, gust: 10, rain: 0, ...change(hour) }));
const levels = (warnings) => warnings.map((one) => one.level);

await checks({
  'the job is done': async () => {
    const { warningsFor } = await load('src/warnings.js');
    assert.deepEqual(warningsFor(day(() => ({}))), [], 'a calm day has no warnings');
    assert.deepEqual(levels(warningsFor(day((hour) => ({ gust: hour === 9 ? 110 : 10, rain: hour < 10 ? 4 : 0 })))), ['red', 'yellow'], 'wind before rain');
    assert.deepEqual(levels(warningsFor(day((hour) => ({ degrees: -1, rain: hour === 5 ? 1 : 0 })))), ['orange', 'yellow'], 'ice before frost');
    assert.deepEqual(levels(warningsFor(day((hour) => ({ degrees: hour < 12 ? 20 : 8 })))), ['yellow'], 'a sudden drop');
    const { summaryFor } = await load('src/summary.js');
    assert.match(summaryFor(day((hour) => ({ gust: hour === 9 ? 47 : 10 }))), /47/);
  }
});
