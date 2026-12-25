import { assert, checks, load } from '../../../../cases/check-kit.mjs';

const small = { bike: 'normal', hours: 0.2, parts: [{ name: 'bell', paid: 10, count: 1 }], sameDay: false, fetchKm: 0, member: false };
const big = { bike: 'electric', hours: 1.1, parts: [{ name: 'motor', paid: 200, count: 1 }, { name: 'tyre', paid: 20, count: 2 }], sameDay: true, fetchKm: 5, member: true };
const near = (amount, wanted) => assert.ok(Math.abs(amount - wanted) < 0.02, `it says ${amount} and should say ${wanted}`);

await checks({
  'the job is done': async () => {
    const { quote } = await load('src/quote.js');
    near(quote(small).total, 32);
    near(quote(big).total, 348.2);
    const { explain } = await load('src/explain.js');
    const text = [explain(big)].flat().join('\n');
    assert.match(text, /motor[\s\S]*tyre/, 'the customer sees the parts');
    assert.ok([explain(big)].flat().length > [explain(small)].flat().length, 'more changes give more lines');
  }
});
