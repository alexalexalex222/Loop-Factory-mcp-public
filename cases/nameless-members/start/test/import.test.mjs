import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { importMembers } from '../src/members.mjs';
import { importWaiting } from '../src/waiting.mjs';

const sample = (name) => readFileSync(new URL(`../samples/${name}`, import.meta.url), 'utf8');

test('reads the member file', () => {
  assert.deepEqual(importMembers(sample('members-old-laptop.csv')), [
    { name: 'Ada Finch', email: 'ada@garden.example', phone: '555 0101' },
    { name: 'Bruno Reed', email: 'bruno@garden.example', phone: null }
  ]);
});

test('updates people we know', () => {
  const before = [{ name: 'Ada', email: 'ada@garden.example', phone: null }];
  assert.equal(importMembers(sample('members-old-laptop.csv'), before)[0].phone, '555 0101');
  assert.equal(before[0].phone, null);
});

test('reads the waiting list', () => {
  assert.deepEqual(importWaiting(sample('waiting-old-laptop.csv')), [
    { name: 'Esra Stone', plots: 2 },
    { name: 'Finn Vale', plots: 1 }
  ]);
});
