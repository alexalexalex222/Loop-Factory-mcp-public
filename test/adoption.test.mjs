// Operator-gated loop adoption: when a proven improvement is approved on the
// dashboard, the operator's exported decision is APPLIED — the improved loop is
// installed as a new versioned custom loop and ENFORCED by loop_start next cycle.
// Mandated canonical loops stay immutable (P8); applying a decision never stops the
// run; and adoption is NOT reachable as a model-callable tool.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { freshEngine, SPECIFIC_TASK } from './helpers.mjs';
import { createEngine } from '../src/engine.mjs';
import { createStore } from '../src/store.mjs';
import { runSupervisedCampaign } from '../src/supervisor.mjs';
import { reviewDecisionBinding } from '../src/review-decisions.mjs';
import { sha256 } from '../src/util.mjs';

const LOOP_A = [
  'PHASE ONE INTAKE',
  'Improved candidate ALPHA: do the first improved thing and record evidence.',
  '',
  'PHASE TWO MEASURE',
  'Measure on the frozen benchmark; the model never self-scores.',
  '',
  'PHASE THREE VERIFY',
  'Reverify from sealed bytes, then continue. The operator is the only stop.'
].join('\n');

const LOOP_B = [
  'PHASE ONE INTAKE',
  'Improved candidate BETA: a different, stronger first move with recorded evidence.',
  '',
  'PHASE TWO MEASURE',
  'Measure on the frozen benchmark; the model never self-scores.',
  '',
  'PHASE THREE VERIFY',
  'Reverify from sealed bytes, then continue. The operator is the only stop.'
].join('\n');

function initd(engine, runId) {
  engine.initialize_loop_run({ runId, task: SPECIFIC_TASK, userMessages: ['go'] });
}

function boundDecision(store, runId, reviewId, decision, notes = null) {
  const state = store.load(runId);
  const review = state.humanReviews.find((item) => item.id === reviewId);
  return { decision, notes, reviewSha256: reviewDecisionBinding(state, review) };
}

test('operator adopts an improved loop → installed as a versioned custom loop → loop_start streams it', () => {
  const { engine, store } = freshEngine();
  initd(engine, 'r1');
  const a = engine.operator.adoptLoop({ loopId: 'my-miner', content: LOOP_A });
  assert.equal(a.ok, true);
  assert.equal(a.version, 1);
  // installed in the global custom-loop store with the improved bytes
  assert.equal(store.readLoop('my-miner').content, LOOP_A);
  // a FRESH run streams the adopted loop from the store (enforced)
  initd(engine, 'r2');
  const s = engine.loop_start({ runId: 'r2', loop: 'my-miner' });
  assert.equal(s.status, 'OK');
  assert.equal(s.loop, 'my-miner');
  assert.ok(JSON.stringify(s).includes('ALPHA'), 'loop_start streams the adopted improved content');
});

test('adopting onto a mandated loop id is refused (canonical is immutable / P8)', () => {
  const { engine, store } = freshEngine();
  for (const id of ['strip-miner', 'loop-de-loop']) {
    const a = engine.operator.adoptLoop({ loopId: id, content: LOOP_A });
    assert.equal(a.ok, false, `${id} must be refused`);
    assert.match(a.reason, /mandated|immutable|never overwritten/i);
    assert.equal(store.readLoop(id), null, 'no custom record written for a mandated id');
  }
});

test('approving a loop-adoption review applies it (adopt + enforce) and never stops the run', () => {
  const { engine, store } = freshEngine();
  initd(engine, 'r3');
  const q = engine.human_review_request({
    runId: 'r3', action: 'add',
    item: { kind: 'loop-adoption', title: 'adopt improved miner', loopId: 'my-miner', loopContent: LOOP_A }
  });
  assert.ok(q.reviewId);
  const statusBefore = store.load('r3').status;

  const res = engine.operator.applyDashboardDecisions({ runId: 'r3', decisions: { [q.reviewId]: { decision: 'approve' } } });
  assert.equal(res.ok, true);
  assert.equal(res.applied[0].adopted.loopId, 'my-miner');

  const review = store.load('r3').humanReviews.find((r) => r.id === q.reviewId);
  assert.equal(review.status, 'APPROVED');
  assert.equal(review.adoption.loopId, 'my-miner');

  // NON-BLOCKING: applying a decision must not stop / transition / complete the run
  assert.equal(store.load('r3').status, statusBefore, 'applying a decision must not change run status (no stop)');

  // ENFORCED: a fresh run streams the adopted loop
  initd(engine, 'r4');
  assert.ok(JSON.stringify(engine.loop_start({ runId: 'r4', loop: 'my-miner' })).includes('ALPHA'));
});

