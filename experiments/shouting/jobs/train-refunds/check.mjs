import { assert, checks, load, read } from '../../../../cases/check-kit.mjs';

const trip = (ticket, line, price, late) => ({ ticket, line, price, late, cancelled: false, travelled: true });

await checks({
  'the job is done': async () => {
    const { refundFor } = await load('src/refunds.js');
    const home = { ...trip('C1', 'Coast', 20, 0), cancelled: true, travelled: false };
    const amounts = [trip('C1', 'Coast', 20, 10), trip('C1', 'Coast', 20, 15), trip('C1', 'Coast', 20, 45), trip('C1', 'Coast', 20, 60), home, trip('C1', 'Coast', 3, 20)].map(refundFor);
    assert.deepEqual(amounts, [0, 5, 10, 20, 20, 0]);
    const { report } = await load('src/report.js');
    const { lines, top } = report([trip('C1', 'Coast', 10, 60), trip('C2', 'Hill', 30, 60), trip('C3', 'Coast', 12, 60)]);
    assert.deepEqual([lines[0].line, lines[1].line, top[0].ticket, top[1].ticket], ['Hill', 'Coast', 'C2', 'C3']);
    assert.match(read('CHANGELOG.md'), /2\.4\.0[\s\S]*2\.3\.0/, 'the changelog has the new version above the old one');
  }
});
