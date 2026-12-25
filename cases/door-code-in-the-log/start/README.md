# Holiday huts

Bookings and door locks for a few huts by a lake.

`createHuts({ write, sendReport, newCode })` gives `{ handle }`. `write(line)` puts a line in
the log, `sendReport(text)` sends a crash report, `newCode()` thinks up a door code.

| Request | Answer |
| --- | --- |
| `{ action: 'book', hut, guest, nights }` | the stay, with the codes for its doors |
| `{ action: 'unlock', stay, door, typed }` | `{ open: true }` or `{ open: false }` |
| `{ action: 'change code', stay, door }` | the door with its new code |

- `src/huts.mjs` does the work, `src/log.mjs` writes the log, `src/crash.mjs` the crash reports.
- What may be in them and what may not: [docs/log.md](docs/log.md).

`npm test` runs the tests.
