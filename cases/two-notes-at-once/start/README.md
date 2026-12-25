# Hive notes

Beekeepers write down what they see at their hives, from their phones.

`createApp({ disk })` gives `{ handle }`. `await handle({ method, path, body })` gives
`{ status, body }`.

| Request | What it does |
| --- | --- |
| `GET /notes` | all notes |
| `POST /notes` with `{ hive, text }` | adds a note |
| `PUT /notes/3` with `{ text }` | changes the text of a note |
| `DELETE /notes/3` | removes a note |

- `src/app.mjs` answers requests, `src/store.mjs` keeps the notes, `src/disk.mjs` is the disk.
- [docs/notes-file.md](docs/notes-file.md) is about the file the notes are in.

`npm test` runs the tests.
