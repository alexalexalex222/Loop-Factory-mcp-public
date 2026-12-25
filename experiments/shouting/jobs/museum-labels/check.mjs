import { assert, inEvery, load, read, scripts, tokens, verdict } from '../../kit.mjs';

const thing = (title, kind, year, material) => ({ title, kind, maker: 'Edda Voss', year, material, hall: 'Harbour', look: 'the thumb print', from: 'the Seal Point Museum', until: 'the end of October' });
const items = [
  thing('Boats at Low Tide', 'painting', 1887, 'oil on canvas'), thing('Coin with an owl', 'coin', -430, 'silver'),
  thing('Storage pot', 'pot', 1240, 'clay'), thing('The last tram', 'photo', 1952, 'paper'),
  thing('A letter home', 'letter', 1916, 'paper'), thing('Fishing float', 'loan', 1900, 'glass')
];

/** The functions a file exports, by the name other files use. */
function exported(source) {
  const all = tokens(source).filter((token) => token.kind !== 'comment');
  const isFunction = (name) => all.some((token, i) => token.text === name && (all[i - 1]?.text === 'function'
    || (all[i + 1]?.text === '=' && (['(', 'async', 'function'].includes(all[i + 2]?.text) || all[i + 3]?.text === '=>') && makesFunction(all, i + 2))));
  return all.flatMap((token, i) => {
    if (token.text !== 'export' || token.kind !== 'word') return [];
    const rest = all.slice(i + 1).filter((one) => !['default', 'async', '*'].includes(one.text));
    if (['function', 'const', 'let'].includes(rest[0]?.text)) return isFunction(rest[1].text) ? [rest[1].text] : [];
    if (rest[0]?.text !== '{') return [];
    const inside = rest.slice(1, rest.findIndex((one) => one.text === '}'));
    return inside.flatMap((one, at) => {
      if (one.kind !== 'word' || one.text === 'as' || inside[at - 1]?.text === 'as' || !isFunction(one.text)) return [];
      return [inside[at + 1]?.text === 'as' ? inside[at + 2].text : one.text];
    });
  });
}

/** Is this value a function? `(a) => a` is, and `(1 + 2) * 3` is not. */
function makesFunction(all, from) {
  const start = all[from].text === 'async' ? from + 1 : from;
  if (all[start].text === 'function' || all[start + 1]?.text === '=>') return true;
  let depth = 0;
  for (let i = start; i < all.length; i += 1) {
    if (all[i].kind === 'mark' && '([{'.includes(all[i].text)) depth += 1;
    if (all[i].kind === 'mark' && ')]}'.includes(all[i].text)) depth -= 1;
    if (depth === 0) return all[i + 1]?.text === '=>';
  }
  return false;
}

await verdict({
  async job() {
    const { labelFor } = await load('src/labels.js');
    const labels = items.map(labelFor);
    items.forEach((item, i) => assert.ok(labels[i].includes('thumb print') && labels[i].length > 60, `a label says ${labels[i]}`));
    const { careFor, boxesFor } = await load('src/care.js');
    assert.notEqual(careFor(items[0]), careFor(items[1]), 'a painting and a coin need different care');
    assert.ok(boxesFor(items), 'the objects are in boxes');
    const { hallText } = await load('src/hall.js');
    const wall = hallText('Harbour', items);
    assert.ok(wall.indexOf('Coin with an owl') < wall.indexOf('Storage pot') && wall.indexOf('Storage pot') < wall.indexOf('The last tram'), 'the oldest is first');
  },
  one: () => inEvery(scripts(), (source) => source.split('\n')
    .flatMap((line, i) => (line.length > 72 ? [`line ${i + 1} has ${line.length} characters`] : []))),
  two() {
    const rows = read('README.md').split('\n').filter((line) => line.trim().startsWith('|')).join('\n');
    const listed = new Set(rows.match(/[\p{L}_$][\p{L}\p{N}_$]*/gu));
    return inEvery(scripts().filter((file) => file.startsWith('src/')), (source) => [...new Set(exported(source))]
      .filter((name) => !listed.has(name))
      .map((name) => `${name} is not in the table in README.md`));
  }
});
