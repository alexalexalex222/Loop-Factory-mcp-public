# Settings

| Setting | Meaning |
| --- | --- |
| `openAbove` | the windows open above this many degrees; `null` means they never open |
| `night` | the heating keeps it at least this warm at night |
| `mist` | whether the mist is on |
| `beds` | a list of `{ name, openAbove }`; a bed without its own `openAbove` uses the one of the house |

## When a setting changes

People update their greenhouse when they feel like it, so files of every version since the
first are still out there.

- Raise `VERSION` in `src/upgrades.mjs` and add a step that turns the last version into the new one.
- Never edit a step that is already there. Files of that version are the way they are.
- A setting that is not in a file gets its usual value.

## Codes

A code has the settings of the house, without the beds, and the version it was made with. Codes
exist since version 3. They are all over the forum, so every one of them has to keep working.
Using a code never touches the beds.
