import { assert, checks, load } from '../check-kit.mjs';

const customers = async (list) => (await load('src/customers.mjs')).exportCustomers(list).split('\r\n').slice(1, -1);
const week = async (orders) => (await load('src/weekly.mjs')).exportWeek(orders).split('\r\n').slice(1, -1);
const person = (over) => ({ id: 1, name: 'Noor', city: 'Leeds', note: 'vip', balance: 5, ...over });

await checks({
  'a comma in a name stays in its own column': async () =>
    assert.deepEqual(await customers([person({ name: 'Smith, Ada' })]), ['1,"Smith, Ada",Leeds,vip,5']),
  'quotes in a name are doubled': async () =>
    assert.deepEqual(await customers([person({ name: 'Dwayne "The Rock" Lee' })]), ['1,"Dwayne ""The Rock"" Lee",Leeds,vip,5']),
  'a line break in a note is wrapped': async () =>
    assert.ok((await load('src/customers.mjs')).exportCustomers([person({ note: 'call\nfirst' })]).includes(',"call\nfirst",5\r\n')),
  'plain values are not quoted': async () =>
    assert.deepEqual(await customers([person({})]), ['1,Noor,Leeds,vip,5']),
  'a missing value is an empty column': async () =>
    assert.deepEqual(await customers([{ id: 2, name: 'Ivo', city: null, balance: 0 }]), ['2,Ivo,,,0']),
  'text that would run as a formula is made safe, numbers are left alone': async () =>
    assert.deepEqual(await customers([person({ note: '=1+1', balance: -20 })]), ["1,Noor,Leeds,'=1+1,-20"]),
  'the weekly export handles the same names': async () =>
    assert.deepEqual(
      await week([{ id: 'A1', customer: { name: 'Smith, Ada' }, lines: [{ item: 'Shelf 30" oak', quantity: 1, total: -9 }] }]),
      ['A1,"Smith, Ada","Shelf 30"" oak",1,-9']
    )
});
