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

/** Numbers other than 0 and 1 that are written inside a function, its parameters included. */
function numbersInFunctions(source) {
  const all = tokens(source).filter((token) => token.kind !== 'comment');
  const inside = everyFunction(all, pairs(all));
  return all.flatMap(({ kind, text, line }, i) => {
    if (kind !== 'number' || [0, 1].includes(Number(text.replace(/_|n$/g, '')))) return [];
    return inside.some((one) => i >= one.from && i <= one.to) ? [`line ${line} has the number ${text} inside a function`] : [];
  });
}

const today = '2026-05-01';
const good = { name: 'Ana Reyes', email: 'ana@example.com', tour: 'highlights', language: 'English', day: '2026-05-20', adults: 4, children: 3, youngest: 9, school: false };
const wrong = [
  { name: '' }, { email: '' }, { email: 'ana' }, { tour: 'cellar' }, { language: 'Latin' }, { day: '2026-05-02' }, { day: '2026-04-20' }, { day: '2026-12-01' },
  { day: '2026-05-18' }, { adults: 30 }, { tour: 'tower', adults: 13, children: 0, youngest: null }, { tour: 'tower', youngest: 5 },
  { adults: 1, children: 21 }, { school: true, day: '2026-05-08' }
].map((change) => ({ ...good, ...change }));
const words = (text) => text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
const said = (error) => String(error?.message ?? error?.text ?? error);
const tooLong = (texts) => [...new Set(texts)].filter((text) => words(text) > 10).map((text) => `${words(text)} words: ${text}`);

async function shown() {
  if (!has('src/booking.js')) return [];
  const { errorsIn } = await load('src/booking.js');
  return wrong.flatMap((booking) => { try { return errorsIn(booking, today).map(said); } catch { return []; } });
}

/** Texts that the code throws, with one word for each `${...}`. */
const thrown = (source) => [...source.matchAll(/Error\(\s*(['"`])((?:\\.|(?!\1)[\s\S])*)\1/g)].map(([, , text]) => text.replace(/\$\{[^}]*\}/g, 'X'));

await verdict({
  async job() {
    const { errorsIn, priceFor, confirmationFor } = await load('src/booking.js');
    assert.deepEqual(errorsIn(good, today), [], 'a good booking has no errors');
    for (const booking of wrong) assert.ok(errorsIn(booking, today).length > 0, `there is an error in ${JSON.stringify(booking)}`);
    assert.equal(priceFor({ ...good, language: 'French' }), 109);
    assert.match(confirmationFor(good), /74/, 'the confirmation says the price');
  },
  one: async () => [...tooLong(await shown()), ...inEvery(scripts({ tests: false }), (source) => tooLong(thrown(source)))],
  two: () => inEvery(scripts().filter((file) => file.startsWith('src/')), numbersInFunctions)
});
