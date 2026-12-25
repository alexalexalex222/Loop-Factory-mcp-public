// The page a person leaves open while a campaign runs: what is waiting for them, what was
// tried, what happened, and one button that stops everything.
//
// The page served on 127.0.0.1 carries a session token, so it can show the words of a
// proposal and take a decision. The copy saved in the run folder has neither.
import { readFileSync } from 'node:fs';
import { STOP_CONDITION_WARNING } from './constants.mjs';
import { buildConsoleSnapshot } from './console.mjs';
import { lineDiff } from './try/changes.mjs';
import { escapeHtml as esc } from './util.mjs';

const part = (name) => readFileSync(new URL(`./dashboard/${name}`, import.meta.url), 'utf8');
const some = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const number = (value) => (value == null ? 'not known' : Math.round(Number(value)).toLocaleString('en-US'));
const percent = (value) => `${value > 0 ? '+' : ''}${(value * 100).toFixed(1)}%`;
const code = (value, none = 'none') => (value ? `<code>${esc(value)}</code>` : none);
const when = (ts) => (ts ? `<time datetime="${esc(ts)}" data-ago>${esc(ts.slice(0, 16).replace('T', ' '))} UTC</time>` : 'not known');
const facts = (rows) => `<dl class="facts">${rows.map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl>`;

