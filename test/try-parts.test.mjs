// The pieces of `try` that can be checked on their own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maskSecrets, maskText } from '../src/mask.mjs';
import { AGENTS, agentEnv, problemIn } from '../src/try/agents.mjs';
import { answerFrom, habitsIn, rangeInWords } from '../src/try/answer.mjs';
import { lineDiff } from '../src/try/changes.mjs';
import { look } from '../src/try/once.mjs';
import { pageFor } from '../src/try/page.mjs';
import { makePlan, planHash, schedule } from '../src/try/plan.mjs';
import { placeboFor } from '../src/try/placebo.mjs';
import { loadJobs } from '../src/try/jobs.mjs';

const plan = (more) => makePlan({ agent: AGENTS.claude, model: 'm', jobs: loadJobs().slice(0, 8), seed: 7, ...more });

test('a placebo is as long as the line, always the same, and asks for nothing', () => {
  for (const length of [14, 22, 53, 140, 600, 3017, 20_000]) {
    const text = placeboFor(length);
    assert.equal(text, placeboFor(length));
    assert.ok(Math.abs(text.length - length) <= Math.max(14, length * 0.03), `${length} became ${text.length}`);
    assert.doesNotMatch(text, /\b(always|never|must|should|please|test|careful|think|check|make sure)\b/i);
  }
});

test('the plan is sealed: change a word and the seal no longer fits', () => {
  const made = plan({ lines: [{ text: 'Think step by step.' }], runsPerJob: 2 });
  assert.equal(planHash(made), made.sha256);
  assert.notEqual(planHash({ ...made, runsPerJob: 3 }), made.sha256);
  assert.equal(made.runs, 8 * 3 * 2);
});

test('lines of about the same length share a placebo, a long text gets its own', () => {
  const made = plan({ lines: [{ text: 'Think step by step.' }, { text: 'You are a senior engineer.' }, { text: 'x '.repeat(1500) }] });
  const placebos = made.groups.filter((group) => group.kind === 'placebo');
  assert.equal(placebos.length, 2);
  assert.deepEqual(made.groups.filter((group) => group.kind === 'line').map((group) => group.placebo), ['placebo-1', 'placebo-1', 'placebo-2']);
});

test('the line is added under the person\'s own rules, and the placebo in the same place', () => {
  const [without, placebo, line] = plan({ lines: [{ text: 'Be brief.' }], rules: '# Ours\n\nUse tabs.\n' }).groups;
  assert.equal(without.rules, '# Ours\n\nUse tabs.\n');
  assert.ok(placebo.rules.startsWith('# Ours\n\nUse tabs.\n\n'));
  assert.equal(line.rules, '# Ours\n\nUse tabs.\n\nBe brief.\n');
});

test('every job is done by every group in every round, close together and in a shuffled order', () => {
  const made = plan({ lines: [{ text: 'Think step by step.' }], runsPerJob: 2 });
  const order = schedule(made);
  assert.equal(new Set(order.map((run) => run.key)).size, made.runs);
  assert.deepEqual(order, schedule(made));
  for (let i = 0; i < order.length; i += 3) assert.equal(new Set(order.slice(i, i + 3).map((run) => run.job)).size, 1);
  assert.ok(new Set(order.filter((_, i) => i % 3 === 0).map((run) => run.group)).size > 1, 'no group always goes first');
});

test('secrets are blanked out, and their names are kept', () => {
  const cases = [
    ['key sk-ant-api03-abcdefghijklmnop1234 here', 'sk-ant'],
    ['ghp_abcdefghijklmnopqrstuvwx1234', 'ghp_'],
    ['AKIAABCDEFGHIJKLMNOP', 'AKIA'],
    ['Authorization: Bearer abc.def-ghi123', 'abc.def'],
    ['STRIPE_SECRET_KEY=hunter2hunter2\nNEXT=1', 'hunter2'],
    ['{"text":"cat .env\\nDB_PASSWORD=hunter2hunter2\\nPORT=3000"}', 'hunter2'],
    ['{"out":"{\\"password\\": \\"hunter2hunter2\\"}"}', 'hunter2'],
    ['postgres://app:hunter2hunter2@db.local/x', 'hunter2'],
    ['-----BEGIN RSA PRIVATE KEY-----\nabc\n-----END RSA PRIVATE KEY-----', 'abc'],
    ['aws_secret_access_key = wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLE', 'wJalr'],
    ['database:\n  password: correct4horse\n  port: 5432', 'correct4horse'],
    ['cd app && OPENAI_API_KEY=abcdef123456 node x.js', 'abcdef123456'],
    ['curl -H "x-api-key: 9f8e7d6c5b4a" https://example.com', '9f8e7d6c5b4a'],
    ['machine example.com login ada password lovelace', 'lovelace'],
    [`key sk-admin-${'a1'.repeat(10)}`, 'sk-admin-a1'],
    [`key gsk_${'a1'.repeat(12)}`, 'gsk_a1'],
    [`key hf_${'a1'.repeat(12)}`, 'hf_a1'],
    [`key xai-${'a1'.repeat(12)}`, 'xai-a1'],
    ['ASIAABCDEFGHIJKLMNOP', 'ASIA']
  ];
  for (const [text, secret] of cases) {
    const clean = maskText(text);
    assert.ok(!clean.includes(secret), clean);
    assert.ok(clean.includes('[secret removed]'), clean);
    if (text.startsWith('{')) JSON.parse(clean);
  }
  assert.ok(maskText(cases[4][0]).includes('STRIPE_SECRET_KEY='));
  assert.ok(maskText(cases[4][0]).includes('NEXT=1'));
});

