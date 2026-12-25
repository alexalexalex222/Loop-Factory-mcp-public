// The examples have to work and mean something: the campaign is accepted and scored on being
// right, and the files for each agent start the real server.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { freshEngine, SPECIFIC_TASK } from './helpers.mjs';
import { scoreOracle } from '../src/measure.mjs';
import { checkBaselineIntegrity } from '../src/baseline-integrity.mjs';

const EX = join(dirname(fileURLToPath(import.meta.url)), '..', 'examples');
const loadJson = (p) => JSON.parse(readFileSync(p, 'utf8'));

const campaign = loadJson(join(EX, 'campaign.json'));
const right = campaign.benchmark.oracle.cases;
const answers = (rows) => `<CASE_RESULTS>${JSON.stringify(rows)}</CASE_RESULTS>`;
const rightRows = right.map(({ caseId, accepted, code }) => ({ caseId, disposition: accepted ? 'ACCEPTED' : 'REJECTED', code }));

test('the example campaign is accepted by the engine', () => {
  const { engine } = freshEngine();
  engine.initialize_loop_run({ runId: 'ex', task: SPECIFIC_TASK });
  const prop = engine.benchmark_propose({ runId: 'ex', benchmarks: [campaign.benchmark] });
  assert.equal(prop.status, 'OK', JSON.stringify(prop));
  assert.ok(checkBaselineIntegrity(campaign.targets[0].baselineContent).ok);
  assert.equal(campaign.remineOnEmpty, false, 'the example ends by itself');
});

test('the example campaign gives points for being right and for nothing else', () => {
  const score = (rows) => scoreOracle(answers(rows), campaign.benchmark.oracle);
  assert.equal(score(rightRows), 1);
  assert.ok(score(rightRows.map((row) => ({ ...row, disposition: 'ACCEPTED', code: 'none' }))) < 0.5, 'approving everything fails');
  assert.ok(score(rightRows.map((row) => ({ ...row, disposition: 'REJECTED', code: 'L4' }))) < 0.5, 'sending everything back fails');
  assert.equal(score(rightRows.map((row, i) => (i ? row : { ...row, code: 'L1' }))), Number((1 - 1 / right.length).toFixed(4)), 'the wrong line is wrong');
  assert.ok(scoreOracle(campaign.benchmark.negativeControl.content, campaign.benchmark.oracle) < campaign.benchmark.negativeControl.passMark);
});

test('every case in the example has one answer, on a line it shows, and the answer is not in the question', () => {
  assert.deepEqual(campaign.benchmark.cases.map((one) => one.id), right.map((one) => one.caseId));
  for (const { caseId, accepted, code } of right) {
    const { prompt, ...rest } = campaign.benchmark.cases.find((one) => one.id === caseId);
    assert.deepEqual(rest, { id: caseId });
    if (accepted) assert.equal(code, 'none');
    else assert.match(prompt, new RegExp(`^${code}  `, 'm'), `${caseId}: ${code} is a line of it`);
    assert.doesNotMatch(prompt, /\bbug\b|\bmistake\b/i);
  }
  assert.ok(right.filter((one) => one.accepted).length >= 4, 'enough good code that finding fault with everything costs points');
});

test('every examples/mcp/*.json is valid JSON, points at the server, and sets the host', () => {
  const dir = join(EX, 'mcp');
  const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
  assert.ok(files.length >= 4, `>=4 mcp snippets, got ${files.length}`);
  for (const f of files) {
    const blob = JSON.stringify(loadJson(join(dir, f)));
    assert.match(blob, /Loop-Factory-mcp-public","mcp"/, `${f} starts the server through npx`);
    assert.match(blob, /SUPER_LOOP_HOST/, `${f} sets SUPER_LOOP_HOST`);
  }
});