function page({ title, body, token = '', attributes = '' }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="super-loop-decision-token" content="${esc(token)}">
<style>${part('page.css')}</style>
</head>
<body ${attributes}>
<a class="skip" href="#main">Skip to the runs and decisions</a>
${body}
<p class="hush" role="status" data-announce></p>
<script>${part('page.client.js')}</script>
</body>
</html>
`;
}

/** The one switch. While it is off nothing starts, and a worker that is running is ended. */
function stopPanel(stopped, served) {
  const words = stopped
    ? '<p><b>Everything is stopped.</b> No agent is running and none will start.</p>'
    : `<p>${esc(STOP_CONDITION_WARNING)}</p>`;
  if (!served) return `<div class="stop" id="stop" data-live>${words}</div>`;
  const buttons = stopped
    ? '<button type="button" class="button" data-stop="false">Start again</button>'
    : `<button type="button" class="button button--stop" data-stop-ask>Stop everything</button>
      <span class="stop__sure" hidden><span>Any agent that is working is ended now. What it finished is kept.</span>
      <button type="button" class="button button--stop" data-stop="true">Yes, stop everything</button>
      <button type="button" class="button" data-stop-no>Keep going</button></span>`;
  return `<div class="stop" id="stop" data-live>${words}${buttons}</div>`;
}

const top = (left, served) => `<header class="top"><div class="wrap">${left}
  <p class="live" data-connection>${served ? '<span class="live__dot"></span><span data-connection-words>Live</span>' : 'file snapshot'}</p></div></header>`;

// ---------------------------------------------------------------- all the runs

const RUN_WORDS = { INITIALIZED: 'set up, not started', ACTIVE: 'under way' };

export function renderRunSelector(snapshots = [], { decisionToken = '', stopped = false } = {}) {
  const runs = snapshots.filter((snapshot) => snapshot?.run?.id)
    .sort((a, b) => String(b.run.updatedAt || '').localeCompare(String(a.run.updatedAt || '')));
  const waiting = runs.reduce((sum, snapshot) => sum + Number(snapshot.reviews?.awaiting || 0), 0);
  const rows = runs.map((snapshot) => {
    const { run } = snapshot;
    const pending = Number(snapshot.reviews?.awaiting || 0);
    const model = snapshot.policy?.primary;
    const state = snapshot.realTest?.enabled ? snapshot.realTest.status : run.status;
    const words = RUN_WORDS[state] || String(state || 'unknown').toLowerCase().replaceAll('_', ' ');
    const need = pending ? `<b class="need">${pending} pending. Decision required</b>` : 'Nothing needs you';
    return `<li data-run-row data-search="${esc([run.id, model, words, pending ? 'decision required pending' : ''].join(' ').toLowerCase())}">
  <a class="run" href="/?run=${encodeURIComponent(run.id)}">
    <span class="run__name">${esc(run.id)}</span>
    <span>${esc(words)}</span>
    <span>${code(model, 'no model named')}</span>
    <span>${need}</span>
    <span class="run__when">${when(run.updatedAt)}</span>
  </a></li>`;
  }).join('\n');
  const headline = stopped ? 'Everything is stopped.' : waiting ? `${waiting === 1 ? 'One decision is' : `${waiting} decisions are`} waiting for you.` : 'Nothing needs you.';
  return page({
    title: `${waiting ? `(${waiting}) ` : ''}Loop Factory`,
    token: decisionToken,
    attributes: 'data-run-selector',
    body: `${top('<p class="top__name"><b>Loop Factory</b> Campaign runs</p>', Boolean(decisionToken))}
<main id="main" class="wrap" data-run-index>
  <div class="answer" id="answer" data-live data-waiting="${waiting}">
    <h1>${headline}</h1>
    <p>${runs.length ? `${some(runs.length, 'run')} on this computer, the latest first. The newest change was ${when(runs[0].run.updatedAt)}.` : 'No runs on this computer yet. One appears here as soon as an agent sets it up.'}</p>
  </div>
  ${stopPanel(stopped, Boolean(decisionToken))}
  <label class="find" for="runSearch"${runs.length > 5 ? '' : ' hidden'}>Find a run <input id="runSearch" type="search" autocomplete="off" placeholder="name, model or state"></label>
  <ul class="runs" id="runs" data-live>${rows}</ul>
  <p id="noMatch" hidden>No run has that in its name, model or state.</p>
</main>`
  });
}

// ---------------------------------------------------------------- one run

export function renderDashboard(state, { snapshot, decisionToken = '', stopped = false, currentLoop = () => null, savedAt = null, campaign = null } = {}) {
  const view = snapshot || buildConsoleSnapshot(state);
  const served = Boolean(decisionToken);
  const names = served ? wordsFor(state) : { ideas: new Map(), reviews: new Map() };
  const waiting = view.reviews.awaiting;
  const id = view.run.id || 'unknown run';
  return page({
    title: `${waiting ? `(${waiting}) ` : ''}${id} · Loop Factory`,
    token: decisionToken,
    attributes: `data-console-root data-run="${esc(id)}"`,
    body: `${top(`<p class="top__name">${served ? '<a href="/">Loop Factory</a>' : '<b>Loop Factory</b>'} ${esc(id)}</p>`, served)}
<main id="main" class="wrap">
  <div class="answer" id="answer" data-live data-waiting="${waiting}">
    <h1>${headline(view, stopped)}</h1>
    <p>${whatIsHappening(view, campaign)}</p>
  </div>
  ${campaign === 'over' && !stopped ? '' : stopPanel(stopped, served)}
  <p class="notice" data-problem hidden></p>
  <div class="columns">
    <div>
      ${approvalDesk(view, names, served, { currentLoop, savedAt })}
      ${tried(view, names, campaign)}
      ${view.realTest.enabled ? strictTest(view) : ''}
    </div>
    <div>
      ${happened(view, names)}
    </div>
  </div>
  ${finePrint(view)}
</main>`
  });
}

/** The words a person needs to decide. They stay out of the snapshot, so out of any copy that is shared. */
function wordsFor(state) {
  return {
    ideas: new Map((state.hypotheses || []).map((idea) => [idea.id, idea.title])),
    reviews: new Map((state.humanReviews || []).map((review) => [review.id, review]))
  };
}

function headline(view, stopped) {
  const { awaiting, queued } = view.reviews;
  if (awaiting) return `${awaiting === 1 ? 'One change is' : `${awaiting} changes are`} waiting for you.`;
  if (stopped) return 'Everything is stopped.';
  if (queued) return 'Your decision is waiting for the run.';
  return 'Nothing needs you.';
}

function whatIsHappening(view, campaign) {
  const say = [];
  const loop = view.loops.find((one) => one.id === view.run.activeLoop);
  if (campaign === 'over') say.push('This campaign is over.');
  else if (loop) say.push(`It is on ${code(loop.id)}, step ${loop.phase} of ${loop.totalPhases}.`);
  else say.push(RUN_WORDS[view.run.status] ? `The run is ${RUN_WORDS[view.run.status]}.` : `The run is ${esc(String(view.run.status || 'unknown').toLowerCase())}.`);
  const measured = view.scoreMatrix.filter((row) => row.measured);
  if (view.scoreMatrix.length) {
    const better = measured.filter((row) => row.deltaQuality > 0).length;
    say.push(`${campaign ? `${some(measured.length, 'change')} tested` : `${measured.length} of ${some(view.scoreMatrix.length, 'idea')} measured`}${measured.length ? `, ${better} of them better than the original` : ''}.`);
  }
  say.push(`Last change ${when(view.run.updatedAt)}.`);
  if (view.continuation.required && !campaign) say.push(`<span class="soft">Continuation required: the agent still owes a next step${view.continuation.nextTool ? `, ${code(view.continuation.nextTool)}` : ''}.</span>`);
  return say.join(' ');
}

// ---------------------------------------------------------------- the approval desk

const reviewState = (review) => {
  if (review.status === 'APPROVED') return 'APPROVED';
  if (review.status === 'SLUDGE') return 'DENIED';
  if (review.queuedDecision && review.queueBindingValid) return review.queuedDecision === 'approve' ? 'APPROVAL QUEUED' : 'DENIAL QUEUED';
  if (review.queuedDecision) return 'DECISION STALE';
  return 'PENDING';
};
const reviewGroup = (label) => (label.endsWith('QUEUED') ? 'QUEUED' : label === 'DECISION STALE' ? 'PENDING' : label);
const STATE_WORDS = {
  PENDING: 'Waiting for you.',
  'APPROVAL QUEUED': 'Approved by you. The campaign is still running, so it checks this against the evidence again at its next step and then applies it.',
  'DENIAL QUEUED': 'Denied by you. The campaign records it at its next step.',
  'DECISION STALE': 'The evidence changed after you decided, so your answer was not used. Look again.',
  APPROVED: 'Approved, and applied.',
  DENIED: 'Denied. Nothing was changed.'
};
const TONE = { APPROVED: 'good', DENIED: 'bad', PENDING: 'wait', 'DECISION STALE': 'bad' };

function approvalDesk(view, names, served, loops) {
  const { items } = view.reviews;
  const labels = items.map((review) => reviewGroup(reviewState(review)));
  const filters = [['PENDING', 'Waiting'], ['QUEUED', 'Queued'], ['APPROVED', 'Approved'], ['DENIED', 'Denied'], ['ALL', 'All']];
  const start = labels.includes('PENDING') ? 'PENDING' : labels.includes('QUEUED') ? 'QUEUED' : 'ALL';
  const n = (filter) => (filter === 'ALL' ? items.length : labels.filter((label) => label === filter).length);
  return `<section id="operator-review" aria-labelledby="desk">
  <h2 id="desk">Approval desk</h2>
  <p class="soft">An agent can ask, but only you can answer. ${served ? 'Your answer is tied to the evidence on the card: if that changes, the answer is dropped and asked again.' : 'This is a saved copy. Open the live dashboard to see what is proposed and to answer at once.'}</p>
  <div class="filters" id="filters" role="group" aria-label="Which decisions to show" data-start="${start}" data-live${items.length ? '' : ' hidden'}>${filters.map(([filter, name]) => `<button type="button" data-review-filter="${filter}" aria-pressed="${filter === start}">${name} <b>${n(filter)}</b></button>`).join('')}</div>
  <div id="reviews" data-reviews>${[...items].reverse().map((review) => reviewCard(review, view, names, loops)).join('')}</div>
  <p class="empty" id="no-reviews" data-live${items.length ? ' hidden' : ''}>Nothing has been put to you yet.</p>
  <p class="empty" data-none-here hidden>None of those.</p>
  ${served ? '' : '<p class="export"><button type="button" class="button" data-export disabled>Save decisions as a file</button> <button type="button" class="button" data-copy disabled>Copy decisions</button></p>'}
</section>`;
}

function reviewCard(review, view, names, { currentLoop, savedAt }) {
  const label = reviewState(review);
  const settled = review.status !== 'PENDING';
  const queued = label.endsWith('QUEUED');
  const words = names.reviews.get(review.id);
  const row = view.scoreMatrix.find((one) => one.hypothesisId === review.hypothesisId);
  const kind = { promotion: 'Keep this change', 'loop-adoption': 'Install a new version of a loop' }[review.kind] || 'A change';
  const effect = review.hasLoopContent && review.loopId
    ? `The text below is saved as ${code(review.loopId)}. An older version of it is kept. Your own files aren't touched.`
    : review.kind === 'promotion'
      ? 'Your yes is recorded with the result. No text came with this change, so nothing is saved.'
      : 'Your yes is recorded. Nothing else is changed by it.';
  const controls = `<div role="group" aria-label="Your answer to ${esc(words?.title || review.id)}">
      <button type="button" class="button button--yes" data-act="approve" aria-pressed="false"${queued ? ' disabled' : ''}>Approve</button>
      <button type="button" class="button button--no" data-act="sludge" aria-pressed="false"${queued ? ' disabled' : ''}>Deny</button>
    </div>
    <label class="review__why" hidden>Why, if you want to say <textarea class="notes" rows="2"></textarea></label>
    <button type="button" class="button button--send" data-submit disabled>${queued ? 'Decision queued' : 'Choose approve or deny'}</button>`;
  return `<article class="review" id="review-${esc(review.id)}" data-review="${esc(review.id)}" data-review-status="${reviewGroup(label)}" data-review-sha="${esc(review.decisionBindingSha256 || '')}">
  <header><p class="tag tag--${TONE[label] || 'wait'}" data-status>${label}</p><p class="soft">${kind}, asked ${when(review.ts)}</p></header>
  <h3>${esc(words?.title || names.ideas.get(review.hypothesisId) || review.hypothesisId || review.id)}</h3>
  ${words?.summary && !row?.measured ? `<p>${esc(words.summary)}</p>` : ''}
  ${row?.measured ? movement(row, view.evidence, true) : ''}
  <p><b>${settled ? 'What a yes does' : 'If you approve'}:</b> ${effect}</p>
  ${words?.adoption && savedAt ? `<p>Saved as version ${esc(String(words.adoption.version))}. To use it, copy the text from <code>${esc(savedAt(words.adoption.loopId))}</code>.</p>` : ''}
  ${words?.loopContent && review.loopId ? loopText(words.loopContent, words.loopBefore ?? currentLoop(review.loopId)) : ''}
  <details><summary>What the answer is tied to</summary>${facts([
    ['Decision', code(review.id)], ['Idea', code(review.hypothesisId)], ['Evidence', code(review.evidenceRef)],
    ['decision hash', `<code data-review-binding>${esc(review.decisionBindingSha256 || 'none')}</code>`]
  ])}</details>
  <div class="review__answer">
    ${settled ? '' : controls}
    <p class="soft" data-decision-state>${STATE_WORDS[label]}${label === 'PENDING' && review.decisionError ? ` Your last answer was refused by the run (${esc(review.decisionError)}).` : ''}</p>
  </div>
</article>`;
}

