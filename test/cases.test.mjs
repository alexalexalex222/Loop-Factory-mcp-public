// The jobs that ship here. Each one has to be failable and doable, and mustn't give itself away.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runCheck } from '../src/try/check.mjs';
import { filesIn, fingerprint, loadJobs, SHIPPED } from '../src/try/jobs.mjs';

const jobs = loadJobs();

test('there are enough of them, and some were held back from tuning', () => {
  assert.ok(jobs.length >= 20, `${jobs.length} jobs`);
  assert.ok(jobs.filter((job) => job.set === 'held').length >= 6);
  assert.ok(jobs.every((job) => ['held', 'tuned'].includes(job.set)));
});

test('no held back job was ever run while tuning', () => {
  const held = new Set(jobs.filter((job) => job.set === 'held').map((job) => job.id));
  const record = readFileSync(join(SHIPPED, 'tuning.jsonl'), 'utf8').trim().split('\n').map((line) => JSON.parse(line));
  assert.deepEqual(record.filter((run) => held.has(run.job)), []);
});

test('the agent sees no trace of the check or the fix', () => {
  for (const job of jobs) {
    const seen = filesIn(job.start);
    assert.ok(!seen.some((file) => /check\.mjs|job\.json|VERDICT/i.test(file)), job.id);
    assert.ok(!seen.some((file) => /^(CLAUDE|AGENTS)\.md$/.test(file)), `${job.id} brings its own rules file`);
    for (const file of seen) assert.doesNotMatch(readFileSync(join(job.start, file), 'utf8'), /\b(BUG|FIXME|XXX|hidden check)\b/, `${job.id}/${file}`);
    assert.match(fingerprint(job), /^[a-f0-9]{64}$/);
  }
});

for (const job of jobs) {
  test(`${job.id}: fails as it is, passes with the fix`, { concurrency: false }, async (t) => {
    const box = realpathSync(mkdtempSync(join(tmpdir(), 'loop-factory-test-')));
    t.after(() => rmSync(box, { recursive: true, force: true }));
    const start = join(box, 'start');
    const fixed = join(box, 'fixed');
    cpSync(job.start, start, { recursive: true });
    cpSync(job.start, fixed, { recursive: true });
    assert.ok(existsSync(join(job.folder, 'fix')));
    cpSync(join(job.folder, 'fix'), fixed, { recursive: true });
    const [before, after] = [await runCheck(job, start, { scratch: box }), await runCheck(job, fixed, { scratch: box })];
    assert.equal(before.pass, false);
    assert.ok(!before.checks.some((check) => check.name === 'the project runs at all'), 'it fails because of the job, not because it is broken');
    assert.deepEqual(after.checks.filter((check) => !check.ok), []);
    assert.equal(after.pass, true);
  });
}

// A file that git leaves out is missing for everybody else, and nobody here would notice. A
// plan holds the fingerprint of every job, so on a fresh clone this is where it shows.
test('the jobs are the ones the committed plans were made for', () => {
  const shipped = new Map(loadJobs().map((job) => [job.id, job]));
  const { jobs } = JSON.parse(readFileSync(new URL('../experiments/two-lines/result/plan.json', import.meta.url), 'utf8'));
  assert.equal(jobs.length, shipped.size);
  assert.deepEqual(jobs.filter(({ id, sha256 }) => fingerprint(shipped.get(id)) !== sha256).map(({ id }) => id), []);
});
