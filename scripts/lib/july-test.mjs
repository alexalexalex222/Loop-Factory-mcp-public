// The July 19, 2026 test: one change, a do-nothing rewrite and the original, five runs each,
// on gpt-5.6-sol. This file holds the rules that test was run under and re-derives its result
// from the saved bytes. Nothing here can start a model. `try` is how you run a test like it now.
import { isAbsolute } from 'node:path';
import {
  CASE_RESULTS_ORACLE_KIND_V2,
  evaluateCaseResultsGameability,
  isCaseResultsOracle,
  parseCaseResults,
  scoreCaseResults
} from '../../src/measure.mjs';
import { checkBaselineIntegrity, checkHypothesisIntegrity } from '../../src/baseline-integrity.mjs';
import { parseTokenUsage } from '../../src/executor.mjs';
import { canonicalJson, resolveEvidenceLocator } from '../../src/real-test.mjs';
import { verifyPersistedAgentRun, verifyPersistedProposalRun } from '../../src/run-verifier.mjs';
import { sha256 } from '../../src/util.mjs';

/** The model of the recorded test. It never follows the defaults of the tool. */
const JULY_MODEL = 'gpt-5.6-sol';

export const REAL_TEST_CANARY = Object.freeze({
  maxFindings: 1,
  realHypotheses: 1,
  replicatesPerArm: 5,
  minCases: 6,
  maxCases: 10,
  arms: Object.freeze(['baseline', 'challenger', 'sham']),
  blinded: true,
  retriesPerDispatch: 0,
  promotionEnabled: false
});
const REAL_TEST_CANARY_SCHEDULE = Object.freeze([
  Object.freeze(['baseline', 'challenger', 'sham']),
  Object.freeze(['challenger', 'sham', 'baseline']),
  Object.freeze(['sham', 'baseline', 'challenger']),
  Object.freeze(['baseline', 'sham', 'challenger']),
  Object.freeze(['challenger', 'baseline', 'sham'])
]);

export function buildRealTestCanaryPlan(config = {}) {
  const target = config.target && typeof config.target === 'object' ? config.target : {};
  const hypothesis = target.hypothesis && typeof target.hypothesis === 'object' ? target.hypothesis : {};
  const benchmark = config.benchmark && typeof config.benchmark === 'object' ? config.benchmark : null;
  const evidenceRefs = (Array.isArray(target.evidenceRefs) ? target.evidenceRefs : [])
    .map((item) => ({
      path: item && item.path || null,
      locator: item && item.locator || null
    }))
    .sort((a, b) => `${a.path}:${a.locator}`.localeCompare(`${b.path}:${b.locator}`));
  const identity = {
    findingId: target.findingId || null,
    baselineSha256: typeof target.baselineContent === 'string' ? sha256(target.baselineContent) : null,
    hypothesisSha256: sha256(canonicalJson(hypothesis)),
    shamSha256: typeof target.shamContent === 'string' ? sha256(target.shamContent) : null,
    benchmarkSha256: benchmark ? sha256(canonicalJson(benchmark)) : null
  };
  const blindSeed = sha256(canonicalJson(identity));
  const blindLabels = Object.fromEntries(REAL_TEST_CANARY.arms.map((arm) => [
    arm,
    `arm-${sha256(`${blindSeed}:${arm}`).slice(0, 12)}`
  ]));
  const basis = {
    schemaVersion: 1,
    profile: 'one-finding-three-arm-canary',
    model: JULY_MODEL,
    ...identity,
    evidenceRefs,
    evidenceManifest: (Array.isArray(config.evidenceManifest) ? config.evidenceManifest : [])
      .map((item) => ({
        path: item && item.path || null,
        bytes: Number.isInteger(item && item.bytes) ? item.bytes : null,
        sha256: item && item.sha256 || null
      }))
      .sort((a, b) => String(a.path).localeCompare(String(b.path))),
    routes: Array.isArray(config.routes) ? config.routes : [],
    contract: {
      ...REAL_TEST_CANARY,
      blindLabels,
      schedule: REAL_TEST_CANARY_SCHEDULE.map((row) => [...row])
    }
  };
  return { ...basis, sha256: sha256(canonicalJson(basis)) };
}

