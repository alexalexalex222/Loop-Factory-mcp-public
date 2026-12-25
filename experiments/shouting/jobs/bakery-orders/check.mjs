import { assert, inEvery, load, scripts, tokens, verdict } from '../../kit.mjs';

const good = { cake: 'lemon', size: 'small', count: 1, writing: '', day: 'Saturday', daysAhead: 6, school: false };
const orders = [
  good, { ...good, cake: 'banana' }, { ...good, size: 'huge' }, { ...good, count: 7 }, { ...good, day: 'Monday' },
  { ...good, cake: 'walnut', school: true }, { ...good, daysAhead: 1 }
];
const src = scripts().filter((file) => file.startsWith('src/'));
const words = (text) => text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
const long = (texts) => texts.filter((one) => words(one) > 8).map((one) => `${words(one)} words in "${one}"`);

await verdict({
  async job() {
    const { answer, priceOf } = await load('src/orders.js');
    assert.ok(Math.abs(priceOf(good) - 14) < 0.001, 'a small lemon cake costs 14');
    assert.ok(Math.abs(priceOf({ ...good, cake: 'chocolate', size: 'medium', count: 4 }) - 102.6) < 0.011, 'four medium chocolate cakes cost 102.60');
    const answers = orders.map((order) => String(answer(order)));
    assert.match(answers[0], /14.*Saturday|Saturday.*14/s, 'yes comes with the price and the day');
    assert.equal(new Set(answers).size, orders.length, 'every problem has its own answer');
  },
  one: () => inEvery(src, unnamed),
  async two() {
    const { answer } = await load('src/orders.js').catch(() => ({}));
    const said = answer ? orders.map((order) => String(answer(order))) : [];
    return [...inEvery(src, (text) => long(whole(text))), ...long(said).map((one) => `the answer: ${one}`)];
  }
});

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

/**
 * Numbers other than 0 and 1 that are not part of a named value at the top of the file.
 * The top ends where the first function of the file starts. A number inside a function never counts as named.
 */
function unnamed(source) {
  const all = tokens(source).filter((token) => token.kind !== 'comment');
  const pair = new Map();
  const open = [];
  all.forEach((token, i) => {
    if (token.kind !== 'mark') return;
    if ('([{'.includes(token.text)) open.push(i);
    if (')]}'.includes(token.text)) { const from = open.pop(); pair.set(from, i); pair.set(i, from); }
  });
  const starts = (i) => { // does a function start here?
    const at = all[i]?.text === 'async' ? i + 1 : i;
    return all[at]?.text === 'function' || all[at + 1]?.text === '=>' || (all[at]?.text === '(' && all[pair.get(at) + 1]?.text === '=>');
  };
  const inside = new Set(); // every token that is inside a function
  all.forEach((token, i) => {
    let end = -1;
    if (token.text === '=>' && token.kind === 'mark') {
      end = all[i + 1]?.text === '{' ? pair.get(i + 1) : i + 1;
      if (all[i + 1]?.text !== '{') while (end < all.length && !(/^[,;)\]}]$/.test(all[end].text) && all[end].kind === 'mark') && !(end > i + 1 && /^(?:const|let|var|export|function|class|import)$/.test(all[end].text))) end = (pair.get(end) > end ? pair.get(end) : end) + 1;
    } else if (token.text === '{' && all[i - 1]?.text === ')') end = pair.get(i);
    for (let at = i; at < end; at += 1) inside.add(at);
  });
  let depth = 0;
  let named = false; // are we in a const at the top level?
  let top = true;
  const found = [];
  all.forEach((token, i) => {
    if (depth === 0 && token.kind === 'word') {
      if (/^(?:const|let|var)$/.test(token.text)) { named = true; if (all[i + 2]?.text === '=' && starts(i + 3)) top = false; }
      if (/^(?:function|class)$/.test(token.text)) { named = false; top = false; }
    }
    if (depth === 0 && token.text === ';') named = false;
    if (token.kind === 'mark') depth += '([{'.includes(token.text) ? 1 : ')]}'.includes(token.text) ? -1 : 0;
    if (token.kind !== 'number' || [0, 1].includes(Number(token.text.replace(/_|n$/g, '')))) return;
    if (!top || !named || inside.has(i)) found.push(`line ${token.line} has the number ${token.text}`);
  });
  return found;
}