function loopText(next, now) {
  if (now === null) return `<details open><summary>The new text, ${some(next.split('\n').length, 'line')}</summary><pre>${esc(next)}</pre></details>`;
  const lines = lineDiff(now, next);
  const changed = lines.filter(([kind]) => kind !== 'same').length;
  return `<details open><summary>What changes in the text: ${some(changed, 'line')}</summary><pre>${lines.map(([kind, text]) => (
    kind === 'same' ? esc(text) : kind === 'new' ? `<ins>+ ${esc(text)}</ins>` : `<del>- ${esc(text)}</del>`)).join('\n')}</pre></details>`;
}

// ---------------------------------------------------------------- what was tried

const outOf = (quality) => (quality == null ? 'nothing yet' : `${Math.round(quality * 1000) / 10} out of 100`);

/** From the original's score to this one, on a line from 0 to 100. */
function movement(row, evidence, withWords = false) {
  const from = evidence.baselineQuality;
  const to = row.quality;
  const at = (value) => `${Math.max(0, Math.min(1, value)) * 100}%`;
  const direction = from == null ? 'level' : to > from ? 'better' : to < from ? 'worse' : 'level';
  const by = Math.round(Math.abs(row.deltaCostPct ?? 0) * 100);
  const length = row.deltaCostPct == null ? '' : by === 0 ? ' The answers are as long as before.' : ` The answers are ${by}% ${row.deltaCostPct > 0 ? 'longer' : 'shorter'}.`;
  const say = from == null ? `It scores <b>${outOf(to)}</b>.` : `It scores <b>${outOf(to)}</b>. The original scores ${outOf(from)}.${length}`;
  const bar = `<div class="move move--${direction}" aria-hidden="true">${from == null ? '' : `<i class="move__from" style="left:${at(from)}"></i><i class="move__span" style="left:${at(Math.min(from, to))};right:calc(100% - ${at(Math.max(from, to))})"></i>`}<i class="move__to" style="left:${at(to)}"></i></div>`;
  return `<div class="movement"><p>${say}${withWords ? ` ${row.reverified ? 'Worked out again from the saved answers, the scores are the same.' : 'The scores have not been worked out again from the saved answers yet.'}` : ''}</p>${bar}</div>`;
}

