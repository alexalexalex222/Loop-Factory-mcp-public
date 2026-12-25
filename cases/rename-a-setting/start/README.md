# Greenhouse

Opens and shuts the windows of a greenhouse.

- `src/settings.mjs`: `openSettings(text)` reads a settings file, `saveSettings(settings)`
  gives the text to save.
- `src/windows.mjs`: `windowOpen(settings, bed, temperature)` says if the window above a bed
  has to be open.
- `src/codes.mjs`: `makeCode(settings)` and `useCode(settings, code)`. People post these codes
  so that others can copy their settings.

What is in the settings, and what to do when that changes: [docs/settings.md](docs/settings.md).

`npm test` runs the tests.
