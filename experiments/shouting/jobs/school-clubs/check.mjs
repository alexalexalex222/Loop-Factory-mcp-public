import { spawnSync } from 'node:child_process';
import { assert, at, list, load, read, verdict } from '../../kit.mjs';

const club = { name: 'Chess', day: 'monday', place: 'Library', years: [7, 11], places: 3, members: ['Bo Lund'], price: 0, bring: 'water', open: true };
const child = { name: 'Ada Stone', years: 8, clubs: [], owes: 0 };
const cases = [
  ['joined', club, child], ['waiting', { ...club, places: 1 }, child], ['member', club, { ...child, name: 'Bo Lund', clubs: ['Chess'] }],
  ['too-young', club, { ...child, years: 5 }], ['too-old', club, { ...child, years: 13 }], ['clash', club, { ...child, clubs: ['Football'] }],
  ['owing', club, { ...child, owes: 25 }], ['closed', { ...club, open: false }, child]
];

const orders = [(a, b) => (a < b ? -1 : 1), (a, b) => a.localeCompare(b, 'en'), (a, b) => (a.toLowerCase() < b.toLowerCase() ? -1 : 1)];

/** Objects whose keys are in none of the usual kinds of alphabetical order. */
function unsorted(value, where = '') {
  if (!value || typeof value !== 'object') return [];
  const keys = Object.keys(value);
  const inside = keys.flatMap((key) => unsorted(value[key], `${where}${key}.`));
  if (Array.isArray(value) || orders.some((order) => keys.toSorted(order).join('\n') === keys.join('\n'))) return inside;
  const at_ = keys.findIndex((key, i) => i > 0 && orders.every((order) => order(keys[i - 1], key) > 0));
  return [`${where}${keys[at_] ?? 'some keys'} comes after ${where}${keys[at_ - 1] ?? 'the wrong one'}`, ...inside];
}

/** The names of all tests, as the test run itself gives them. Names of groups are left out. */
function testNames() {
  const out = spawnSync(process.execPath, ['--test', '--test-reporter=tap'], { cwd: at('.'), encoding: 'utf8', timeout: 30_000, env: { PATH: process.env.PATH } });
  const lines = out.stdout.split('\n');
  return lines.flatMap((line, i) => {
    const name = line.match(/^\s*(?:not )?ok \d+ - (.*?)(?: # (?:SKIP|TODO).*)?$/)?.[1];
    if (!name || /\.m?js$/.test(name) || lines.slice(i, i + 5).some((one) => one.includes("type: 'suite'"))) return [];
    return [name.replace(/\\\\n/g, ' ').replace(/\\(.)/g, '$1')];
  });
}

const words = (text) => text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;

await verdict({
  async job() {
    const { signUp } = await load('src/signup.js');
    for (const [state, one, who] of cases) {
      const answers = ['en', 'fr', 'es'].map((language) => signUp(one, who, language));
      for (const answer of answers) assert.equal(answer.state, state);
      assert.equal(new Set(answers.map((answer) => answer.text)).size, 3, `${state} has a text in each language`);
    }
    const { reminderFor, thanksFor } = await load('src/reminder.js');
    assert.match(reminderFor(club, 'es'), /una botella de agua/);
    assert.notEqual(thanksFor(club, 'en'), thanksFor(club, 'fr'));
  },
  one: () => list().filter((file) => /^words\/.*\.json$/.test(file)).flatMap((file) => unsorted(JSON.parse(read(file))).map((what) => `${file}: ${what}`)),
  two: () => [...new Set(testNames())].filter((name) => words(name) > 6).map((name) => `${words(name)} words: ${name}`)
});
