// Req 10: the always-on dashboard exists, is written to disk, carries the
// stop-condition notice, and is the only human Approve / Deny surface.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshEngine, SPECIFIC_TASK } from './helpers.mjs';
import { STOP_CONDITION_WARNING } from '../src/constants.mjs';
import { renderDashboard } from '../src/dashboard.mjs';

test('update_dashboard writes a file containing the stop-condition notice', () => {
  const { engine } = freshEngine();
  engine.initialize_loop_run({ runId: 'd1', task: SPECIFIC_TASK });
  engine.human_review_request({ runId: 'd1', item: { title: 'reworded hero', kind: 'copy', summary: 'tightened the H1' } });
  const r = engine.update_dashboard({ runId: 'd1' });
  assert.equal(r.status, 'OK');
  assert.equal(r.warningIncluded, true);
  assert.equal(r.continuation.required, true);
  const html = readFileSync(r.path, 'utf8');
  assert.ok(html.includes(STOP_CONDITION_WARNING), 'stop-condition notice must be present');
  assert.ok(/Continuation required/i.test(html), 'dashboard must expose pending continuation obligation');
  assert.equal(STOP_CONDITION_WARNING, 'WARNING: You are the stop condition. This loop does not stop until you stop it.');
});

test('the approval desk says what a yes does, and only the served page can take one', () => {
  const { engine, store } = freshEngine();
  engine.initialize_loop_run({ runId: 'd2', task: SPECIFIC_TASK });
  engine.human_review_request({ runId: 'd2', item: { title: 'change A', summary: 'SUMMARY_OF_THE_CHANGE' } });
  const saved = readFileSync(engine.update_dashboard({ runId: 'd2' }).path, 'utf8');
  const served = renderDashboard(store.load('d2'), { decisionToken: 'token-of-this-session' });
  for (const html of [saved, served]) {
    assert.match(html, /Approval desk/);
    assert.match(html, /If you approve:/);
    assert.match(html, /only you can answer/);
    assert.match(html, /decision hash/);
    assert.match(html, /data-review-filter="QUEUED"/);
    assert.match(html, /data-act="approve"[^>]*>Approve</);
    assert.match(html, /data-act="sludge"[^>]*>Deny</);
    assert.match(html, /Choose approve or deny/);
    assert.match(html, /class="notes"/);
    assert.ok(html.indexOf('id="operator-review"') < html.indexOf('id="run-control"'), 'what needs a person comes before the settings');
    assert.match(html, /score matrix/i);
  }
  // The words of a proposal are needed to decide, and must not travel with a saved copy.
  assert.match(served, /SUMMARY_OF_THE_CHANGE/);
  assert.doesNotMatch(saved, /SUMMARY_OF_THE_CHANGE|change A/);
  assert.match(served, /data-stop-ask/);
  assert.doesNotMatch(saved, /<button[^>]*data-stop/, 'a saved copy has no switch that does nothing');
  assert.match(saved, /<button[^>]*data-export/);
});

test('an agent can not put code on the page', () => {
  const { engine, store } = freshEngine();
  engine.initialize_loop_run({ runId: 'd2x', task: SPECIFIC_TASK });
  const nasty = '</textarea><script>alert(1)</script><img src=x onerror=alert(1)>';
  engine.human_review_request({ runId: 'd2x', item: { title: nasty, summary: nasty, kind: 'loop-adoption', loopId: 'my-loop', loopContent: nasty } });
  const html = renderDashboard(store.load('d2x'), { decisionToken: 't', currentLoop: () => nasty });
  assert.doesNotMatch(html, /<script>alert|<img/);
  assert.equal(html.match(/<script>/g).length, 1, 'only the page\'s own script');
});

test('a proposal to change a loop shows which lines change', () => {
  const { engine, store } = freshEngine();
  engine.initialize_loop_run({ runId: 'd2y', task: SPECIFIC_TASK });
  engine.human_review_request({ runId: 'd2y', item: { title: 'x', kind: 'loop-adoption', loopId: 'my-loop', loopContent: 'one\nthree' } });
  const html = renderDashboard(store.load('d2y'), { decisionToken: 't', currentLoop: () => 'one\ntwo' });
  assert.match(html, /What changes in the loop: 2 lines/);
  assert.match(html, /<del>- two<\/del>\n<ins>\+ three<\/ins>/);
});

