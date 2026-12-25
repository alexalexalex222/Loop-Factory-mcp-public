// Public operational view for the local Campaign Console.
//
// This is an allowlist serializer, not a clone-and-redact pass. Arbitrary operator
// text, model output, prompts, artifact bodies, trajectory args/results, environment
// values, notes, loop content, and filesystem paths never enter the returned object.
import { buildScoreMatrix } from './scorecard.mjs';
import { STOP_CONDITION_WARNING } from './constants.mjs';
import { isSafeId, sha256 } from './util.mjs';
import { isDeterministicOracle } from './measure.mjs';
import { reviewDecisionBinding } from './review-decisions.mjs';

const CODE_RE = /^[A-Z][A-Z0-9_]{0,63}$/;
const HASH_RE = /^[a-f0-9]{64}$/i;
const ROUTE_RE = /^[a-z0-9][a-z0-9._+:/-]{0,119}$/i;
const ARG_RE = /^(?:--?[a-z0-9][a-z0-9._-]{0,79}|[a-z0-9][a-z0-9._+=:/-]{0,159})$/i;
const EVENT_RE = /^[a-z][a-z0-9_]{0,63}$/;
function text(value, max = 120) {
  const s = String(value == null ? '' : value).trim();
  return s && !/[\0\r\n]/.test(s) ? s.slice(0, max) : null;
}

function id(value) {
  const s = text(value, 120);
  return s && isSafeId(s) ? s : null;
}

function route(value) {
  const s = text(value, 120);
  return s && ROUTE_RE.test(s) && !s.startsWith('/') && !s.includes('..') ? s : null;
}

function code(value) {
  const s = text(value, 64);
  return s && CODE_RE.test(s) ? s : null;
}

function reason(value) {
  const s = text(value, 120);
  return s && /^[A-Z0-9][A-Z0-9_]{0,119}$/.test(s) ? s : null;
}

function hash(value) {
  const s = text(value, 64);
  return s && HASH_RE.test(s) ? s.toLowerCase() : null;
}

function finite(value) {
  if (value == null || value === '') return null;
  return Number.isFinite(Number(value)) ? Number(value) : null;
}

function integer(value) {
  return Number.isInteger(value) ? value : null;
}

function timestamp(value) {
  const s = text(value, 40);
  return s && /^\d{4}-\d{2}-\d{2}T/.test(s) ? s : null;
}

function safeArg(value) {
  const s = text(value, 160);
  return s && ARG_RE.test(s) && !s.startsWith('/') && !s.includes('..') ? s : '[redacted]';
}

function safeList(values, mapper, max = 20) {
  return (Array.isArray(values) ? values : []).slice(0, max).map(mapper).filter(Boolean);
}

function publicPolicy(state) {
  const policy = state?.config?.modelPolicy || {};
  const banlist = policy.banlist || {};
  return {
    source: text(policy.source, 80),
    primary: route(policy.primary),
    testRoutes: safeList(policy.testRoutes, route, 8),
    builderRoutes: safeList(policy.builderRoutes, route, 8),
    judgeRoute: route(policy.judgeRoute),
    banlist: {
      mode: ['default', 'strict', 'off'].includes(banlist.mode) ? banlist.mode : 'default',
      extraAllowCount: Array.isArray(banlist.extraAllow) ? banlist.extraAllow.length : 0,
      extraDenyCount: Array.isArray(banlist.extraDeny) ? banlist.extraDeny.length : 0
    },
    allowUnknownFrontier: policy.allowUnknownFrontier !== false
  };
}

function publicLoops(state) {
  return Object.entries(state.loops || {}).map(([loopId, loop]) => {
    const evidence = loop && loop.evidence && typeof loop.evidence === 'object' ? loop.evidence : {};
    return {
      id: id(loopId),
      phase: integer(loop?.phaseCursor) ?? 0,
      totalPhases: integer(loop?.totalPhases) ?? 0,
      evidencedPhases: Object.keys(evidence).filter((key) => Array.isArray(evidence[key]) && evidence[key].length > 0).length,
      evidenceItems: Object.values(evidence).reduce((sum, items) => sum + (Array.isArray(items) ? items.length : 0), 0),
      origin: text(loop?.origin, 40)
    };
  }).filter((loop) => loop.id);
}

