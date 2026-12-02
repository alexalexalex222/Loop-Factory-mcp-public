import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  appendFileSync,
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { verifySubmission } from '../scripts/verify-submission.mjs';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const BUNDLE = join(ROOT, 'submission', 'evidence', 'context-isolation-canary-20260719');
const PRODUCTION_BUNDLE = join(
  ROOT,
  'submission',
  'evidence',
  'production-frontier-20260720'
);
const RUN_PATH = 'state/runs/context-isolation-canary-20260719';
const STATE_PATH = `${RUN_PATH}/state.json`;
const EVALUATION_PATH = `${RUN_PATH}/artifacts/eval-r1-p1-evaluation.json`;
const PINNED_MANIFEST_REASON = 'bundle manifest hash does not match the verifier-pinned hash';

function editJson(root, path, edit) {
  const file = join(root, path);
  const value = JSON.parse(readFileSync(file, 'utf8'));
  edit(value);
  writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
  JSON.parse(readFileSync(file, 'utf8'));
}

const evidenceEdits = [
  {
    name: 'a changed score in a saved evaluation artifact',
    path: EVALUATION_PATH,
    edit: (artifact) => { artifact.measurement.quality += 0.1; },
    reason: 'experimentValidity: saved evaluation score differs from the receipt: eval-r1-p1-evaluation.quality'
  },
  {
    name: 'a changed recorded token usage total',
    path: STATE_PATH,
    edit: (state) => { state.evaluations[0].cliReportedTotalTokens += 1; },
    reason: 'tokenUsage: CLI token usage did not rederive exactly from raw transcripts'
  },
  {
    name: 'a frozen control case moved into the target group',
    path: STATE_PATH,
    edit: (state) => {
      const item = state.benchmark.oracle.cases.find(({ caseId }) => caseId === 'control-clean-transcript');
      assert.equal(item.group, 'control');
      item.group = 'target';
    },
    reason: 'publicInputs: saved case group differs from the frozen benchmark: control-clean-transcript'
  }
];

function checkEditedEvidence(t, edits, { rehash = false } = {}) {
  const scratch = mkdtempSync(join(tmpdir(), 'loop-factory-submission-json-'));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  const bundle = join(scratch, 'evidence');
  cpSync(BUNDLE, bundle, { recursive: true });
  for (const { path, edit } of edits) editJson(bundle, path, edit);

  if (rehash) {
    editJson(bundle, 'bundle-manifest.json', (manifest) => {
      for (const entry of manifest.files) {
        const bytes = readFileSync(join(bundle, entry.path));
        entry.bytes = bytes.length;
        entry.sha256 = createHash('sha256').update(bytes).digest('hex');
        if (entry.bytePreserved) entry.sourceSha256 = entry.sha256;
      }
    });
  }

  const cli = spawnSync(process.execPath, [
    join(ROOT, 'scripts', 'verify-submission.mjs'), '--bundle', bundle
  ], { cwd: ROOT, encoding: 'utf8' });
  assert.ifError(cli.error);
  const output = JSON.parse(cli.stdout);
  t.diagnostic(JSON.stringify({ exit: cli.status, reasons: output.reasons }));
  assert.equal(cli.status, 1, cli.stderr || cli.stdout);
  assert.equal(output.status, 'FAIL');
  if (rehash) {
    assert.deepEqual(output.gates.bundleManifest.reasons, [PINNED_MANIFEST_REASON]);
  } else {
    assert.deepEqual(output.gates.bundleManifest.reasons, [
      `manifest hash or byte count failed: ${edits[0].path}`
    ]);
  }
  for (const { reason } of edits) {
    assert.ok(output.reasons.includes(reason), `missing specific failure: ${reason}`);
  }
}

