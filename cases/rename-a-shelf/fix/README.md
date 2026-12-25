# Village library

The server behind the app of a library that fits in one room.

`createLibrary(saved)` gives `{ handle, store }`. `handle(request)` takes
`{ method, path, user, body, headers }` and gives `{ status, body, headers }`.
`user` is `{ name, role }`, or missing if nobody is signed in.

| Request | Who | What it does |
| --- | --- | --- |
| `GET /shelves` | everybody | all shelves |
| `POST /shelves` `{ name }` | keepers | adds a shelf |
| `PATCH /shelves/3` `{ name }` | keepers | renames a shelf |
| `DELETE /shelves/3` | keepers | removes an empty shelf |
| `GET /books?shelf=Travel` | everybody | the books on a shelf |
| `POST /books` `{ title, shelf }` | keepers | puts a new book on a shelf |
| `POST /follow` `{ shelf }` | signed in | get a message about every new book on a shelf |

Adding a request? The rules they all follow are in [docs/requests.md](docs/requests.md).

`npm test` runs the tests.
