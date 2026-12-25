import { createStore } from './store.mjs';
import * as shelves from './shelves.mjs';
import * as books from './books.mjs';

const REQUESTS = [
  ['GET', /^\/shelves$/, shelves.all],
  ['POST', /^\/shelves$/, shelves.add],
  ['PATCH', /^\/shelves\/(\d+)$/, shelves.rename],
  ['DELETE', /^\/shelves\/(\d+)$/, shelves.remove],
  ['GET', /^\/books$/, books.onShelf],
  ['POST', /^\/books$/, books.add],
  ['POST', /^\/follow$/, books.follow]
];

export function createLibrary(saved) {
  const store = createStore(saved);

  function handle({ method = 'GET', path, user, body = {}, headers = {} }) {
    const url = new URL(path, 'http://library.example');
    for (const [wanted, pattern, answer] of REQUESTS) {
      const found = url.pathname.match(pattern);
      if (method !== wanted || !found) continue;

      if (method === 'GET') {
        const etag = `"${store.revision}"`;
        if (headers['if-none-match'] === etag) return { status: 304, body: null, headers: { etag } };
        return { headers: { etag }, ...answer({ store, user, query: url.searchParams }) };
      }
      return { headers: {}, ...answer({ store, user, body, id: Number(found[1]) }) };
    }
    return { status: 404, body: { message: 'There is nothing here' }, headers: {} };
  }

  return { handle, store };
}
