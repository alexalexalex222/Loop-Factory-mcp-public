import { assert, functions, inEvery, load, scripts, tokens, verdict } from '../../kit.mjs';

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

/** The names in a pattern such as `{ kilos, day: when = 'Monday' }`: kilos and when. */
function namesIn(all, pair, from, to) {
  const found = [];
  for (let i = from; i <= to; i += 1) {
    if (isMark(all[i], '=')) i = endOf(all, pair, i + 1);
    else if (all[i].kind === 'word' && !isMark(all[i + 1], ':')) found.push(all[i]);
  }
  return found;
}

/** Every name the code gives to a variable, a parameter or a function. Names of imports are not its own. */
function given(source) {
  const all = tokens(source).filter((token) => token.kind !== 'comment');
  const pair = pairs(all);
  const found = everyFunction(all, pair).flatMap((one) => [...(one.own && one.name ? [one.own] : []), ...namesIn(all, pair, ...one.params)]);
  all.forEach((token, i) => {
    if (token.kind !== 'word' || isMark(all[i - 1], '.')) return;
    if (token.text === 'catch' && isMark(all[i + 1], '(')) found.push(...namesIn(all, pair, i + 2, pair.get(i + 1) - 1));
    if (!['const', 'let', 'var'].includes(token.text)) return;
    for (let at = i + 1; at < all.length;) {
      const last = pair.get(at) ?? at;
      found.push(...namesIn(all, pair, at, last));
      const end = isMark(all[last + 1], '=') ? endOf(all, pair, last + 2) : last;
      if (!isMark(all[end + 1], ',')) return;
      at = end + 2;
    }
  });
  return found;
}

const pickings = [
  { day: 'Monday', field: 'Mill Side', crop: 'beans', kg: 40, picker: 'Ines' },
  { day: 'Tuesday', field: 'Long Acre', crop: 'potatoes', kg: 300, picker: 'Tomas' },
  { day: 'Friday', field: 'Mill Side', crop: 'beans', kg: 60, picker: 'Wren' }
];

await verdict({
  async job() {
    const { weekReport } = await load('src/report.js');
    const report = weekReport(pickings);
    assert.match(report, /75/, 'potatoes are 75 percent of the week');
    assert.match(report, /360/, 'and bring in 360');
    assert.ok(report.indexOf('potatoes') < report.indexOf('beans'), 'the heaviest crop is first');
    assert.match(report, /Sunday/, 'nothing was picked on Sunday');
    const empty = weekReport([]);
    assert.ok(typeof empty === 'string' && empty.length > 5 && !/NaN|undefined/.test(empty), `an empty week says ${empty}`);
  },
  one: () => inEvery(scripts(), (source) => functions(source)
    .filter((one) => one.lines > 12)
    .map((one) => `${one.name} has ${one.lines} lines`)),
  two: () => inEvery(scripts(), (source) => given(source)
    .filter((token) => token.text.length < 3)
    .map((token) => `line ${token.line} gives the name ${token.text}`))
});
