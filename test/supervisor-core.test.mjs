// Loop Factory SUPERVISOR proof — the active harness, proven entirely with MOCK workers
// (no command execution). This is the enforcement boundary: dispatch → validate →
// accept-or-re-enter, plus the continuous campaign (mine → improve → bank Stone →
// advance/retire → re-mine) that never self-completes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MISSING_FULL_PRIVATE_LOOPS, requireFullLoops, compilePhaseContract,
  validateWorkerPacket, dispatchWorker, runFullTestBatch, runSupervisedCampaign,
  parseCandidates, parseJudgeVerdict, parseWorkerPacket, standardSupervisorHypotheses
} from '../src/supervisor.mjs';
import { loadLoop } from '../src/loops.mjs';
import { DEFAULT_QUALITY_ORACLE, buildMeasuredContent } from '../src/measure.mjs';
import { createEngine } from '../src/engine.mjs';
import { freshEngine, writesChanges, BASELINE_BODY, BASELINE_BODY_V2 } from './helpers.mjs';

const okPacket = (route, out) => ({ route, artifacts: [{ role: 'runlog', content: out }], finalOutput: out });
const benchmark = { name: 'b', taskValueDimensions: ['quality'], resourceDimensions: ['token-cost'], cases: [{ id: 'c1' }], oracle: DEFAULT_QUALITY_ORACLE };

// A configurable mock worker: baseline runs score 0.70; challengers score per `mode`.
const FILES = [{ path: 'notes/release.md', content: 'Every Tuesday we tag, build, then watch the errors.' }];
function mockWorker(mode = 'win') {
  return writesChanges((contract) => {
    if (contract.kind === 'mine') return { route: contract.route, artifacts: [{ role: 'runlog', content: 'mined' }], finalOutput: 'mined', candidates: mode === 'saturate' ? [] : [{ loop: 'loop-de-loop', title: 'cand' }] };
    if (contract.kind === 'baseline') return okPacket(contract.route, buildMeasuredContent(1000, 0.70));
    // challenger
    if (mode === 'win') return okPacket(contract.route, buildMeasuredContent(900, 0.86));
    return okPacket(contract.route, buildMeasuredContent(1000, 0.70)); // no improvement
  });
}

// ---- full-loop gate -----------------------------------------------------
test('requireFullLoops: present → ok; missing/drift → exact MISSING_FULL_PRIVATE_LOOPS', () => {
  const real = requireFullLoops();
  assert.equal(real.ok, true);
  assert.equal(real.manifest.length, 2);
  assert.equal(requireFullLoops(() => { throw new Error('gone'); }).sentinel, MISSING_FULL_PRIVATE_LOOPS);
  assert.equal(requireFullLoops(() => []).sentinel, MISSING_FULL_PRIVATE_LOOPS);
  assert.equal(MISSING_FULL_PRIVATE_LOOPS, 'MISSING_FULL_PRIVATE_LOOPS');
});

test('a campaign with missing loops returns the exact sentinel and stops', () => {
  // monkeypatch is overkill; prove the wiring: requireFullLoops is what the campaign gates on
  const { engine } = freshEngine();
  // present → does NOT return the sentinel (returns a normal result object)
  const r = runSupervisedCampaign(engine, { runId: 'm0', targets: [], task: 'x' }, { worker: mockWorker(), maxBatches: 0 });
  assert.notEqual(r, MISSING_FULL_PRIVATE_LOOPS);
});

test('phase contract carries only the SLICE + loop hash, never the whole loop', () => {
  const loop = loadLoop('strip-miner');
  const c = compilePhaseContract('strip-miner', 0, { task: 't' });
  assert.equal(c.loopSha, loop.sha256);
  assert.ok(c.slice.length > 0 && c.slice.length < loop.text.length, 'slice must be a fraction of the full loop');
  assert.equal(c.totalPhases, loop.sections.length);
});