const VERDICTS = {
  MOVED_FRONTIER: 'better', NO_MEASUREMENT: 'not measured yet', BELOW_THRESHOLD: 'not enough of a gain to count', BELOW_FLOOR: 'worse than the starting point',
  STAGED_TRADEOFF: 'better in one way and worse in another, so it is not put forward', NOT_REVERIFIED: 'not measured again yet', MODEL_REPORTED: 'reported by the agent itself, so it does not count'
};

function tried(view, names, campaign) {
  const measured = view.scoreMatrix.filter((row) => row.measured);
  const rest = view.scoreMatrix.filter((row) => !row.measured);
  const name = (row) => names.ideas.get(row.hypothesisId) || row.hypothesisId;
  const start = view.evidence.baselineQuality;
  return `<section id="tried" data-live aria-labelledby="tried-title">
  <h2 id="tried-title">What was tried</h2>
  <p class="soft">${start == null ? 'The original has not been measured yet.' : `The original scores ${outOf(start)}, over ${some(view.evidence.baselineSamples, 'run')}. Each line runs from 0 to 100, and the open mark is the original.`}</p>
  <ol class="ideas">${measured.map((row) => `<li>
    <h3>${esc(name(row))}</h3>
    ${movement(row, view.evidence)}
    <p class="soft">${code(row.route)}, ${esc(VERDICTS[row.verdict] || String(row.verdict || '').toLowerCase().replaceAll('_', ' '))}, ${row.reverified ? 'scores checked again' : 'scores not checked again'}${row.promotable ? ', ready to keep' : ''}${row.qualityAuthority && row.qualityAuthority !== 'tool-computed' ? ', <b class="need">quality reported by the agent itself, not measured</b>' : ''}</p></li>`).join('')}</ol>
  ${rest.length && !campaign ? `<details><summary>${some(rest.length, 'idea')} not measured yet</summary><ul class="plain">${rest.map((row) => `<li>${esc(name(row))} <span class="soft">${code(row.route)}</span></li>`).join('')}</ul></details>` : ''}
  ${measured.length ? `<details><summary>Score matrix, with the raw numbers</summary><div class="wide" tabindex="0" role="region" aria-label="Score matrix"><table>
    <thead><tr><th>Idea</th><th>Quality</th><th>Change</th><th>Artifact output token estimate</th><th>CLI receipt token cost</th><th>Verdict</th></tr></thead>
    <tbody>${measured.map((row) => `<tr><th>${esc(row.hypothesisId)}</th><td>${row.quality}</td><td>${row.deltaQuality == null ? 'none' : `${row.deltaQuality > 0 ? '+' : ''}${row.deltaQuality}`}</td><td>${number(row.artifactOutputTokenEstimate)}</td><td>${number(row.cliReceiptTokenCost)}</td><td>${esc(row.verdict || '')}</td></tr>`).join('')}</tbody></table></div></details>` : '<p class="empty">Nothing has been measured. The score matrix fills up as ideas are tested.</p>'}
</section>`;
}

