import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageFor } from '../src/page.js';
import { statementFor } from '../src/statement.js';
import { entries, tenants } from '../src/tenants.js';

test('works out what a tenant owes', () => {
  const statement = statementFor(tenants[1], entries['Bo Lund']);

  assert.equal(statement.balance, 715);
  assert.match(statement.note, /call us/);
});

test('makes a page', () => {
  assert.match(pageFor(statementFor(tenants[0], entries['Ana Reyes'])), /<table>/);
});
