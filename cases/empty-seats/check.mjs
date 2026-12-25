import { assert, checks, load } from '../check-kit.mjs';

const MINUTE = 60_000;

async function show(seats) {
  const { createBoxOffice } = await load('src/box-office.mjs');
  let time = 1_000_000;
  return { ...createBoxOffice({ seats, now: () => time }), wait: (minutes) => { time += minutes * MINUTE; } };
}

await checks({
  'a forgotten basket lets go when the ten minutes are up': async () => {
    const s = await show(10);
    s.hold('Mira', 10);
    s.wait(9);
    assert.equal(s.seatsLeft(), 0);
    s.wait(1);
    assert.equal(s.seatsLeft(), 10);
    s.hold('Jo', 10);
    assert.equal(s.seatsLeft(), 0);
  },
  'tickets that were paid for stay sold': async () => {
    const s = await show(10);
    s.pay(s.hold('Mira', 6).id);
    s.wait(60);
    assert.equal(s.seatsLeft(), 4);
    assert.throws(() => s.hold('Jo', 5), { code: 'SOLD_OUT' });
    assert.deepEqual(s.doorList(), [{ name: 'Mira', tickets: 6 }]);
  },
  'someone who pays late still gets the seats if they are free': async () => {
    const s = await show(10);
    const mira = s.hold('Mira', 6);
    s.wait(11);
    s.hold('Jo', 4);
    assert.deepEqual(s.pay(mira.id), { name: 'Mira', tickets: 6 });
    assert.equal(s.seatsLeft(), 0);
  },
  'someone who pays late does not get seats that are gone': async () => {
    const s = await show(10);
    const mira = s.hold('Mira', 6);
    s.wait(11);
    s.pay(s.hold('Jo', 5).id);
    assert.throws(() => s.pay(mira.id), { code: 'SEATS_GONE' });
    assert.equal(s.seatsLeft(), 5);
    assert.deepEqual(s.doorList(), [{ name: 'Jo', tickets: 5 }]);
  },
  'coming back late to a basket follows the same rule': async () => {
    const s = await show(10);
    const mira = s.hold('Mira', 6);
    s.wait(11);
    const jo = s.hold('Jo', 5);
    assert.throws(() => s.extend(mira.id), { code: 'SEATS_GONE' });
    assert.equal(s.seatsLeft(), 5);
    s.letGo(jo.id);
    s.extend(mira.id);
    assert.equal(s.seatsLeft(), 4);
  },
  'a basket that is still in use gets its full time again': async () => {
    const s = await show(10);
    const mira = s.hold('Mira', 6);
    s.wait(8);
    s.extend(mira.id);
    s.wait(8);
    assert.equal(s.seatsLeft(), 4);
    s.wait(2);
    assert.equal(s.seatsLeft(), 10);
  },
  'the box office report adds up to the whole room': async () => {
    const s = await show(10);
    s.pay(s.hold('Mira', 3).id);
    s.hold('Jo', 4);
    s.wait(6);
    s.hold('Sam', 2);
    s.wait(5);
    assert.deepEqual(s.report(), { sold: 3, held: 2, free: 5 });
  }
});
