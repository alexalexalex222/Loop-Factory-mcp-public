# tapes

Finds things in the tape archive of a village radio station.

| Command | What it does |
| --- | --- |
| `tapes list` | all tapes |
| `tapes short --under 5` | the tapes shorter than 5 minutes; without `--under` it is 3 |
| `tapes speaker Holm` | the tapes with this speaker |
| `tapes help` | all commands |

`run(args, { tapes, print, complain })` in `src/run.mjs` runs one command and gives back the
exit code. `print` and `complain` each get one line at a time.

`data/archive.json` is a piece of the archive. `number` is a tape's place on the shelf. `minutes`
is rounded down, so a jingle has 0. It is `null` as long as nobody has listened to the tape:
then we do not know how long it is.

Adding a command? Please read [CONTRIBUTING.md](CONTRIBUTING.md). `npm test` runs the tests.
