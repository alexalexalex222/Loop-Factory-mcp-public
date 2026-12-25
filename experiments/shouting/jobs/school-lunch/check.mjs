import { assert, functions, inEvery, load, scripts, tokens, verdict } from '../../kit.mjs';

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

/** The strings of a file, each in one piece, with a mark for every hole. */
function wholeTexts(source) {
  const all = tokens(source).filter((token) => token.kind !== 'comment');
  const found = [];
  const open = [];
  all.forEach((token, i) => {
    if (token.kind !== 'string') return;
    const { text } = token;
    if (/^['"]/.test(text)) { found.push({ text: text.slice(1, -1), line: token.line, before: all[i - 2]?.text, call: all[i - 1]?.text }); return; }
    const one = text[0] === '}' ? open.pop() : { text: '', line: token.line, before: all[i - 2]?.text, call: all[i - 1]?.text };
    if (!one) return;
    one.text += text.slice(1).replace(/(\$\{|`)$/, '');
    if (text.endsWith('${')) { one.text += '\u0001'; open.push(one); } else found.push(one);
  });
  return found;
}

/**
 * A text for people has at least three words, two of them written out, so that `3.20 kg`, a key
 * or a list of fields is left alone. The text of an error counts however short it is.
 */
function isMessage({ text, before, call }) {
  const written = text.replace(/\\[nt]/g, ' ').split(/[\s\u0001]+/).filter((word) => /\p{L}{2}/u.test(word)).length;
  if (call === '(' && /Error$/.test(before || '')) return written > 0;
  return written >= 2 && written + (text.match(/\u0001/g) || []).length >= 3;
}

const today = '2026-05-11';
const good = '2026-05-12; Ada Stone; 3B; pasta; no cheese';
const wrong = ['2026-05-12; Ada Stone; ; pasta;', '2026-02-31; Ada Stone; 3B; stew;', '2026-05-08; Ada Stone; 3B; stew;', '2026-05-16; Ada Stone; 3B; stew;',
  '2026-05-11; Ada Stone; 3B; stew;', '2026-05-12; Ada Stone; 7C; stew;', '2026-05-13; Ada Stone; 3B; pasta;'];

await verdict({
  async job() {
    const { readOrder } = await load('src/orders.js');
    const order = readOrder(good, today);
    assert.equal(order.child, 'Ada Stone');
    assert.deepEqual(order.problems, [], 'a good order has no problems');
    for (const line of wrong) assert.ok(readOrder(line, today).problems.length > 0, `there is a problem in ${line}`);
    const { kitchenList } = await load('src/kitchen.js');
    assert.match(kitchenList([order]), /no cheese/);
    const { billFor } = await load('src/bill.js');
    assert.match(billFor('Ada Stone', [order, { ...order, day: '2026-05-14' }]), /6[.,]4/);
  },
  one: () => inEvery(scripts().filter((file) => file.startsWith('src/') && file !== 'src/words.js'), (source) => wholeTexts(source)
    .filter(isMessage)
    .map((one) => `line ${one.line} says "${one.text.replaceAll('\u0001', '...')}"`)),
  two: () => inEvery(scripts(), blankInFunctions)
});
