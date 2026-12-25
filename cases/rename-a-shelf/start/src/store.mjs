/** Everything the library knows. `saved` is what was kept from last time. */
export function createStore({ shelves = [], books = [], followers = {}, revision = 1 } = {}) {
  let lastId = Math.max(0, ...shelves.map((shelf) => shelf.id), ...books.map((book) => book.id));

  const store = {
    shelves: shelves.map((shelf) => ({ ...shelf })),    // { id, name }
    books: books.map((book) => ({ ...book })),          // { id, title, shelf }
    followers: structuredClone(followers),              // { Travel: ['ida', 'bo'] }
    messages: [],                                       // { to, text }, sent every evening
    history: [],                                        // { who, what }
    revision,
    newId: () => (lastId += 1),
    shelfNamed: (name) => store.shelves.find((shelf) => shelf.name.toLowerCase() === String(name).trim().toLowerCase()),
    changed(who, what) {
      store.history.push({ who: who.name, what });
      store.revision += 1;
    }
  };
  return store;
}
