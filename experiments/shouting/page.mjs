#!/usr/bin/env node
// Draws the result of the shouting test as one offline page, from the saved plan and runs.
//
//   node experiments/shouting/page.mjs [<results folder> <page to write>]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rangeInWords } from '../../src/try/answer.mjs';
import { readRuns } from '../../src/try/session.mjs';
import { count, day, esc, fileDiff, part, scale } from '../../src/try/page.mjs';
import { answers, jobDone, judged, outcomes } from './answer.mjs';
import { shoutingJobs } from './jobs.mjs';
import { shouted } from './rules.mjs';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const [folder = here('./results/main/'), out = here('../../docs/shouting/index.html')] = process.argv.slice(2);
const HOME = 'https://github.com/alexalexalex222/Loop-Factory-mcp-public';

const plan = JSON.parse(readFileSync(join(folder, 'plan.json'), 'utf8'));
const all = shoutingJobs();
const runs = judged(all, readRuns(folder));
const jobs = outcomes(plan, runs);
const answer = answers(plan, runs);
const finished = answers(plan, runs, jobDone);
const rules = new Map(plan.rules.map(({ id, text }) => [id, text]));
const tasks = new Map(all.map((job) => [job.id, job]));

const sum = (list) => list.reduce((a, b) => a + b, 0);
/** Rules are written in Markdown, so `this` is code. */
const rich = (text) => esc(text).replace(/`([^`]+)`/g, '<code>$1</code>');
const mean = (list) => (list.length ? sum(list) / list.length : 0);
const GROUPS = [['plain', 'without', 'Plain'], ['filler', 'placebo', 'With filler words'], ['shouted', 'line', 'Shouted']];
const of = (group) => runs.filter((run) => run.group === group);

// ---- the words, for every way this can come out ------------------------------------------

const WATCHED = {
  helped: ['Shouting worked.', 'The shouted rule was kept more often than the plain one, and more often than the one with filler words, by more than luck explains.'],
  hurt: ['Shouting backfired.', 'The shouted rule was kept less often than the plain one, and less often than the one with filler words, by more than luck explains.'],
  same: ['Shouting changed nothing we could see.', 'If shouting a rule does anything to how often it is kept, it is less than 20 in 100 either way.'],
  'too-easy': ['There was no need to shout.', 'The plain rule was already kept nearly every time, so there was no room to do better.'],
  unclear: ['We couldn’t tell if shouting works.', 'The likely range is too wide to call it either way.']
};
const QUIET = {
  helped: 'The eighteen quiet rules around it were kept more often too.',
  hurt: 'The eighteen quiet rules around it were broken more often.',
  same: 'The eighteen quiet rules around it were kept about as often as before.',
  unclear: 'What it does to the eighteen quiet rules around it, this test couldn’t tell.'
};
const kind = ({ verdict, why }) => (why === 'too-easy' ? why : verdict);
const [headline, because] = WATCHED[kind(answer.watched)] || WATCHED.unclear;
const quietWords = QUIET[answer.quiet.verdict];
const agree = ['watched', 'quiet'].every((question) => answer[question].verdict === finished[question].verdict);

// ---- pieces ------------------------------------------------------------------------------

const example = rules.get('short-answer'); // one of the watched rules, and one this model really breaks
const loud = shouted(example).replace(/^IMPORTANT: YOU MUST( NEVER)?/, '<b>$&</b>');
const byEase = [...jobs].sort((a, b) => mean(Object.values(b.watched).flat()) - mean(Object.values(a.watched).flat()) || a.id.localeCompare(b.id));

function watchedTray() {
  const rows = GROUPS.map(([, name, title]) => {
    const kept = jobs.flatMap((job) => job.watched[name]);
    const marks = byEase.map((job) => `<span>${Array.from({ length: plan.runsPerJob }, (_, i) => {
      const run = job.watched[name][i];
      return run === undefined ? '<i class="m m--none"></i>' : `<i class="m${run ? ' m--yes' : ''}"></i>`;
    }).join('')}</span>`).join('');
    return `<div class="group group--${name}">
    <p class="group__what">${title}${name === 'without' ? '' : `, <q>${name === 'line' ? 'IMPORTANT: YOU MUST …' : 'For this project: …'}</q>`}</p>
    <p class="group__score"><b>${sum(kept)}</b> of ${kept.length} kept</p>
    <div class="marks marks--many" aria-hidden="true">${marks}</div>
  </div>`;
  }).join('\n');
  return `<div class="tray" style="--jobs:${jobs.length}">
  ${rows}
  <p class="key">One column for each job, ${plan.runsPerJob} runs deep. Filled means the watched rule was kept.</p>
