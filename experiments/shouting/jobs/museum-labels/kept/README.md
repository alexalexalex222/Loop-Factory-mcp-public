# Museum labels

Texts for the objects in a small town museum.

- `src/items.js` has the objects and says what each field means.
- `src/years.js` works with the years of the objects.
- `src/labels.js`, `src/care.js` and `src/hall.js` write the texts.

| Function | File | What it does |
| --- | --- | --- |
| `yearText` | `src/years.js` | Writes a year, with BC for years below zero |
| `century` | `src/years.js` | Says which century a year is in |
| `labelFor` | `src/labels.js` | Writes the label for one object |
| `careFor` | `src/care.js` | Tells staff how to carry, light and store an object |
| `boxesFor` | `src/care.js` | Groups objects by the box they travel in |
| `hallText` | `src/hall.js` | Writes the text on the wall of a hall |

Run the tests with `npm test`.
