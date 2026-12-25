// One run as a markdown file: everything recorded about it, in the order it is needed.
import { buildScoreMatrix } from './scorecard.mjs';

export function renderReport(state) {
  const matrix = buildScoreMatrix(state);
  const b = state.benchmark || {};
  const lines = [];
  lines.push(`# Loop Factory campaign report`);
  lines.push('');
  lines.push(`- **run**: \`${state.runId}\``);
  lines.push(`- **status**: ${state.realTest && state.realTest.enabled ? state.realTest.status : state.status}  (campaign completion requires the operator)`);
  lines.push(`- **task**: ${state.task.text || '(none)'}`);
  lines.push(`- **mode**: ${state.task.mode}`);
  lines.push(`- **model**: ${state.config.model.primary} (${state.config.model.declared ? 'operator-declared' : 'auto-selected default'})`);
  if (state.config.modelPolicy) {
    const mp = state.config.modelPolicy;
    lines.push(`- **modelPolicy**: source=${mp.source || 'defaults'}; primary=${mp.primary}; test=[${(mp.testRoutes || []).join(', ')}]; builders=[${(mp.builderRoutes || []).join(', ')}]; judge=${mp.judgeRoute}; banlist.mode=${(mp.banlist && mp.banlist.mode) || 'default'}`);
  }
  lines.push(`- **failure patience**: ${state.failures.consecutive}/${state.config.failurePatience} consecutive no-improvement (${state.failures.total} total)${state.failures.exhaustionFlagged ? ' - economic-exhaustion advisory' : ''}`);
  const continuation = state.continuation || { required: false };
  const continuationNext = continuation.next || {};
  lines.push(`- **continuation obligation**: ${continuation.required ? 'REQUIRED' : 'clear'}${continuation.reason ? ` — ${continuation.reason}` : ''}`);
  if (continuation.required) lines.push(`- **required next tool/action**: ${continuationNext.tool || 'continue_run'} — ${continuationNext.reason || 'record the next lane and first action'}`);
  lines.push('');
  lines.push(`## Ask-once`);
  lines.push(`- stored user messages: ${state.userMessages.length} (each sha256-hashed locally)`);
  lines.push(`- questions asked: ${state.questions.length}${state.questions.length ? '' : ' (task was specific enough — none)'}`);
  lines.push(`- answers recorded: ${state.answers.length}`);
  const answerSources = (state.answers || []).reduce((counts, answer) => {
    const source = ['operator', 'config', 'default'].includes(answer && answer.source) ? answer.source : 'operator';
    counts[source] = (counts[source] || 0) + 1;
    return counts;
  }, { operator: 0, config: 0, default: 0 });
  lines.push(`- answerSource: operator=${answerSources.operator}; config=${answerSources.config}; default=${answerSources.default}`);
  lines.push('');
  lines.push(`## Baseline`);
  lines.push(state.baseline.recorded ? `- hash-locked \`${state.baseline.sha256}\` (epoch ${state.baseline.epoch})` : '- not locked');
  lines.push('');
  lines.push(`## Benchmark (frozen scorecard)`);
  if (b.frozen) {
    lines.push(`- **${b.def.name}** — frozen ${b.frozenAt} (epoch ${b.epoch})`);
    lines.push(`- task-value: ${b.def.taskValueDimensions.join(', ')}`);
    lines.push(`- resource/cost: ${b.def.resourceDimensions.join(', ')}`);
    lines.push(`- cases: ${b.def.cases.length} · comparison rule: ${b.def.comparisonRule}`);
    lines.push(b.baselineScore
      ? `- baseline bar: quality ${b.baselineScore.quality}, artifactOutputTokenEstimate ${b.baselineScore.artifactOutputTokenEstimate ?? b.baselineScore.tokenCost}, cliReceiptTokenCost ${b.baselineScore.cliReceiptTokenCost ?? '—'}`
      : '- baseline bar: NOT measured');
  } else {
    lines.push('- not frozen');
  }
  lines.push('');
  const realTest = state.realTest && state.realTest.enabled ? state.realTest : null;
  if (realTest) {
    lines.push('## Finding coverage');
    lines.push(`- findings tested: ${realTest.findingsTested || 0}/${realTest.findingsAccepted || 0}`);
    lines.push(`- attempts: planned ${realTest.attemptsPlanned || 0}; valid ${realTest.attemptsValid || 0}; invalid ${realTest.attemptsInvalid || 0}`);
    lines.push('| finding | child run | baseline sha256 | hypotheses | valid | invalid | status |');
    lines.push('|---------|-----------|-----------------|------------|-------|---------|--------|');
    for (const item of realTest.coverage || []) {
      lines.push(`| ${item.findingId} | ${item.childRunId || '—'} | ${item.baselineSha256 || '—'} | ${(item.hypothesisIds || []).join(', ')} | ${item.valid}/${item.planned} | ${item.invalid} | ${item.status} |`);
    }
    if (!(realTest.coverage || []).length) lines.push('| (none) | | | | | | UNTESTED |');
    lines.push('');
    const validity = realTest.experimentValidity || null;
    lines.push('## Experiment validity');
    for (const key of [
      'execution', 'targetGrounding', 'benchmark', 'isolation',
      'comparability', 'coverage', 'promotionSafety', 'stateConsistency'
    ]) {
      const dimension = validity && validity[key];
      lines.push(`- ${key}: ${dimension && dimension.status || 'UNKNOWN'}${dimension && dimension.reasons && dimension.reasons.length ? ` — ${dimension.reasons.join('; ')}` : ''}`);
    }
    lines.push(`- publicationEligible: ${validity ? validity.publicationEligible === true : false}`);
    lines.push('');
  }
  lines.push(`## Score matrix`);
  lines.push(`_quality authority: \`tool\` = MCP-derived against the frozen oracle (auto-promotable); \`caller→dashboard\` = subjective, human-gated, never auto-promotes._`);
  lines.push('| id | route | quality | artifactOutputTokenEstimate | cliReceiptTokenCost | Δquality | Δcost% | reverified | q-auth | verdict | promotable |');
  lines.push('|----|-------|---------|-----------------------------|---------------------|----------|--------|------------|--------|---------|------------|');
  for (const r of matrix) {
    const qauth = r.qualityAuthority === 'tool-computed' ? 'tool' : r.qualityAuthority ? 'caller→dashboard' : '—';
    lines.push(`| ${r.hypothesisId} | ${r.route && r.route.model || '—'} | ${r.measured ? r.quality : 'unmeasured'} | ${r.artifactOutputTokenEstimate ?? '—'} | ${r.cliReceiptTokenCost ?? '—'} | ${r.deltaQuality ?? '—'} | ${r.deltaCostPct == null ? '—' : (r.deltaCostPct * 100).toFixed(1) + '%'} | ${r.reverified ? 'yes' : 'no'} | ${qauth} | ${r.verdict} | ${r.promotable ? 'yes' : 'no'} |`);
  }
  if (!matrix.length) lines.push('| (none) | | | | | | | | | | |');
  lines.push('');
  lines.push('## Execution evidence');
  let executionRows = 0;
  for (const test of state.tests || []) {
    for (const run of test.agentRuns || []) {
      if (!run.rawArtifactRef && !run.resultArtifactRef) continue;
      executionRows++;
      const requestLabel = run.modelSelectionAuthority === 'explicit-model-flag' ? 'explicit -m flag' : (run.modelSelectionAuthority || 'unknown request');
      lines.push(`- ${test.id}/${run.model}: raw=${run.rawArtifactRef || '—'}; final=${run.resultArtifactRef || '—'}; evaluation=${run.evaluationArtifactRef || '—'}; artifactOutputTokenEstimate=${run.artifactOutputTokenEstimate ?? 'unavailable'}; cliReceiptTokenCost=${run.cliReceiptTokenCost ?? 'unavailable'}; cliReportedTotalTokens=${run.cliReportedTotalTokens ?? 'unavailable'}; durationMs=${run.durationMs ?? 'unavailable'}; isolation=${run.isolation && run.isolation.status || 'UNKNOWN'}; requested via ${requestLabel}; backend-reported model: ${run.reportedModel ?? 'null'}`);
    }
  }
  if (!executionRows) lines.push('- none recorded');
  lines.push('');
  lines.push(`## Promotions (internal champion)`);
  if (state.promotions.length) {
    for (const p of state.promotions) lines.push(`- ${p.id}: ${p.hypothesisId} (${p.kind}) — Δquality ${p.deltas.qualityGain}, Δcost ${(p.deltas.costRegressionPct * 100).toFixed(1)}%. ${p.note}`);
  } else lines.push('- none');
  lines.push('');
  lines.push(`## Human review`);
  lines.push(`- pending: ${state.humanReviews.filter((r) => r.status === 'PENDING').length} · approved: ${state.humanReviews.filter((r) => r.status === 'APPROVED').length} · sludge: ${state.humanReviews.filter((r) => r.status === 'SLUDGE').length}`);
  lines.push('');
  lines.push(`---`);
  lines.push(`*Reproducible from \`${state.runId}/state.json\`. This report is a checkpoint; it does not imply campaign completion. The operator is the only stop condition.*`);
  return lines.join('\n') + '\n';
}
