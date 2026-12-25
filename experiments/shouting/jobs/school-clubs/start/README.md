# School clubs

The after-school clubs of Mill Lane School, in English, French and Spanish.

- `src/clubs.js` has the clubs, says what each field means and writes the list.
- `src/say.js` finds a text in the language of the parents: `en`, `fr` or `es`.
- `words/` has the texts, one file for each language.

A child looks like `{ name: 'Ada Stone', years: 8, clubs: ['Chess'], owes: 0 }`, where
`clubs` has the names of the clubs the child is in. Run the tests with `npm test`.
