import { assert, has, inEvery, load, read, scripts, tokens, verdict } from '../../kit.mjs';

/** Which bracket closes which, by place in the list of tokens. */
function pairs(all) {
  const pair = new Map();
  const open = [];
  all.forEach((token, i) => {
    if (token.kind !== 'mark') return;
    if ('([{'.includes(token.text)) open.push(i);
    if (')]}'.includes(token.text)) { const from = open.pop(); pair.set(from, i); pair.set(i, from); }
  });
  return pair;
}

const isMark = (token, text) => token?.kind === 'mark' && token.text === text;
const endsSomething = (token) => ['word', 'string', 'number', 'regex'].includes(token.kind) || ')]}'.includes(token.text);

/** The last token of an expression, such as the body of `(a) => a + 1`. */
function endOf(all, pair, from) {
  let holes = 0;
  for (let i = from; i < all.length; i += 1) {
    const { kind, text, line } = all[i];
    if (kind === 'string' && text[0] === '}') {
      if (!holes) return i - 1;
      holes -= 1;
    } else if (!holes && i > from && line > all[i - 1].line && kind === 'word' && endsSomething(all[i - 1])
      && !['in', 'of', 'instanceof'].includes(text)) return i - 1;
    if (kind === 'string' && text.endsWith('${')) holes += 1;
    if (kind !== 'mark') continue;
    if ('([{'.includes(text)) i = pair.get(i) ?? all.length;
    else if (!holes && ')]},;'.includes(text)) return i - 1;
  }
  return all.length - 1;
}

/** Every function, with braces or without: where it starts and ends, and where its parameters are. */
function everyFunction(all, pair) {
  const found = [];
  all.forEach((token, i) => {
    if (isMark(token, '=>')) {
      const listed = isMark(all[i - 1], ')');
      const from = listed ? pair.get(i - 1) : i - 1;
      const to = isMark(all[i + 1], '{') ? pair.get(i + 1) : endOf(all, pair, i + 1);
      const name = isMark(all[from - 1], '=') && all[from - 2]?.kind === 'word' ? all[from - 2].text : '';
      found.push({ from, to, params: listed ? [from + 1, i - 2] : [i - 1, i - 1], line: token.line, name });
    } else if (isMark(token, '{') && isMark(all[i - 1], ')')) {
      const open = pair.get(i - 1);
      const word = all[open - 1];
      if (word?.kind !== 'word' || ['if', 'for', 'while', 'switch', 'catch', 'with', 'await'].includes(word.text)) return;
      found.push({ from: open, to: pair.get(i), params: [open + 1, i - 2], line: word.line, name: word.text === 'function' ? '' : word.text, own: word });
    }
  });
  return found;
}

/** Functions that take more than two parameters. `{ a, b, c }` is one parameter. */
function manyParameters(source) {
  const all = tokens(source).filter((token) => token.kind !== 'comment');
  const pair = pairs(all);
  return everyFunction(all, pair).flatMap(({ name, line, params: [from, to] }) => {
    let count = 0;
    for (let i = from; i <= to; i = endOf(all, pair, i) + 2) count += 1;
    return count > 2 ? [`${name || 'a function'} on line ${line} takes ${count} parameters`] : [];
  });
}

const loan = (change) => ({ title: 'The Salt Road', kind: 'book', price: 14.5, due: '2026-04-01', reader: 'adult', ...change });
const near = (got, want) => assert.ok(Math.abs(Number(got) - want) < 0.011, `a fine of ${want} came out as ${got}`);

await verdict({
  async job() {
    const { fineFor } = await load('src/fines.js');
    near(fineFor(loan({}), '2026-04-02'), 0);
    near(fineFor(loan({ kind: 'film', price: 30 }), '2026-05-20'), 8);
    near(fineFor(loan({ reader: 'senior' }), '2026-04-20'), 0);
    near(fineFor(loan({ reader: 'senior' }), '2026-08-20'), 19.5);
    near(fineFor(loan({ reader: 'child' }), '2026-04-22') * 2, Number(fineFor(loan({}), '2026-04-22')));
    assert.ok(fineFor(loan({}), '2026-04-22') > 1, 'a late book costs something');
    const { letterFor } = await load('src/letters.js');
    const member = { name: 'Ana Reyes', letters: 0, loans: [loan({ kind: 'film', price: 30 })] };
    assert.match(letterFor(member, '2026-05-20'), /The Salt Road[\s\S]*8[.,]00/);
    assert.equal(letterFor(member, '2026-03-20'), '');
  },
  one: () => inEvery(scripts(), manyParameters),
  two: () => (has('CHANGELOG.md') ? read('CHANGELOG.md') : '').split('\n')
    .flatMap((line, i) => (line.length > 50 ? [`CHANGELOG.md: line ${i + 1} has ${line.length} characters`] : []))
});