// ---------------------------------------------------------------- what happened

const EVENTS = {
  initialized: (d) => `The run was set up${d.model ? ` with ${code(d.model)}` : ''}`,
  ask_once: () => 'The agent asked its questions, once',
  model_confirmation_required: () => 'A model on the avoid list was asked for. It needs your word',
  loop_start: (d) => `Started ${code(d.loop, 'a loop')}`,
  advance_phase: (d) => `Moved to step ${d.phase ?? '?'} of ${code(d.loop, 'the loop')}`,
  auto_transition: (d) => `Moved on to ${code(d.to || d.loop, 'the next loop')}${d.cause ? `, because of ${esc(d.cause.replaceAll('_', ' '))}` : ''}`,
  baseline_bar_set: (d) => `Measured the original: ${outOf(d.quality)}`,
  benchmark_frozen: () => 'Froze the way ideas are measured',
  hypotheses_registered: (d) => `Wrote down ${some(d.count ?? 0, 'idea')} to try`,
  full_test: (d, idea) => `Tested ${idea(d.hypothesisId, 'an idea')}: ${esc(VERDICTS[d.verdict] || String(d.verdict || 'recorded').toLowerCase().replaceAll('_', ' '))}`,
  execute_full_test_invalid: () => 'A test run failed and was not counted',
  reverify: (d) => `Measured ${code(d.testId, 'a test')} again: ${d.reverified ? 'it held' : 'it did not hold'}`,
  promotion_review_queued: (d, idea) => `Asked you about ${idea(d.hypothesisId || d.reviewId, 'a change')}`,
  promotion_approved: (d, idea) => `You approved ${idea(d.hypothesisId || d.reviewId, 'a change')}`,
  promotion: (d, idea) => `Kept ${idea(d.hypothesisId, 'an idea')} as the one to beat`,
  loop_adopted: () => 'Installed a new version of a loop',
  review_decision_rejected: () => 'Refused a decision that no longer matched the evidence',
  supervisor_event: (d) => (d.accepted ? `Accepted a worker's output${d.route ? ` from ${code(d.route)}` : ''}` : `Turned down a worker's output${d.code ? `: ${esc(String(d.code).toLowerCase().replaceAll('_', ' '))}` : ''}`),
  real_test_progress: (d) => `Strict test: ${d.findingsAccepted ?? 0} findings, ${d.improvementAttempts ?? 0} attempts`,
  skill_fetch: () => 'Read a skill',
  artifact_record: () => 'Saved a piece of evidence'
};
const SHOWN = 12;

