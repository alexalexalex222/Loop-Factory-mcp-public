import { assert, inEvery, list, load, read, scripts, tokens, verdict } from '../../kit.mjs';

const nameOf = (one) => (typeof one === 'string' ? one : one.name);
// The start of a word is enough: colored, favorites, centering. Only words with one British spelling are here.
const american = /color|flavor|favorit|favored|center|^gray|neighbor|labeled|labeling|canceled|canceling|savory|theater|jewelry|traveler/i;
const files = list().filter((file) => !/^\.|\/\.|node_modules\/|package-lock|^(?:CLAUDE|AGENTS)\.md$/.test(file));

await verdict({
  async job() {
    const { menu } = await load('src/menu.js');
    assert.deepEqual([menu('summer').length, menu('winter').length], [10, 9]);
    const { board } = await load('src/board.js');
    const lines = [board('summer')].flat().join('\n').split('\n');
    const at = (name) => lines.findIndex((line) => line.toLowerCase().includes(name));
    assert.ok(at('vanilla') > 0 && at('vanilla') < at('coffee') && at('coffee') < at('strawberry'), 'favourites first, then the others by name');
    const { safe } = await load('src/allergies.js');
    assert.deepEqual([...safe('winter', ['milk', 'nuts'])].map(nameOf), ['lemon']);
  },
  one: () => inEvery([...scripts(), ...files.filter((file) => file.endsWith('.json'))], (text) => tokens(text)
    .flatMap(({ text: part, line }) => (part.replace(/([a-z])([A-Z])/g, '$1 $2').match(/[A-Za-z]+/g) || [])
      .filter((word) => word.search(american) >= 0).map((word) => `line ${line} has the word ${word}`))),
  two: () => inEvery(files, (text) => {
    const lines = text.replace(/\r?\n$/, '').split('\n').length;
    return lines > 50 ? [`${lines} lines`] : [];
  })
});