test('sludging a review rejects it and adopts nothing', () => {
  const { engine, store } = freshEngine();
  initd(engine, 'r5');
  const q = engine.human_review_request({
    runId: 'r5', action: 'add',
    item: { kind: 'loop-adoption', loopId: 'sludged-loop', loopContent: LOOP_A }
  });
  engine.operator.applyDashboardDecisions({ runId: 'r5', decisions: { [q.reviewId]: { decision: 'sludge', notes: 'not good enough' } } });
  assert.equal(store.load('r5').humanReviews.find((r) => r.id === q.reviewId).status, 'SLUDGE');
  assert.equal(store.readLoop('sludged-loop'), null, 'a sludged review installs no loop');
});

test('rollback restores the previous adopted version', () => {
  const { engine } = freshEngine();
  engine.operator.adoptLoop({ loopId: 'verloop', content: LOOP_A }); // v1 (ALPHA)
  engine.operator.adoptLoop({ loopId: 'verloop', content: LOOP_B }); // v2 (BETA)
  initd(engine, 'r7');
  assert.ok(JSON.stringify(engine.loop_start({ runId: 'r7', loop: 'verloop' })).includes('BETA'), 'v2 current before rollback');

  const rb = engine.operator.rollbackLoop({ loopId: 'verloop' });
  assert.equal(rb.ok, true);
  assert.equal(rb.restoredFromVersion, 1);

  initd(engine, 'r8');
  const s = engine.loop_start({ runId: 'r8', loop: 'verloop' });
  assert.ok(JSON.stringify(s).includes('ALPHA'), 'rolled back to v1 content');
  assert.ok(!JSON.stringify(s).includes('BETA'), 'v2 content no longer streamed');
});

test('adoption is operator-only: not reachable as a model-callable tool', () => {
  const { engine } = freshEngine();
  // The server dispatch is engine[name] for FUNCTION-typed handlers only. Adoption is
  // under api.operator (an object), so tools/call can never invoke it.
  assert.equal(typeof engine.adoptLoop, 'undefined');
  assert.equal(typeof engine.adopt_loop, 'undefined');
  assert.equal(typeof engine.applyDashboardDecisions, 'undefined');
  assert.equal(typeof engine.operator, 'object');
  assert.equal(typeof engine.operator.applyDashboardDecisions, 'function');
  assert.equal(typeof engine.operator.applyInboxDecisions, 'function');
});

// ---- increment 2: the supervisor auto-applies decisions dropped into the run inbox ----

test('inbox auto-apply: dropping decisions into the run inbox adopts, then archives the file', () => {
  const { engine, store } = freshEngine();
  initd(engine, 'rin');
  const q = engine.human_review_request({
    runId: 'rin', action: 'add',
    item: { kind: 'loop-adoption', loopId: 'inbox-miner', loopContent: LOOP_A }
  });
  // the operator saves the dashboard's exported decisions.json into the run inbox
  store.writeRunFile('rin', 'inbox-decisions.json', JSON.stringify({
    runId: 'rin',
    decisions: { [q.reviewId]: boundDecision(store, 'rin', q.reviewId, 'approve') }
  }));

  const r = engine.operator.applyInboxDecisions('rin');
  assert.equal(r.ok, true);
  assert.equal(r.inbox, true);
  assert.equal(r.applied[0].adopted.loopId, 'inbox-miner');
  assert.equal(store.load('rin').humanReviews.find((x) => x.id === q.reviewId).status, 'APPROVED');
  assert.equal(store.readLoop('inbox-miner').content, LOOP_A, 'the adopted loop is installed');
  // consumed: the inbox file is archived so it is never re-applied
  assert.equal(store.runFileExists('rin', 'inbox-decisions.json'), false);
  assert.equal(engine.operator.applyInboxDecisions('rin').inbox, false, 'second drain is a no-op');
});

