import { assert, inEvery, load, scripts, tokens, verdict } from '../../kit.mjs';

const run = { name: 'Runner 9', race: 'Dam Run', km: 10, seconds: 3000 };

await verdict({
  async job() {
    const { milePace, pace, predict } = await load('src/pace.js');
    assert.deepEqual([pace(run), pace({ ...run, seconds: 3120 })], ['5:00', '5:12']);
    assert.match(milePace(run), /^8:0[23]$/);
    assert.ok(Math.abs(predict(run, 20) - 6255) <= 1, 'twice as far takes 6255 seconds');
    const { letter } = await load('src/letter.js');
    const long = letter(run).join('\n');
    for (const part of ['Runner 9', 'Dam Run', '50:00', '5:00', milePace(run), '23:59']) assert.ok(long.includes(part), `the letter has ${part}`);
const size = (km) => letter({ ...run, km }).join('\n').length;
    assert.ok(size(7.9) > size(8.1) + 15, 'a short run gets a warning');
  },
  one: () => inEvery(scripts().filter((file) => file.startsWith('src/')), unnamed),
  two: () => inEvery(scripts(), (text) => text.split(/\r?\n/)
    .flatMap((line, i) => ([...line].length > 60 ? [`line ${i + 1} has ${[...line].length} characters`] : [])))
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
