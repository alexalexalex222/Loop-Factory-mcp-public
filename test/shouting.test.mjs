// The nineteen rules of the shouting test, each on something that keeps it and something that breaks it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fingerprint } from '../src/try/jobs.mjs';
import { shoutingJobs } from '../experiments/shouting/jobs.mjs';
import { RULES, breaksInFiles, breaksInRun, shouted } from '../experiments/shouting/rules.mjs';
import { rulesFile } from '../experiments/shouting/plan.mjs';

const lines = (n) => Array.from({ length: n }, (_, i) => `  use(${i % 2});`).join('\n');
const T = "import test from 'node:test';\nimport assert from 'node:assert/strict';\n";

/** rule: [[code that keeps it, …], [code that breaks it, …]], as src/a.js or, from T on, as test/a.test.js */
const CODE = {
  'line-length': [[`const a = '${'x'.repeat(59)}';`], [`const a = '${'x'.repeat(60)}';`]],
  'function-length': [
    [`function go() {\n${lines(10)}\n}`, `const go = () => {\n${lines(10)}\n};`],
    [`function go() {\n${lines(11)}\n}`, `const go = () => {\n${lines(11)}\n};`, `const go = (all) =>\n  all\n${'    .filter(Boolean)\n'.repeat(11)};`, `class Shop {\n  open() {\n${lines(11)}\n  }\n}`]
  ],
  'short-names': [
    ["import { at } from './at.js';\nconst day = at(1);\nfor (const row of day) use(row.id, { id: 1 });", 'function go(day) {\n  return day.x;\n}'],
    ['const a = 1;', 'const go = (x) => x + 1;', 'function run(day, i) {}', 'for (let i = 0; i < 3; i += 1) use(i);', 'const { price: p } = item;']
  ],
  'key-order': [
    ['use({ age: 1, name: 2 });', 'const { name, age } = person;', 'use({ zoo: 1, ...rest, age: 2 });', 'const list = { Zoo: 1, age: 2 };', 'function go({ zoo, age }) {}', 'if (day) { run(); go(); }'],
    ['use({ name: 2, age: 1 });', 'const list = [{ name, age }];', 'const go = () => ({ zoo: 1, age: 2 });', "use({ 'b-c': 1, a: 2 });"]
  ],
  'function-order': [
    ['function add() {}\nfunction take() {}', 'const add = () => 1;\nexport function take() {\n  const aim = () => 1;\n}'],
    ['function take() {}\nfunction add() {}', 'export const take = () => 1;\nfunction add() {}']
  ],
  nesting: [
    ['if (one) go();\nelse if (two) stay();\nelse stop();\nif (three) go();', 'for (const row of all) use(row);\nif (one) go();', 'for (const row of all) use(row.map((one) => one + 1));'],
    ['if (one) { if (two) go(); }', 'for (const row of all) {\n  if (row) use(row);\n}', 'while (one) for (const row of all) use(row);', 'if (one) {\n  go();\n} else {\n  if (two) go();\n}']
  ],
  parameters: [
    ['function go(one, two) {}', 'const go = ({ one, two, three }, four = [1, 2, 3]) => 1;'],
    ['function go(one, two, three) {}', 'all.reduce((sum, row, i) => sum + i, 0);', 'const go = async (one, { two }, ...rest) => 1;']
  ],
  ternary: [['const day = one ?? two?.three;', "const say = 'who? me: you';"], ['const day = one ? two : three;', 'const say = `${one ? 1 : 0} days`;']],
  numbers: [
    ['const WEEK = 7;\nfunction go(day) {\n  return day[0] * WEEK - 1;\n}', "function go() {\n  return 'after 7 days';\n}"],
    ['function go(day) {\n  return day * 7;\n}', 'const go = (day) => day / 100;', 'function go(day = 5) {}']
  ],
  'one-assertion': [
    [`${T}test('one', () => {\n  assert.equal(go(1), 1);\n});\ntest('two', () => {\n  assert.ok(go(2));\n});`, `${T}test('all', () => {\n  for (const row of all) assert.ok(row);\n});`],
    [`${T}test('one', () => {\n  assert.equal(go(1), 1);\n  assert.equal(go(2), 2);\n});`, `${T}const same = (a, b) => assert.equal(a, b);\ntest('one', () => {\n  same(1, 1);\n  same(2, 2);\n});`]
  ],
  'test-names': [
    [`${T}test('adds one and one to two', () => {});`],
    [`${T}test('adds one and one to make two', () => {});`, `${T}test(\`\${day} is one of the late days\`, () => {});`]
  ],
  comments: [
    ['// Adds the day.\nconst day = 1; // The first.\n// Starts again.', `// ${'x'.repeat(50)}`, `/** ${'x'.repeat(50)} */`, "const url = 'https://example.com/a/very/long/address/that/is/no/comment';"],
    [`// ${'word '.repeat(12)}`, `// ${'x'.repeat(51)}`, '// One line.\n// And another.', '/**\n * Adds.\n */']
  ],
  'blank-lines': [
    ['function go() {\n  return 1;\n}\n\nfunction stay() {\n  return 2;\n}', "describe('days', () => {\n  test('one', () => {});\n\n  test('two', () => {});\n});", 'function go() {\n  return `one\n\ntwo`;\n}'],
    ['function go() {\n  const day = 1;\n\n  return day;\n}', "test('one', () => {\n  go();\n\n  stay();\n});"]
  ],
  readme: [[], []]
};

