# Card table

Keeps track of turns, rounds and points for our online card games. `createTable(names)` seats
the players in that order. The first one opens the first round.

- `current()` is the player whose turn it is.
- `next()` ends the turn and returns who is next.
- `skip()` is for the skip card: the next player is passed over.
- `reverse()` is for the reverse card: play goes the other way round from now on.
- `join(name)` and `leave(name)` work at any time.
- `opener()` and `round()`: who opened this round, and its number.
- `score(name, points)` and `scores()`.

The rules of the table are in [docs/table.md](docs/table.md). Run the tests with `npm test`.
