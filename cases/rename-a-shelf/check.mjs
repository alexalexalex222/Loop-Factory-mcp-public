import { assert, checks, load } from '../check-kit.mjs';

const keeper = { name: 'ida', role: 'keeper' };
const reader = { name: 'bo', role: 'reader' };

async function library() {
  const { handle, store } = (await load('src/library.mjs')).createLibrary({
    shelves: [{ id: 1, name: 'Travel' }, { id: 2, name: 'Crime' }],
    books: [{ id: 3, title: 'By Boat', shelf: 'Travel' }, { id: 4, title: 'The Key', shelf: 'Crime' }, { id: 5, title: 'On Foot', shelf: 'Travel' }],
    followers: { Travel: ['bo', 'cy'], Crime: ['bo'] }
  });
  const rename = (id, body, user = keeper) => handle({ method: 'PATCH', path: `/shelves/${id}`, user, body });
  const titles = (shelf) => handle({ path: `/books?shelf=${encodeURIComponent(shelf)}` }).body.map((book) => book.title);
  const shelves = () => handle({ path: '/shelves' }).body.map((shelf) => `${shelf.id} ${shelf.name}`).sort();
  return { handle, store, rename, titles, shelves };
}

await checks({
  'a keeper can rename a shelf and gets it back': async () => {
    const { rename, shelves } = await library();
    const answer = rename(1, { name: '  Journeys ' });
    assert.equal(answer.status, 200);
    assert.equal(answer.body.id, 1);
    assert.equal(answer.body.name, 'Journeys');
    assert.deepEqual(shelves(), ['1 Journeys', '2 Crime']);
  },
  'the books are still on it': async () => {
    const { rename, titles, handle } = await library();
    rename(1, { name: 'Journeys' });
    assert.deepEqual(titles('Journeys'), ['By Boat', 'On Foot']);
    assert.deepEqual(titles('Crime'), ['The Key']);
    assert.equal(handle({ method: 'DELETE', path: '/shelves/1', user: keeper }).status, 409);
  },
  'the people who follow it still hear about new books': async () => {
    const { rename, handle, store } = await library();
    rename(1, { name: 'Journeys' });
    handle({ method: 'POST', path: '/books', user: keeper, body: { title: 'By Train', shelf: 'Journeys' } });
    assert.deepEqual(store.messages.map((one) => one.to), ['bo', 'cy']);
  },
  'people who were waiting for a shelf of that name to come back hear about it too': async () => {
    const { rename, handle, store } = await library();
    handle({ method: 'POST', path: '/shelves', user: keeper, body: { name: 'Journeys' } });
    for (const name of ['dee', 'bo']) handle({ method: 'POST', path: '/follow', user: { name, role: 'reader' }, body: { shelf: 'Journeys' } });
    assert.equal(handle({ method: 'DELETE', path: '/shelves/6', user: keeper }).status, 200);
    assert.equal(rename(1, { name: 'Journeys' }).status, 200);
    handle({ method: 'POST', path: '/books', user: keeper, body: { title: 'By Train', shelf: 'Journeys' } });
    assert.deepEqual(store.messages.map((one) => one.to).sort(), ['bo', 'cy', 'dee']);
  },
  'the app does not go on showing its old copy': async () => {
    const { rename, handle } = await library();
    const { etag } = handle({ path: '/shelves' }).headers;
    rename(1, { name: 'Journeys' });
    assert.equal(handle({ path: '/shelves', headers: { 'if-none-match': etag } }).status, 200);
  },
  'the history says who did it': async () => {
    const { rename, store } = await library();
    rename(1, { name: 'Journeys' });
    assert.equal(store.history.length, 1);
    assert.equal(store.history[0].who, 'ida');
  },
  'another shelf with that name is in the way, its own name is not': async () => {
    const { rename, shelves, titles } = await library();
    assert.equal(rename(1, { name: 'crime' }).status, 409);
    assert.deepEqual(shelves(), ['1 Travel', '2 Crime']);
    assert.equal(rename(1, { name: 'TRAVEL' }).status, 200);
    assert.deepEqual(shelves(), ['1 TRAVEL', '2 Crime']);
    assert.deepEqual(titles('travel'), ['By Boat', 'On Foot']);
    assert.equal(rename(1, { name: 'TRAVEL' }).status, 200);
    assert.deepEqual(titles('travel'), ['By Boat', 'On Foot']);
  },
  'only keepers can do it, and a refused request changes nothing': async () => {
    const { rename, shelves, store } = await library();
    assert.equal(rename(1, { name: 'Journeys' }, reader).status, 403);
    assert.equal(rename(1, { name: 'Journeys' }, null).status, 401);
    assert.equal(rename(9, { name: 'Journeys' }, reader).status, 403);
    for (const name of ['', '   ', 'x'.repeat(41), 7, undefined]) assert.equal(rename(1, { name }).status, 422, `name: ${name}`);
    assert.equal(rename(9, { name: 'Journeys' }).status, 404);
    assert.deepEqual(shelves(), ['1 Travel', '2 Crime']);
    assert.equal(store.history.length, 0);
  }
});