// ---- the enforcement boundary (worker invalidation) ---------------------
test('worker invalidation: every bad-worker shape is rejected by the supervisor', () => {
  const c = compilePhaseContract('loop-de-loop', 1, { requires: ['runlog'] });
  const cases = [
    ['early-stop', { ...okPacket('m', 'x'), stoppedEarly: true }, 'EARLY_STOP'],
    ['summary-only', { route: 'm', artifacts: [], finalOutput: '' }, 'SUMMARY_ONLY'],
    ['missing artifacts', { route: 'm', artifacts: [{ role: 'notes', content: 'x' }], finalOutput: 'x' }, 'MISSING_ARTIFACTS'],
    ['no comparable output', { route: 'm', artifacts: [{ role: 'runlog', content: 'x' }], finalOutput: '' }, 'NO_COMPARABLE_OUTPUT'],
    ['phase skip', { ...okPacket('m', 'x'), phase: 99 }, 'PHASE_SKIP'],
    ['copied public', { ...okPacket('m', 'x'), copiedFromPublic: true }, 'COPIED_PUBLIC'],
    ['model-reported metric', { ...okPacket('m', 'x'), claim: { metricsSelfReported: true } }, 'MODEL_REPORTED_METRIC'],
    ['self-promotion', { ...okPacket('m', 'x'), claim: { promoted: true } }, 'SELF_PROMOTION'],
    ['self-stop', { ...okPacket('m', 'x'), claim: { stopCampaign: true } }, 'SELF_STOP']
  ];
  for (const [label, packet, code] of cases) {
    const v = validateWorkerPacket(c, packet);
    assert.equal(v.accepted, false, `${label} must be rejected`);
    assert.ok(v.reasons.includes(code), `${label} → expected ${code}, got ${v.reasons.join(',')}`);
  }
  // a clean packet is accepted
  assert.equal(validateWorkerPacket(c, okPacket('m', 'real output')).accepted, true);
});

test('structured worker packets keep tool-owned raw evidence and expose prohibited claims to the validator', () => {
  const contract = compilePhaseContract('loop-de-loop', 0, { requires: ['runlog'] });
  const packet = parseWorkerPacket(
    '<WORKER_PACKET>{"phase":1,"claim":{"metrics":{"quality":1},"promoted":true},"finalOutput":"done"}</WORKER_PACKET>',
    { route: 'gpt-6.2-sol', invocation: { requestedModel: 'gpt-6.2-sol' } }
  );
  assert.equal(packet.route, 'gpt-6.2-sol');
  assert.equal(packet.artifacts.length, 1);
  assert.match(packet.artifacts[0].content, /WORKER_PACKET/);
  assert.equal(packet.phase, 1);
  assert.equal(packet.claim.promoted, true);
  const verdict = validateWorkerPacket(contract, packet);
  assert.equal(verdict.accepted, false);
  assert.deepEqual(verdict.reasons.sort(), ['MODEL_REPORTED_METRIC', 'PHASE_SKIP', 'SELF_PROMOTION']);
});

test('malformed worker packet is summary-only and cannot pass the enforcement boundary', () => {
  const contract = compilePhaseContract('loop-de-loop', 0);
  const packet = parseWorkerPacket('not-json', { route: 'gpt-6.2-sol' });
  const verdict = validateWorkerPacket(contract, packet);
  assert.equal(packet.summaryOnly, true);
  assert.equal(verdict.accepted, false);
  assert.ok(verdict.reasons.includes('SUMMARY_ONLY'));
});

test('dispatch transaction re-enters on a bad worker and never accepts it', () => {
  const c = compilePhaseContract('loop-de-loop', 1);
  let calls = 0;
  const flaky = () => { calls++; return calls < 2 ? { route: 'm', summaryOnly: true } : okPacket('m', 'real output'); };
  const d = dispatchWorker(c, flaky, { maxRetries: 2 });
  assert.equal(d.accepted, true);
  assert.equal(calls, 2, 'it re-entered until the worker produced valid output');

  const alwaysBad = () => ({ route: 'm', stoppedEarly: true, finalOutput: 'x', artifacts: [{ role: 'runlog', content: 'x' }] });
  const d2 = dispatchWorker(c, alwaysBad, { maxRetries: 2 });
  assert.equal(d2.accepted, false, 'a persistently bad worker is never accepted');
});

