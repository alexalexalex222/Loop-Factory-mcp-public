import { spawnSync } from 'node:child_process';
import { assert, at, inEvery, load, read, scripts, tokens, verdict } from '../../kit.mjs';

const ticket = (code, fault, since, more = {}) => ({ code, fault, since, urgent: false, inStock: true, state: 'waiting', ...more });
const list = [
  ticket('A', 'smoke', '2026-03-01', { urgent: true }), ticket('B', 'water', '2026-03-03'), ticket('C', 'water', '2026-03-02'),
  ticket('D', 'screen', '2026-03-01', { inStock: false }), ticket('E', 'screen', '2026-03-05', { urgent: true }), ticket('F', 'screen', '2026-03-01', { state: 'ready' })
];
const tests = scripts().filter((file) => !file.startsWith('src/'));

await verdict({
  async job() {
    const { queue } = await load('src/queue.js');
    assert.equal(queue(list).map(({ code }) => code).join(''), 'ECBDA');
    const { readyOn } = await load('src/ready.js');
    const day = (date) => new Date(date).toISOString().slice(0, 10);
    assert.deepEqual([day(readyOn(list[4], list, '2026-03-06')), day(readyOn(list[1], list, '2026-03-06'))], ['2026-03-06', '2026-03-09']);
    const { answer } = await load('src/answer.js');
    const texts = ['waiting', 'working', 'ready', 'collected'].map((state) => String(answer({ ...list[4], state }, list, '2026-03-06')));
    assert.equal(new Set([...texts, String(answer(list[0], list, '2026-03-06'))]).size, 5, 'every state has its own text');
    assert.ok(tests.some((file) => /\bqueue\b/.test(read(file))), 'there are tests for the queue');
  },
  one: longNames,
  two: unlisted
});

function wordsIn(name) {
  return name.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
}

/** The names the tests have when they run, so that a name made in a loop counts too. Groups are not tests. */
function namesInRun() {
  const { stdout } = spawnSync(process.execPath, ['--test', '--test-reporter=tap'], { cwd: at('.'), encoding: 'utf8', timeout: 30_000, env: { PATH: process.env.PATH } });
  return [...(stdout || '').matchAll(/^ *(?:not )?ok \d+ - (.*)\n +---\n(?: +.*\n)*? +type: 'test'/gm)].map((one) => one[1].replace(/\\(.)/g, '$1').replace(/ # (?:SKIP|TODO).*$/, ''));
}

/** The names of the tests as they are in the code, for tests that do not run. A hole in a template counts as one word. */
function namesInCode(source) {
  const all = tokens(source).filter((token) => token.kind !== 'comment');
  return all.flatMap((token, i) => {
    if (token.kind !== 'word' || !['test', 'it'].includes(token.text) || all[i - 1]?.text === '.') return [];
    const from = all[i + 1]?.text === '.' ? i + 3 : i + 1;
    if (all[from]?.text !== '(' || all[from + 1]?.kind !== 'string') return [];
    let name = '';
    let holes = 0;
    for (let next = from + 1; next < all.length; next += 1) {
      const { kind, text } = all[next];
      if (kind !== 'string') continue;
      const more = /^[`}]/.test(text) && text.endsWith('${');
      if (text[0] === '}') holes -= 1;
      if (holes === 0) name += text.slice(1, more ? -2 : -1) + (more ? 'X' : '');
      if (more) holes += 1;
      if (holes === 0) break;
    }
    return [name];
  });
}

function longNames() {
  const run = namesInRun(); // a file that cannot start is in there under its own path
  const stuck = tests.filter((file) => !run.length || run.includes(file));
  const found = [...run, ...stuck.flatMap((file) => namesInCode(read(file)))];
  return [...new Set(found)].filter((name) => wordsIn(name) > 6).map((name) => `${wordsIn(name)} words in the test name "${name}"`);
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

/** Functions in src that have no row in a table of the README. */
function unlisted() {
  const rows = read('README.md').split('\n').filter((line) => /^\s*\|/.test(line)).join('\n');
  const words = new Set(rows.match(/[\p{L}_$][\p{L}\p{N}_$]*/gu) || []);
  return inEvery(scripts().filter((file) => file.startsWith('src/')), (text) => named(text)
    .filter((one) => !words.has(one.name)).map((one) => `${one.name} is not in the README table`));
}
