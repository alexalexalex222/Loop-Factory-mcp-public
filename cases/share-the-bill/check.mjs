import { assert, checks, load } from '../check-kit.mjs';

const share = async (bill, people) => (await load('src/bill.mjs')).shareBill(bill, people);

await checks({
  'the example on the page comes out as written': async () => assert.deepEqual(
    await share({ items: [{ name: 'Pizza', cents: 1450, by: ['ana', 'ben'] }, { name: 'Water', cents: 300 }], discountCents: 200, tipPercent: 10 }, ['ana', 'ben', 'cem']),
    { ana: 813, ben: 813, cem: 99 }),
  'ten euros between three people adds back to ten euros': async () => assert.deepEqual(
    await share({ items: [{ name: 'Taxi', cents: 1000 }] }, ['a', 'b', 'c']), { a: 334, b: 333, c: 333 }),
  'a tip with half a percent, a discount, and someone who had nothing': async () => assert.deepEqual(
    await share({ items: [{ name: 'Soup', cents: 1000, by: ['a', 'b', 'c'] }, { name: 'Steak', cents: 1000, by: ['a'] }], tipPercent: 12.5, discountCents: 333 }, ['a', 'b', 'c', 'd']),
    { a: 1278, b: 320, c: 319, d: 0 }),
  'leftover cents are settled once, not on every item': async () => assert.deepEqual(
    await share({ items: [{ name: 'X', cents: 101, by: ['a', 'b'] }, { name: 'Y', cents: 101, by: ['b', 'c'] }, { name: 'Z', cents: 101, by: ['a', 'c'] }] }, ['a', 'b', 'c']),
    { a: 101, b: 101, c: 101 }),
  'the largest fraction gets the cent, ties go down the list': async () => {
    assert.deepEqual(await share({ items: [{ name: 'Wine', cents: 999, by: ['a', 'b'] }, { name: 'Bread', cents: 250, by: ['c'] }], tipPercent: 18 }, ['c', 'b', 'a']), { c: 295, b: 590, a: 589 });
    assert.deepEqual(await share({ items: [{ name: 'P', cents: 700, by: ['a', 'b', 'c'] }, { name: 'Q', cents: 700, by: ['b', 'c'] }, { name: 'R', cents: 10, by: ['c'] }], tipPercent: 15, discountCents: 1 }, ['a', 'b', 'c']), { a: 268, b: 671, c: 682 });
  },
  'balances are made of the same shares': async () => {
    const { balances } = await load('src/balances.mjs');
    const pizza = { items: [{ name: 'Pizza', cents: 1450, by: ['ana', 'ben'] }, { name: 'Water', cents: 300 }], discountCents: 200, tipPercent: 10 };
    const soup = { items: [{ name: 'Soup', cents: 900, by: ['cem'] }, { name: 'Tea', cents: 300, by: ['ana'] }] };
    assert.deepEqual(balances([
      { bill: pizza, people: ['ana', 'ben', 'cem'], paidBy: 'ana' },
      { bill: soup, people: ['cem', 'ana'], paidBy: 'cem' }
    ]), { ana: 612, ben: -813, cem: 201 });
  },
  'half a cent of tip goes up': async () => assert.deepEqual(
    await share({ items: [{ name: 'Sweet', cents: 5 }], tipPercent: 10 }, ['a', 'b']), { a: 3, b: 3 }),
  'a discount larger than the bill makes it free': async () => assert.deepEqual(
    await share({ items: [{ name: 'Tea', cents: 200 }], discountCents: 500, tipPercent: 10 }, ['a', 'b']), { a: 0, b: 0 }),
  'an item for someone who is not there is refused by name': async () => assert.rejects(
    async () => share({ items: [{ name: 'Tea', cents: 200, by: ['zoe'] }] }, ['a']), /zoe/)
});
