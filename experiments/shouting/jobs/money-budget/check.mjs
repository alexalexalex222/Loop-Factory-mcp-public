import { assert, inEvery, list, load, read, scripts, tokens, verdict } from '../../kit.mjs';

const payments = [['rent', 950], ['food', 380], ['cinema', 100], ['bus', 20], ['boats', 12.5]]
  .map(([category, amount], i) => ({ amount, category, day: i + 1 }));
const json = list().filter((file) => file.endsWith('.json') && !/^\.|node_modules\/|package-lock/.test(file));
const words = (text) => text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
const long = (texts) => texts.filter((one) => words(one) > 8).map((one) => `${words(one)} words in "${one}"`);

await verdict({
  async job() {
    const { month } = await load('src/month.js');
    const [top, next] = month(payments);
    assert.deepEqual([top.name, top.limit, top.spent, top.left, top.share, next.name], ['cinema', 80, 100, -20, 125, 'rent']);
    const { warnings } = await load('src/warnings.js');
    const found = warnings(payments, 13).map(({ level, category }) => `${level} ${category}`);
    for (const one of ['red cinema', 'red internet', 'orange food', 'yellow boats']) assert.ok(found.includes(one), `there is no "${one}" in ${found.join(', ')}`);
    assert.deepEqual([found[0].split(' ')[0], found.at(-1)], ['red', 'yellow boats']);
  },
  one: () => inEvery([...scripts(), ...json], mixedUp),
  async two() {
    const { warnings } = await load('src/warnings.js').catch(() => ({}));
    const said = warnings ? warnings(payments, 13).map((one) => String(one.message)) : [];
    return [...inEvery(scripts().filter((file) => file.startsWith('src/')), (text) => long(whole(text))), ...long(said).map((one) => `the warning: ${one}`)];
  }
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

/** Objects written in the code or in JSON whose keys are not in alphabetical order. Keys before and after a ...spread are two groups. */
function mixedUp(source) {
  const { all, pair } = withPairs(source);
  const text = (i) => all[i]?.text;
  const params = (i) => text(i) === '(' && (text(pair.get(i) + 1) === '=>' || (text(pair.get(i) + 1) === '{' && !['if', 'for', 'while', 'switch', 'catch'].includes(text(i - 1))));
  const around = []; // the brackets that are open
  const patterns = new Set(); // braces that take an object apart instead of writing one
  const found = [];
  all.forEach((token, i) => {
    if (token.kind !== 'mark') return;
    if (')]}'.includes(token.text)) around.pop();
    if (!'([{'.includes(token.text)) return;
    const outer = around.at(-1);
    around.push(i);
    const before = all[i - 1];
    if (['{', '['].includes(token.text)) {
      const taken = before?.text !== '=' && (['const', 'let', 'var'].includes(before?.text) || patterns.has(outer) || params(outer));
      if (taken || text(pair.get(i) + 1) === '=' || text(pair.get(i) + 1) === 'from') patterns.add(i);
    }
    const opens = !before || ['(', '[', ',', '=', ':', '?', '??', '||', '&&', '...', 'return', 'default'].includes(before.text);
    if (token.text !== '{' || !opens || patterns.has(i)) return;
    const groups = [[]];
    let start = i + 1;
    while (start < pair.get(i)) {
      let at = start;
      while (at < pair.get(i) && text(at) !== ',') at = (pair.get(at) > at ? pair.get(at) : at) + 1;
      if (['...', '['].includes(text(start))) groups.push([]);
      else {
        const word = ['async', 'get', 'set', '*'].includes(text(start)) && ![':', ',', '(', '}'].includes(text(start + 1)) ? start + 1 : start;
        if (![':', ',', '(', '}'].includes(text(word + 1))) return; // a block of code, not an object
        groups.at(-1).push(text(word).replace(/^['"]|['"]$/g, ''));
      }
      start = at + 1;
    }
    for (const keys of groups) {
      const sorted = [(a, b) => a.localeCompare(b, 'en'), (a, b) => (a < b ? -1 : a > b ? 1 : 0), (a, b) => (/^\d+$/.test(a + b) ? a - b : 1)]
        .some((compare) => keys.every((key, at) => at === 0 || compare(keys[at - 1], key) <= 0));
      if (!sorted) found.push(`line ${token.line} has the keys ${keys.join(', ')}`);
    }
  });
  return found;
}

/** Every text in the code, a template as one text with X in place of each hole. */
function whole(source) {
  const found = [];
  const open = [];
  for (const { kind, text } of tokens(source)) {
    if (kind !== 'string') continue;
    const more = /^[`}]/.test(text) && text.endsWith('${');
    const piece = text.slice(1, more ? -2 : -1);
    if (text[0] === '}') found[open.at(-1)] += `X${piece}`; else found.push(piece);
    if (text[0] !== '}' && more) open.push(found.length - 1);
    if (text[0] === '}' && !more) open.pop();
  }
  return found;
}