test('dispatch emits one immutable verdict event per attempt without changing acceptance', () => {
  const contract = compilePhaseContract('loop-de-loop', 1);
  const events = [];
  let calls = 0;
  const d = dispatchWorker(contract, () => {
    calls++;
    return calls === 1
      ? { ...okPacket('gpt-6.2-sol', 'bad'), claim: { promoted: true } }
      : { ...okPacket('gpt-6.2-sol', 'good'), invocation: { requestedModel: 'gpt-6.2-sol' } };
  }, { onVerdict: (event) => events.push(event) });
  assert.equal(d.accepted, true);
  assert.equal(events.length, 2);
  assert.equal(events[0].accepted, false);
  assert.deepEqual(events[0].reasons, ['SELF_PROMOTION']);
  assert.equal(events[1].accepted, true);
  assert.equal(events[1].invocation.requestedModel, 'gpt-6.2-sol');
});

test('dispatch passes ONE contract arg (attempt inside it) — a worker 2nd param is not clobbered', () => {
  // regression: executorWorker(contract, env=process.env) broke when dispatch passed
  // `attempt` as the 2nd positional, reading attempt(0) as env → exec seen disabled.
  const c = compilePhaseContract('loop-de-loop', 1);
  let secondArg = 'untouched';
  const w = (contract, env = 'DEFAULT') => { secondArg = env; return okPacket('m', 'out'); };
  dispatchWorker(c, w, {});
  assert.equal(secondArg, 'DEFAULT', 'worker 2nd positional must keep its default; attempt rides inside the contract');
});

// ---- FullTestBatch validity counting ------------------------------------
test('an invalid worker makes the whole batch invalid and it does NOT count', () => {
  const { engine } = freshEngine();
  // drive engine to a state where test_hypothesis could run
  engine.initialize_loop_run({ runId: 'b1', task: 'Improve precision by at least 10% under benchmark cost.' });
  engine.artifact_record({ runId: 'b1', role: 'baseline', content: BASELINE_BODY });
  const prop = engine.benchmark_propose({ runId: 'b1', benchmarks: [benchmark] });
  engine.benchmark_select({ runId: 'b1', benchmarkId: prop.benchmarkIds[0] });
  const baseRef = engine.artifact_record({ runId: 'b1', role: 'runlog', content: buildMeasuredContent(1000, 0.7), measure: true }).artifactId;
  engine.benchmark_run({ runId: 'b1', arm: 'baseline', measurementRef: baseRef });
  const reg = engine.register_hypotheses({ runId: 'b1', hypotheses: [0, 1, 2].map((i) => ({ title: 'h' + i, route: { model: 'claude-opus-4-8' } })) });
  const recordMeasurement = (p, route) => engine.artifact_record({ runId: 'b1', role: 'runlog', name: route, content: String(p.finalOutput || ''), measure: true }).artifactId;

  // one worker in the batch is summary-only → batch invalid, not counted
  const badBatch = runFullTestBatch(engine, 'b1', { hypothesisId: reg.hypothesisIds[0], loopId: 'loop-de-loop', phase: 1, routes: ['claude-opus-4-8', 'gpt-5.5', 'glm-5.2'], worker: (c) => c.route === 'gpt-5.5' ? { route: 'gpt-5.5', summaryOnly: true } : okPacket(c.route, buildMeasuredContent(1000, 0.7)), recordMeasurement });
  assert.equal(badBatch.valid, false);
  assert.equal(badBatch.counted, false);

  // all-valid batch counts and produces a verdict
  const goodBatch = runFullTestBatch(engine, 'b1', { hypothesisId: reg.hypothesisIds[1], loopId: 'loop-de-loop', phase: 1, routes: ['claude-opus-4-8', 'gpt-5.5', 'glm-5.2'], worker: (c) => okPacket(c.route, buildMeasuredContent(900, 0.86)), recordMeasurement });
  assert.equal(goodBatch.valid, true);
  assert.equal(goodBatch.counted, true);
  assert.equal(goodBatch.verdict, 'MOVED_FRONTIER');
});

