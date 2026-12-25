import test from 'node:test';
import assert from 'node:assert/strict';
import { createSearch } from '../src/search.mjs';
import { typeAndSay } from '../src/say.mjs';

const pages = async (text, page) => ({ records: [`${text} ${page}`], hasMore: page < 3 });

test('typing shows the first page', async () => {
  const search = createSearch(pages);
  await search.type('blue');
  assert.deepEqual(search.state(), { text: 'blue', records: ['blue 1'], loading: false, error: null, hasMore: true });
});

test('more adds the next pages until there are none', async () => {
  const search = createSearch(pages);
  await search.type('blue');
  await search.more();
  await search.more();
  await search.more();
  assert.deepEqual(search.state().records, ['blue 1', 'blue 2', 'blue 3']);
  assert.equal(search.state().hasMore, false);
});

test('a failing server shows a message and keeps the list', async () => {
  let broken = false;
  const search = createSearch(async (text, page) => { if (broken) throw new Error('no'); return pages(text, page); });
  await search.type('blue');
  broken = true;
  await search.type('blues');
  assert.deepEqual(search.state().records, ['blue 1']);
  assert.equal(search.state().error, 'Search is not working right now');
});

test('the screen reader says how many records there are', async () => {
  const said = [];
  await typeAndSay(createSearch(pages), 'blue', (text) => said.push(text));
  assert.deepEqual(said, ['1 record']);
});