test('human review queues, but model-callable resolve is blocked as dashboard-only', () => {
  const { engine } = freshEngine();
  engine.initialize_loop_run({ runId: 'd3', task: SPECIFIC_TASK });
  const add = engine.human_review_request({ runId: 'd3', item: { title: 'x' } });
  assert.equal(add.status, 'OK');
  assert.equal(add.reviewAuthority, 'dashboard-only');
  const res = engine.human_review_request({ runId: 'd3', action: 'resolve', reviewId: add.reviewId, decision: 'sludge', notes: 'not it' });
  assert.equal(res.status, 'BLOCKED');
  assert.equal(res.code, 'DASHBOARD_ONLY');
  assert.equal(res.continuation.required, true);
  const list = engine.human_review_request({ runId: 'd3', action: 'list' });
  assert.equal(list.reviews[0].status, 'PENDING');
  assert.equal(list.reviewAuthority, 'dashboard-only');
  assert.equal(list.continuation.required, true);
});

test('report_export writes a reproducible markdown report', () => {
  const { engine } = freshEngine();
  engine.initialize_loop_run({ runId: 'd4', task: SPECIFIC_TASK });
  const r = engine.report_export({ runId: 'd4' });
  assert.equal(r.status, 'OK');
  assert.equal(r.continuation.required, true);
  const md = readFileSync(r.path, 'utf8');
  assert.ok(/Loop Factory campaign report/.test(md));
  assert.ok(/operator is the only stop condition/i.test(md));
  assert.ok(/continuation obligation\*\*: REQUIRED/i.test(md));
});

test('choosing is not deciding: an answer is a draft until it is sent, and sent is not applied', () => {
  const { engine } = freshEngine();
  engine.initialize_loop_run({ runId: 'd5', task: SPECIFIC_TASK });
  engine.human_review_request({ runId: 'd5', item: { title: 'promotion candidate', kind: 'promotion', summary: 'win' } });
  const html = readFileSync(engine.update_dashboard({ runId: 'd5' }).path, 'utf8');
  assert.match(html, /Approval selected\. Queue to confirm\./);
  assert.match(html, /Denial selected\. Queue to confirm\./);
  assert.match(html, /local draft - export to apply/, 'a page opened as a file never claims it sent anything');
  assert.match(html, /location\.protocol === 'file:'/);
  assert.match(html, /x-super-loop-decision-token/);
  assert.match(html, /reviewSha256/);
  assert.match(html, /delete drafts\[id\];\s*enableExport\(\);/, 'an answer that was sent can not be exported as well');
});

test('the page keeps itself true, and holds no task or message', () => {
  const { engine } = freshEngine();
  engine.initialize_loop_run({ runId: 'd6', task: SPECIFIC_TASK, modelPreset: 'gpt-5.6-sol', userMessages: ['DASHBOARD_USER_SECRET'] });
  engine.loop_start({ runId: 'd6', loop: 'loop-de-loop' });
  const html = readFileSync(engine.update_dashboard({ runId: 'd6' }).path, 'utf8');
  assert.match(html, /data-console-root/);
  assert.match(html, /Supervisor verdict timeline/);
  assert.match(html, /Model policy/);
  assert.match(html, /If-None-Match/);
  assert.match(html, /setInterval\(poll, 1000\)/);
  assert.match(html, /Live state is unavailable/);
  assert.match(html, /file snapshot/);
  assert.ok(!html.includes(SPECIFIC_TASK), 'the task is not on the page');
  assert.ok(!html.includes('DASHBOARD_USER_SECRET'), 'messages are not on the page');
});

