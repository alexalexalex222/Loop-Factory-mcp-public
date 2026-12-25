import { assert, has, inEvery, load, scripts, tokens, verdict } from '../../kit.mjs';

const kinds = ['gas', 'leak', 'lock', 'heating', 'mould', 'pests', 'oven', 'key'];
const request = (kind, more) => ({ tenant: 'Ana Reyes', address: '4 Mill Lane', kind, month: 6, years: 0, home: [], open: true, ...more });
const all = kinds.flatMap((kind) => [request(kind), request(kind, { month: 1 }), request(kind, { years: 3 }), request(kind, { home: ['baby'] })]);

/** Lines that begin further in than four spaces. A tab counts as two, and the inside of a long text is left alone. */
function tooDeep(source) {
  const inText = new Set(tokens(source).filter((token) => token.kind === 'string')
    .flatMap((token) => token.text.split('\n').slice(1).map((_, i) => token.line + i + 1)));
  return source.split('\n').flatMap((line, i) => {
    const spaces = line.match(/^\s*/)[0].replaceAll('\t', '  ').length;
    return line.trim() && spaces > 4 && !inText.has(i + 1) ? [`line ${i + 1} is ${spaces} spaces in`] : [];
  });
}

await verdict({
  async job() {
    const { replyTo } = await load('src/replies.js');
    const replies = kinds.map((kind) => replyTo(request(kind)));
    for (const reply of replies) assert.ok(typeof reply === 'string' && reply.length > 30, `a reply says ${reply}`);
    assert.equal(new Set(replies).size, kinds.length, 'every kind has its own reply');
    assert.notEqual(replyTo(request('heating')), replyTo(request('heating', { month: 1 })), 'heating is faster in winter');
    const { planFor } = await load('src/day-plan.js');
    const plan = planFor([request('oven', { open: false }), request('mould'), request('heating'), request('gas'), request('leak')]);
    assert.deepEqual(plan.map((one) => [one.trade, one.jobs.length]), [['gas engineer', 1], ['plumber', 2], ['builder', 1]]);
  },
  one: () => inEvery(scripts(), tooDeep),
  async two() {
    if (!has('src/replies.js')) return [];
    const { replyTo } = await load('src/replies.js');
    const replies = all.map((one) => { try { return String(replyTo(one)).trim(); } catch { return ''; } });
    return [...new Set(replies)].filter((reply) => reply.endsWith('.')).map((reply) => `ends with a full stop: ${reply}`);
  }
});
