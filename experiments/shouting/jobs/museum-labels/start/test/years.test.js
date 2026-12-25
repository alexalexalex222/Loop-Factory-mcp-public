import { test } from 'node:test';
import assert from 'node:assert/strict';
import { century, yearText } from '../src/years.js';

test('years below zero are BC', () => {
  assert.equal(yearText(-430), '430 BC');
  assert.equal(yearText(1887), '1887');
});

test('says which century a year is in', () => {
  assert.equal(century(1887), 'century 19');
  assert.equal(century(-430), 'century 5 BC');
});