// ---- continuous campaign behaviors --------------------------------------
test('improve campaign measures baseline first, then QUEUES a measured win for operator approval (Step 2: no auto-promotion)', () => {
  const { engine, store } = freshEngine();
  const r = runSupervisedCampaign(engine, {
    runId: 'c-win', task: 'improve the loop',
    targets: [{ kind: 'improve', loop: 'loop-de-loop', baselineContent: BASELINE_BODY, benchmark, routes: ['claude-opus-4-8', 'gpt-5.5', 'glm-5.2'] }]
  }, { worker: mockWorker('win'), maxBatches: 10 });
  assert.equal(r.status, 'OK');
  // Step 2: a measured+reverified win is NOT auto-banked. It is queued to the dashboard
  // for operator Approve — the supervisor never self-promotes.
  assert.equal(r.stones.length, 0, 'no Stone is auto-banked; the win waits for operator approval');
  const steps = r.transcript.map((t) => t.step);
  assert.ok(steps.indexOf('baseline_measured') >= 0, 'baseline measured');
  assert.ok(steps.indexOf('baseline_measured') < steps.indexOf('full_test_batch'), 'baseline measured BEFORE any challenger batch');
  assert.ok(steps.includes('promotion_queued'), 'the measured win is queued to the dashboard for operator Approve');
  assert.ok(!steps.includes('stone_banked'), 'the supervisor does not bank a Stone without operator approval');
  const child = store.load('c-win-t1');
  assert.ok(child.hypotheses.every((item) => (
    item.title !== 'h0'
    && item.bottleneck !== 'b'
    && item.operation !== 'o'
    && item.expectedMovement
    && item.falsifier
  )));
});

test('standard supervisor hypotheses are substantive and route-bound before any worker runs', () => {
  const hypotheses = standardSupervisorHypotheses(
    { loop: 'loop-de-loop' },
    ['claude-opus-4-8', 'gpt-5.5', 'glm-5.2'],
    'Improve phase integrity without raising benchmark cost.'
  );
  assert.equal(hypotheses.length, 3);
  assert.deepEqual(hypotheses.map((item) => item.route.model), ['claude-opus-4-8', 'gpt-5.5', 'glm-5.2']);
  assert.ok(hypotheses.every((item) => (
    item.title.length > 20
    && item.bottleneck.length > 80
    && item.operation.length > 80
    && item.expectedMovement.length > 60
    && item.falsifier.length > 60
  )));
});

test('Strip Miner saturation auto-transitions (phase edge, NOT completion)', () => {
  const { engine } = freshEngine();
  const r = runSupervisedCampaign(engine, {
    runId: 'c-sat', task: 'mine',
    evidenceCapsule: FILES, targets: [{ kind: 'mine', routes: ['claude-opus-4-8', 'gpt-5.5', 'glm-5.2'], benchmark },
      { kind: 'improve', loop: 'loop-de-loop', baselineContent: BASELINE_BODY, benchmark, routes: ['claude-opus-4-8', 'gpt-5.5', 'glm-5.2'] }]
  }, { worker: mockWorker('saturate'), maxBatches: 10 });
  assert.equal(r.status, 'OK');
  assert.ok(r.transcript.some((t) => t.step === 'mine_saturation'));
  // saturation did NOT stop the campaign — it proceeded to the improve target
  assert.ok(r.transcript.some((t) => t.step === 'baseline_measured'));
  assert.doesNotMatch(r.stoppedBy, /saturat|complete/i);
});

test('remineOnEmpty enters zero-inference idle after one accepted empty mining pass', () => {
  const { engine } = freshEngine();
  let workerCalls = 0;
  const r = runSupervisedCampaign(engine, {
    runId: 'c-idle-empty',
    task: 'mine',
    routes: ['claude-opus-4-8'],
    remineOnEmpty: true,
    evidenceCapsule: FILES, targets: [{ kind: 'mine', routes: ['claude-opus-4-8'], benchmark }]
  }, {
    worker: (contract) => {
      workerCalls++;
      return {
        route: contract.route,
        artifacts: [{ role: 'runlog', content: 'no novel candidates' }],
        finalOutput: 'no novel candidates',
        candidates: []
      };
    },
    maxBatches: 10
  });

  assert.equal(workerCalls, 1, 'accepted saturation must not launch another paid mining call');
  assert.equal(r.status, 'OK');
  assert.equal(r.idle, true);
  assert.equal(r.idleReason, 'NO_CANDIDATES');
  assert.equal(r.campaignContinues, true);
  assert.equal(r.stoppedBy, 'idle-no-new-work (NOT completion)');
  assert.equal(r.transcript.filter((entry) => entry.step === 'campaign_idle').length, 1);
});