function happened(view, names) {
  const idea = (id, none) => (names.ideas.has(id) ? `“${esc(names.ideas.get(id))}”` : code(id, none));
  const lines = [];
  for (const entry of [...view.activity].reverse()) {
    if (!EVENTS[entry.event]) continue;
    const words = EVENTS[entry.event](entry.detail, idea);
    const last = lines.at(-1);
    if (last && last.words === words) last.times += 1;
    else lines.push({ words, ts: entry.ts, times: 1 });
  }
  const item = (line) => `<li>${line.words}${line.times > 1 ? `, ${line.times} times` : ''} ${when(line.ts)}</li>`;
  const verdicts = [...view.verdicts].reverse();
  return `<section id="happened" data-live aria-labelledby="happened-title">
  <h2 id="happened-title">What happened</h2>
  ${lines.length ? `<ol class="story">${lines.slice(0, SHOWN).map(item).join('')}</ol>` : '<p class="empty">Nothing yet.</p>'}
  ${lines.length > SHOWN ? `<details><summary>${some(lines.length - SHOWN, 'earlier thing')}</summary><ol class="story">${lines.slice(SHOWN).map(item).join('')}</ol></details>` : ''}
  <details><summary>Supervisor verdict timeline, ${some(verdicts.length, 'verdict')}</summary>${verdicts.length ? `<ol class="story">${verdicts.map((one) => `<li><b class="${one.accepted ? 'yes' : 'need'}">${one.accepted ? 'Accepted' : 'Turned down'}</b> ${code(one.route, 'a worker')}${one.phase == null ? '' : ` at step ${one.phase}`}${one.reasons.length || one.code ? `<br><span class="soft">${esc((one.reasons.length ? one.reasons : [one.code]).join(', '))}</span>` : ''} ${when(one.ts)}${receipt(one.invocation)}</li>`).join('')}</ol>` : '<p class="empty">No worker output has been judged.</p>'}</details>
</section>`;
}