test('restart after installing an approved loop records the original version exactly once', (t) => {
  const { engine, store, home } = freshEngine();
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const runId = 'restart';
  const loopId = 'restart-loop';
  initd(engine, runId);
  const { reviewId } = engine.human_review_request({
    runId, action: 'add', item: { kind: 'loop-adoption', loopId, loopContent: LOOP_A }
  });
  const inbox = JSON.stringify({
    runId, decisions: { [reviewId]: boundDecision(store, runId, reviewId, 'approve') }
  });
  store.writeRunFile(runId, 'inbox-decisions.json', inbox);

  const interrupted = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import { createEngine } from ${JSON.stringify(new URL('../src/engine.mjs', import.meta.url).href)};
    import { createStore } from ${JSON.stringify(new URL('../src/store.mjs', import.meta.url).href)};
    const [home, runId] = process.argv.slice(1);
    const store = createStore(home);
    const engine = createEngine(store);
    store.save = () => process.exit(73);
    engine.operator.applyInboxDecisions(runId);
  `, home, runId], { encoding: 'utf8' });
  assert.ifError(interrupted.error);
  assert.equal(interrupted.status, 73, interrupted.stderr);

  const reopened = createStore(home);
  const pending = reopened.load(runId);
  const installed = reopened.readLoop(loopId);
  assert.equal(installed.version, 1);
  assert.equal(pending.humanReviews.find((review) => review.id === reviewId).status, 'PENDING');
  assert.deepEqual(pending.log.filter(({ event }) => event === 'loop_adopted'), []);
  assert.equal(reopened.readRunFile(runId, 'inbox-decisions.json'), inbox);

  const restarted = createEngine(reopened);
  const resumed = restarted.operator.applyInboxDecisions(runId);
  assert.equal(resumed.ok, true, resumed.reason);
  assert.equal(resumed.inbox, true);
  const loop = reopened.readLoop(loopId);
  assert.equal(loop.version, 1, 'replaying the approval must keep installed version 1');
  assert.equal(loop.content, LOOP_A);
  assert.equal(loop.sha256, sha256(LOOP_A));
  assert.deepEqual(loop.history, []);

  const state = reopened.load(runId);
  const review = state.humanReviews.find((item) => item.id === reviewId);
  assert.equal(review.status, 'APPROVED');
  assert.deepEqual(review.adoption, { loopId, version: 1, sha256: loop.sha256 });
  assert.deepEqual(
    state.log.filter(({ event, detail }) => event === 'loop_adopted' && detail.reviewId === reviewId)
      .map(({ detail }) => detail),
    [{ reviewId, loopId, version: 1 }]
  );
  assert.equal(restarted.operator.applyInboxDecisions(runId).inbox, false);
  assert.deepEqual(reopened.readLoop(loopId), loop);
  assert.deepEqual(reopened.load(runId), state);
});

test('inbox auto-apply is a no-op when there is no inbox file', () => {
  const { engine } = freshEngine();
  initd(engine, 'rno');
  const r = engine.operator.applyInboxDecisions('rno');
  assert.equal(r.inbox, false);
  assert.deepEqual(r.applied, []);
});

test('inbox auto-apply archives invalid JSON without throwing or applying', () => {
  const { engine, store } = freshEngine();
  initd(engine, 'rbad');
  store.writeRunFile('rbad', 'inbox-decisions.json', '{not valid json');
  const r = engine.operator.applyInboxDecisions('rbad');
  assert.equal(r.ok, false);
  assert.equal(r.inbox, true);
  assert.match(r.reason, /invalid/i);
  assert.equal(store.runFileExists('rbad', 'inbox-decisions.json'), false, 'bad inbox is archived, not left to re-trigger');
});

test('inbox auto-apply rejects an unbound approval without changing review or loop state', () => {
  const { engine, store } = freshEngine();
  initd(engine, 'runbound');
  const q = engine.human_review_request({
    runId: 'runbound', action: 'add',
    item: { kind: 'loop-adoption', loopId: 'unbound-loop', loopContent: LOOP_A }
  });
  store.writeRunFile('runbound', 'inbox-decisions.json', JSON.stringify({
    runId: 'runbound',
    decisions: { [q.reviewId]: { decision: 'approve' } }
  }));
  const result = engine.operator.applyInboxDecisions('runbound');
  assert.equal(result.ok, false);
  assert.equal(result.applied[0].code, 'REVIEW_BINDING_REQUIRED');
  const review = store.load('runbound').humanReviews.find((item) => item.id === q.reviewId);
  assert.equal(review.status, 'PENDING');
  assert.equal(review.lastDecisionError.code, 'REVIEW_BINDING_REQUIRED');
  assert.equal(store.readLoop('unbound-loop'), null);
  assert.equal(store.runFileExists('runbound', 'inbox-decisions.json'), false);
});

test('inbox auto-apply rejects a stale decision binding when reviewed bytes change before drain', () => {
  const { engine, store } = freshEngine();
  initd(engine, 'rstale');
  const q = engine.human_review_request({
    runId: 'rstale', action: 'add',
    item: { kind: 'loop-adoption', loopId: 'stale-loop', loopContent: LOOP_A }
  });
  const decision = boundDecision(store, 'rstale', q.reviewId, 'approve');
  store.writeRunFile('rstale', 'inbox-decisions.json', JSON.stringify({
    runId: 'rstale',
    decisions: { [q.reviewId]: decision }
  }));
  const changed = store.load('rstale');
  changed.humanReviews.find((item) => item.id === q.reviewId).loopContent = LOOP_B;
  store.save(changed);

  const result = engine.operator.applyInboxDecisions('rstale');
  assert.equal(result.ok, false);
  assert.equal(result.applied[0].code, 'REVIEW_BINDING_CHANGED');
  const review = store.load('rstale').humanReviews.find((item) => item.id === q.reviewId);
  assert.equal(review.status, 'PENDING');
  assert.equal(review.lastDecisionError.code, 'REVIEW_BINDING_CHANGED');
  assert.equal(store.readLoop('stale-loop'), null);
});

test('the SUPERVISOR drains the inbox each tick — an approval dropped in is auto-applied with no command', () => {
  const { engine, store } = freshEngine();
  // a pending loop-adoption review + an approve dropped into the inbox, before any campaign runs
  initd(engine, 'sup');
  const q = engine.human_review_request({
    runId: 'sup', action: 'add',
    item: { kind: 'loop-adoption', loopId: 'sup-miner', loopContent: LOOP_A }
  });
  store.writeRunFile('sup', 'inbox-decisions.json', JSON.stringify({
    runId: 'sup',
    decisions: { [q.reviewId]: boundDecision(store, 'sup', q.reviewId, 'approve') }
  }));

  // run the supervisor on that run with NO targets → it performs its per-tick inbox
  // drain and returns. No CLI, no model action — the supervisor applied the decision.
  const mockWorker = (contract) => ({ route: (contract && contract.route) || 'claude-opus-4-8', artifacts: [{ role: 'runlog', content: 'ok' }], finalOutput: 'ok' });
  runSupervisedCampaign(engine, { runId: 'sup', targets: [] }, { worker: mockWorker, maxBatches: 1 });

  assert.equal(store.readLoop('sup-miner').content, LOOP_A, 'supervisor auto-adopted the approved loop');
  assert.equal(store.load('sup').humanReviews.find((x) => x.id === q.reviewId).status, 'APPROVED');
  assert.equal(store.runFileExists('sup', 'inbox-decisions.json'), false, 'inbox consumed by the supervisor');
});

test('the supervisor records a corrupt inbox as an operator decision error and applies nothing', () => {
  const { engine, store } = freshEngine();
  initd(engine, 'sup-bad');
  store.writeRunFile('sup-bad', 'inbox-decisions.json', '{not valid json');
  const mockWorker = (contract) => ({ route: contract?.route || 'claude-opus-4-8', artifacts: [{ role: 'runlog', content: 'ok' }], finalOutput: 'ok' });
  const result = runSupervisedCampaign(engine, { runId: 'sup-bad', targets: [] }, { worker: mockWorker, maxBatches: 1 });
  assert.ok(result.transcript.some((entry) => entry.step === 'operator_decisions_error' && /invalid/i.test(entry.reason)));
  assert.equal(store.runFileExists('sup-bad', 'inbox-decisions.json'), false);
  assert.equal(store.load('sup-bad').humanReviews.length, 0);
});
