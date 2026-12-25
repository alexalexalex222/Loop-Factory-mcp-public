# Running log

The texts our running app shows. Every function gets the runner's `settings`.

- `runLine(run, settings)`: one line for the list of runs.
- `splits(run, settings)`: how fast each part of a run was.
- `weekLine(runs, settings)`: the week so far, and the goal.
- `spoken(run, settings)`: what the voice in the headphones says at the end.

A run is `{ metres, seconds, climb, points }`. `points` are `[metres, seconds]` pairs
from the watch, from the start to the end. `settings` come from the phone of the runner. Someone
who never opened the settings page has `{}`. What happens on that page is in `src/settings-page.mjs`.

How we write numbers: [docs/numbers.md](docs/numbers.md). Run the tests with `npm test`.