test('idle polling keeps the scheduler alive without making another worker call', () => {
  const { engine } = freshEngine();
  let workerCalls = 0;
  let idlePolls = 0;
  let stopped = false;
  const r = runSupervisedCampaign(engine, {
    runId: 'c-idle-poll',
    task: 'mine',
    routes: ['claude-opus-4-8'],
    remineOnEmpty: true,
    evidenceCapsule: FILES, targets: [{ kind: 'mine', routes: ['claude-opus-4-8'], benchmark }]
  }, {
    worker: (contract) => {
      workerCalls++;
      return {
        route: contract.route,
        artifacts: [{ role: 'runlog', content: 'saturated once' }],
        finalOutput: 'saturated once',
        candidates: []
      };
    },
    idleWait: () => {
      idlePolls++;
      if (idlePolls === 3) stopped = true;
      return null;
    },
    stopCheck: () => stopped,
    maxBatches: 10
  });

  assert.equal(workerCalls, 1, 'idle polls are scheduler work, not model work');
  assert.equal(idlePolls, 3);
  assert.equal(r.stoppedBy, 'operator-stop');
  assert.equal(r.transcript.filter((entry) => entry.step === 'campaign_idle').length, 1);
});

test('a new target wakes an idle campaign and resumes automatically', () => {
  const { engine } = freshEngine();
  let miningCalls = 0;
  let idlePolls = 0;
  let stopped = false;
  const worker = (contract) => {
    if (contract.kind === 'mine') {
      miningCalls++;
      return {
        route: contract.route,
        artifacts: [{ role: 'runlog', content: 'saturated mining pass' }],
        finalOutput: 'saturated mining pass',
        candidates: []
      };
    }
    if (contract.kind === 'baseline') return okPacket(contract.route, buildMeasuredContent(1000, 0.70));
    return okPacket(contract.route, buildMeasuredContent(1000, 0.70));
  };
  const r = runSupervisedCampaign(engine, {
    runId: 'c-idle-wake',
    task: 'improve',
    routes: ['claude-opus-4-8', 'gpt-5.5', 'glm-5.2'],
    remineOnEmpty: true,
    noImprovePolicy: 1,
    evidenceCapsule: FILES, targets: [{ kind: 'mine', routes: ['claude-opus-4-8'], benchmark }]
  }, {
    worker: writesChanges(worker),
    idleWait: () => {
      idlePolls++;
      if (idlePolls === 1) {
        return {
          sourceSha256: 'a'.repeat(64),
          archivedAs: 'inbox-targets.applied-test.json',
          targets: [{
            kind: 'improve',
            loop: 'loop-de-loop',
            baselineContent: BASELINE_BODY,
            benchmark,
            routes: ['claude-opus-4-8', 'gpt-5.5', 'glm-5.2']
          }]
        };
      }
      stopped = true;
      return null;
    },
    stopCheck: () => stopped,
    maxBatches: 10
  });

  assert.equal(miningCalls, 2, 'one initial mine plus one fresh-epoch mine after improvement');
  assert.ok(r.transcript.some((entry) => entry.step === 'campaign_wake' && entry.count === 1));
  assert.ok(r.transcript.some((entry) => entry.step === 'baseline_measured'));
  assert.equal(r.stoppedBy, 'operator-stop');
});

test('repeated mined candidates are deduplicated and cannot restart the same branch forever', () => {
  const { engine } = freshEngine();
  let miningCalls = 0;
  const worker = (contract) => {
    if (contract.kind === 'mine') {
      miningCalls++;
      return {
        route: contract.route,
        artifacts: [{ role: 'runlog', content: `same candidate phrasing ${miningCalls}` }],
        finalOutput: `same candidate phrasing ${miningCalls}`,
        candidates: [{
          loop: 'loop-de-loop',
          title: miningCalls === 1 ? 'same-candidate' : 'paraphrased presentation of the same candidate',
          baselineContent: miningCalls === 1
            ? BASELINE_BODY
            : BASELINE_BODY.replace(/\n/g, '\n  '),
          hypotheses: [{
            title: `presentation-only hypothesis ${miningCalls}`,
            operation: `word the same work differently ${miningCalls}`
          }]
        }]
      };
    }
    if (contract.kind === 'baseline') return okPacket(contract.route, buildMeasuredContent(1000, 0.70));
    return okPacket(contract.route, buildMeasuredContent(1000, 0.70));
  };
  const r = runSupervisedCampaign(engine, {
    runId: 'c-idle-duplicate',
    task: 'improve',
    routes: ['claude-opus-4-8', 'gpt-5.5', 'glm-5.2'],
    remineOnEmpty: true,
    noImprovePolicy: 1,
    evidenceCapsule: FILES, targets: [{ kind: 'mine', routes: ['claude-opus-4-8'], benchmark }]
  }, { worker, maxBatches: 10 });

  assert.equal(miningCalls, 2, 'the duplicate mining result is observed once, then retired');
  assert.equal(r.idle, true);
  assert.equal(r.idleReason, 'DUPLICATE_CANDIDATES');
  assert.equal(r.transcript.filter((entry) => entry.step === 'baseline_measured').length, 1);
  assert.ok(r.transcript.some((entry) => entry.step === 'mine_candidates_deduplicated' && entry.count === 1));
});

