# Clinic pages

The small server behind the screens of a physiotherapy clinic.

`createApp({ db, now })` gives an app with one function, `handle(request)`. A request is
`{ method, path, user, body }`, where `user` is `{ id, name, standsInFor }` or missing if nobody
is signed in. The answer is `{ status, body }`.

| Request | What it does |
| --- | --- |
| `GET /hours` | the opening hours, for anyone |
| `GET /visits`, `GET /visits?day=mon` | the visits of the therapist who asks |
| `GET /visits?of=12` | the visits of a colleague, for whoever stands in for them |
| `POST /visits` with `{ day, patient }` | adds a visit for the therapist who asks |
| `POST /visits/7/give` with `{ to }` | hands a visit over to another therapist |

The database is slow, so answers are remembered for a while: [docs/remembering.md](docs/remembering.md).

`npm test` runs the tests.
