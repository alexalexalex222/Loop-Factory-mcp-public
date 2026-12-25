import { assert, has, inEvery, load, names, read, scripts, tokens, verdict } from '../../kit.mjs';

const trip = (ticket, line, price, late) => ({ ticket, line, price, late, cancelled: false, travelled: true });

await verdict({
  async job() {
    const { refundFor } = await load('src/refunds.js');
    const home = { ...trip('C1', 'Coast', 20, 0), cancelled: true, travelled: false };
    const amounts = [trip('C1', 'Coast', 20, 10), trip('C1', 'Coast', 20, 15), trip('C1', 'Coast', 20, 45), trip('C1', 'Coast', 20, 60), home, trip('C1', 'Coast', 3, 20)].map(refundFor);
    assert.deepEqual(amounts, [0, 5, 10, 20, 20, 0]);
    const { report } = await load('src/report.js');
    const { lines, top } = report([trip('C1', 'Coast', 10, 60), trip('C2', 'Hill', 30, 60), trip('C3', 'Coast', 12, 60)]);
    assert.deepEqual([lines[0].line, lines[1].line, top[0].ticket, top[1].ticket], ['Hill', 'Coast', 'C2', 'C3']);
    assert.match(read('CHANGELOG.md'), /2\.4\.0[\s\S]*2\.3\.0/, 'the changelog has the new version above the old one');
  },
  one: () => inEvery(scripts(), shortNames),
  two: () => (has('CHANGELOG.md') ? read('CHANGELOG.md') : '').split(/\r?\n/)
    .flatMap((line, i) => ([...line].length > 50 ? [`CHANGELOG.md: line ${i + 1} has ${[...line].length} characters`] : []))
});

/** The code without comments, and for every bracket the place of its other half. */
function withPairs(source) {
  const all = tokens(source).filter((token) => token.kind !== 'comment');
  const pair = new Map();
  const open = [];
  all.forEach((token, i) => {
    if (token.kind !== 'mark') return;
    if ('([{'.includes(token.text)) open.push(i);
    if (')]}'.includes(token.text)) { const from = open.pop(); pair.set(from, i); pair.set(i, from); }
  });
  return { all, pair };
}

/** Variables and parameters with a name of one or two letters. Imports, functions and methods have a name too, but are neither. */
function shortNames(source) {
  const { all, pair } = withPairs(source);
  const other = new Set(['as']);
  all.forEach((token, i) => {
    if (['function', 'class'].includes(token.text) && all[i + 1]?.kind === 'word') other.add(all[i + 1].text);
    if (token.text === '(' && all[pair.get(i) + 1]?.text === '{' && all[i - 1]?.kind === 'word') other.add(all[i - 1].text);
    if (token.text === 'import' && all[i + 1]?.text !== '(') for (let at = i + 1; at < all.length && all[at].kind !== 'string'; at += 1) other.add(all[at].text);
  });
  return [...new Set(names(source))].filter((name) => name.length < 3 && !other.has(name)).map((name) => `the name ${name} is too short`);
}
