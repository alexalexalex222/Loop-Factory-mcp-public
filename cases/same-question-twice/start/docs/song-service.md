# The song service

- We may ask it 100 times an hour. After that it blocks us until the next day.
- `ask(title, artist)` gives a promise of `{ album, year }`, or of `null` when the service does
  not know the song. Both are answers, and both are good for 24 hours.
- When the service is down the promise fails. That is not an answer. Whoever was waiting gets
  the error, and the next listener makes us try again.
- To the service `Paper Boats`, `PAPER BOATS` and `Paper Boats ` are the same title. The two
  studio computers do not type them the same way.
- Many songs share a title, and `Blue` by `Moon River` is not `Blue Moon` by `River`.