test('the public submission bundle rederives the sealed canary result', () => {
  const result = verifySubmission({ bundleRoot: BUNDLE });
  assert.equal(result.status, 'PASS', JSON.stringify(result, null, 2));
  assert.equal(result.metrics.calls.total, 16);
  assert.deepEqual(result.metrics.arms, { baseline: 5, challenger: 5, sham: 5 });
  assert.equal(result.metrics.outcome.pairedTargetWins, 5);
  assert.equal(result.metrics.outcome.shamWins, 0);
  assert.equal(result.metrics.outcome.controlRegressions, 0);
  assert.equal(result.metrics.outcome.targetFullySolved, false);
  assert.equal(result.metrics.tokens.total, 441627);
  assert.equal(result.metrics.promotion.recorded, false);
  assert.equal(result.metrics.experimentValid, true);
  assert.equal(result.metrics.productionFrontier.calls, 12);
  assert.equal(result.metrics.productionFrontier.tokens, 724453);
  assert.equal(result.metrics.productionFrontier.baselineQuality, 0.619);
  assert.equal(result.metrics.productionFrontier.h1Quality, 1);
  assert.equal(result.metrics.productionFrontier.h2Quality, 1);
  assert.equal(result.metrics.productionFrontier.recommendedReviewId, 'rev-001');
  assert.equal(result.metrics.productionFrontier.promotionCount, 0);
  assert.equal(result.metrics.productionFrontier.publicationEligible, true);
});

test('changing one protected artifact makes submission verification exit nonzero', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'loop-factory-submission-tamper-'));
  const tamperedBundle = join(scratch, 'evidence');
  cpSync(BUNDLE, tamperedBundle, { recursive: true });
  const artifact = join(
    tamperedBundle,
    'state',
    'runs',
    'context-isolation-canary-20260719',
    'artifacts',
    'eval-r1-p1-evaluation.json'
  );
  appendFileSync(artifact, '\n');

  const direct = verifySubmission({ bundleRoot: tamperedBundle });
  assert.equal(direct.status, 'FAIL');
  assert.equal(direct.gates.bundleManifest.status, 'FAIL');

  const cli = spawnSync(process.execPath, [
    join(ROOT, 'scripts', 'verify-submission.mjs'),
    '--bundle',
    tamperedBundle
  ], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(cli.status, 1, cli.stderr || cli.stdout);
  assert.equal(JSON.parse(cli.stdout).status, 'FAIL');
  assert.notEqual(readFileSync(artifact, 'utf8').length, 0);
});

for (const edit of evidenceEdits) {
  test(`submission verification rejects ${edit.name} in valid JSON`, (t) => {
    checkEditedEvidence(t, [edit]);
  });
}

test('submission verification rejects a self-consistent rehashed manifest for edited evidence', (t) => {
  checkEditedEvidence(t, evidenceEdits, { rehash: true });
});

test('machine-specific temporary capsule paths fail the public privacy gate', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'loop-factory-submission-privacy-'));
  const leakedBundle = join(scratch, 'evidence');
  cpSync(BUNDLE, leakedBundle, { recursive: true });
  appendFileSync(
    join(leakedBundle, 'README.md'),
    '\nLeaked capsule: /var/folders/zz/private/T/loop-factory-worker-secret\n'
  );

  const result = verifySubmission({ bundleRoot: leakedBundle });
  assert.equal(result.status, 'FAIL');
  assert.equal(result.gates.privacy.status, 'FAIL');
  assert.ok(result.gates.privacy.reasons.some((reason) => (
    reason === 'darwin-temp-path: README.md'
  )));
});

test('changing the production supplement fails the integrated submission gate', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'loop-factory-production-tamper-'));
  const tamperedBundle = join(scratch, 'production-evidence');
  cpSync(PRODUCTION_BUNDLE, tamperedBundle, { recursive: true });
  appendFileSync(join(tamperedBundle, 'summary.json'), '\n');

  const result = verifySubmission({ productionBundleRoot: tamperedBundle });
  assert.equal(result.status, 'FAIL');
  assert.equal(result.gates.productionSupplement.status, 'FAIL');
  assert.ok(result.gates.productionSupplement.reasons.some((reason) => (
    reason === 'production bundle manifest hash does not match the verifier-pinned hash'
      || reason === 'production manifest hash or byte count failed: summary.json'
  )));
});
