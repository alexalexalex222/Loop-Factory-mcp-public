import { assert, inEvery, load, scripts, tokens, verdict } from '../../kit.mjs';

await verdict({
  async job() {
    const { score } = await load('src/score.js');
    const points = [[[1, 1, 3, 4, 6], 'ones'], [[2, 2, 2, 5, 6], 'three alike'], [[3, 3, 3, 6, 6], 'full house'], [[1, 2, 3, 4, 4], 'small run'],
      [[2, 3, 4, 5, 6], 'long run'], [[5, 5, 5, 5, 5], 'five alike'], [[1, 2, 3, 4, 6], 'long run']].map(([dice, box]) => score(dice, box));
    assert.deepEqual(points, [2, 17, 25, 30, 40, 50, 0]);
    const { openBoxes, total } = await load('src/card.js');
    assert.deepEqual([total({ ones: 3, twos: 6, threes: 9, fours: 12, fives: 15, sixes: 18 }), total({ ones: 3, anything: 20 }), openBoxes({ ones: 3 })[0]], [98, 23, 'twos']);
    const { advice, best } = await load('src/advice.js');
    assert.equal(best([6, 6, 6, 6, 6], { 'five alike': 50 }), 'sixes');
    assert.match(advice([2, 3, 4, 5, 6], {}), /long run[\s\S]*40|40[\s\S]*long run/);
  },
  one: () => inEvery(scripts().filter((file) => file.startsWith('src/')), unnamed),
  two: () => inEvery(scripts(), outOfOrder)
});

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

/** Functions with a name of their own: declared with the word function, or given to a const. */
function named(source) {
  const { all, pair } = withPairs(source);
  const found = [];
  let depth = 0;
  all.forEach((token, i) => {
    if (token.kind === 'mark') depth += '([{'.includes(token.text) ? 1 : ')]}'.includes(token.text) ? -1 : 0;
    if (token.kind !== 'word') return;
    if (token.text === 'function' && !['=', '(', ',', ':'].includes(all[i - 1]?.text)) {
      const name = all[i + 1]?.text === '*' ? all[i + 2] : all[i + 1];
      if (name?.kind === 'word') found.push({ name: name.text, line: token.line, depth });
    }
    if (!['const', 'let', 'var'].includes(token.text) || all[i + 2]?.text !== '=') return;
    const at = all[i + 3]?.text === 'async' ? i + 4 : i + 3;
    if (all[at]?.text === 'function' || all[at + 1]?.text === '=>' || (all[at]?.text === '(' && all[pair.get(at) + 1]?.text === '=>')) found.push({ name: all[i + 1].text, line: token.line, depth });
  });
  return found;
}

/** Functions at the top level of a file that come after one they should come before. */
function outOfOrder(source) {
  const list = named(source).filter((one) => one.depth === 0).map((one) => one.name);
  const wrong = (compare) => list.slice(1).flatMap((name, i) => (compare(list[i], name) > 0 ? [`${name} comes after ${list[i]}`] : []));
  const [people, machine] = [wrong((a, b) => a.localeCompare(b, 'en')), wrong((a, b) => (a < b ? -1 : a > b ? 1 : 0))];
  return people.length && machine.length ? people : [];
}