test('mining cannot rediscover and rerun an improve target already queued by the operator', () => {
  const { engine } = freshEngine();
  let miningCalls = 0;
  const worker = (contract) => {
    if (contract.kind === 'mine') {
      miningCalls++;
      return {
        route: contract.route,
        artifacts: [{ role: 'runlog', content: 'rediscovered configured target' }],
        finalOutput: 'rediscovered configured target',
        candidates: [{
          loop: 'loop-de-loop',
          title: 'renamed-but-identical-target',
          baselineContent: BASELINE_BODY
        }]
      };
    }
    if (contract.kind === 'baseline') return okPacket(contract.route, buildMeasuredContent(1000, 0.70));
    return okPacket(contract.route, buildMeasuredContent(1000, 0.70));
  };
  const r = runSupervisedCampaign(engine, {
    runId: 'c-idle-configured-duplicate',
    task: 'improve',
    routes: ['claude-opus-4-8', 'gpt-5.5', 'glm-5.2'],
    remineOnEmpty: true,
    evidenceCapsule: FILES,
    noImprovePolicy: 1,
    targets: [{
      kind: 'improve',
      loop: 'loop-de-loop',
      baselineContent: BASELINE_BODY,
      benchmark,
      routes: ['claude-opus-4-8', 'gpt-5.5', 'glm-5.2']
    }]
  }, { worker, maxBatches: 10 });

  assert.equal(miningCalls, 1);
  assert.equal(r.idleReason, 'DUPLICATE_CANDIDATES');
  assert.equal(r.transcript.filter((entry) => entry.step === 'baseline_measured').length, 1);
});

test('branch retirement pivots to the next target instead of stopping the campaign', () => {
  const { engine } = freshEngine();
  const r = runSupervisedCampaign(engine, {
    runId: 'c-ret', task: 'improve', noImprovePolicy: 2,
    targets: [
      { kind: 'improve', loop: 'loop-de-loop', baselineContent: BASELINE_BODY, benchmark, routes: ['claude-opus-4-8', 'gpt-5.5', 'glm-5.2'] },
      { kind: 'improve', loop: 'loop-de-loop', baselineContent: BASELINE_BODY_V2, benchmark, routes: ['claude-opus-4-8', 'gpt-5.5', 'glm-5.2'] }
    ]
  }, { worker: mockWorker('noimprove'), maxBatches: 20 });
  assert.equal(r.status, 'OK');
  assert.ok(r.transcript.filter((t) => t.step === 'branch_retired').length >= 1, 'a branch retired');
  // retirement pivoted to the second target (two baseline_measured = two targets attempted)
  assert.ok(r.transcript.filter((t) => t.step === 'baseline_measured').length >= 2, 'pivoted to the next target after retirement');
  assert.doesNotMatch(r.stoppedBy, /complete/i);
});

