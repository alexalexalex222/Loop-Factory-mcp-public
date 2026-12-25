# Harbour Radio planner

Puts the songs the editors picked into the order we play them. A song is
`{ title, artist }`, sometimes with `opens: true`.

- `planHour(songs, random)` returns the songs of one hour in the order they are played.
- `planDay(hours, random)` takes a list of hours and returns them planned, one after the other.

`random` works like `Math.random`. Tests pass in their own.

What a good hour is: [docs/hours.md](docs/hours.md). Run the tests with `npm test`.