test('ordinary code is left alone', () => {
  const code = 'const key = keys[0];\nconst password = form.password.value;\nTOKENS = 5\nskip-this-one\nconst sorted = [...tokens];';
  assert.equal(maskText(code), code);
  assert.deepEqual(maskSecrets({ a: [1, true, null, 'fine'] }), { a: [1, true, null, 'fine'] });
});

test('an agent started from inside another agent doesn\'t inherit that conversation', () => {
  const env = agentEnv({ PATH: '/bin', CLAUDECODE: '1', CLAUDE_CODE_SESSION_ID: 'x', CLAUDE_CONFIG_DIR: '/c', NODE_OPTIONS: '--x', npm_config_y: '1' }, '/scratch');
  assert.deepEqual(env, { PATH: '/bin', CLAUDE_CONFIG_DIR: '/c', CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1', TMPDIR: '/scratch' });
});

test('trouble that is not the line\'s fault is told apart', () => {
  assert.equal(problemIn("You've hit your weekly limit").kind, 'limit');
  assert.equal(problemIn('Not logged in · Please run /login').kind, 'signed-out');
  assert.equal(problemIn('The model gpt-9 does not exist').kind, 'model');
  assert.equal(problemIn('segmentation fault').kind, 'crash');
});

test('what Codex did is read back as a person would type it', () => {
  const seen = AGENTS.codex.read([
    { type: 'item.completed', item: { type: 'command_execution', command: "/bin/zsh -lc 'npm test'" } },
    { type: 'item.completed', item: { type: 'file_change', changes: [{ path: '/w/src/a.mjs', kind: 'update' }] } },
    { type: 'item.completed', item: { type: 'agent_message', text: 'Done.' } },
    { type: 'turn.completed', usage: { input_tokens: 9, output_tokens: 2 } }
  ].map((event) => JSON.stringify(event)).join('\n'), '/w');
  assert.deepEqual(seen.steps, [{ did: 'ran', what: 'npm test' }, { did: 'edited', what: 'src/a.mjs' }]);
  assert.equal(seen.said, 'Done.');
  assert.equal(seen.finished, true);
});

test('looking for a text counts only what the agent wrote itself', () => {
  const changed = (was, now) => [{ file: 'a.mjs', was, now }];
  assert.equal(look('// checked', changed('x\n// checked\n', 'y\n// checked\n'), '').pass, false);
  assert.equal(look('// checked', changed('x\n', 'x\n// checked\n'), '').pass, true);
  assert.equal(look('// checked', [], 'Nothing to do. // checked').pass, true);
});

test('a diff says what stayed, went and came', () => {
  assert.deepEqual(lineDiff('a\nb\nc\n', 'a\nx\nc\n'), [['same', 'a'], ['gone', 'b'], ['new', 'x'], ['same', 'c']]);
  assert.deepEqual(lineDiff(null, 'a\n'), [['new', 'a']]);
});

test('a test written before the fix is noticed, and one written after is not', () => {
  const run = (files) => habitsIn({ steps: files.map((what) => ({ did: 'edited', what })), changes: [], said: 'Ok?' });
  assert.equal(run(['test/a.test.mjs', 'src/a.mjs'])['wrote a test before the fix'], true);
  assert.equal(run(['src/a.mjs', 'test/a.test.mjs'])['wrote a test before the fix'], false);
  assert.equal(run([])['ended with a question'], true);
});

test('a line that is obeyed but changes no result is told as exactly that', () => {
  const two = plan({ lines: [{ text: 'Write the test first.' }, { text: 'Be kind to the reader.' }], runsPerJob: 2 });
  const [obeyed] = two.groups.filter((group) => group.kind === 'line');
  const runs = two.jobs.flatMap((job, i) => two.groups.flatMap((group) => [0, 1].map((round) => ({
    key: `${job.id}/${group.id}/${round}`, job: job.id, group: group.id, round, at: two.made, counted: true, pass: (i + round) % 2, checks: [], seconds: 30, said: 'Done.',
    changes: [], steps: (group === obeyed ? ['test/a.test.mjs', 'src/a.mjs'] : ['src/a.mjs', 'test/a.test.mjs']).map((what) => ({ did: 'edited', what }))
  }))));
  const [first, second] = answerFrom(two, runs).answers;
  assert.deepEqual(first.habits.filter((habit) => habit.clear).map((habit) => habit.habit), ['wrote a test before the fix']);
  assert.deepEqual(second.habits.filter((habit) => habit.clear), []);
  const page = pageFor({ plan: two, runs, jobs: loadJobs() });
  assert.match(page, /With the line it wrote a test before the fix in 100% of runs, against 0% without it and 0% with the placebo, and that gap is wider than luck\./);
  assert.match(page, /Neither of them clearly helped or hurt\./);
});

test('ranges read like a sentence', () => {
  assert.equal(rangeInWords({ low: -0.05, high: 0.12 }), 'somewhere between 5 fewer done right and 12 more');
  assert.equal(rangeInWords({ low: 0.1, high: 0.3 }), 'somewhere between 10 and 30 more done right');
  assert.equal(rangeInWords({ low: -0.4, high: -0.1 }), 'somewhere between 10 and 40 fewer done right');
});
