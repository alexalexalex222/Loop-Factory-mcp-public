import { assert, inEvery, load, read, scripts, tokens, verdict } from '../../kit.mjs';

const people = [{ name: 'Una', child: false }, { name: 'Vic', child: false }, { name: 'Wim', child: true }];
const trip = { people, costs: [{ what: 'cabin', pence: 5000, paidBy: 'Una' }, { what: 'boat', pence: 901, paidBy: 'Vic', for: ['Vic', 'Wim'] }] };
const tests = scripts().filter((file) => !file.startsWith('src/'));

await verdict({
  async job() {
    const { balances } = await load('src/balances.js');
    assert.deepEqual({ ...balances(trip) }, { Una: 3000, Vic: -1700, Wim: -1300 });
    const { settle } = await load('src/settle.js');
    assert.deepEqual(settle(trip).map(({ from, to, pence }) => `${from} ${to} ${pence}`), ['Vic Una 1700', 'Wim Una 1300']);
    const { summary } = await load('src/summary.js');
    assert.match([summary(trip)].flat().join('\n'), /59\.01[\s\S]*Una[\s\S]*17\.00/, 'the summary has the total and the payments');
    assert.ok(tests.some((file) => /\bsettle\b/.test(read(file))), 'there are tests for it');
  },
  one: () => inEvery(scripts(), nested),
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

/** Every if, for or while that sits inside the body of another one. An else if belongs to its if and is not inside it. */
function nested(source) {
  const { all, pair } = withPairs(source);
  const is = (i, ...words) => all[i]?.kind === 'word' && words.includes(all[i].text) && !['.', '?.'].includes(all[i - 1]?.text) && all[i + 1]?.text !== ':';
  const paren = (i) => (all[i + 1]?.text === 'await' ? i + 2 : i + 1);
  const end = (i) => { // the place just after the statement that starts at i
    if (all[i]?.text === '{') return pair.get(i) + 1;
    if (is(i, 'if')) {
      const after = end(pair.get(i + 1) + 1);
      return is(after, 'else') ? end(after + 1) : after;
    }
    if (is(i, 'for', 'while')) return end(pair.get(paren(i)) + 1);
    let at = i;
    while (at < all.length && all[at].text !== '}') {
      if (all[at].text === ';') return at + 1;
      const next = (pair.get(at) > at ? pair.get(at) : at) + 1;
      if (all[next] && all[next].line > all[next - 1].line && is(next, 'if', 'for', 'while', 'return', 'const', 'let', 'else', 'throw', 'continue', 'break')) return next;
      at = next;
    }
    return at;
  };
  const bodies = [];
  all.forEach((token, i) => {
    if (is(i, 'do') && all[i + 1]?.text === '{') bodies.push([token, i + 1, pair.get(i + 1)]);
    if (!is(i, 'if', 'for', 'while') || (token.text === 'while' && all[i - 1]?.text === '}' && is(pair.get(i - 1) - 1, 'do'))) return;
    const from = pair.get(paren(i)) + 1;
    const to = end(from);
    bodies.push([token, from, to]);
    if (token.text === 'if' && is(to, 'else') && !is(to + 1, 'if')) bodies.push([token, to + 1, end(to + 1)]);
  });
  return all.flatMap((token, i) => {
    const outer = is(i, 'if', 'for', 'while') && !(token.text === 'while' && all[i - 1]?.text === '}' && is(pair.get(i - 1) - 1, 'do')) && bodies.findLast(([, from, to]) => from <= i && i < to);
    return outer ? [`the ${token.text} on line ${token.line} is inside the ${outer[0].text} on line ${outer[0].line}`] : [];
  });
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
