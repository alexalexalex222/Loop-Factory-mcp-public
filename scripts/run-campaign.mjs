#!/usr/bin/env node
// Runs a campaign from start to finish: find a workflow, try changes to it, measure each one
// against the original, queue the ones that measured better, and look for more. It ends when a
// person stops it, or after --max-batches rounds.
//
// Usage:
//   SUPER_LOOP_ALLOW_EXEC=1 node scripts/run-campaign.mjs --config campaign.json [--run-id ID] [--stop-file PATH] [--max-batches N] [--home DIR]
//
// examples/campaign.json is a complete config. The parts:
//   task       what the workflow is for
//   routes     three to five models. Each one runs every version once, so the same model may be named three times.
//   benchmark  the cases, and the right answer to each. The agents see the cases and never the answers.
//   targets    { "kind":"improve", "saveAs":"name", "baselineContent":"<the workflow>" }  improve this workflow
//              { "kind":"mine" }                       look for workflows in the files of "evidenceSources" first
//   remineOnEmpty  true keeps it waiting for new work when it runs out, without starting a model
import { readFileSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildServer } from '../src/server.mjs';
import {
  campaignTargetInboxPath,
  createCampaignIdleWait,
  DEFAULT_IDLE_POLL_MS,
  normalizeCampaignIdlePollMs
} from '../src/campaign-inbox.mjs';
import { runSupervisedCampaign } from '../src/supervisor.mjs';
import { executorWorker, isExecEnabled } from '../src/executor.mjs';
import { campaignHasCaptureMilestone, captureTrajectory } from './trajectory-capture.mjs';
import {
  REAL_TEST_LIMITS,
  resolveEvidenceCapsule,
  validateRealTestConfig,
  withRealTestProfile
} from '../src/real-test.mjs';

function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : fallback;
}

const configPath = arg('--config');
if (!configPath) { process.stderr.write('error: --config <campaign.json> is required\n'); process.exit(2); }

let config = JSON.parse(readFileSync(configPath, 'utf8'));
if (config.stopFile !== undefined) {
  delete config.stopFile;
  process.stderr.write('stopFile in the config file is ignored. Name it yourself with --stop-file or SUPER_LOOP_STOP_FILE.\n');
}
const realTestMode = process.argv.includes('--real-test');
const mayLook = (config.evidenceSources || []).length > 0 || (config.targets || []).some((target) => target.kind === 'mine');
if (!realTestMode && mayLook) {
  // The agent that looks for workflows sees these files and nothing else.
  const found = resolveEvidenceCapsule(dirname(resolve(configPath)), config.evidenceSources);
  if (!found.ok || !found.capsule.length) {
    process.stderr.write(found.errors.length
      ? `error: ${found.errors.join('\nerror: ')}\n`
      : 'error: this campaign has a "mine" target, but no files to look in. Name them in "evidenceSources", as paths from the folder of the config file, or leave that target out.\n');
    process.stderr.write('No agent was started.\n');
    process.exit(2);
  }
  config = { ...config, evidenceManifest: found.manifest, evidenceCapsule: found.capsule };
}
if (realTestMode) {
  const approvedPlan = arg('--approved-plan');
  const repositoryRoot = fileURLToPath(new URL('..', import.meta.url));
  const resolvedEvidence = resolveEvidenceCapsule(repositoryRoot, config.evidenceSources);
  config = {
    ...config,
    evidenceManifest: resolvedEvidence.manifest,
    evidenceCapsule: resolvedEvidence.capsule
  };
  if (!resolvedEvidence.ok) {
    process.stderr.write('REAL_TEST_EVIDENCE BLOCKED\n');
    for (const error of resolvedEvidence.errors) process.stderr.write(`- ${error}\n`);
    process.stderr.write('No worker was launched and no fallback was attempted.\n');
    process.exit(4);
  }
  const prepared = withRealTestProfile(config, approvedPlan);
  config = prepared.config;
  process.stdout.write('strict real-test plan\n');
  process.stdout.write(`plan sha256: ${prepared.plan.sha256}\n`);
  process.stdout.write(`benchmark sha256: ${prepared.plan.benchmarkSha256 || 'missing'}\n`);
  process.stdout.write(`limits: ${REAL_TEST_LIMITS.maxFindings} accepted findings / ${REAL_TEST_LIMITS.maxImprovementAttempts} valid improvement attempts\n`);
  process.stdout.write('benchmark authority: maker-frozen · baseline: 3-5 route batch · invalid batches: excluded\n');
  const check = validateRealTestConfig(config);
  if (!check.ok) {
    process.stderr.write('REAL_TEST_CONFIG BLOCKED\n');
    for (const error of check.errors) process.stderr.write(`- ${error}\n`);
    if (!approvedPlan || approvedPlan !== prepared.plan.sha256) {
      process.stderr.write(`\nOperator action required: review the config and rerun with --approved-plan ${prepared.plan.sha256}\n`);
      process.stderr.write('No worker was launched and no fallback was attempted.\n');
    }
    process.exit(4);
  }
}
if (!isExecEnabled()) { process.stderr.write('error: set SUPER_LOOP_ALLOW_EXEC=1 - the autonomous harness must run real workers\n'); process.exit(3); }
const runId = arg('--run-id', config.runId || `run-${Math.abs([...configPath].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)).toString(16)}`);
const stopFile = arg('--stop-file', process.env.SUPER_LOOP_STOP_FILE || null);
const maxBatchesArg = arg('--max-batches');
const maxBatches = realTestMode
  ? REAL_TEST_LIMITS.maxImprovementAttempts
  : (maxBatchesArg != null ? Number(maxBatchesArg) : Infinity);
const home = arg('--home');
const CLI = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'cli.mjs');

