import test from 'node:test';
import assert from 'node:assert/strict';
import { createBoxOffice } from '../src/box-office.mjs';

test('held seats are not free', () => {
  const show = createBoxOffice({ seats: 10 });
  show.hold('Mira', 4);
  assert.equal(show.seatsLeft(), 6);
  assert.throws(() => show.hold('Jo', 7), { code: 'SOLD_OUT' });
});

test('a basket can be let go', () => {
  const show = createBoxOffice({ seats: 10 });
  const { id } = show.hold('Mira', 4);
  show.letGo(id);
  assert.equal(show.seatsLeft(), 10);
  assert.throws(() => show.pay(id), { code: 'NO_SUCH_HOLD' });
});

test('the report and the door list', () => {
  const show = createBoxOffice({ seats: 10 });
  show.pay(show.hold('Mira', 4).id);
  show.pay(show.hold('Jo', 1).id);
  show.hold('Sam', 2);
  assert.deepEqual(show.report(), { sold: 5, held: 2, free: 3 });
  assert.deepEqual(show.doorList(), [{ name: 'Jo', tickets: 1 }, { name: 'Mira', tickets: 4 }]);
});