function publicLanes(state) {
  const campaign = state.campaign || {};
  return {
    activeLaneId: id(campaign.activeLaneId),
    lanes: (Array.isArray(campaign.lanes) ? campaign.lanes : []).slice(0, 50).map((lane) => ({
      id: id(lane.id),
      kind: text(lane.kind, 40),
      loop: id(lane.loop),
      status: text(lane.status, 40),
      noImproveBatches: integer(lane.noImproveBatches) ?? 0,
      since: timestamp(lane.since),
      retiredAt: timestamp(lane.retiredAt)
    })).filter((lane) => lane.id),
    transitions: (Array.isArray(campaign.transitions) ? campaign.transitions : []).slice(-50).map((transition) => ({
      id: id(transition.id),
      ts: timestamp(transition.ts),
      cause: text(transition.cause, 60),
      from: id(transition.from),
      to: id(transition.to),
      loop: id(transition.loop || transition.toLoop)
    }))
  };
}

function publicReceipt(invocation) {
  if (!invocation || typeof invocation !== 'object') return null;
  return {
    requestedModel: route(invocation.requestedModel),
    reportedModel: route(invocation.reportedModel),
    modelSelectionAuthority: text(invocation.modelSelectionAuthority, 60),
    modelIdentityAuthority: text(invocation.modelIdentityAuthority, 60),
    reportedModelMatchesRequest: typeof invocation.reportedModelMatchesRequest === 'boolean'
      ? invocation.reportedModelMatchesRequest
      : null,
    binaryFamily: text(invocation.binaryFamily, 40),
    argv: safeList(invocation.argv, safeArg, 24),
    durationMs: finite(invocation.durationMs),
    exitCode: integer(invocation.exitCode),
    stdoutSha256: hash(invocation.stdoutSha256),
    resultSha256: hash(invocation.resultSha256),
    cliReportedTotalTokens: finite(invocation.tokenUsage),
    tokenUsageAuthority: text(invocation.tokenUsageAuthority, 60),
    isolationStatus: text(invocation.isolation && invocation.isolation.status, 20)
  };
}

function publicVerdicts(state) {
  return (Array.isArray(state.supervisionEvents) ? state.supervisionEvents : []).slice(-100).map((event) => ({
    id: id(event.id),
    ts: timestamp(event.ts),
    type: text(event.type, 60),
    accepted: event.accepted === true,
    code: code(event.code),
    reasons: safeList(event.reasons, code, 12),
    route: route(event.route),
    phase: integer(event.phase),
    workerKind: text(event.workerKind, 60),
    attempt: integer(event.attempt),
    scenario: id(event.scenario),
    invocation: publicReceipt(event.invocation)
  })).filter((event) => event.id);
}

function activityDetail(event, detail) {
  const d = detail && typeof detail === 'object' ? detail : {};
  switch (event) {
    case 'initialized':
      return {
        model: route(d.model),
        policy: text(d.modelPolicySource, 80),
        banlist: text(d.banlistMode, 20),
        mode: text(d.mode, 40)
      };
    case 'loop_start':
    case 'advance_phase':
      return { loop: id(d.loop), phase: integer(d.phase), lane: id(d.lane), laneKind: text(d.laneKind, 40) };
    case 'supervisor_event':
      return {
        id: id(d.id),
        accepted: d.accepted === true,
        code: code(d.code),
        route: route(d.route),
        phase: integer(d.phase),
        scenario: id(d.scenario)
      };
    case 'full_test':
    case 'execute_full_test':
      return {
        id: id(d.id || d.testId),
        hypothesisId: id(d.hypothesisId),
        verdict: code(d.verdict),
        lane: id(d.lane)
      };
    case 'reverify':
      return { testId: id(d.testId), reverified: d.reverified === true };
    case 'promotion':
      return { id: id(d.id), hypothesisId: id(d.hypothesisId), kind: text(d.kind, 60) };
    case 'promotion_review_queued':
    case 'promotion_approved':
      return { reviewId: id(d.reviewId), hypothesisId: id(d.hypothesisId) };
    case 'auto_transition':
      return { cause: text(d.cause, 60), from: id(d.from), to: id(d.to), loop: id(d.toLoop) };
    case 'continuation_required':
    case 'continuation_cleared':
      return { id: id(d.id), source: text(d.source, 60) };
    case 'hypotheses_registered':
      return { count: integer(d.count) };
    case 'baseline_bar_set':
      return {
        artifactOutputTokenEstimate: finite(d.artifactOutputTokenEstimate ?? d.tokenCost),
        cliReceiptTokenCost: finite(d.cliReceiptTokenCost),
        quality: finite(d.quality),
        samples: integer(d.n),
        strategy: text(d.strategy, 40)
      };
    case 'benchmark_frozen':
      return {
        id: id(d.id),
        source: text(d.benchSource, 20),
        partition: text(d.benchPartition, 20)
      };
    case 'real_test_progress':
      return {
        status: code(d.status),
        findingsAccepted: integer(d.findingsAccepted),
        improvementAttempts: integer(d.improvementAttempts),
        invalidAttempts: integer(d.invalidAttempts),
        latestSubRunId: id(d.latestSubRunId)
      };
    default:
      return {};
  }
}

