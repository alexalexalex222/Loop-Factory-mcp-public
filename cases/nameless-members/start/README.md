# Allotment members

Keeps the list of people who rent a garden plot, and of those who are waiting for one.

The office saves two files from its spreadsheet every Friday, and we read both:

- `importMembers(text, members)` in `src/members.mjs` reads the member file. It gives the new
  list: people we know (same email) are updated, others are added.
- `importWaiting(text)` in `src/waiting.mjs` reads the waiting list and gives
  `[{ name, plots }]`, in the order of the file.

Columns are separated by a comma. The first row has the names of the columns, and they may be
in any order. An empty phone number is `null`.

There are real files in `samples/`. `npm test` runs the tests.
