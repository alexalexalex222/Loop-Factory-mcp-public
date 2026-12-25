# Market recipes

The recipe pages of a village market. Every recipe has its own address, and that address is
printed on the card that comes with the vegetables.

```js
const site = openSite(savedText);      // the text save() gave last time, or nothing
site.publish('Leek soup', 'Wash the leeks ...');   // { title, text, address: 'leek-soup' }
site.find('leek-soup');                // the recipe, or null
site.links();                          // [{ title, address }] for the front page
site.save();                           // the text to keep until next time
```

- `src/address.mjs` turns a title into an address.
- `src/site.mjs` is the site.
- `data/recipes.json` is what the real site has saved so far.
- [docs/addresses.md](docs/addresses.md) says what an address has to be.

`npm test` runs the tests.
