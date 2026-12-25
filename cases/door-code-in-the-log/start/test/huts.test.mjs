import test from 'node:test';
import assert from 'node:assert/strict';
import { createHuts } from '../src/huts.mjs';
import { hideSecrets } from '../src/log.mjs';

function huts() {
  const lines = [];
  const reports = [];
  let next = 4100;
  const app = createHuts({ write: (line) => lines.push(line), sendReport: (text) => reports.push(text), newCode: () => String(next++) });
  return { ...app, lines, reports };
}

test('a guest books and opens the door', () => {
  const { handle, lines } = huts();
  const stay = handle({ action: 'book', hut: 'Heron', guest: { name: 'Ada Finch' }, nights: 3 });
  assert.equal(stay.doors.length, 2);
  assert.deepEqual(handle({ action: 'unlock', stay: stay.id, door: 'front', typed: stay.doors[0].code }), { open: true });
  assert.deepEqual(handle({ action: 'unlock', stay: stay.id, door: 'front', typed: '0000' }), { open: false });
  assert.equal(lines.length, 3);
});

test('a crash is reported', () => {
  const { handle, reports } = huts();
  assert.ok(handle({ action: 'book', hut: 'Swan', guest: { name: 'Ada Finch' }, nights: 1 }).error);
  assert.match(reports[0], /There is no hut called Swan/);
});

test('passwords are hidden', () => {
  assert.deepEqual(hideSecrets({ user: 'office', password: 'lake' }), { user: 'office', password: '***' });
});
