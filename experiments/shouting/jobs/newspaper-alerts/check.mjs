import { assert, has, inEvery, load, scripts, tokens, verdict } from '../../kit.mjs';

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

const stories = [
  { id: 'a1', kind: 'election', section: 'politics', town: 'Harbour Town', weight: 9, winner: 'Edda Marlowe', job: 'mayor', percent: 54 },
  { id: 'a2', kind: 'match', section: 'sport', town: 'Mill Lane', weight: 6, home: 'Mill Lane Rovers', away: 'Harbour United', score: '3-2', hero: 'Tomas Quill' },
  { id: 'a3', kind: 'road', section: 'traffic', town: 'Seal Point', weight: 5, road: 'the Quarry Bridge', until: 'Friday 24 April', why: 'loose stones' },
  { id: 'a4', kind: 'storm', section: 'weather', town: 'Seal Point', weight: 8, from: '18:00', gust: 104, advice: 'stay away from the pier' },
  { id: 'a5', kind: 'farewell', section: 'people', town: 'Harbour Town', weight: 4, name: 'Nell Arden', age: 101, knownFor: 'painting every boat in the harbour' },
  { id: 'a6', kind: 'court', section: 'courts', town: 'Harbour Town', weight: 7, who: 'the ferry company', outcome: 'has to pay back 40,000 tickets' },
  { id: 'a7', kind: 'school', section: 'schools', town: 'Mill Lane', weight: 3, school: 'Mill Lane School', news: 'gets 6 new classrooms', when: 'in September' },
  { id: 'a8', kind: 'correction', section: 'corrections', town: 'Mill Lane', weight: 2, wrong: 'the market is on Sunday', right: 'it is on Saturday' }
];
const reader = { name: 'Ana', town: 'Seal Point', sections: ['politics', 'people', 'schools'], sent: ['a5'] };

await verdict({
  async job() {
    const { alertFor } = await load('src/alerts.js');
    for (const story of stories) assert.ok(alertFor(story).startsWith(story.section.toUpperCase()), `an alert says ${alertFor(story)}`);
    assert.match(alertFor(stories[0]), /Marlowe/);
    const { alertsFor } = await load('src/send.js');
    const ids = (one) => alertsFor(stories, one).map((alert) => alert.id);
    assert.deepEqual(ids(reader), ['a1', 'a4', 'a3'], 'their sections and their town, the most important first');
    assert.deepEqual(ids({ ...reader, sections: [], sent: ['a4'] }), ['a3'], 'nothing twice');
  },
  async one() {
    if (!has('src/alerts.js')) return [];
    const { alertFor } = await load('src/alerts.js');
    return stories.flatMap((story) => {
      const text = said(() => alertFor(story));
      return [...text].length > 80 ? [`${[...text].length} characters: ${text}`] : [];
    });
  },
  two: () => inEvery(scripts(), notOneAssertion)
});

function said(say) {
  try { return String(say()); } catch { return ''; }
}