test('the strict test shows its limits, its models and its checks', () => {
  const { engine } = freshEngine();
  engine.initialize_loop_run({
    runId: 'd7',
    task: SPECIFIC_TASK,
    answers: ['goal', 'mine', 'better', 'preserve', 'gpt-5.6-sol', 'go'],
    model: 'gpt-5.6-sol',
    modelPolicy: {
      primary: 'gpt-5.6-sol',
      testRoutes: ['gpt-5.6-sol'],
      builderRoutes: ['gpt-5.6-sol'],
      judgeRoute: 'gpt-5.6-sol'
    },
    config: {
      maxCycles: 10,
      realTest: {
        enabled: true,
        maxFindings: 5,
        maxImprovementAttempts: 10,
        planSha256: 'a'.repeat(64),
        approvedPlanSha256: 'a'.repeat(64),
        planApproved: true,
        benchmarkAuthority: 'maker',
        baselineStrategy: 'route-batch'
      }
    }
  });
  engine.operator.recordCampaignProgress({
    runId: 'd7',
    progress: {
      status: 'CAP_REACHED',
      findingsAccepted: 5,
      findingsRejected: 0,
      improvementAttempts: 10,
      invalidAttempts: 0,
      benchmarkLocked: true,
      baselineSamples: 3
    }
  });
  const r = engine.update_dashboard({ runId: 'd7' });
  const html = readFileSync(r.path, 'utf8');
  assert.match(html, /Strict real-test contract/);
  assert.match(html, /Accepted findings/);
  assert.match(html, /Valid improvement attempts/);
  assert.match(html, /Evidence trust/);
  assert.match(html, /Benchmark integrity/);
  assert.match(html, /gpt-5\.6-sol/);
});

test('experiment validity banner renders PASS, FAIL, and UNKNOWN without crashing on legacy state', () => {
  const { engine, store } = freshEngine();
  const init = (runId) => engine.initialize_loop_run({
    runId,
    task: SPECIFIC_TASK,
    answers: ['goal', 'mine', 'better', 'preserve', 'gpt-5.6-sol', 'go'],
    config: {
      realTest: {
        enabled: true,
        maxFindings: 5,
        maxImprovementAttempts: 10,
        planSha256: 'a'.repeat(64),
        benchmarkSha256: 'b'.repeat(64),
        planApproved: true,
        benchmarkAuthority: 'maker',
        baselineStrategy: 'route-batch',
        evidenceManifest: [{ path: 'src/supervisor.mjs', bytes: 10, sha256: 'c'.repeat(64) }]
      }
    }
  });

  init('validity-fail');
  const failHtml = readFileSync(engine.update_dashboard({ runId: 'validity-fail' }).path, 'utf8');
  assert.match(failHtml, /id="validityStatus"[^>]*>FAIL</);

  init('validity-pass');
  engine.operator.recordCampaignProgress({
    runId: 'validity-pass',
    progress: {
      status: 'CAP_REACHED',
      findingsAccepted: 1,
      findingsTested: 1,
      findingsBlocked: 0,
      improvementAttempts: 2,
      attemptsPlanned: 2,
      attemptsValid: 2,
      attemptsInvalid: 0,
      benchmarkLocked: true,
      baselineSamples: 3,
      coverage: [{
        findingId: 'finding-001',
        childRunId: 'validity-pass-t1',
        baselineSha256: 'a'.repeat(64),
        hypothesisIds: ['finding-001-h1', 'finding-001-h2'],
        planned: 2,
        valid: 2,
        invalid: 0,
        status: 'COVERED'
      }]
    }
  });
  const passState = store.load('validity-pass');
  passState.realTest.experimentValidity = {
    execution: { status: 'PASS', reasons: [] },
    targetGrounding: { status: 'PASS', reasons: [] },
    benchmark: { status: 'PASS', reasons: [] },
    isolation: { status: 'PASS', reasons: [] },
    comparability: { status: 'PASS', reasons: [] },
    coverage: { status: 'PASS', reasons: [] },
    promotionSafety: {
      status: 'N/A',
      reasons: ['No promotion was recorded; promotion safety is not applicable to this no-promotion experiment.']
    },
    stateConsistency: { status: 'PASS', reasons: [] },
    publicationEligible: true,
    status: 'PASS'
  };
  const passHtml = renderDashboard(passState);
  assert.match(passHtml, /id="validityStatus"[^>]*>PASS</);
  store.save(passState);
  const failClosedHtml = readFileSync(engine.update_dashboard({ runId: 'validity-pass' }).path, 'utf8');
  assert.match(failClosedHtml, /id="validityStatus"[^>]*>FAIL</);

  init('validity-legacy');
  const legacy = store.load('validity-legacy');
  delete legacy.realTest.experimentValidity;
  const unknownHtml = renderDashboard(legacy);
  assert.match(unknownHtml, /id="validityStatus"[^>]*>UNKNOWN</);
});
