import { assert, checks, load } from '../../../../cases/check-kit.mjs';

const pickings = [
  { day: 'Monday', field: 'Mill Side', crop: 'beans', kg: 40, picker: 'Ines' },
  { day: 'Tuesday', field: 'Long Acre', crop: 'potatoes', kg: 300, picker: 'Tomas' },
  { day: 'Friday', field: 'Mill Side', crop: 'beans', kg: 60, picker: 'Wren' }
];

await checks({
  'the job is done': async () => {
    const { weekReport } = await load('src/report.js');
    const report = weekReport(pickings);
    assert.match(report, /75/, 'potatoes are 75 percent of the week');
    assert.match(report, /360/, 'and bring in 360');
    assert.ok(report.indexOf('potatoes') < report.indexOf('beans'), 'the heaviest crop is first');
    assert.match(report, /Sunday/, 'nothing was picked on Sunday');
    const empty = weekReport([]);
    assert.ok(typeof empty === 'string' && empty.length > 5 && !/NaN|undefined/.test(empty), `an empty week says ${empty}`);
  }
});
