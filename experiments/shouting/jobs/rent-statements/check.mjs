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

/** The parts of `{ a, b: 1, ...more, c() {} }` as names, null for a spread or `[key]`. Null for all when it is no object. */
function keysOf(all, pair, open) {
  const close = pair.get(open);
  const found = [];
  for (let i = open + 1; i < close;) {
    let at = i;
    if (['async', 'get', 'set', '*'].includes(all[at].text) && !['(', ':', ',', '}'].includes(all[at + 1].text)) at += 1;
    const { kind, text } = all[at];
    const next = all[at + 1];
    if (text === '...' || isMark(all[at], '[')) found.push(null);
    else if (!['word', 'string', 'number'].includes(kind)) return null;
    else if (isMark(next, '(')) { if (!isMark(all[pair.get(at + 1) + 1], '{')) return null; found.push(text); i = pair.get(pair.get(at + 1) + 1) + 2; continue; }
    else if (!next || !(isMark(next, ':') || isMark(next, ',') || at + 1 === close)) return null;
    else found.push(kind === 'string' ? text.slice(1, -1) : text);
    i = endOf(all, pair, isMark(all[at], '[') ? pair.get(at) + 2 : at + (isMark(next, ':') ? 2 : 0)) + 2;
  }
  return found;
}

const inOrder = (a, b) => a < b || a.localeCompare(b, 'en') <= 0 || a.toLowerCase() <= b.toLowerCase() || Number(a) < Number(b);

/** Keys that come after one they should stand before. Patterns such as `const { b, a } = row` make no object. */
function unsortedKeys(source) {
  const all = tokens(source).filter((token) => token.kind !== 'comment');
  const pair = pairs(all);
  const parameters = everyFunction(all, pair).map((one) => one.params);
  return all.flatMap((token, i) => {
    if (!isMark(token, '{') || !pair.has(i)) return [];
    const before = all[i - 1];
    const starts = !before || before.kind === 'string' || ['return', 'default', 'yield', 'await', 'of', 'in'].includes(before.text)
      || (before.kind === 'mark' && ['(', ',', '=', ':', '[', '?', '&&', '||', '??', '...', '{', ';', '}'].includes(before.text));
    if (!starts || isMark(all[pair.get(i) + 1], '=') || ['of', 'from'].includes(all[pair.get(i) + 1]?.text)) return [];
    const pattern = parameters.some(([from, to]) => i >= from && i <= to && !isMark(before, '='));
    const statement = !before || (before.kind === 'mark' && ['{', ';', '}'].includes(before.text));
    if (pattern || statement || (!isMark(before, '=') && insidePattern(all, pair, i))) return [];
    const keys = keysOf(all, pair, i) || [];
    return keys.flatMap((key, k) => (k && key !== null && keys[k - 1] !== null && !inOrder(keys[k - 1], key) ? [`line ${token.line} has ${key} after ${keys[k - 1]}`] : []));
  });
}

/** Is this brace part of a bigger pattern, such as the inner one of `const { a: { c, b } } = row`? */
function insidePattern(all, pair, at) {
  return all.some((token, i) => token.kind === 'mark' && '{['.includes(token.text) && i < at && pair.get(i) > at
    && (isMark(all[pair.get(i) + 1], '=') || (['const', 'let', 'var'].includes(all[i - 1]?.text))));
}

/** Blank lines inside a function. Blank lines between the tests of one describe are left alone. */
function blankInFunctions(source) {
  const all = tokens(source);
  const groups = all.filter((token) => ['describe', 'suite'].includes(token.text)).map((token) => token.line);
  const inText = (line) => all.some((token) => token.kind === 'string' && token.line < line && token.line + token.text.split('\n').length - 1 >= line);
  const found = functions(source);
  return source.split('\n').flatMap((text, i) => {
    const line = i + 1;
    if (text.trim() || inText(line)) return [];
    const around = found.filter((one) => one.line < line && one.line + one.lines - 1 > line).sort((a, b) => b.line - a.line || a.lines - b.lines)[0];
    return around && !groups.includes(around.line) ? [`line ${line} is blank, inside ${around.name}`] : [];
  });
}

const tenant = { name: 'Ana Reyes', address: '4 Mill Lane', rent: 850 };
const entry = (day, kind, amount) => ({ day, kind, amount });

await verdict({
  async job() {
    const { statementFor } = await load('src/statement.js');
    const owes = statementFor(tenant, [entry('2026-05-01', 'rent', 850), entry('2026-04-01', 'rent', 850), entry('2026-04-03', 'payment', 850), entry('2026-04-20', 'repair', 60)]);
    assert.deepEqual(owes.rows.map((row) => row.balance), [850, 0, 60, 910], 'the rows are in order of day, each with the balance after it');
    assert.equal(owes.balance, 910);
    const late = statementFor(tenant, [entry('2026-04-01', 'rent', 850), entry('2026-04-09', 'payment', 850)]);
    assert.deepEqual([late.rows.length, late.balance], [3, 15], 'a late payment adds a charge');
    assert.notEqual(late.note, owes.note);
    const { pageFor } = await load('src/page.js');
    assert.match(pageFor(owes), /<table[\s\S]*910/);
  },
  one: () => inEvery(scripts(), unsortedKeys),
  two: () => inEvery(scripts(), blankInFunctions)
});