const { engine, store } = buildServer(home ? { home } : {});
if (store.isStopped()) {
  process.stderr.write(`Everything is stopped. Press Start again on the dashboard, or delete ${store.stopFile}, and run this again.\n`);
  process.exit(5);
}
const stopFiles = [store.stopFile, stopFile].filter(Boolean);
const continuousMode = config.remineOnEmpty === true && !realTestMode;
const idlePollMs = normalizeCampaignIdlePollMs(
  Number.isFinite(Number(config.idlePollMs)) ? Number(config.idlePollMs) : DEFAULT_IDLE_POLL_MS
);
const idleWait = continuousMode
  ? createCampaignIdleWait({
      store,
      runId,
      pollMs: idlePollMs,
      log: (message) => process.stdout.write(message + '\n')
    })
  : null;

process.stdout.write(`Loop Factory campaign ${runId}\n`);
process.stdout.write(`To stop it: Ctrl-C here, the Stop button on the dashboard, or a file called ${stopFiles.at(-1)}. You are the only stop.\n`);
if (continuousMode) {
  process.stdout.write('When it runs out of work it waits, without starting a model.\n');
  process.stdout.write(`To give it more: ${campaignTargetInboxPath(store, runId)}\n`);
}

// Serve the dashboard so review is explicit and hash-bound: choose Approve/Deny,
// confirm the queue action, then let this campaign's per-tick drain revalidate it.
// One command, no files. Disable with --no-dashboard.
let dashChild = null;
if (!process.argv.includes('--no-dashboard')) {
  const dashPort = arg('--dashboard-port', process.env.SUPER_LOOP_DASHBOARD_PORT || '8787');
  const dashArgs = [fileURLToPath(new URL('./dashboard-server.mjs', import.meta.url)), '--with-campaign', '--port', String(dashPort)];
  if (home) dashArgs.push('--home', home);
  try {
    dashChild = spawn(process.execPath, dashArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
    const killDash = () => { try { if (dashChild && !dashChild.killed) dashChild.kill(); } catch { /* ignore */ } };
    process.on('exit', killDash);
    process.stdout.write(`Dashboard: http://127.0.0.1:${dashPort}. A change that does better waits there for your yes or no.\n`);
  } catch (e) { process.stdout.write(`(dashboard server not started: ${e.message})\n`); }
}

// While this file is there, the dashboard leaves your answers to this campaign.
const noLongerRunning = store.markRunning(runId);
process.on('exit', noLongerRunning);
// Don't handle Ctrl-C here. Waiting for an agent blocks this process, so a handler would only run
// once that agent is done. Without one the process ends at once, and the pipes it held end its
// agent (src/leash.mjs) and its dashboard.

const result = runSupervisedCampaign(engine, { ...config, runId }, {
  worker: (contract) => executorWorker(contract, process.env, stopFiles),
  maxBatches,
  stopCheck: () => stopFiles.some((file) => existsSync(file)),
  idleWait,
  log: (m) => process.stdout.write(m + '\n')
});

if (result === 'MISSING_FULL_PRIVATE_LOOPS') { process.stdout.write('MISSING_FULL_PRIVATE_LOOPS\n'); process.exit(1); }

// Run-capture (Step 5): if the campaign hit a promotion or a lane pivot, snapshot the run's
// recorded trajectory to <runDir>/trajectory-<ts>.jsonl for offline reuse. Gate-partitioned
// (held-out) runs are skipped — never captured. Read-only; a failure here never fails the run.
if (campaignHasCaptureMilestone(result.transcript)) {
  try {
    const cap = captureTrajectory(engine, runId, { store, reason: 'campaign-milestone' });
    if (cap.captured) process.stdout.write(`A record of every step: ${cap.path}\n`);
    else process.stdout.write(`trajectory NOT captured (${cap.reason})${cap.reason === 'gate-partitioned' ? ' — held-out run, never exported' : ''}\n`);
  } catch (e) { process.stdout.write(`(trajectory capture skipped: ${e.message})\n`); }
}

const STOPPED = {
  'operator-stop': 'You stopped it.',
  'maxBatches-safety-cap (NOT completion)': 'It did the rounds you allowed.',
  'queue-drained (NOT completion)': 'It ran out of work.',
  'idle-no-new-work (NOT completion)': 'It ran out of work.'
};
const why = result.stoppedBy || result.message || result.code || result.status;
process.stdout.write(`\nThe campaign is over. ${STOPPED[why] || why}\n`);
process.stdout.write(`Changes tested: ${result.batchesTotal ?? 0}\n`);
if (result.realTest) {
  process.stdout.write(`Real-test findings: ${result.realTest.findingsAccepted}/${result.realTest.limits.maxFindings} accepted (${result.realTest.findingsRejected} rejected)\n`);
  process.stdout.write(`Real-test improvement attempts: ${result.realTest.improvementAttempts}/${result.realTest.limits.maxImprovementAttempts} valid (${result.realTest.invalidAttempts} invalid excluded)\n`);
}
const exitCode = result.status === 'OK' ? 0 : 1;
const waiting = store.listRuns()
  .filter((id) => id === runId || id.startsWith(`${runId}-t`))
  .flatMap((id) => store.load(id).humanReviews || [])
  .filter((review) => review.status === 'PENDING').length;
noLongerRunning(); // from here on the dashboard applies the answers
if (waiting) {
  process.stdout.write(`${waiting === 1 ? 'One change waits' : `${waiting} changes wait`} for your yes or no.\n`);
  if (dashChild && process.stdout.isTTY) process.stdout.write('The dashboard stays open until you press Ctrl-C.\n');
  else process.stdout.write(`To answer, run: node "${CLI}" dashboard${home ? ` --home "${home}"` : ''}\n`);
}
if (!(waiting && dashChild && process.stdout.isTTY)) process.exit(exitCode);
