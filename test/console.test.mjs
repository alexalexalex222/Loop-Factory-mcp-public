import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildConsoleSnapshot } from '../src/console.mjs';
import { freshEngine, SPECIFIC_TASK } from './helpers.mjs';

test('console snapshot is allowlisted operational state with no prompt, artifact, path, or environment leakage', () => {
  const { engine, store } = freshEngine();
  engine.initialize_loop_run({
    runId: 'console-1',
    task: SPECIFIC_TASK,
    modelPreset: 'gpt-5.6-sol',
    userMessages: ['USER_MESSAGE_SECRET']
  });
  engine.loop_start({ runId: 'console-1', loop: 'loop-de-loop' });
  engine.human_review_request({
    runId: 'console-1',
    item: {
      title: 'REVIEW_TITLE_SECRET',
      summary: 'REVIEW_SUMMARY_SECRET',
      kind: 'loop-adoption',
      loopId: 'candidate-loop',
      loopContent: 'LOOP_CONTENT_SECRET'
    }
  });
  engine.operator.recordSupervisorEvent({
    runId: 'console-1',
    event: {
      type: 'worker_verdict',
      accepted: false,
      code: 'PHASE_SKIP',
      reasons: ['PHASE_SKIP'],
      route: 'gpt-5.6-sol',
      phase: 1,
      scenario: 'phase-skip',
      invocation: {
        requestedModel: 'gpt-5.6-sol',
        modelSelectionAuthority: 'explicit-model-flag',
        modelIdentityAuthority: 'explicit-model-flag',
        binaryFamily: 'codex',
        argv: ['exec', '-m', 'gpt-5.6-sol', 'PROMPT SECRET WITH SPACES'],
        stdoutSha256: 'a'.repeat(64),
        resultSha256: 'b'.repeat(64),
        tokenUsage: 42,
        tokenUsageAuthority: 'cli-reported',
        env: { SENSITIVE_NAME: 'ENV_SECRET' },
        prompt: 'PROMPT_SECRET'
      }
    }
  });
  const state = store.load('console-1');
  state.answers = [{ text: 'ANSWER_SECRET' }];
  state.dashboardPath = '/Users/operator/private/dashboard.html';
  state.reportPath = '/Users/operator/private/report.md';
  state.trajectory.push({
    id: 'call-secret',
    ts: state.updatedAt,
    tool: 'execute_full_test',
    arguments: { prompt: 'TRAJECTORY_PROMPT_SECRET', env: 'TRAJECTORY_ENV_SECRET' },
    result: { message: 'TRAJECTORY_RESULT_SECRET' }
  });
  store.save(state);

  const snapshot = buildConsoleSnapshot(store.load('console-1'));
  const json = JSON.stringify(snapshot);
  for (const forbidden of [
    SPECIFIC_TASK,
    'USER_MESSAGE_SECRET',
    'ANSWER_SECRET',
    'REVIEW_TITLE_SECRET',
    'REVIEW_SUMMARY_SECRET',
    'LOOP_CONTENT_SECRET',
    'PROMPT_SECRET',
    'ENV_SECRET',
    'TRAJECTORY_PROMPT_SECRET',
    'TRAJECTORY_ENV_SECRET',
    'TRAJECTORY_RESULT_SECRET',
    '/Users/operator'
  ]) {
    assert.ok(!json.includes(forbidden), `snapshot must omit ${forbidden}`);
  }
  assert.equal(snapshot.schemaVersion, 2);
  assert.equal(snapshot.run.id, 'console-1');
  assert.equal(snapshot.policy.primary, 'gpt-5.6-sol');
  assert.equal(snapshot.campaign.lanes[0].loop, 'loop-de-loop');
  assert.equal(snapshot.verdicts[0].code, 'PHASE_SKIP');
  assert.deepEqual(snapshot.verdicts[0].invocation.argv, ['exec', '-m', 'gpt-5.6-sol', '[redacted]']);
  assert.equal(snapshot.reviews.items[0].hasLoopContent, true);
  assert.equal(snapshot.reviews.items[0].kind, 'loop-adoption');
  assert.match(snapshot.reviews.items[0].decisionBindingSha256, /^[a-f0-9]{64}$/);
  assert.equal(snapshot.reviews.awaiting, 1);
  assert.equal(snapshot.reviews.queued, 0);
});

test('console snapshot tolerates sparse legacy state', () => {
  const snapshot = buildConsoleSnapshot({
    runId: 'legacy',
    status: 'INITIALIZED',
    task: {},
    config: {},
    loops: {}
  });
  assert.equal(snapshot.schemaVersion, 2);
  assert.equal(snapshot.run.id, 'legacy');
  assert.deepEqual(snapshot.scoreMatrix, []);
  assert.deepEqual(snapshot.verdicts, []);
  assert.equal(snapshot.evidence.artifacts, 0);
  assert.deepEqual(snapshot.realTest, { enabled: false });
});

test('answerSource distinguishes operator, config, and default answers', () => {
  const { engine, store } = freshEngine();
  for (const source of ['operator', 'config', 'default']) {
    engine.initialize_loop_run({
      runId: `answer-${source}`,
      task: SPECIFIC_TASK,
      answers: ['one', 'two'],
      answerSource: source
    });
    const snapshot = buildConsoleSnapshot(store.load(`answer-${source}`));
    assert.equal(snapshot.intake.answerSources[source], 2);
    assert.equal(Object.values(snapshot.intake.answerSources).reduce((sum, value) => sum + value, 0), 2);
  }
});