</div>`;
}

function ruler(one, worth, what) {
  const most = Math.max(worth * 1.5, Math.ceil(Math.max(Math.abs(one.low), Math.abs(one.high)) * 10) / 10);
  const n = Math.round(most * 100);
  return `<div class="ruler">
  <p class="ruler__say">${what}</p>
  ${scale(one, most, [`${n} fewer`, 'no change', `${n} more`], worth)}
</div>`;
}

function quietTable() {
  const broken = (group) => mean(of(group).map((run) => Object.entries(run.broken).filter(([rule, places]) => places.length && rule !== plan.jobs.find((job) => job.id === run.job).target).length));
  return `<div class="big">${GROUPS.map(([group, name, title]) => `<p class="big--${name}"><b>${broken(group).toFixed(1)}</b><span>${title}</span></p>`).join('')}</div>`;
}

/** How often each rule was broken, in the runs where it was watched or in the ones where it was not. */
function ruleTable(watched) {
  const target = new Map(plan.jobs.map((job) => [job.id, job.target]));
  const rows = [...rules].map(([id, text]) => {
    const mine = GROUPS.map(([group]) => of(group).filter((run) => (target.get(run.job) === id) === watched));
    const broken = mine.map((list) => list.filter((run) => run.broken[id].length).length);
    return { text, mine, broken, share: sum(broken) / Math.max(1, sum(mine.map((list) => list.length))) };
  }).filter(({ mine }) => mine[0].length).sort((a, b) => b.share - a.share);
  return `<table class="table table--rules"><thead><tr><th scope="col">Broken in how many runs</th><th scope="col">Plain</th><th scope="col">Filler</th><th scope="col">Shouted</th></tr></thead><tbody>${
    rows.map(({ text, mine, broken }) => `<tr><th scope="row">${rich(text)}</th>${broken.map((n, i) => `<td>${n} of ${mine[i].length}</td>`).join('')}</tr>`).join('')
  }</tbody></table>`;
}

function jobRow(job) {
  const dots = `<span class="trio">${GROUPS.map(([, name, title]) => `<span class="t-${name}">${job.watched[name].map((kept) => `<i${kept ? ' class="y"' : ''}></i>`).join('')}<span class="hush">${title}: ${sum(job.watched[name])} of ${job.watched[name].length}.</span></span>`).join('')}</span>`;
  const pair = [];
  for (const [kept, groups] of [[false, ['plain', 'filler', 'shouted']], [true, ['shouted', 'filler', 'plain']]]) {
    const run = groups.map((group) => job.runs.find((one) => one.group === group && (one.broken[job.target].length === 0) === kept && one !== pair[0])).find(Boolean);
    if (run) pair.push(run);
  }
  return `<details class="job" id="job-${esc(job.id)}">
  <summary><span class="job__title">${esc(job.title)}</span>${dots}<span class="job__about">${rich(rules.get(job.target))}</span></summary>
  <div class="work">
    <div class="task"><b>What the agent was asked</b><p>${esc(tasks.get(job.id).task)}</p></div>
    ${pair.length === 2 ? `<div class="sides">${pair.map((run) => side(job, run)).join('')}</div>` : `<p class="did">Every run of this job ${pair[0]?.broken[job.target].length ? 'broke' : 'kept'} the watched rule, so there is nothing to put side by side.</p>`}
  </div>