function publicActivity(state) {
  return (Array.isArray(state.log) ? state.log : []).slice(-100).map((entry) => {
    const event = text(entry.event, 64);
    if (!event || !EVENT_RE.test(event)) return null;
    return {
      ts: timestamp(entry.ts),
      event,
      detail: activityDetail(event, entry.detail)
    };
  }).filter(Boolean);
}

function publicScoreMatrix(state) {
  const scoreState = {
    ...state,
    hypotheses: Array.isArray(state.hypotheses) ? state.hypotheses : [],
    tests: Array.isArray(state.tests) ? state.tests : []
  };
  return buildScoreMatrix(scoreState).map((row) => ({
    hypothesisId: id(row.hypothesisId),
    route: route(row.route && row.route.model),
    status: text(row.status, 40),
    measured: row.measured === true,
    artifactOutputTokenEstimate: finite(row.artifactOutputTokenEstimate),
    cliReceiptTokenCost: finite(row.cliReceiptTokenCost),
    quality: finite(row.quality),
    qualityAuthority: text(row.qualityAuthority, 60),
    reverified: row.reverified === true,
    deltaQuality: finite(row.deltaQuality),
    deltaCostPct: finite(row.deltaCostPct),
    verdict: code(row.verdict),
    promotable: row.promotable === true
  })).filter((row) => row.hypothesisId);
}

function publicReviews(state) {
  const items = (Array.isArray(state.humanReviews) ? state.humanReviews : []).slice(0, 100).map((review) => ({
    id: id(review.id),
    ts: timestamp(review.ts),
    status: text(review.status, 20),
    kind: text(review.kind, 40),
    hypothesisId: id(review.hypothesisId),
    evidenceRef: id(review.evidenceRef),
    loopId: id(review.loopId),
    hasLoopContent: typeof review.loopContent === 'string' && review.loopContent.length > 0,
    decisionBindingSha256: reviewDecisionBinding(state, review),
    decisionError: code(review.lastDecisionError?.code),
    decisionErrorAt: timestamp(review.lastDecisionError?.ts)
  })).filter((review) => review.id);
  const pending = items.filter((review) => review.status === 'PENDING').length;
  return {
    pending,
    awaiting: pending,
    queued: 0,
    stale: 0,
    approved: items.filter((review) => review.status === 'APPROVED').length,
    sludge: items.filter((review) => review.status === 'SLUDGE').length,
    items
  };
}

function publicPromotions(state) {
  return (Array.isArray(state.promotions) ? state.promotions : []).slice(-100).map((promotion) => ({
    id: id(promotion.id),
    hypothesisId: id(promotion.hypothesisId),
    kind: text(promotion.kind, 60),
    qualityGain: finite(promotion.deltas && promotion.deltas.qualityGain),
    costRegressionPct: finite(promotion.deltas && promotion.deltas.costRegressionPct)
  })).filter((promotion) => promotion.id);
}

