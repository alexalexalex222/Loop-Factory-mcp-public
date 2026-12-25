import test from 'node:test';
import assert from 'node:assert/strict';
import { createLibrary } from '../src/library.mjs';

const keeper = { name: 'ida', role: 'keeper' };
const reader = { name: 'bo', role: 'reader' };

test('a keeper adds a shelf, a reader cannot', () => {
  const { handle } = createLibrary();
  assert.equal(handle({ method: 'POST', path: '/shelves', user: keeper, body: { name: ' Travel ' } }).body.name, 'Travel');
  assert.equal(handle({ method: 'POST', path: '/shelves', user: reader, body: { name: 'Crime' } }).status, 403);
  assert.equal(handle({ method: 'POST', path: '/shelves', user: keeper, body: { name: 'travel' } }).status, 409);
});

test('followers hear about a new book', () => {
  const { handle, store } = createLibrary({ shelves: [{ id: 1, name: 'Travel' }] });
  handle({ method: 'POST', path: '/follow', user: reader, body: { shelf: 'Travel' } });
  handle({ method: 'POST', path: '/books', user: keeper, body: { title: 'By Boat', shelf: 'Travel' } });
  assert.deepEqual(store.messages, [{ to: 'bo', text: 'New on Travel: By Boat' }]);
  assert.equal(handle({ path: '/books?shelf=Travel' }).body.length, 1);
});

test('a shelf with books on it stays', () => {
  const { handle } = createLibrary({ shelves: [{ id: 1, name: 'Travel' }], books: [{ id: 2, title: 'By Boat', shelf: 'Travel' }] });
  assert.equal(handle({ method: 'DELETE', path: '/shelves/1', user: keeper }).status, 409);
});
