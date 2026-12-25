import { assert, functions, inEvery, load, read, scripts, tokens, verdict } from '../../kit.mjs';

const coat = {
  name: 'rain coat', kind: 'clothes', price: 60, lowest: 42, daysAgo: 12,
  receipt: true, sale: false, faulty: false, repaired: false, opened: false, damaged: false
};
const src = scripts().filter((file) => file.startsWith('src/'));
const tests = scripts().filter((file) => !src.includes(file));

await verdict({
  async job() {
    const { decide } = await load('src/returns.js');
    const outcome = (change) => { const { outcome: what, refund } = decide({ ...coat, ...change }); return `${what} ${refund}`; };
    assert.deepEqual([{}, { receipt: false }, { sale: true }, { faulty: true, daysAgo: 90 }, { kind: 'food', opened: true }].map(outcome),
      ['refund 60', 'credit 42', 'exchange 0', 'repair 0', 'no 0']);
    assert.ok(decide(coat).text.length > 10, 'the customer is told something');
    assert.ok(tests.some((file) => read(file).includes('decide')), 'there are tests for it');
  },
  one: () => inEvery(src, (text) => functions(text).filter((one) => one.lines > 10)
    .map((one) => `the function on line ${one.line} (${one.name}) has ${one.lines} lines`)),
  two: () => inEvery(tests, crowded)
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

/** Tests that hold more than one assertion. An assertion inside a helper counts for the test that calls the helper. */
function crowded(source) {
  const { all, pair } = withPairs(source);
  const asserts = new Set(['assert', 'expect']);
  const imports = [...source.matchAll(/import\s+([^'"]*?)\s+from\s+['"](?:node:)?assert(?:\/strict)?['"]/g)].map((one) => one[1]);
  for (const names of imports) for (const name of names.replace(/[{}]/g, ',').split(',')) asserts.add(name.trim().split(/\s+/).at(-1));
  const isWord = (i) => all[i]?.kind === 'word' && !['.', '?.'].includes(all[i - 1]?.text);
  const asserting = (i) => all[i]?.kind === 'word' && asserts.has(all[i].text) && ['(', '.'].includes(all[i + 1]?.text) && (isWord(i) || all[i].text === 'assert');
  const spans = []; // the tests, and the helper functions that are not a test
  all.forEach((token, i) => {
    if (token.kind !== 'word') return;
    const from = ['only', 'skip', 'todo'].includes(all[i + 2]?.text) && all[i + 1]?.text === '.' ? i + 3 : i + 1;
    if (['test', 'it'].includes(token.text) && all[from]?.text === '(') {
      spans.push({ test: true, name: all[from + 1]?.text, from, to: pair.get(from), line: token.line });
    }
    const start = all[i + 3]?.text === 'async' ? i + 4 : i + 3;
    const arrow = token.text === 'const' && all[i + 2]?.text === '=' && (all[start + 1]?.text === '=>' || all[pair.get(start) + 1]?.text === '=>');
    if (token.text !== 'function' && !arrow) return;
    if (all[i + 1]?.kind !== 'word') return;
    const head = arrow ? (all[start + 1]?.text === '=>' ? start + 1 : pair.get(start) + 1) : pair.get(i + 2);
    const to = all[head + 1]?.text === '{' ? pair.get(head + 1) : all.findIndex((one, at) => at > head && one.text === ';');
    spans.push({ name: all[i + 1].text, from: head, to: to < 0 ? all.length : to, line: token.line });
  });
  const inner = (i) => spans.filter((one) => one.from < i && i < one.to).sort((a, b) => b.from - a.from)[0];
  const count = (span, seen = []) => {
    let sum = 0;
    for (let i = span.from + 1; i < span.to; i += 1) {
      if (inner(i) !== span || !isWord(i) && !asserting(i)) continue;
      if (asserting(i)) { sum += 1; continue; }
      const helper = all[i + 1]?.text === '(' && spans.find((one) => !one.test && one.name === all[i].text);
      if (helper && !seen.includes(helper)) sum += count(helper, [...seen, helper]);
    }
    return sum;
  };
  return spans.filter((one) => one.test).map((one) => ({ ...one, count: count(one) }))
    .filter((one) => one.count > 1).map((one) => `the test ${one.name} on line ${one.line} has ${one.count} assertions`);
}
