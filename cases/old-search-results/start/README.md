# Record shop search

The logic behind the search box. `createSearch(ask)` has no buttons or colours of its own. The page
calls it and draws what `state()` says.

- `type(text)`: the text in the box changed.
- `more()`: somebody pressed "Show more". The next page is added at the end of the list.
- `state()`: `{ text, records, loading, error, hasMore }`.

`typeAndSay(search, text, say)` in `src/say.mjs` is `type` for people who use a screen reader.

`ask(text, page)` asks the shop's server. Pages count from 1. It answers with a promise of
`{ records, hasMore }`, sometimes at once, sometimes after seconds, and now and then it fails.

How the screen behaves is in [docs/screen.md](docs/screen.md). Run the tests with `npm test`.
