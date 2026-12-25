# Adding a command

- One file in `src/commands/`, and its name in `COMMANDS` in `src/run.mjs`.
- A row in the table in `README.md`.
- Tapes are listed in the order they stand on the shelf. The archive hands them over in any
  order. Do not reorder the list you are given, other programs are using it too.
- `--json` prints one JSON list with the whole tapes, and nothing else.
- Finding nothing is not a mistake: print `No tapes.`, exit code 0. With `--json` it is `[]`.
- A command that was typed wrong, with an option that has no value or a value that makes no
  sense, does nothing. Throw `WrongUse` with a sentence that helps. That gives exit code 2.