test('legacy strict states without machine validity render UNKNOWN', () => {
  const snapshot = buildConsoleSnapshot({
    runId: 'legacy-real',
    status: 'ACTIVE',
    task: {},
    config: { realTest: { enabled: true, maxFindings: 5, maxImprovementAttempts: 10 } },
    realTest: { enabled: true, status: 'RUNNING' },
    loops: {}
  });
  assert.equal(snapshot.realTest.experimentValidity.status, 'UNKNOWN');
  assert.equal(snapshot.realTest.experimentValidity.execution.status, 'UNKNOWN');
});

test('console snapshot exposes strict real-test budgets and benchmark authority without private config content', () => {
  const { engine, store } = freshEngine();
  engine.initialize_loop_run({
    runId: 'console-real',
    task: SPECIFIC_TASK,
    answers: ['goal', 'mine', 'better', 'preserve', 'defaults', 'go'],
    config: {
      maxCycles: 10,
      realTest: {
        enabled: true,
        maxFindings: 5,
        maxImprovementAttempts: 10,
        planSha256: 'a'.repeat(64),
        benchmarkSha256: 'b'.repeat(64),
        approvedPlanSha256: 'a'.repeat(64),
        planApproved: true,
        benchmarkAuthority: 'maker',
        baselineStrategy: 'route-batch',
        parentRunId: 'console-real',
        evidenceManifest: [{ path: 'src/supervisor.mjs', bytes: 10, sha256: 'c'.repeat(64) }]
      }
    }
  });
  engine.operator.recordCampaignProgress({
    runId: 'console-real',
    progress: {
      status: 'RUNNING',
      findingsAccepted: 3,
      findingsRejected: 2,
      findingsTested: 2,
      findingsBlocked: 0,
      improvementAttempts: 4,
      invalidAttempts: 7,
      attemptsPlanned: 6,
      attemptsValid: 4,
      attemptsInvalid: 7,
      coverage: [
        {
          findingId: 'finding-001',
          childRunId: 'console-real-t1',
          baselineSha256: 'c'.repeat(64),
          hypothesisIds: ['finding-001-h1', 'finding-001-h2'],
          planned: 2,
          valid: 2,
          invalid: 0,
          status: 'COVERED'
        },
        {
          findingId: 'finding-002',
          childRunId: 'console-real-t2',
          baselineSha256: 'd'.repeat(64),
          hypothesisIds: ['finding-002-h1', 'finding-002-h2'],
          planned: 2,
          valid: 2,
          invalid: 7,
          status: 'COVERED'
        },
        {
          findingId: 'finding-003',
          childRunId: null,
          baselineSha256: 'e'.repeat(64),
          hypothesisIds: ['finding-003-h1', 'finding-003-h2'],
          planned: 2,
          valid: 0,
          invalid: 0,
          status: 'UNTESTED'
        }
      ],
      latestSubRunId: 'console-real-t2',
      benchmarkLocked: true,
      baselineSamples: 3
    }
  });
  const snapshot = buildConsoleSnapshot(store.load('console-real'));
  const { experimentValidity, ...publicProgress } = snapshot.realTest;
  assert.deepEqual(publicProgress, {
    enabled: true,
    status: 'RUNNING',
    planApproved: true,
    planSha256: 'a'.repeat(64),
    benchmarkSha256: 'b'.repeat(64),
    benchmarkAuthority: 'maker',
    baselineStrategy: 'route-batch',
    parentRunId: 'console-real',
    latestSubRunId: 'console-real-t2',
    maxFindings: 5,
    findingsAccepted: 3,
    findingsRejected: 2,
    findingsTested: 2,
    findingsBlocked: 0,
    findingsRemaining: 2,
    maxImprovementAttempts: 10,
    improvementAttempts: 4,
    invalidAttempts: 7,
    attemptsPlanned: 6,
    attemptsValid: 4,
    attemptsInvalid: 7,
    improvementAttemptsRemaining: 6,
    benchmarkLocked: true,
    baselineSamples: 3,
    coverage: [
      {
        findingId: 'finding-001',
        childRunId: 'console-real-t1',
        baselineSha256: 'c'.repeat(64),
        hypothesisIds: ['finding-001-h1', 'finding-001-h2'],
        planned: 2,
        valid: 2,
        invalid: 0,
        status: 'COVERED'
      },
      {
        findingId: 'finding-002',
        childRunId: 'console-real-t2',
        baselineSha256: 'd'.repeat(64),
        hypothesisIds: ['finding-002-h1', 'finding-002-h2'],
        planned: 2,
        valid: 2,
        invalid: 7,
        status: 'COVERED'
      },
      {
        findingId: 'finding-003',
        childRunId: null,
        baselineSha256: 'e'.repeat(64),
        hypothesisIds: ['finding-003-h1', 'finding-003-h2'],
        planned: 2,
        valid: 0,
        invalid: 0,
        status: 'UNTESTED'
      }
    ],
    updatedAt: '2026-06-23T00:00:04.000Z'
  });
  assert.equal(experimentValidity.status, 'FAIL');
  assert.equal(experimentValidity.publicationEligible, false);
  assert.equal(experimentValidity.execution.status, 'FAIL');
  assert.ok(experimentValidity.execution.reasons.some((reason) => /child states/.test(reason)));
  assert.equal(experimentValidity.targetGrounding.status, 'FAIL');
  assert.equal(experimentValidity.benchmark.status, 'FAIL');
  assert.equal(experimentValidity.isolation.status, 'FAIL');
  assert.equal(experimentValidity.comparability.status, 'FAIL');
  assert.equal(experimentValidity.coverage.status, 'FAIL');
  assert.equal(experimentValidity.promotionSafety.status, 'N/A');
  assert.equal(experimentValidity.stateConsistency.status, 'FAIL');
  assert.ok(!JSON.stringify(snapshot).includes('approvedPlanSha256'));
});