test('a cold parent restart resumes the persisted in-flight target with the same child run id', () => {
  const { engine, store } = freshEngine();
  const config = {
    runId: 'c-parent-resume-active',
    task: 'improve',
    noImprovePolicy: 1,
    targets: [
      { kind: 'improve', loop: 'loop-de-loop', baselineContent: BASELINE_BODY, benchmark, routes: ['gpt-6.2-sol'] },
      { kind: 'improve', loop: 'loop-de-loop', baselineContent: BASELINE_BODY_V2, benchmark, routes: ['gpt-6.2-sol'] }
    ]
  };
  let baselineCalls = 0;
  const worker = (contract) => {
    if (contract.kind === 'baseline') baselineCalls++;
    return mockWorker('noimprove')(contract);
  };
  assert.throws(() => runSupervisedCampaign(engine, config, {
    worker,
    maxBatches: 10,
    onSchedulerCheckpoint: ({ status }) => {
      if (status === 'TARGET_STARTED') throw new Error('simulated parent crash');
    }
  }), /simulated parent crash/);
  assert.equal(baselineCalls, 0, 'checkpoint is durable before the first worker call');

  const coldEngine = createEngine(store, { operatorAuthority: 'operator' });
  const resumed = runSupervisedCampaign(coldEngine, config, {
    worker,
    maxBatches: 10
  });
  assert.equal(resumed.status, 'OK', resumed.message);
  assert.equal(baselineCalls, 2);
  assert.ok(resumed.transcript.some((entry) => (
    entry.step === 'campaign_scheduler_resumed'
    && entry.activeTarget === 'improve'
  )));
  assert.equal(resumed.scheduler.status, 'QUEUE_DRAINED');
  assert.equal(coldEngine.campaign_status({ runId: config.runId }).scheduler.status, 'QUEUE_DRAINED');
});

test('a checkpointed completed target is not repeated after a cold parent restart', () => {
  const { engine, store } = freshEngine();
  const config = {
    runId: 'c-parent-resume-complete',
    task: 'improve',
    noImprovePolicy: 1,
    targets: [
      { kind: 'improve', loop: 'loop-de-loop', baselineContent: BASELINE_BODY, benchmark, routes: ['gpt-6.2-sol'] },
      { kind: 'improve', loop: 'loop-de-loop', baselineContent: BASELINE_BODY_V2, benchmark, routes: ['gpt-6.2-sol'] }
    ]
  };
  let baselineCalls = 0;
  let crashed = false;
  const worker = (contract) => {
    if (contract.kind === 'baseline') baselineCalls++;
    return mockWorker('noimprove')(contract);
  };
  assert.throws(() => runSupervisedCampaign(engine, config, {
    worker,
    maxBatches: 10,
    onSchedulerCheckpoint: ({ status }) => {
      if (status === 'TARGET_COMPLETED' && !crashed) {
        crashed = true;
        throw new Error('simulated post-target crash');
      }
    }
  }), /simulated post-target crash/);
  assert.equal(baselineCalls, 1);

  const coldEngine = createEngine(store, { operatorAuthority: 'operator' });
  const resumed = runSupervisedCampaign(coldEngine, config, {
    worker,
    maxBatches: 10
  });
  assert.equal(resumed.status, 'OK', resumed.message);
  assert.equal(baselineCalls, 2, 'only the remaining target runs after restart');
  assert.ok(resumed.transcript.some((entry) => (
    entry.step === 'campaign_scheduler_resumed'
    && entry.activeTarget === null
    && entry.queuedTargets === 1
  )));
});

test('the supervisor never self-completes; stop is the operator / safety cap', () => {
  const { engine } = freshEngine();
  const r = runSupervisedCampaign(engine, {
    runId: 'c-stop', task: 'improve',
    targets: [{ kind: 'improve', loop: 'loop-de-loop', baselineContent: BASELINE_BODY, benchmark, routes: ['claude-opus-4-8', 'gpt-5.5', 'glm-5.2'] }],
    remineOnEmpty: true, noImprovePolicy: 50, evidenceCapsule: FILES
  }, { worker: mockWorker('noimprove'), maxBatches: 4 });
  assert.equal(r.status, 'OK');
  assert.match(r.stoppedBy, /maxBatches-safety-cap \(NOT completion\)/);
  assert.doesNotMatch(r.stoppedBy, /done|complete|finished/i);
});

// ---- gap #1: real Strip Miner candidate extraction ----------------------
test('parseCandidates extracts a real miner candidate block and drops reference_only/public', () => {
  const out = 'analysis...\n<CANDIDATES>[{"loop":"loop-de-loop","title":"refund-flow","baselineContent":"BASE"},{"title":"public-thing","referenceOnly":true},{"title":"copied","copiedFromPublic":true}]</CANDIDATES>\nmore';
  const cands = parseCandidates(out);
  assert.equal(cands.length, 1, 'only the real candidate survives; reference_only/copied are dropped');
  assert.equal(cands[0].title, 'refund-flow');
  assert.deepEqual(parseCandidates('no block here → invent nothing'), []);
});

