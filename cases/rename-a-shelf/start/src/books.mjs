import { refuse, refuseUnlessKeeper } from './refuse.mjs';

export function onShelf({ store, query }) {
  const shelf = store.shelfNamed(query.get('shelf'));
  if (!shelf) return refuse(404, 'There is no such shelf');
  return { status: 200, body: store.books.filter((book) => book.shelf === shelf.name).map((book) => ({ ...book })) };
}

export function add({ store, user, body }) {
  const refused = refuseUnlessKeeper(user);
  if (refused) return refused;
  if (typeof body.title !== 'string' || !body.title.trim()) return refuse(422, 'A book needs a title');
  const shelf = store.shelfNamed(body.shelf);
  if (!shelf) return refuse(404, 'There is no such shelf');

  const book = { id: store.newId(), title: body.title.trim(), shelf: shelf.name };
  store.books.push(book);
  for (const to of store.followers[shelf.name] ?? []) store.messages.push({ to, text: `New on ${shelf.name}: ${book.title}` });
  store.changed(user, `put ${book.title} on ${shelf.name}`);
  return { status: 201, body: { ...book } };
}

export function follow({ store, user, body }) {
  if (!user) return refuse(401, 'Please sign in');
  const shelf = store.shelfNamed(body.shelf);
  if (!shelf) return refuse(404, 'There is no such shelf');
  const names = (store.followers[shelf.name] ??= []);
  if (!names.includes(user.name)) names.push(user.name);
  store.changed(user, `follows ${shelf.name}`);
  return { status: 200, body: { shelf: shelf.name } };
}
