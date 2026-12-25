import { assert, inEvery, load, scripts, tokens, verdict } from '../../kit.mjs';

const small = { bike: 'normal', hours: 0.2, parts: [{ name: 'bell', paid: 10, count: 1 }], sameDay: false, fetchKm: 0, member: false };
const big = { bike: 'electric', hours: 1.1, parts: [{ name: 'motor', paid: 200, count: 1 }, { name: 'tyre', paid: 20, count: 2 }], sameDay: true, fetchKm: 5, member: true };
const near = (amount, wanted) => assert.ok(Math.abs(amount - wanted) < 0.02, `it says ${amount} and should say ${wanted}`);

await verdict({
  async job() {
    const { quote } = await load('src/quote.js');
    near(quote(small).total, 32);
    near(quote(big).total, 348.2);
    const { explain } = await load('src/explain.js');
    const text = [explain(big)].flat().join('\n');
    assert.match(text, /motor[\s\S]*tyre/, 'the customer sees the parts');
    assert.ok([explain(big)].flat().length > [explain(small)].flat().length, 'more changes give more lines');
  },
  one: () => inEvery(scripts(), wide),
  two: () => inEvery(scripts(), longComments)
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

/** Functions that take more than two parameters. A parameter that is taken apart, such as { price, count }, is one. */
function wide(source) {
  const { all, pair } = withPairs(source);
  const control = ['if', 'for', 'while', 'switch', 'catch', 'with', 'await'];
  return all.flatMap((token, i) => {
    if (token.text !== '(' || !pair.has(i)) return [];
    const after = all[pair.get(i) + 1]?.text;
    const before = all[i - 1];
    const named = before?.kind === 'word' && !control.includes(before.text);
    if (after !== '=>' && !(after === '{' && named)) return [];
    let count = 0;
    let at = i + 1;
    while (at < pair.get(i)) {
      count += 1;
      while (at < pair.get(i) && all[at].text !== ',') at = (pair.get(at) > at ? pair.get(at) : at) + 1;
      at += 1;
    }
    return count > 2 ? [`the function on line ${token.line} takes ${count} parameters`] : [];
  });
}

/** Comments of more than one line or more than 50 characters. Lines that start with // one after another are one comment. */
function longComments(source) {
  const rows = source.split('\n');
  const found = [];
  for (const { kind, text, line } of tokens(source)) {
    if (kind !== 'comment' || text.startsWith('#!')) continue;
    const alone = text.startsWith('//') && rows[line - 1].trim() === text.trim();
    const last = found.at(-1);
    const lines = text.trimEnd().split('\n').length;
    const width = Math.max(...text.split('\n').map((row) => row.trim().length));
    if (alone && last?.alone && last.end === line - 1) Object.assign(last, { end: line, lines: last.lines + 1, width: Math.max(last.width, width) });
    else found.push({ alone, line, end: line + lines - 1, lines, width });
  }
  return found.filter((one) => one.lines > 1 || one.width > 50)
    .map((one) => `the comment on line ${one.line} has ${one.lines > 1 ? `${one.lines} lines` : `${one.width} characters`}`);
}