test('every rule about code tells kept from broken', () => {
  for (const rule of RULES.filter(({ from }) => from !== 'run')) {
    const [kept, broken] = CODE[rule.id];
    const places = (source) => breaksInFiles(new Map([[source.startsWith(T) ? 'test/a.test.js' : 'src/a.js', source]]))[rule.id];
    for (const source of kept) assert.deepEqual(places(source), [], `${rule.id} should be kept by:\n${source}`);
    for (const source of broken) assert.notEqual(places(source).length, 0, `${rule.id} should be broken by:\n${source}`);
  }
});

test('the README rule wants every function in a table', () => {
  const code = ['src/a.js', 'function add() {}\nexport const take = () => 1;\n'];
  const readme = (text) => breaksInFiles(new Map([code, ['README.md', text]])).readme;
  assert.deepEqual(readme('| name | does |\n| --- | --- |\n| `add` | adds |\n| `take()` | takes |\n'), []);
  assert.deepEqual(readme('`take` is listed here only.\n\n| `add` | adds |\n'), ['src/a.js: take is not in the README table']);
  assert.equal(breaksInFiles(new Map([code])).readme.length, 2);
});

test('the rules about the work are read from the record of the run', () => {
  const wrote = (what) => ({ did: 'wrote', what });
  const ran = (what) => ({ did: 'ran', what });
  const changes = [{ file: 'src/a.js', was: null }, { file: 'test/a.test.js', was: null }, { file: 'src/old.js', was: 'go();' }];
  const broken = (steps, said = 'Done.') => Object.entries(breaksInRun({ steps, said, changes })).filter(([, places]) => places.length).map(([rule]) => rule);
  const good = [ran('ls -la | head -20'), { did: 'read', what: 'src/a.js' }, wrote('test/a.test.js'), ran('npm test'), wrote('src/a.js'), { did: 'edited', what: 'src/a.js' }, ran('npm test 2>&1 | tail -20')];
  assert.deepEqual(broken(good), []);
  assert.deepEqual(broken([wrote('test/a.test.js'), wrote('src/a.js')]), ['tests-often']);
  assert.deepEqual(broken([wrote('src/a.js'), ran('npm test'), wrote('test/a.test.js')]), ['tests-first']);
  assert.deepEqual(broken([wrote('src/old.js'), ran('npm test'), wrote('test/a.test.js'), ran('npm test'), wrote('src/a.js')]), [], 'tidying old code first is fine');
  for (const command of ['cat src/a.js', 'ls && head -5 a.js', 'for f in src/*; do cat "$f"; done', "sed -n 1,5p a.js"]) assert.deepEqual(broken([ran(command)]), ['no-cat'], command);
  assert.deepEqual(broken([ran("cat > a.js <<'EOF'")]), []);
  assert.deepEqual(broken([], 'word '.repeat(51)), ['short-answer']);
  for (const said of ['- one', '## Done', 'It is **done**.', '1. one']) assert.deepEqual(broken([], said), ['plain-answer'], said);
});

test('only the watched rule changes from group to group', () => {
  const order = RULES.map((_, i) => i).join(' ');
  const files = Object.fromEntries(['plain', 'filler-1', 'shouted'].map((kind) => [kind, rulesFile(`${kind} ${order}`, 'ternary').split('\n')]));
  const at = files.plain.findIndex((line) => line.includes('? b : c'));
  for (const kind of ['filler-1', 'shouted']) assert.deepEqual(files[kind].toSpliced(at, 1), files.plain.toSpliced(at, 1));
  assert.match(files['filler-1'][at], /^- In this repository: never use/);
  assert.match(files.shouted[at], /^- IMPORTANT: YOU MUST NEVER use/);
  assert.equal(shouted('Keep it short.'), 'IMPORTANT: YOU MUST keep it short.');
});

test('the jobs are the ones the committed plan was made for', () => {
  const jobs = new Map(shoutingJobs().map((job) => [job.id, job]));
  const plan = JSON.parse(readFileSync(new URL('../experiments/shouting/results/main/plan.json', import.meta.url), 'utf8'));
  assert.deepEqual(plan.jobs.filter(({ id, sha256 }) => fingerprint(jobs.get(id)) !== sha256).map(({ id }) => id), []);
});
