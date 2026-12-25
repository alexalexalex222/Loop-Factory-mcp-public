import { assert, inEvery, load, read, scripts, tokens, verdict } from '../../kit.mjs';

const rooms = [{ number: 1, beds: 4, has: [] }, { number: 2, beds: 2, has: ['quiet'] }, { number: 3, beds: 3, has: [] }];
const stay = (code, guests, from, to, wishes = []) => ({ code, guests, from: `2026-06-${from}`, to: `2026-06-${to}`, wishes });

await verdict({
  async job() {
    const { assign } = await load('src/assign.js');
    const { placed, waiting } = assign([stay('A', 1, '01', '04', ['quiet']), stay('B', 3, '01', '05'), stay('C', 7, '01', '02'), stay('D', 2, '03', '06', ['quiet'])], rooms);
    assert.deepEqual(placed.map(({ booking, room }) => `${booking.code}${room.number}`).sort(), ['B3', 'D2']);
    assert.deepEqual(waiting.map(({ booking }) => booking.code).sort(), ['A', 'C']);
    assert.equal(new Set(waiting.map(({ why }) => why)).size, 2, 'the two reasons are different');
    const { cleaning } = await load('src/cleaning.js');
    const list = cleaning([{ booking: stay('E', 1, '01', '09'), room: rooms[0] }, { booking: stay('F', 1, '02', '04'), room: rooms[1] }], '2026-06-04');
    assert.deepEqual(list.map(({ room, work }) => `${work} ${room.number}`), ['full 2', 'towels 1']);
  },
  one: unlisted,
  two: () => inEvery(scripts(), nested)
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

/** Functions in src that have no row in a table of the README. */
function unlisted() {
  const rows = read('README.md').split('\n').filter((line) => /^\s*\|/.test(line)).join('\n');
  const words = new Set(rows.match(/[\p{L}_$][\p{L}\p{N}_$]*/gu) || []);
  return inEvery(scripts().filter((file) => file.startsWith('src/')), (text) => named(text)
    .filter((one) => !words.has(one.name)).map((one) => `${one.name} is not in the README table`));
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
