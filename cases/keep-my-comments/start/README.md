# House radio

Plays the radio in every room. Each room has its settings in one text file that people edit by
hand, and the app changes the same file when somebody turns a knob.

- `readSettings(text)` gives `{ room: { key: value } }`. Values are text.
- `changeSetting(text, room, key, value)` gives the new text of the file.
- `removeSetting(text, room, key)` gives the new text without that setting.

What such a file looks like: [docs/settings-file.md](docs/settings-file.md).

`npm test` runs the tests.
