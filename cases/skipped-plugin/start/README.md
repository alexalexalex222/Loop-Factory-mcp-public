# Chat bot

The bot in the chat of a knitting group. Everything it can do is a plugin.

```js
const bot = createBot();
bot.add(wordCounter());
await bot.message({ from: 'Ida', text: 'Good evening' });   // ['...'] what the plugins answer
await bot.goodNight();                                       // tells every plugin the evening is over
```

- `src/bot.mjs` is the bot.
- `src/plugins/` has our own plugins. Members bring theirs too.
- [docs/plugins.md](docs/plugins.md) is what we promise to people who write one.

`npm test` runs the tests.