function publicRealTest(state) {
  const config = state?.config?.realTest || {};
  const progress = state?.realTest || {};
  const enabled = config.enabled === true || progress.enabled === true;
  if (!enabled) return { enabled: false };
  const maxFindings = integer(config.maxFindings) ?? 0;
  const maxImprovementAttempts = integer(config.maxImprovementAttempts) ?? 0;
  const findingsAccepted = integer(progress.findingsAccepted) ?? 0;
  const improvementAttempts = integer(progress.improvementAttempts) ?? 0;
  const coverage = (Array.isArray(progress.coverage) ? progress.coverage : []).map((item) => ({
    findingId: id(item.findingId),
    childRunId: id(item.childRunId),
    baselineSha256: hash(item.baselineSha256),
    hypothesisIds: safeList(item.hypothesisIds, id, 2),
    planned: integer(item.planned) ?? 0,
    valid: integer(item.valid) ?? 0,
    invalid: integer(item.invalid) ?? 0,
    status: code(item.status) || 'UNTESTED'
  })).filter((item) => item.findingId);
  const rawValidity = progress.experimentValidity && typeof progress.experimentValidity === 'object'
    ? progress.experimentValidity
    : null;
  const validityDimension = (name) => {
    const dimension = rawValidity && rawValidity[name];
    return {
      status: dimension && ['PASS', 'FAIL', 'N/A'].includes(dimension.status) ? dimension.status : 'UNKNOWN',
      reasons: safeList(dimension && dimension.reasons, (reason) => text(reason, 240), 8)
    };
  };
  return {
    enabled: true,
    status: code(progress.status) || 'PREPARING',
    planApproved: config.planApproved === true,
    planSha256: hash(config.planSha256),
    benchmarkSha256: hash(config.benchmarkSha256),
    benchmarkAuthority: text(config.benchmarkAuthority, 20),
    baselineStrategy: text(config.baselineStrategy, 30),
    parentRunId: id(config.parentRunId),
    latestSubRunId: id(progress.latestSubRunId),
    maxFindings,
    findingsAccepted,
    findingsRejected: integer(progress.findingsRejected) ?? 0,
    findingsTested: integer(progress.findingsTested) ?? 0,
    findingsBlocked: integer(progress.findingsBlocked) ?? 0,
    findingsRemaining: Math.max(0, maxFindings - findingsAccepted),
    maxImprovementAttempts,
    improvementAttempts,
    invalidAttempts: integer(progress.invalidAttempts) ?? 0,
    attemptsPlanned: integer(progress.attemptsPlanned) ?? 0,
    attemptsValid: integer(progress.attemptsValid) ?? 0,
    attemptsInvalid: integer(progress.attemptsInvalid) ?? 0,
    improvementAttemptsRemaining: Math.max(0, maxImprovementAttempts - improvementAttempts),
    benchmarkLocked: progress.benchmarkLocked === true,
    baselineSamples: integer(progress.baselineSamples) ?? 0,
    coverage,
    experimentValidity: {
      execution: validityDimension('execution'),
      targetGrounding: validityDimension('targetGrounding'),
      benchmark: validityDimension('benchmark'),
      isolation: validityDimension('isolation'),
      comparability: validityDimension('comparability'),
      coverage: validityDimension('coverage'),
      promotionSafety: validityDimension('promotionSafety'),
      stateConsistency: validityDimension('stateConsistency'),
      publicationEligible: rawValidity ? rawValidity.publicationEligible === true : false,
      status: rawValidity
        ? (rawValidity.publicationEligible === true ? 'PASS' : 'FAIL')
        : 'UNKNOWN'
    },
    updatedAt: timestamp(progress.updatedAt)
  };
}

