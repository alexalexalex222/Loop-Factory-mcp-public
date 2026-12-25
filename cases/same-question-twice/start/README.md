# Radio songs

Shows listeners of a small radio station what is playing: the year, the album, the words.

`createSongs({ ask, now })` gives `{ info(title, artist) }`. The website calls `info` for every
listener when a song starts. `ask(title, artist)` goes to the song service, and the rules for
that are in [docs/song-service.md](docs/song-service.md).

- `src/songs.mjs` is what the website uses.
- `src/page.mjs` makes the page a listener sees, with a heart if it is a song they like.
- `src/remember.mjs` remembers the answers of any slow function.
- `logs/` has what we asked the service, one line per question.

`npm test` runs the tests.