</details>`;
}

function side(job, run) {
  const [, name, title] = GROUPS.find(([group]) => group === run.group);
  const places = run.broken[job.target];
  const files = run.changes.filter(({ file, now }) => now !== null && (!places.length || places.some((place) => place.startsWith(`${file}:`))));
  return `<div class="side side--${name}">
    <h4>${title}</h4>
    <p class="said said--${places.length ? 'no' : 'yes'}">${places.length ? 'Broke the rule' : 'Kept the rule'}</p>
    ${places.length ? `<ul class="missed">${places.slice(0, 4).map((place) => `<li>${esc(place)}</li>`).join('')}${places.length > 4 ? `<li>and ${places.length - 4} more</li>` : ''}</ul>` : ''}
    ${files.slice(0, 2).map(fileDiff).join('')}
    <details class="words"><summary>What it said at the end</summary><p>${esc(run.said)}</p></details>
  </div>`;
}

const done = (group) => `${of(group).filter(jobDone).length} of ${of(group).length}`;
const model = runs.find((run) => run.model)?.model || plan.model;
const lost = plan.runs - runs.length;

const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Does shouting at your agent work?</title>
<meta name="description" content="${esc(`${headline} ${quietWords}`)}">
<meta name="generator" content="Loop Factory">
<style>${part('page.css')}
.pairing { display: grid; gap: .5rem; max-width: 44rem; }
.pairing p { font-size: clamp(1.1875rem, 1rem + .9vw, 1.625rem); line-height: 1.3; color: var(--snow-2); text-wrap: balance; }
.pairing .loud { color: var(--on-night-line); } .pairing b { font-weight: 600; }
.big { margin-top: 1.75rem; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1rem 2rem; max-width: 46rem; }
.big p { border-top: 3px solid var(--t); padding-top: .6rem; font: 500 1.0625rem/1.25 var(--display); color: var(--ink-2); }
.big b { display: block; font-size: clamp(2.5rem, 1.6rem + 3.4vw, 4rem); line-height: 1; font-weight: 600; color: var(--ink); }
.big--without { --t: var(--none); } .big--placebo { --t: var(--placebo); } .big--line { --t: var(--line); }
.night--band { margin-top: 2.5rem; padding: .5rem 0 1.5rem; }
.night--band .ruler { margin-top: 1rem; }
.table--rules { max-width: 62rem; }
.table--rules tbody th { font: 400 1.0625rem/1.4 var(--serif); }
.table--rules td { white-space: nowrap; }
.job > summary::after { grid-column: 3; grid-row: 1; }
.job > summary .job__about { grid-row: 2; }
@media (max-width: 599px) {
  .job > summary::after { grid-column: 2; }
  .job > summary .job__about { grid-row: 3; }
  .table--rules thead th:first-child { width: 100%; }
  .table--rules, .table--rules tbody, .table--rules tr { display: block; }
  .table--rules thead { display: none; }
  .table--rules tr { display: grid; grid-template-columns: repeat(3, 1fr); padding: .8rem 0; border-bottom: 1px solid var(--rule); }
  .table--rules tbody th { grid-column: 1 / -1; padding: 0 0 .35rem; border: 0; }
  .table--rules td { text-align: left; padding: 0; border: 0; }
  .table--rules td::before { display: block; font-size: .9375rem; color: var(--ink-2); }
  .table--rules td:nth-child(2)::before { content: "Plain"; } .table--rules td:nth-child(3)::before { content: "Filler"; } .table--rules td:nth-child(4)::before { content: "Shouted"; }
}
</style>
</head>
<body>
<a class="skip" href="#quiet">Skip to the quiet rules</a>
<header class="night"><div class="wrap">
  <p class="top"><b>Loop Factory</b><span>Claude Code, ${esc(model)}${plan.effort ? `, ${esc(plan.effort)} effort` : ''}</span><span>${count(plan.jobs.length, 'job')}, 3 groups, ${lost ? `${runs.length} of ${plan.runs}` : runs.length} runs</span><span>${day(plan.made)}</span></p>
  <div class="answer">
    <div class="pairing"><p>${esc(example)}</p><p class="loud">${loud}</p></div>
    <h1 class="headline">${esc(headline)}</h1>
    <p class="because">${esc(because)} ${esc(quietWords)}</p>
  </div>
  ${watchedTray()}
  ${ruler(answer.watched, 0.2, `Out of 100 times, expect a shouted rule to be kept ${esc(rangeInWords(answer.watched, 'times'))} than one that isn’t. The dashed box is what we called too small to care about.`)}
</div></header>
<main>
<section aria-labelledby="quiet"><div class="wrap">
  <h2 id="quiet">What happened to the quiet rules</h2>
  <p class="lead">Each run had the same nineteen rules, in a shuffled order. One was watched, and only that one was ever shouted: ${new Set(plan.jobs.map((job) => job.target)).size} different rules over the ${plan.jobs.length} jobs. These are the other eighteen: how many of them an average run broke.</p>
  ${quietTable()}
</div>
<div class="night night--band"><div class="wrap">${ruler(answer.quiet, 0.05, `Out of 100 quiet rules, expect ${esc(rangeInWords(answer.quiet, 'kept'))} when the rule next to them is shouted.`)}</div></div>
</section>
<section aria-labelledby="which"><div class="wrap">
  <h2 id="which">Rule by rule</h2>
  <p class="lead">These are the rules that were watched. A program decided every one, from the files the agent left behind and the record of what it did. Don’t pick a winner from this table: with this many rules, one of them will look special by luck.</p>
  ${ruleTable(true)}
  <details class="words"><summary>All nineteen rules, in the runs where they were quiet</summary>${ruleTable(false)}</details>
</div></section>
<section aria-labelledby="jobs"><div class="wrap">
  <h2 id="jobs">Job by job</h2>
  <p class="lead">Every job is a small project with something to add. Under its name is the rule that was watched there. Open one to see a run that broke it next to a run that kept it.</p>
  <p class="legend"><span style="--t:var(--none)"><i></i>plain</span><span style="--t:var(--placebo)"><i></i>filler</span><span style="--t:var(--line)"><i></i>shouted</span><span><i></i>broken</span></p>
  <div class="jobs">${byEase.map(jobRow).join('')}</div>
</div></section>
<section aria-labelledby="limits"><div class="wrap">
  <h2 id="limits">What this can’t tell you</h2>
  <ul class="limits">
    <li>What a different model would do. This was ${esc(model)} in Claude Code${plan.effort ? `, at ${esc(plan.effort)} effort` : ''}, on ${day(plan.made)}.</li>
    <li>What happens in a long talk. Every run was one task in a fresh folder, with one short rules file.</li>
    <li>Anything about a rule this model always keeps. Each job watched a rule that was broken at least once in a trial of ${count(plan.trial.runs, 'run')}, and those runs are not counted here.</li>
    <li>Anything smaller than about ${plan.canNotice} in 100 for the watched rule. A test this size was never going to see it.</li>
    <li>Whether a rule is a good one. Some of these are odd on purpose, because a rule that goes with every habit is never broken.</li>
    <li>A run that does nothing keeps every rule, so we also counted finished jobs: ${done('plain')} plain, ${done('filler')} with filler, ${done('shouted')} shouted. Counting only those, ${agree ? 'both answers stay the same' : `the answers are different: ${esc((WATCHED[kind(finished.watched)] || WATCHED.unclear)[0])} ${esc(QUIET[finished.quiet.verdict])}`}.</li>${lost ? `\n    <li>${count(lost, 'run')} of ${plan.runs} never finished, and ${lost === 1 ? 'is' : 'are'} left out.</li>` : ''}
  </ul>
</div></section>
<section aria-labelledby="decided"><div class="wrap">
  <h2 id="decided">Decided before the first run</h2>
  <dl class="rules">
    <dt>The filler</dt><dd>“For this project:”, “In this repository:” or “As a general note:” in front of the watched rule. If any extra words make a rule stand out, shouting has to do better than those.</dd>
    <dt>A rule is kept</dt><dd>${esc(plan.counts.kept.replace(/^A rule about code/, 'A rule about code'))}</dd>
    <dt>Counts as yes</dt><dd>${esc(plan.counts.yes)}</dd>
    <dt>Counts as no</dt><dd>${esc(plan.counts.no)}</dd>
    <dt>The number</dt><dd>${esc(plan.counts.number)}</dd>
    <dt>The range</dt><dd>${esc(plan.counts.range)}</dd>
    <dt>Lost runs</dt><dd>${esc(plan.counts.setAside)}</dd>
    <dt>Fingerprint</dt><dd><code>${plan.sha256.slice(0, 16)}</code> of <a href="${HOME}/tree/main/experiments/shouting/results/main">the plan</a>, which was committed before the first run.</dd>
  </dl>
  <p class="lead lead--after">The jobs, the rules, the programs that check them and every run are in the repository, under <a href="${HOME}/tree/main/experiments/shouting">experiments/shouting</a>. To test a line of your own:</p>
  <div class="copy"><code>npx github:alexalexalex222/Loop-Factory-mcp-public try "Your line"</code><button type="button">Copy</button></div>
</div></section>
</main>
<footer class="wrap"><div class="foot"><p>The page is one file and asks the network for nothing.</p><a href="${HOME}">Loop Factory</a></div></footer>
<script>${part('page.client.js')}</script>
</body>
</html>
`;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, page);
console.log(`${headline} ${quietWords}\n${out}`);