export function buildConsoleSnapshot(state) {
  const loops = publicLoops(state);
  const benchmark = state.benchmark || {};
  const baseline = state.baseline || {};
  const continuation = state.continuation || {};
  return {
    schemaVersion: 2,
    generatedAt: timestamp(state.updatedAt),
    stopCondition: STOP_CONDITION_WARNING,
    run: {
      id: id(state.runId),
      status: text(state.status, 40),
      createdAt: timestamp(state.createdAt),
      updatedAt: timestamp(state.updatedAt),
      mode: text(state.task && state.task.mode, 40),
      taskSha256: hash(state.task && state.task.sha256),
      runMode: text(state.config && state.config.runMode, 20),
      activeLoop: id(state.activeLoop),
      parentRunId: id(state.config && state.config.realTest && state.config.realTest.parentRunId)
    },
    policy: publicPolicy(state),
    intake: {
      answerSources: (Array.isArray(state.answers) ? state.answers : []).reduce((counts, answer) => {
        const source = ['operator', 'config', 'default'].includes(answer && answer.source) ? answer.source : 'operator';
        counts[source] = (counts[source] || 0) + 1;
        return counts;
      }, { operator: 0, config: 0, default: 0 })
    },
    continuation: {
      required: continuation.required === true,
      id: id(continuation.id),
      since: timestamp(continuation.since),
      source: text(continuation.source, 60),
      inProgress: continuation.inProgress === true,
      nextTool: text(continuation.next && continuation.next.tool, 80)
    },
    failures: {
      consecutive: integer(state.failures && state.failures.consecutive) ?? 0,
      total: integer(state.failures && state.failures.total) ?? 0,
      patience: integer(state.config && state.config.failurePatience) ?? 0,
      retirementBatches: integer(state.config && state.config.branchRetirementBatches) ?? 0,
      exhaustionFlagged: state.failures && state.failures.exhaustionFlagged === true
    },
    loops,
    campaign: publicLanes(state),
    evidence: {
      baselineLocked: baseline.recorded === true,
      baselineSha256: hash(baseline.sha256),
      benchmarkFrozen: benchmark.frozen === true,
      benchmarkSource: text(benchmark.def && benchmark.def.benchSource, 20),
      benchmarkPartition: text(benchmark.def && benchmark.def.benchPartition, 20),
      benchmarkCases: Array.isArray(benchmark.def && benchmark.def.cases) ? benchmark.def.cases.length : 0,
      deterministicOracle: isDeterministicOracle(benchmark.def && benchmark.def.oracle),
      routeIndependenceRequired: benchmark.def && benchmark.def.routeIndependence === 'required',
      requiredRoutes: integer(benchmark.def && benchmark.def.requiredRoutes),
      integrityOverrideCount: Array.isArray(benchmark.def && benchmark.def.integrityOverride)
        ? benchmark.def.integrityOverride.length
        : (benchmark.def && benchmark.def.integrityOverride ? 1 : 0),
      negativeControl: benchmark.negativeControl ? {
        status: benchmark.negativeControl.passed === false ? 'FAILED_AS_EXPECTED' : 'INVALID',
        source: text(benchmark.negativeControl.source, 20),
        sha256: hash(benchmark.negativeControl.sha256)
      } : null,
      baselineQuality: finite(benchmark.baselineScore && benchmark.baselineScore.quality),
      baselineArtifactOutputTokenEstimate: finite(benchmark.baselineScore
        && (benchmark.baselineScore.artifactOutputTokenEstimate ?? benchmark.baselineScore.tokenCost)),
      baselineCliReceiptTokenCost: finite(benchmark.baselineScore && benchmark.baselineScore.cliReceiptTokenCost),
      baselineQualityAuthority: text(benchmark.baselineScore && benchmark.baselineScore.qualityAuthority, 60),
      baselineSamples: integer(benchmark.baselineScore && benchmark.baselineScore.n) ?? (benchmark.baselineScore ? 1 : 0),
      baselineStdevQuality: finite(benchmark.baselineScore && benchmark.baselineScore.stdevQuality),
      observations: Array.isArray(state.observations) ? state.observations.length : 0,
      artifacts: integer(state.counters && state.counters.artifact) ?? 0,
      evidencedPhases: loops.reduce((sum, loop) => sum + loop.evidencedPhases, 0)
    },
    scoreMatrix: publicScoreMatrix(state),
    verdicts: publicVerdicts(state),
    activity: publicActivity(state),
    reviews: publicReviews(state),
    promotions: publicPromotions(state),
    realTest: publicRealTest(state)
  };
}
