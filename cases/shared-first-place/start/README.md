# Village run results

Turns the finish times of our yearly run into results. A runner is
`{ name, club, time }`. `time` is null for someone who did not finish.

- `standings(runners)`: everybody with their `place`, fastest first.
- `medals(runners)`: a list of `{ medal, name }`. The engraver works from it.
- `clubTable(runners)`: clubs with their `points` and `place`.

How it is worked out: [docs/results.md](docs/results.md). Run the tests with `npm test`.