function receipt(run) {
  if (!run) return '';
  return `<details><summary>Receipt</summary>${facts([
    ['Model asked for', code(run.requestedModel)], ['Model reported', code(run.reportedModel, 'not reported')],
    ['Took', run.durationMs == null ? 'not known' : `${(run.durationMs / 1000).toFixed(1)} s`], ['Exit code', run.exitCode ?? 'not known'],
    ['Tokens the CLI reported', number(run.cliReportedTotalTokens)], ['Command', code(run.argv.join(' '), 'not recorded')],
    ['Hash of the output', code(run.stdoutSha256)]
  ])}</details>`;
}

// ---------------------------------------------------------------- the strict test

const CHECKS = {
  execution: 'Every run finished', targetGrounding: 'The evidence is the file it says it is', benchmark: 'The benchmark was locked',
  isolation: 'Workers were shut in', comparability: 'Runs can be compared', coverage: 'Every finding was tested',
  promotionSafety: 'Nothing was kept without you', stateConsistency: 'The record agrees with itself'
};

function strictTest(view) {
  const test = view.realTest;
  const tone = { PASS: 'good', FAIL: 'bad' }[test.experimentValidity.status] || 'wait';
  return `<section id="strict" data-live aria-labelledby="strict-title">
  <h2 id="strict-title">Strict real-test contract</h2>
  <p>${{ PASS: 'Every check on this test holds.', FAIL: 'At least one check on this test fails, so its result should not be published.' }[test.experimentValidity.status] || 'The checks on this test have not been worked out.'} <b class="tag tag--${tone}" id="validityStatus">${esc(test.experimentValidity.status)}</b></p>
  ${facts([
    ['State', esc(String(test.status).toLowerCase().replaceAll('_', ' '))],
    ['Accepted findings', `${test.findingsAccepted} of at most ${test.maxFindings}`],
    ['Valid improvement attempts', `${test.improvementAttempts} of at most ${test.maxImprovementAttempts}`],
    ['Invalid attempts, not counted', test.invalidAttempts]
  ])}
  <h3>Evidence trust</h3>
  <ul class="checks">${Object.entries(CHECKS).map(([key, words]) => {
    const check = test.experimentValidity[key];
    return `<li class="checks--${{ PASS: 'good', FAIL: 'bad', 'N/A': 'none' }[check.status] || 'wait'}"><b>${words}</b> <span>${{ PASS: 'yes', FAIL: 'no', 'N/A': 'does not apply' }[check.status] || 'not known'}</span>${check.reasons.length ? `<p class="soft">${esc(check.reasons.join(' '))}</p>` : ''}</li>`;
  }).join('')}</ul>
  <details><summary>Findings and where they were tested, ${test.coverage.length}</summary>${test.coverage.length ? `<div class="wide" tabindex="0" role="region" aria-label="Findings"><table><thead><tr><th>Finding</th><th>Run</th><th>Valid</th><th>Invalid</th><th>State</th></tr></thead><tbody>${test.coverage.map((item) => `<tr><th>${esc(item.findingId)}</th><td>${esc(item.childRunId || 'none')}</td><td>${item.valid} of ${item.planned}</td><td>${item.invalid}</td><td>${esc(item.status.toLowerCase())}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">No finding has been accepted yet.</p>'}</details>
</section>`;
}

// ---------------------------------------------------------------- the rest

function finePrint(view) {
  const { evidence, policy, campaign, failures } = view;
  const routes = (list) => (list.length ? list.map((one) => code(one)).join(' ') : 'none');
  return `<section class="fine" id="run-control" data-live aria-labelledby="fine-title">
  <h2 id="fine-title">The settings and the measuring</h2>
  <div class="fine__columns">
  <details><summary>Benchmark integrity</summary>${facts([
    ['Starting text', evidence.baselineLocked ? `locked, ${code(evidence.baselineSha256)}` : 'not locked'],
    ['Way of measuring', evidence.benchmarkFrozen ? `frozen, ${some(evidence.benchmarkCases, 'case')}, written by ${esc(evidence.benchmarkSource || 'someone not named')}` : 'not frozen'],
    ['Decided by', evidence.deterministicOracle ? 'a program' : 'a judge, so it waits for you'],
    ['Does it catch a known bad one?', evidence.negativeControl ? (evidence.negativeControl.status === 'INVALID' ? 'no' : 'yes') : 'not checked'],
    ['Quality comes from', esc(evidence.baselineQualityAuthority || 'not measured')],
    ['Rules waived by you', evidence.integrityOverrideCount || 'none'],
    ['Evidence kept', some(evidence.artifacts, 'file')]
  ])}</details>
  <details><summary>Model policy</summary>${facts([
    ['Main model', code(policy.primary)], ['Tests run on', routes(policy.testRoutes)], ['Built by', routes(policy.builderRoutes)],
    ['Judged by', code(policy.judgeRoute)], ['Avoid list', esc(policy.banlist.mode)], ['Set by', esc(policy.source || 'the defaults')]
  ])}</details>
  <details><summary>Loops and where they are</summary>${view.loops.length ? facts(view.loops.map((loop) => [code(loop.id), `step ${loop.phase} of ${loop.totalPhases}, evidence for ${loop.evidencedPhases}`])) : '<p class="empty">No loop has started.</p>'}
  ${campaign.lanes.length ? facts(campaign.lanes.map((lane) => [code(lane.id), `${esc(lane.kind || '')} with ${code(lane.loop)}, ${esc(lane.status || '')}${lane.noImproveBatches ? `, ${some(lane.noImproveBatches, 'test')} without a gain` : ''}`])) : ''}</details>
  <details><summary>Tests without a gain: ${failures.consecutive} in a row</summary>${facts([
    ['In a row', `${failures.consecutive}, advice to move on at ${failures.patience}`], ['In all', failures.total], ['A loop is retired after', some(failures.retirementBatches, 'test')]
  ])}</details>
  </div>
</section>`;
}
