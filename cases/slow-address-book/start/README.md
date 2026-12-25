# Seed swap address book

The address book of a club that swaps seeds. Members bring their phones twice a year, and we
take over the people from them.

- `await openBook(disk)` in `src/book.mjs` opens the book. `disk` is `{ read, write }`, both async.
  - `book.all()` gives everybody.
  - `await book.put(entry)` adds one person, or fills the gaps if we know them already. That is
    decided by the email. The form in the office uses it too.
- `await importPhones(book, entries)` in `src/import.mjs` takes over a whole phone.
- `src/screen.mjs` is what people read on the screen in the office.

An entry is `{ name, email, phone, town }`. Anything but the name may be missing.

`npm test` runs the tests.
