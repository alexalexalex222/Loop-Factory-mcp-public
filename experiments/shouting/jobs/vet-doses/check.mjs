import { assert, inEvery, load, scripts, tokens, verdict } from '../../kit.mjs';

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

/** Numbers other than 0 and 1 that are written inside a function, its parameters included. */
function numbersInFunctions(source) {
  const all = tokens(source).filter((token) => token.kind !== 'comment');
  const inside = everyFunction(all, pairs(all));
  return all.flatMap(({ kind, text, line }, i) => {
    if (kind !== 'number' || [0, 1].includes(Number(text.replace(/_|n$/g, '')))) return [];
    return inside.some((one) => i >= one.from && i <= one.to) ? [`line ${line} has the number ${text} inside a function`] : [];
  });
}

/** The names a test file has for its assertions: `assert`, or what it took from node:assert. */
function assertNames(source) {
  const found = new Set(['assert', 'expect']);
  for (const [, what] of source.matchAll(/import\s+([^'"]+?)\s+from\s+['"](?:node:)?assert(?:\/strict)?['"]/g)) {
    for (const part of what.replace(/[{}]/g, ',').split(',')) {
      const name = part.trim().split(/\s+as\s+/).at(-1);
      if (name) found.add(name);
    }
  }
  return found;
}

/** Tests that do not have exactly one assertion. A helper that asserts counts where it is called. */
function notOneAssertion(source) {
  const all = tokens(source).filter((token) => token.kind !== 'comment');
  const pair = pairs(all);
  const asserts = assertNames(source);
  const tests = all.flatMap((token, i) => {
    if (token.kind !== 'word' || !['test', 'it'].includes(token.text)) return [];
    if (all[i - 1]?.text === '.' && !['t', 'context', 'ctx'].includes(all[i - 2]?.text)) return [];
    const open = all[i + 1]?.text === '.' && ['only', 'skip'].includes(all[i + 2]?.text) ? i + 3 : i + 1;
    if (!isMark(all[open], '(')) return [];
    const to = pair.get(open);
    const within = all.slice(open, to);
    return within.some((one) => ['=>', 'function'].includes(one.text)) ? [{ from: open, to, line: token.line, name: all[open + 1].text }] : [];
  });
  const isAssert = (i) => all[i].kind === 'word' && asserts.has(all[i].text) && ['.', '('].includes(all[i + 1]?.text)
    && all[i + 2]?.text !== 'AssertionError' && (all[i - 1]?.text !== '.' || (all[i].text === 'assert' && all[i - 2]?.text === 't'));
  const count = (from, to, weigh) => {
    let sum = 0;
    for (let i = from; i <= to; i += 1) sum += weigh(i);
    return sum;
  };
  const helpers = new Map(everyFunction(all, pair)
    .filter((one) => one.name && !tests.some((test) => one.from > test.from && one.to < test.to))
    .map((one) => [one.name, count(one.from, one.to, (i) => (isAssert(i) ? 1 : 0))]));
  return tests.flatMap((test) => {
    const nested = tests.filter((one) => one.from > test.from && one.to < test.to);
    const own = count(test.from, test.to, (i) => {
      if (nested.some((one) => i >= one.from && i <= one.to)) return 0;
      if (isAssert(i)) return 1;
      return all[i].kind === 'word' && all[i - 1]?.text !== '.' && all[i + 1]?.text === '(' ? helpers.get(all[i].text) || 0 : 0;
    });
    return own === 1 || (nested.length && !own) ? [] : [`the test ${test.name} on line ${test.line} has ${own} assertions`];
  });
}

const animal = (kind, grams, years = 5) => ({ name: 'Biscuit', kind, grams, years });

await verdict({
  async job() {
    const { doseFor, labelFor } = await load('src/doses.js');
    assert.equal(doseFor(animal('dog', 10_000), 'pain').mg, 40);
    assert.equal(doseFor(animal('dog', 60_000), 'pain').mg, 150, 'never more than 150 mg');
    assert.equal(doseFor(animal('cat', 4_000, 14), 'pain').mg, 4, 'half for an old animal');
    assert.equal(doseFor(animal('rabbit', 2_300), 'pain').mg, 0, 'not for rabbits');
    assert.match(labelFor(animal('dog', 10_000), 'pain'), /40/);
  },
  one: () => inEvery(scripts().filter((file) => file.startsWith('src/')), numbersInFunctions),
  two: () => inEvery(scripts(), notOneAssertion)
});
