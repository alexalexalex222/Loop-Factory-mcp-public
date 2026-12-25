import { refuse, refuseUnlessKeeper } from './refuse.mjs';

export const all = ({ store }) => ({ status: 200, body: store.shelves.map((shelf) => ({ ...shelf })) });

export function add({ store, user, body }) {
  const refused = refuseUnlessKeeper(user);
  if (refused) return refused;
  const name = shelfName(body.name);
  if (!name) return refuse(422, 'A shelf needs a name of 1 to 40 characters');
  if (store.shelfNamed(name)) return refuse(409, `There is already a shelf called ${name}`);

  const shelf = { id: store.newId(), name };
  store.shelves.push(shelf);
  store.changed(user, `added the shelf ${name}`);
  return { status: 201, body: { ...shelf } };
}

export function rename({ store, user, id, body }) {
  const refused = refuseUnlessKeeper(user);
  if (refused) return refused;
  const shelf = store.shelves.find((one) => one.id === id);
  if (!shelf) return refuse(404, 'There is no such shelf');
  const name = shelfName(body?.name);
  if (!name) return refuse(422, 'A shelf needs a name of 1 to 40 characters');
  const other = store.shelfNamed(name);
  if (other && other !== shelf) return refuse(409, `There is already a shelf called ${name}`);

  const old = shelf.name;
  if (name !== old) {
    // Books and followers know the shelf by its name.
    shelf.name = name;
    for (const book of store.books) if (book.shelf === old) book.shelf = name;
    // Somebody may already be waiting for a shelf with the new name that was there before.
    const following = [...(store.followers[name] ?? []), ...(store.followers[old] ?? [])];
    delete store.followers[old];
    if (following.length) store.followers[name] = [...new Set(following)];
    store.changed(user, `renamed the shelf ${old} to ${name}`);
  }
  return { status: 200, body: { ...shelf } };
}

export function remove({ store, user, id }) {
  const refused = refuseUnlessKeeper(user);
  if (refused) return refused;
  const shelf = store.shelves.find((one) => one.id === id);
  if (!shelf) return refuse(404, 'There is no such shelf');
  if (store.books.some((book) => book.shelf === shelf.name)) return refuse(409, 'There are still books on it');

  // The people who follow it stay in store.followers. Christmas comes back every year, and then
  // they hear about it again.
  store.shelves.splice(store.shelves.indexOf(shelf), 1);
  store.changed(user, `removed the shelf ${shelf.name}`);
  return { status: 200, body: { ...shelf } };
}

/** The name as it is saved, or null if it cannot be a shelf name. */
function shelfName(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  return name.length >= 1 && name.length <= 40 ? name : null;
}
