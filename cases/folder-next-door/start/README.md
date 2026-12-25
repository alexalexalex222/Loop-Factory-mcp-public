# Choir files

The shared files of a choir: sheet music, tour plans, the minutes of the board.

A share is plain data: `{ files: ['/plans/bus.txt'], access: [{ person, folder, level }] }`.
Nothing here changes a share in place, every function gives back a new one.

- `giveAccess(share, person, folder, level)`: level is `read`, `write` or `none`.
- `canOpen(share, person, path)` and `canChange(share, person, path)`.
- `listFiles(share, person)`: the files somebody can open.
- `moveFolder(share, from, to)`: moves or renames a folder, with everything that belongs to it.

Who may open what is explained in [docs/access.md](docs/access.md). `npm test` runs the tests.