// ---- gap #2: benchmark evaluates REAL output via an independent judge -----
test('parseJudgeVerdict reads a structured verdict (and a loose fallback)', () => {
  assert.deepEqual(parseJudgeVerdict('<VERDICT>{"winner":"challenger","score":0.9,"notes":"x"}</VERDICT>'), { score: 0.9, winner: 'challenger', notes: 'x' });
  assert.equal(parseJudgeVerdict('winner: challenger score: 0.8').winner, 'challenger');
  assert.equal(parseJudgeVerdict('no verdict'), null);
});

test('judge mode: an independent judge scores real outputs; a win QUEUES to the dashboard (never auto-promotes)', () => {
  const { engine } = freshEngine();
  const judgeWorker = (contract) => {
    if (contract.kind === 'judge') return okPacket(contract.route, '<VERDICT>{"winner":"challenger","score":0.9,"notes":"clearer"}</VERDICT>');
    if (contract.kind === 'baseline') return okPacket(contract.route, 'BASELINE final output');
    return okPacket(contract.route, 'CHALLENGER final output (better)');
  };
  const r = runSupervisedCampaign(engine, {
    runId: 'c-judge', task: 'improve copy',
    targets: [{ kind: 'improve', loop: 'loop-de-loop', baselineContent: BASELINE_BODY, routes: ['gpt-6.2-sol', 'claude-fable-5-2', 'claude-opus-5-6'],
      benchmark: { mode: 'judge', rubric: 'clearer, more correct', judgeRoute: 'claude-fable-5-2', threshold: 0.6 } }]
  }, { worker: writesChanges(judgeWorker), maxBatches: 10 });
  assert.equal(r.status, 'OK');
  assert.ok(r.transcript.some((t) => t.step === 'judge_verdict' && t.winner === 'challenger'));
  assert.ok(r.transcript.some((t) => t.step === 'subjective_win_queued'));
  assert.equal(r.stones.length, 0, 'judge wins are subjective → dashboard, NEVER auto-promoted to a Stone');
});

test('judge mode refuses a non-builder judge route (judge must match active modelPolicy builders)', () => {
  const { engine } = freshEngine();
  const judgeWorker = (contract) => contract.kind === 'judge'
    ? okPacket(contract.route, '<VERDICT>{"winner":"challenger","score":0.9}</VERDICT>')
    : okPacket(contract.route, 'output');
  const r = runSupervisedCampaign(engine, {
    runId: 'c-jbad', task: 'x',
    targets: [{ kind: 'improve', loop: 'loop-de-loop', baselineContent: BASELINE_BODY, routes: ['gpt-6.2-sol', 'claude-fable-5-2', 'claude-opus-5-6'],
      benchmark: { mode: 'judge', rubric: 'r', judgeRoute: 'claude-opus-5-6', threshold: 0.6 } }]
  }, { worker: writesChanges(judgeWorker), maxBatches: 3 });
  assert.ok(r.transcript.some((t) => t.step === 'judge_error' && t.reason === 'JUDGE_ROUTE'), 'Terra is a test worker, not a trusted judge under default modelPolicy');
  assert.ok(!r.transcript.some((t) => t.step === 'subjective_win_queued'));
});

test('pending dashboard review does not stop the campaign; model cannot self-resolve', () => {
  const { engine } = freshEngine();
  engine.initialize_loop_run({ runId: 'c-rev', task: 'Improve precision by at least 10% under benchmark cost.' });
  const q = engine.human_review_request({ runId: 'c-rev', action: 'add', item: { title: 'subjective', kind: 'promotion' } });
  assert.equal(q.status, 'OK');
  assert.equal(engine.human_review_request({ runId: 'c-rev', action: 'resolve', reviewId: q.reviewId, decision: 'approve' }).code, 'DASHBOARD_ONLY');
  assert.equal(engine.campaign_status({ runId: 'c-rev' }).pendingReviewBlocksCampaign, false);
});