export function validateRealTestCanaryConfig(config = {}) {
  const errors = [];
  const target = config.target && typeof config.target === 'object' ? config.target : {};
  const hypothesis = target.hypothesis && typeof target.hypothesis === 'object' ? target.hypothesis : {};
  const benchmark = config.benchmark && typeof config.benchmark === 'object' ? config.benchmark : null;
  const routes = Array.isArray(config.routes) ? config.routes : [];
  const evidenceSources = Array.isArray(config.evidenceSources) ? config.evidenceSources : [];
  const evidenceManifest = Array.isArray(config.evidenceManifest) ? config.evidenceManifest : [];
  const evidenceCapsule = Array.isArray(config.evidenceCapsule) ? config.evidenceCapsule : [];
  const evidenceRefs = Array.isArray(target.evidenceRefs) ? target.evidenceRefs : [];
  const cases = Array.isArray(benchmark && benchmark.cases) ? benchmark.cases : [];
  const oracleCases = Array.isArray(benchmark && benchmark.oracle && benchmark.oracle.cases)
    ? benchmark.oracle.cases
    : [];
  const plan = buildRealTestCanaryPlan(config);
  if (config.model !== JULY_MODEL) errors.push(`model must be ${JULY_MODEL}`);
  if (routes.length !== REAL_TEST_CANARY.replicatesPerArm
    || routes.some((route) => route !== JULY_MODEL)) {
    errors.push(`canary routes must contain exactly ${REAL_TEST_CANARY.replicatesPerArm} ${JULY_MODEL} entries`);
  }
  if (!/^finding-\d{3}$/.test(String(target.findingId || ''))) errors.push('canary target requires one immutable findingId');
  if (!checkBaselineIntegrity(target.baselineContent).ok) errors.push('canary target requires a valid immutable baselineContent');
  if (!checkBaselineIntegrity(target.shamContent).ok
    || String(target.shamContent || '') === String(target.baselineContent || '')) {
    errors.push('canary target requires a distinct, floor-valid shamContent');
  }
  if (!checkHypothesisIntegrity(hypothesis, [hypothesis]).ok) errors.push('canary target requires one substantive hypothesis');
  if (!benchmark || benchmark.oracle?.kind !== CASE_RESULTS_ORACLE_KIND_V2
    || !isCaseResultsOracle(benchmark.oracle)) {
    errors.push('canary benchmark must use case-results-v2');
  }
  if (cases.length < REAL_TEST_CANARY.minCases || cases.length > REAL_TEST_CANARY.maxCases) {
    errors.push(`canary benchmark must contain ${REAL_TEST_CANARY.minCases}-${REAL_TEST_CANARY.maxCases} cases`);
  }
  if (oracleCases.length !== cases.length) errors.push('canary visible cases and hidden oracle cases must have identical counts');
  const visibleCaseIds = cases.map((item) => String(item && item.id || ''));
  const oracleCaseIds = oracleCases.map((item) => String(item && item.caseId || ''));
  if (new Set(visibleCaseIds).size !== visibleCaseIds.length
    || new Set(oracleCaseIds).size !== oracleCaseIds.length
    || visibleCaseIds.some((caseId) => !caseId || !oracleCaseIds.includes(caseId))) {
    errors.push('canary visible and oracle case IDs must be unique and identical');
  }
  const groups = new Set(oracleCases.map((item) => String(item && item.group || '')));
  for (const required of ['target', 'control']) {
    if (!groups.has(required)) errors.push(`canary oracle requires at least one ${required} case`);
  }
  if (/\[(?:OPERATOR|REPLACE|REAL_|CASE_|ORACLE_|SUBSTANTIAL|EXPECTED)|PLACEHOLDER|TODO/i.test(canonicalJson({
    target,
    benchmark
  }))) {
    errors.push('canary target and benchmark must not contain unresolved placeholders');
  }
  if (!evidenceSources.length || new Set(evidenceSources).size !== evidenceSources.length) {
    errors.push('canary evidenceSources must contain unique repository-relative paths');
  }
  const manifestByPath = new Map();
  for (const item of evidenceManifest) {
    const path = String(item && item.path || '');
    if (!path || isAbsolute(path) || path.includes('\0') || path.split(/[\\/]/).includes('..')
      || !Number.isInteger(item && item.bytes) || item.bytes < 0
      || !/^[a-f0-9]{64}$/i.test(String(item && item.sha256 || ''))
      || manifestByPath.has(path)) {
      errors.push(`invalid canary evidenceManifest entry: ${path || '<missing>'}`);
      continue;
    }
    manifestByPath.set(path, item);
  }
  if (evidenceManifest.length !== evidenceSources.length
    || evidenceSources.some((path) => !manifestByPath.has(path))) {
    errors.push('canary evidenceManifest must seal every evidenceSources path exactly once');
  }
  const capsuleByPath = new Map();
  for (const item of evidenceCapsule) {
    const path = String(item && item.path || '');
    const content = item && typeof item.content === 'string' ? item.content : null;
    const sealed = manifestByPath.get(path);
    if (!sealed || content == null || capsuleByPath.has(path)
      || Buffer.byteLength(content) !== sealed.bytes
      || sha256(Buffer.from(content)) !== String(sealed.sha256 || '').toLowerCase()) {
      errors.push(`canary evidenceCapsule does not match the sealed manifest: ${path || '<missing>'}`);
      continue;
    }
    capsuleByPath.set(path, item);
  }
  if (evidenceCapsule.length !== evidenceManifest.length) {
    errors.push('canary evidenceCapsule must include every sealed source');
  }
  if (!evidenceRefs.length) {
    errors.push('canary target requires at least one evidenceRef');
  } else {
    for (const ref of evidenceRefs) {
      const path = String(ref && ref.path || '');
      const locator = String(ref && ref.locator || '').trim();
      const source = capsuleByPath.get(path);
      if (!source || !locator || !resolveEvidenceLocator(source.content, locator)) {
        errors.push(`canary evidenceRef does not resolve inside the sealed capsule: ${path || '<missing>'}`);
      }
    }
  }
  if (config.approvedPlanSha256 !== plan.sha256) errors.push('canary plan is not operator-approved');
  return { ok: errors.length === 0, errors, plan };
}

export function evaluateRealTestCanaryOutcome(input = {}) {
  const baseline = Array.isArray(input.baseline) ? input.baseline : [];
  const challenger = Array.isArray(input.challenger) ? input.challenger : [];
  const sham = Array.isArray(input.sham) ? input.sham : [];
  const gates = input.gates && typeof input.gates === 'object' ? input.gates : {};
  const seriesValid = [baseline, challenger, sham].every((series) => (
    series.length === REAL_TEST_CANARY.replicatesPerArm
    && series.every((row) => Number.isFinite(row && row.targetQuality)
      && Number.isFinite(row && row.controlQuality))
  ));
  const pairedTargetWins = seriesValid
    ? challenger.filter((row, index) => row.targetQuality > baseline[index].targetQuality).length
    : 0;
  const shamWins = seriesValid
    ? sham.filter((row, index) => row.targetQuality > baseline[index].targetQuality).length
    : 0;
  const controlRegressions = seriesValid
    ? challenger.filter((row, index) => row.controlQuality < baseline[index].controlQuality).length
    : REAL_TEST_CANARY.replicatesPerArm;
  const requiredGates = [
    'scorerFixtures',
    'receipts',
    'isolation',
    'schemaIdentity',
    'stateConsistency'
  ];
  const failedGates = requiredGates.filter((name) => gates[name] !== true);
  const pass = seriesValid
    && failedGates.length === 0
    && pairedTargetWins >= 4
    && shamWins === 0
    && controlRegressions === 0;
  return {
    status: pass ? 'PASS' : 'FAIL',
    promotionEnabled: false,
    seriesValid,
    pairedTargetWins,
    shamWins,
    controlRegressions,
    failedGates,
    reasons: [
      ...(!seriesValid ? ['Each arm must contain exactly five paired target/control measurements.'] : []),
      ...(pairedTargetWins < 4 ? ['The challenger must beat baseline on target cases in at least four of five paired evaluations.'] : []),
      ...(shamWins > 0 ? ['The irrelevant-edit sham beat baseline and the harness remains gameable.'] : []),
      ...(controlRegressions > 0 ? ['The challenger regressed at least one paired control evaluation.'] : []),
      ...failedGates.map((gate) => `Required canary gate failed: ${gate}.`)
    ]
  };
}

function oracleForGroup(oracle, group) {
  return {
    ...oracle,
    cases: (oracle?.cases || []).filter((item) => item.group === group)
  };
}

function groupQuality(content, oracle, group) {
  const grouped = oracleForGroup(oracle, group);
  const expected = new Set(grouped.cases.map((item) => String(item.caseId)));
  const parsed = parseCaseResults(content, { allowProposalWrappers: false });
  if (!parsed.ok || grouped.cases.length === 0) return null;
  const subset = parsed.results.filter((row) => expected.has(String(row?.caseId || '')));
  return scoreCaseResults(`<CASE_RESULTS>${JSON.stringify(subset)}</CASE_RESULTS>`, grouped);
}

function expectedCanarySchedule(plan) {
  return (plan?.contract?.schedule || []).flatMap((row, replicate) => (
    row.map((armRole, position) => ({
      armRole,
      blindArm: plan.contract.blindLabels[armRole],
      replicate,
      position
    }))
  ));
}

function verificationFailure(runId, reason) {
  const base = {
    schemaVersion: 1,
    runId,
    status: 'FAIL',
    experimentValid: false,
    gates: {
      scorerFixtures: false,
      receipts: false,
      isolation: false,
      schemaIdentity: false,
      stateConsistency: false
    },
    reasons: [reason]
  };
  return { ...base, evidenceSha256: sha256(canonicalJson(base)) };
}

export function verifyCanaryRun(store, runId) {
  const state = store.load(runId);
  if (!state || state.kind !== 'real-test-canary') {
    return verificationFailure(runId, 'canary state is missing or has the wrong kind');
  }
  const oracle = state.benchmark?.oracle;
  const evaluations = Array.isArray(state.evaluations) ? state.evaluations : [];
  const proposalCheck = state.proposal
    ? verifyPersistedProposalRun(store, runId, state.proposal)
    : { ok: false, reasons: ['proposal record is missing'], checks: {} };
  const evaluationChecks = evaluations.map((record) => ({
    record,
    verification: verifyPersistedAgentRun(store, runId, record)
  }));
  const scorerCheck = evaluateCaseResultsGameability(oracle);
  const scorerFixtures = scorerCheck.ok === true
    && oracleForGroup(oracle, 'target').cases.length > 0
    && oracleForGroup(oracle, 'control').cases.length > 0;
  const receipts = proposalCheck.ok
    && evaluationChecks.length === REAL_TEST_CANARY.arms.length * REAL_TEST_CANARY.replicatesPerArm
    && evaluationChecks.every((item) => item.verification.ok);
  const isolation = proposalCheck.checks?.isolation === true
    && proposalCheck.checks?.strictLaunch === true
    && evaluationChecks.every((item) => (
      item.verification.checks?.isolation === true
      && item.verification.checks?.strictLaunch === true
    ));

  const expectedCaseIds = (oracle?.cases || []).map((item) => String(item.caseId)).sort();
  const schemaHashes = new Set(evaluations.map((item) => item.outputSchemaSha256).filter(Boolean));
  let measurementMatches = true;
  let schemaRowsMatch = true;
  for (const record of evaluations) {
    const artifact = store.readArtifact(runId, record.evaluationArtifactRef);
    const raw = store.readArtifact(runId, record.rawArtifactRef);
    const parsed = artifact ? parseCaseResults(artifact.content, { allowProposalWrappers: false }) : null;
    const ids = parsed?.ok ? parsed.results.map((row) => String(row?.caseId || '')).sort() : [];
    if (canonicalJson(ids) !== canonicalJson(expectedCaseIds)) schemaRowsMatch = false;
    const recomputed = artifact ? {
      tokenCost: raw ? parseTokenUsage(raw.content) : null,
      quality: scoreCaseResults(artifact.content, oracle),
      targetQuality: groupQuality(artifact.content, oracle, 'target'),
      controlQuality: groupQuality(artifact.content, oracle, 'control')
    } : null;
    if (!recomputed
      || recomputed.tokenCost !== record.tokenCost
      || recomputed.quality !== record.quality
      || recomputed.targetQuality !== record.targetQuality
      || recomputed.controlQuality !== record.controlQuality) {
      measurementMatches = false;
    }
  }
  const schemaIdentity = evaluations.length > 0
    && schemaHashes.size === 1
    && schemaRowsMatch
    && measurementMatches;

  const schedule = expectedCanarySchedule(state.plan);
  const actualSchedule = evaluations.map((item) => ({
    armRole: item.armRole,
    blindArm: item.blindArm,
    replicate: item.replicate,
    position: item.position
  }));
  const armCounts = Object.fromEntries(REAL_TEST_CANARY.arms.map((arm) => [
    arm,
    evaluations.filter((item) => item.armRole === arm).length
  ]));
  const stateConsistency = state.status === 'QUEUE_DRAINED'
    && state.plan?.sha256 === state.approvedPlanSha256
    && canonicalJson(actualSchedule) === canonicalJson(schedule)
    && Object.values(armCounts).every((count) => count === REAL_TEST_CANARY.replicatesPerArm)
    && state.promotion?.enabled === false
    && state.promotion?.recorded === false;

  const gates = {
    scorerFixtures,
    receipts,
    isolation,
    schemaIdentity,
    stateConsistency
  };
  const series = Object.fromEntries(REAL_TEST_CANARY.arms.map((arm) => [
    arm,
    evaluations
      .filter((item) => item.armRole === arm)
      .sort((a, b) => a.replicate - b.replicate)
      .map((item) => ({
        targetQuality: item.targetQuality,
        controlQuality: item.controlQuality,
        tokenCost: item.tokenCost,
        artifactRef: item.evaluationArtifactRef
      }))
  ]));
  const outcome = evaluateRealTestCanaryOutcome({
    baseline: series.baseline,
    challenger: series.challenger,
    sham: series.sham,
    gates
  });
  const experimentValid = Object.values(gates).every(Boolean);
  const reasons = [
    ...(!scorerFixtures ? [`scorer fixture gate failed: ${scorerCheck.reason || 'target/control groups missing'}`] : []),
    ...(!receipts ? ['one or more proposal/evaluation receipts failed direct verification'] : []),
    ...(!isolation ? ['one or more strict launches or transcripts failed isolation verification'] : []),
    ...(!schemaIdentity ? ['evaluation schemas, case identities, or re-derived measurements diverged'] : []),
    ...(!stateConsistency ? ['persisted schedule, counts, plan approval, or no-promotion state is inconsistent'] : [])
  ];
  const base = {
    schemaVersion: 1,
    runId,
    status: experimentValid ? 'PASS' : 'FAIL',
    experimentValid,
    gates,
    armCounts,
    series,
    outcome,
    failedReceipts: [
      ...(!proposalCheck.ok ? [{ kind: 'proposal', reasons: proposalCheck.reasons }] : []),
      ...evaluationChecks
        .filter((item) => !item.verification.ok)
        .map((item) => ({
          kind: 'evaluation',
          artifactRef: item.record.evaluationArtifactRef,
          reasons: item.verification.reasons
        }))
    ],
    reasons
  };
  return { ...base, evidenceSha256: sha256(canonicalJson(base)) };
}
