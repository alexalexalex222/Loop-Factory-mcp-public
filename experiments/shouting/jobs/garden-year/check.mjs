import { assert, checks, load } from '../../../../cases/check-kit.mjs';

const none = { sow: [], plantOut: [], flower: [], harvest: [], feed: [], colour: '', litres: 1, count: 1 };
const plants = [
  { ...none, name: 'Tomato', bed: 'South', sow: [3], flower: [7], harvest: [9], colour: 'yellow', litres: 8, count: 10 },
  { ...none, name: 'Broad bean', bed: 'North', sow: [3], feed: [3], litres: 4, count: 20 },
  { ...none, name: 'Sea holly', bed: 'South', flower: [7], colour: 'grey', litres: 2, count: 3 }
];

await checks({
  'the job is done': async () => {
    const { planFor, yearTable } = await load('src/plan.js');
    const march = planFor(3, plants);
    assert.ok(march.indexOf('Broad bean') >= 0 && march.indexOf('Broad bean') < march.indexOf('Tomato'), 'what to sow is in order of name');
    assert.match(march, /86/, 'the South bed needs 86 litres');
    const july = planFor(7, plants).toLowerCase();
    assert.ok(july.indexOf('yellow') >= 0 && july.indexOf('yellow') < july.lastIndexOf('sea holly'), 'grey flowers are last');
    const row = yearTable(plants).split('\n').find((line) => line.includes('Tomato'));
    assert.match(row, /S.*F.*H/, 'the table has a letter for each month');
  }
});
