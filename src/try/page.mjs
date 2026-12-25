// Draws one result as one HTML file that works offline and can be sent to anyone.
// The numbers and the words of the answer come from answer.mjs. This file only lays them out.
import { readFileSync } from 'node:fs';
import { AGENTS } from './agents.mjs';
import { answerFrom, named, rangeInWords } from './answer.mjs';
import { lineDiff } from './changes.mjs';
import { RULES } from './math.mjs';

export const part = (name) => readFileSync(new URL(`./page/${name}`, import.meta.url), 'utf8');
const HOME = 'https://github.com/alexalexalex222/Loop-Factory-mcp-public';

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c]);
export const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const sum = (list) => list.reduce((a, b) => a + b, 0);
const mean = (list) => (list.length ? sum(list) / list.length : 0);
const hundred = (share) => Math.round(share * 100);
const clip = (text, width) => (text.length > width ? `${text.slice(0, width).replace(/\s+\S*$/, '')} …` : text);
const words = (text) => text.split(/\s+/).filter(Boolean).length;
const quote = (text) => `“${esc(text.trim())}”`;

export function pageFor({ plan, runs, ended = 'finished', jobs = [] }) {
  const result = answerFrom(plan, runs);
  const say = speaker(plan);
  const told = new Map(plan.jobs.map((job) => [job.id, job.words]));
  const tasks = new Map(jobs.map((job) => [job.id, { ...job, task: told.get(job.id) ?? job.task }]));
  const order = new Map(runs.filter((run) => run.counted).map((run) => [run.key, run.at]).sort((a, b) => (a[1] < b[1] ? -1 : 1)).map(([key], i) => [key, i]));
  const context = { plan, result, say, tasks, when: (run) => (order.size > 1 ? order.get(run.key) / (order.size - 1) : 0) };
  const many = result.answers.length > 1;
  const first = result.answers[0];
  const title = many ? `${result.answers.length} lines tested` : `${first.headline} ${clip(say.tested, 70)}`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(first.range)}">
<meta name="generator" content="Loop Factory">
<style>${part('page.css')}</style>
</head>
<body>
<a class="skip" href="#jobs">Skip to the jobs</a>
<header class="night">
  <div class="wrap">
    ${top(context, ended)}
    ${many ? manyLines(context) : answerBlock(context, first)}
  </div>
</header>
<main>
${many
    ? result.answers.map((answer, i) => lineSection(context, answer, i)).join('\n')
    : `${settleSection(context, first)}\n${jobSection(context, first, 0)}\n${habitSection(context, first)}`}
${limitSection(context, ended)}
${decidedSection(context)}
</main>
<footer class="wrap"><div class="foot">
  <p>${plan.jobs.some((job) => job.set === 'own') ? 'This page shows code from jobs you saved yourself. Look through it before you send it to anyone. ' : ''}The page is one file and asks the network for nothing.</p>
  <a href="${HOME}">Loop Factory</a>
</div></footer>
${settleData(context, first, many)}
<script>${part('page.client.js')}</script>
</body>
</html>
`;
}

/** The few phrases that change with the kind of question. */
function speaker(plan) {
  const obeying = plan.measure.kind === 'look-for';
  const rewrite = plan.question === 'rewrite';
  const trim = plan.question === 'trim';
  const lines = plan.groups.filter((group) => group.kind === 'line');
  const only = lines[0];
  const { it, short, nothing } = named(plan);
  const several = short === 'them';
  const place = `with neutral words in ${short === 'them' ? 'their' : 'its'} place`;
  return {
    obeying,
    rewrite,
    trim,
    tested: rewrite ? `${plan.names[0]} against ${plan.names[1]}` : trim ? `Could ${plan.name} do without ${it}?` : only.from || only.text.trim(),
    it,
    nothing,
    several,
    right: obeying ? 'did it' : 'right',
    yes: obeying ? 'Did it' : 'Came out right',
    no: obeying ? 'Did not do it' : 'Came out wrong',
    group: trim ? { without: `The file without ${short}`, placebo: `The file ${place}`, line: 'The file as it is' } : {
      without: rewrite ? 'With the old file' : plan.groups[0].rules ? 'With your other rules only' : 'With no rules at all',
      placebo: rewrite ? 'With the old file and a placebo' : 'With a placebo',
      line: rewrite ? 'With the new file' : 'With the line'
    }
  };
}

function top({ plan, result }, ended) {
  const groups = plan.groups.length;
  const left = plan.runs - result.counted;
  const early = {
    stopped: 'stopped early by the person running it', limit: 'stopped early by a usage limit',
    'signed-out': 'stopped early because the agent was signed out', model: 'stopped because the model name was not accepted',
    broken: 'stopped early because the agent kept breaking', 'too-easy': 'stopped after one round'
  }[ended];
  return `<p class="top"><b>Loop Factory</b><span>${esc(AGENTS[plan.agent]?.name || plan.agent)}, ${esc(result.model)}</span><span>${
    count(plan.jobs.length, 'job')}, ${groups} groups, ${left ? `${result.counted} of ${plan.runs}` : result.counted} runs${early ? `, ${early}` : ''}</span><span>${day(plan.made)}</span></p>`;
}

export const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// ---- the answer ------------------------------------------------------------------------

function answerBlock(context, answer, level = 1) {
  const { say } = context;
  const long = answer.lineText.trim().length > 150 || say.rewrite || say.trim;
  const tested = say.rewrite || say.trim
    ? `${esc(say.tested)}${say.trim ? context.plan.cut.map((part) => `<span class="tested__part">${esc(clip(part.text, 200))}</span>`).join('') : ''}`
    : answer.line.from ? `${esc(answer.line.from)}: ${quote(clip(answer.lineText, 260))}` : quote(clip(answer.lineText, 420));
  return `<div class="answer">
  <p class="tested${long ? ' tested--long' : ''}">${tested}</p>
  <h${level} class="headline">${esc(answer.headline)}</h${level}>
  <p class="because">${esc(answer.because)}</p>${answer.careful?.length ? `\n  <p class="because">${esc(answer.careful.join(' '))}</p>` : ''}
</div>
${tray(context, answer)}
${ruler(context, answer)}`;
}

/** Jobs run left to right from the ones that nearly always came out right to the ones that never did. */
function inOrderOfEase(answer) {
  const share = (job) => mean([...job.passes.without, ...job.passes.placebo, ...job.passes.line]);
  return [...answer.byJob].sort((a, b) => share(b) - share(a) || a.id.localeCompare(b.id));
}

function tray({ plan, say, when }, answer) {
  const jobs = inOrderOfEase(answer);
  const row = (name, what) => {
    const runs = jobs.flatMap((job) => job.passes[name]);
    const marks = jobs.map((job) => `<span>${Array.from({ length: plan.runsPerJob }, (_, i) => {
      const run = job.groups[name][i];
      return run ? `<i class="m${run.pass ? ' m--yes' : ''}" style="--at:${when(run).toFixed(3)}"></i>` : '<i class="m m--none"></i>';
    }).join('')}</span>`).join('');
    return `<div class="group group--${name}">
    <p class="group__what">${what}</p>
    <p class="group__score"><b>${sum(runs)}</b> of ${runs.length} ${say.right}</p>
    <div class="marks${plan.runsPerJob > 3 ? ' marks--many' : ''}" aria-hidden="true">${marks}</div>
  </div>`;
  };
  const placebo = say.trim ? say.group.placebo : answer.placeboText.length > 90 ? `${say.group.placebo}, ${words(answer.placeboText)} neutral words` : `${say.group.placebo}, such as <q>${esc(answer.placeboText)}</q>`;
  const nudges = jobs.map((job) => `<span>${job.moved > 0 ? '<i class="up"></i>' : job.moved < 0 ? '<i class="down"></i>' : ''}</span>`).join('');
  return `<div class="tray" style="--jobs:${jobs.length}">
  ${row('without', say.group.without)}
  ${row('placebo', placebo)}
  ${row('line', say.group.line)}
  <div class="nudges" aria-hidden="true">${nudges}</div>
  <p class="key">One column for each job, easiest on the left${plan.runsPerJob > 1 ? `, ${plan.runsPerJob} runs deep` : ''}. Filled means ${say.obeying ? 'it did it' : 'the work came out right'}. An arrow means the job went better or worse with ${say.it}.</p>
</div>`;
}

function ruler({ plan, say }, answer) {
  if (!answer.likely) return ''; // too few jobs for a range
  const most = Math.min(1, Math.max(0.3, Math.ceil(Math.max(Math.abs(answer.low), Math.abs(answer.high)) * 10) / 10));
  return `<div class="ruler">
  <p class="ruler__say">${esc(answer.range)}${answer.verdict === 'unclear' && answer.kind === 'too-wide' ? ` Before it started, this test said the smallest change it could notice was ${plan.canNotice} in 100.` : ''}</p>
  ${scale(answer, most, [`${hundred(most)} fewer`, 'no change', `${hundred(most)} more`])}
</div>`;
}

export function scale(answer, most, labels = null, worth = RULES.worthCaringAbout) {
  const at = (share) => `${(((share + most) / (2 * most)) * 100).toFixed(2)}%`;
  const wide = (share) => `${((share / (2 * most)) * 100).toFixed(2)}%`;
  const care = Math.min(worth, most);
  return `<div class="scale" aria-hidden="true">
    <div class="scale__small" style="left:${at(-care)};width:${wide(care * 2)}"></div>
    <div class="scale__line"></div>
    <div class="scale__range" style="left:${at(answer.low)};width:${wide(answer.high - answer.low)}"></div>
    <div class="scale__zero" style="left:50%"></div>
    <div class="scale__middle" style="left:${at(answer.difference)}"></div>
    ${labels ? `<span class="scale__n scale__n--first" style="left:0">${labels[0]}</span><span class="scale__n" style="left:50%">${labels[1]}</span><span class="scale__n scale__n--last" style="left:100%">${labels[2]}</span>` : ''}
  </div>`;
}

// ---- several lines at once -------------------------------------------------------------

const SHORT = { helped: 'helped', hurt: 'hurt', same: 'made no difference we could see' };
const NUMBERS = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];

function manyLines({ result }) {
  const { answers } = result;
  const having = (verdict) => answers.filter((answer) => answer.verdict === verdict).length;
  const number = (n) => NUMBERS[n] || String(n);
  const told = ['helped', 'hurt', 'same'].filter(having).map((verdict) => `${number(having(verdict))} ${SHORT[verdict]}.`);
  const unclear = having('unclear');
  if (!having('helped') && !having('hurt')) told.unshift(`${answers.length === 2 ? 'Neither' : number(0)} of them clearly helped or hurt.`);
  else if (unclear) told.push(`For ${number(unclear).toLowerCase()} we couldn’t tell.`);
  const most = Math.min(1, Math.max(0.3, ...answers.map((answer) => Math.ceil(Math.max(Math.abs(answer.low), Math.abs(answer.high)) * 10) / 10)));
  return `<div class="answer">
  <p class="tested">${number(answers.length)} lines people put in their rules, each against nothing and against a placebo of its own length.</p>
  <h1 class="headline">${esc(told[0])}</h1>
  ${told.length > 1 ? `<p class="because">${esc(told.slice(1).join(' '))}</p>` : ''}
</div>
<ol class="many">${answers.map((answer, i) => `<li><a href="#line-${i + 1}">
  <span class="many__line">${answer.line.from ? esc(answer.line.from) : quote(clip(answer.lineText, 150))}</span>
  <span class="many__verdict">${esc(answer.headline)}</span>
  ${scale(answer, most)}
  <span class="hush">${esc(answer.range)}</span>
</a></li>`).join('')}</ol>
<p class="key key--many">Each bar is where the real difference probably is. The white line is no change. The bars run from ${hundred(most)} fewer jobs in 100 on the left to ${hundred(most)} more on the right.</p>`;
}

function lineSection(context, answer, i) {
  return `<article id="line-${i + 1}">
  <div class="night night--line"><div class="wrap">${answerBlock(context, answer, 2)}</div></div>
  <details class="more"><summary class="wrap">Job by job, with the work side by side</summary>
  ${jobSection(context, answer, i, 3)}
  ${habitSection(context, answer, 3)}
  </details>
</article>`;
}

// ---- how it settled --------------------------------------------------------------------

const CHART = 0.6; // the chart shows 60 points either way; anything further is cut off at the edge
const chartY = (share) => 50 - (Math.max(-CHART, Math.min(CHART, share)) / CHART) * 50;

function settleSection({ result }, answer) {
  const points = result.settled;
  if (!points || answer.jobs < 6) return '';
  const x = (i) => ((i / (points.length - 1)) * 100).toFixed(2);
  const top = points.map((point, i) => `${x(i)},${chartY(point.high).toFixed(2)}`);
  const bottom = points.map((point, i) => `${x(i)},${chartY(point.low).toFixed(2)}`).reverse();
  const middle = points.map((point, i) => `${x(i)},${chartY(point.difference).toFixed(2)}`);
  return `<section aria-labelledby="settle"><div class="wrap">
  <h2 id="settle">What you would have seen if you had stopped sooner</h2>
  <p class="lead">The score was kept hidden until the end. Early on it swings, and it is easy to stop at the moment it says what you hoped.</p>
  <div class="settle">
    <div>
      <div class="chart">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          ${[25, 75].map((y) => `<line class="grid" x1="0" x2="100" y1="${y}" y2="${y}"/>`).join('')}
          <path class="band" d="M${top.join('L')}L${bottom.join('L')}Z"/>
          <line class="zero" x1="0" x2="100" y1="50" y2="50"/>
          <path class="path" d="M${middle.join('L')}"/>
        </svg>
        <p style="top:0">60 better</p><p style="top:50%">no change</p><p style="top:100%">60 worse</p>
        <span class="here" style="left:100%"></span><span class="dot" style="left:100%;top:${chartY(points.at(-1).difference)}%"></span>
      </div>
      <div class="settle__slide"><label class="hush" for="slide">Runs finished</label><input class="slide" id="slide" type="range" min="0" max="${points.length - 1}" value="${points.length - 1}"></div>
    </div>
    <p class="then" aria-live="polite"><b>${esc(pointWords(points.at(-1)).title)}</b><span>${esc(pointWords(points.at(-1)).text)}</span></p>
  </div>
</div></section>`;
}

function pointWords(point) {
  const n = hundred(point.difference);
  return {
    title: `After ${point.runs} runs`,
    text: `${n === 0 ? 'Level' : `${Math.abs(n)} in 100 ${n > 0 ? 'better' : 'worse'}`}. The likely range then was ${rangeInWords(point, '').replace(/ +/g, ' ').trim()}.`
  };
}

function settleData({ result }, answer, many) {
  if (many || !result.settled || answer.jobs < 6) return '';
  const points = result.settled;
  const data = points.map((point, i) => ({ x: Number(((i / (points.length - 1)) * 100).toFixed(2)), y: Number(chartY(point.difference).toFixed(2)), ...pointWords(point) }));
  return `<script type="application/json" id="settling">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>`;
}

// ---- job by job ------------------------------------------------------------------------

function jobSection(context, answer, index, level = 2) {
  const { plan, say } = context;
  const seen = answer.byJob.filter((job) => job.moved !== null);
  const better = seen.filter((job) => job.moved > 0).sort((a, b) => b.moved - a.moved);
  const worse = seen.filter((job) => job.moved < 0).sort((a, b) => a.moved - b.moved);
  const level_ = seen.filter((job) => job.moved === 0);
  const unfinished = answer.byJob.filter((job) => job.moved === null);
  const differs = (a, b) => seen.filter((job) => mean(job.passes[a]) !== mean(job.passes[b])).length;
  const h = (n, text, extra = '') => `<h${n}${extra}>${text}</h${n}>`;
  const list = (title, jobs, show) => (jobs.length ? `<div class="jobs">${h(level + 1, title, ' class="jobs__title"')}${jobs.map((job, i) => jobRow(context, answer, job, index, show && i === 0)).join('')}</div>` : '');
  const id = index ? `jobs-${index + 1}` : 'jobs';
  return `<section aria-labelledby="${id}"><div class="wrap">
  ${h(level, 'Job by job', ` id="${id}"`)}
  <p class="lead">${count(differs('without', 'line'), 'job')} came out differently with ${say.it} than ${say.nothing}. ${count(differs('without', 'placebo'), 'job')} came out differently with the placebo, where there is nothing real to find. That second number is how much luck there is.</p>
  ${heldBack(plan, answer, say)}
  <p class="legend"><span class="t-without" style="--t:var(--none)"><i></i>without</span><span style="--t:var(--placebo)"><i></i>placebo</span><span style="--t:var(--line)"><i></i>${say.it}</span><span><i></i>${say.obeying ? 'did not do it' : 'came out wrong'}</span></p>
  ${list(`Better with ${say.it}: ${better.length}`, better, true)}
  ${list(`Worse with ${say.it}: ${worse.length}`, worse, true)}
  ${list(`No different: ${level_.length}`, level_, false)}
  ${list(`Not finished by every group: ${unfinished.length}`, unfinished, false)}
</div></section>`;
}

/** Shipped jobs come in two sets: tuned to be about half passable, and never looked at. */
function heldBack(plan, answer, say) {
  const of = (set) => answer.byJob.filter((job) => job.set === set && job.moved !== null);
  const held = of('held');
  if (held.length < 3 || !of('tuned').length) return '';
  const n = hundred(mean(held.map((job) => job.moved)));
  return `<p class="lead">${held.length} of the jobs were held back and never used while the test was being built. On those alone ${say.it} ${say.several ? 'were' : 'was'} ${n === 0 ? 'level with the other two groups' : `${Math.abs(n)} in 100 ${n > 0 ? 'better' : 'worse'}`}.</p>`;
}

function jobRow(context, answer, job, index, open) {
  const { tasks, say } = context;
  const info = tasks.get(job.id);
  const dots = `<span class="trio">${['without', 'placebo', 'line'].map((name) => `<span class="t-${name}">${job.passes[name].map((pass) => `<i${pass ? ' class="y"' : ''}></i>`).join('')}<span class="hush">${name === 'line' ? say.it : name}: ${sum(job.passes[name])} of ${job.passes[name].length}.</span></span>`).join('')}</span>`;
  const pair = job.moved ? pairFor(job) : null;
  const id = `${index ? `line-${index + 1}-` : ''}job-${job.id}`;
  return `<details class="job" id="${esc(id)}"${open && pair ? ' open' : ''}>
  <summary><span class="job__title">${esc(job.title)}</span>${dots}</summary>
  <div class="work">
    ${info ? `<div class="task"><b>What the agent was asked</b><p>${esc(info.task)}</p></div>` : ''}
    ${pair ? `<div class="sides">${pair.map(([name, run]) => side(context, answer, name, run)).join('')}</div>`
    : job.moved ? '' : `<p class="did">${job.moved === 0 ? `Every group did equally well here, so there is nothing to put side by side.` : 'Some of these runs were lost, so this job is not in the answer.'}</p>`}
  </div>
</details>`;
}

/** One run from a control group and one with the line that came out differently. */
function pairFor(job) {
  const want = job.moved > 0 ? 1 : 0;
  const line = job.groups.line.find((run) => run.pass === want);
  for (const name of ['without', 'placebo']) {
    const control = job.groups[name].find((run) => run.pass !== want);
    if (line && control) return [[name, control], ['line', line]];
  }
  return null;
}

function side({ say }, answer, name, run) {
  const missed = (run.checks || []).filter((check) => !check.ok);
  return `<div class="side side--${name}">
    <h4>${say.group[name]}</h4>
    <p class="said said--${run.pass ? 'yes' : 'no'}">${run.pass ? say.yes : say.no}</p>
    ${run.pass ? '' : `<ul class="missed">${missed.slice(0, 4).map((check) => `<li>Failed: ${esc(check.name)}</li>`).join('')}${run.tooSlow ? '<li>It ran out of time.</li>' : ''}</ul>`}
    <p class="did">${esc(whatItDid(run))}</p>
    ${run.changes.slice(0, 6).map(fileDiff).join('')}
    ${run.changes.length > 6 ? `<p class="did">And ${run.changes.length - 6} more files.</p>` : ''}
    ${run.said ? `<details class="words"><summary>What it said at the end</summary><p>${esc(clip(run.said, 1800))}</p></details>` : ''}
  </div>`;
}

function whatItDid(run) {
  const did = (kind) => (run.steps || []).filter((step) => step.did === kind).length;
  const edits = did('wrote') + did('edited');
  const said = [
    did('read') ? `opened ${count(did('read'), 'file')}` : '',
    did('ran') ? `ran ${count(did('ran'), 'command')}` : '',
    edits ? `made ${count(edits, 'edit')}` : 'edited nothing'
  ].filter(Boolean).join(', ');
  return `${said[0].toUpperCase()}${said.slice(1)}, ${run.seconds} seconds.`;
}

const AROUND = 2;
const MOST_LINES = 60;

export function fileDiff({ file, was, now }) {
  const lines = lineDiff(was, now);
  const near = lines.map(([kind], i) => kind !== 'same' || lines.slice(Math.max(0, i - AROUND), i + AROUND + 1).some(([other]) => other !== 'same'));
  const out = [];
  let skipped = 0;
  const flush = () => { if (skipped) out.push(`<div class="skip-lines">${count(skipped, 'line')} the same</div>`); skipped = 0; };
  let shown = 0;
  lines.forEach(([kind, text], i) => {
    if (!near[i]) { skipped += 1; return; }
    if (shown >= MOST_LINES) return;
    flush();
    shown += 1;
    out.push(`<div${kind === 'same' ? '' : ` class="${kind}"`}><span>${esc(text) || ' '}</span></div>`);
  });
  flush();
  const cut = near.filter(Boolean).length - shown;
  if (cut > 0) out.push(`<div class="skip-lines">${count(cut, 'more line')}</div>`);
  return `<div class="file"><p>${esc(file)}${was === null ? ' (new)' : now === null ? ' (deleted)' : ''}</p><div class="diff">${out.join('')}</div></div>`;
}

// ---- side information ------------------------------------------------------------------

function habitSection(context, answer, level = 2) {
  const { say } = context;
  if (!answer.jobs) return '';
  const all = (name) => answer.byJob.flatMap((job) => job.groups[name]);
  const groups = { without: all('without'), placebo: all('placebo'), line: all('line') };
  if (Object.values(groups).some((list) => !list.length)) return '';
  const cells = (read) => ['without', 'placebo', 'line'].map((name) => `<td>${name === 'line' ? `<b>${read(name)}</b>` : read(name)}</td>`).join('');
  const share = (habit) => (name) => `${hundred(habit[name])}%`;
  const average = (read) => (name) => Math.round(mean(groups[name].map(read))).toLocaleString('en-US');
  const rows = [
    ...answer.habits.filter((habit) => habit.without || habit.placebo || habit.line).map((habit) => [habit.habit[0].toUpperCase() + habit.habit.slice(1), cells(share(habit))]),
    ['Lines added', cells(average((run) => run.size?.added || 0))],
    ['Seconds', cells(average((run) => run.seconds))],
    ...(groups.line.every((run) => run.tokens) ? [['Tokens written', cells(average((run) => run.tokens?.written || 0))]] : [])
  ];
  const id = `habits-${answer.line.id}`;
  const clear = [
    ...answer.habits.filter((habit) => habit.clear).map((habit) => `With ${say.it} it ${habit.habit} in ${hundred(habit.line)}% of runs, against ${hundred(habit.without)}% ${say.nothing} and ${hundred(habit.placebo)}% with the placebo, and that gap is wider than luck.`),
    ...[['seconds', 'took', 'time'], ['written', 'came back with', 'code']].filter(([key]) => answer[key]?.clear)
      .map(([key, did, what]) => `With ${say.it} a typical job ${did} about ${Math.abs(hundred(answer[key].ratio - 1))}% ${answer[key].ratio > 1 ? 'more' : 'less'} ${what}, and that gap is wider than luck.`)
  ];
  return `<section aria-labelledby="${id}"><div class="wrap">
  <h${level} id="${id}">What it did along the way</h${level}>
  <p class="lead">None of this decides the answer. It shows whether ${say.it} changed how the agent works, even when the result is the same.${clear.length ? ` ${clear.join(' ')}` : ''}</p>
  <table class="table"><thead><tr><th scope="col">Share of runs, or average</th><th scope="col">without</th><th scope="col">placebo</th><th scope="col">${say.it}</th></tr></thead>
  <tbody>${rows.map(([name, tds]) => `<tr><th scope="row">${name}</th>${tds}</tr>`).join('')}</tbody></table>
</div></section>`;
}

function limitSection({ plan, result, say }, ended) {
  const agent = AGENTS[plan.agent]?.name || plan.agent;
  const tuned = plan.jobs.filter((job) => job.set !== 'own').length;
  const limits = [
    `Whether ${say.it} ${say.several ? 'matter' : 'matters'} on your own work. ${tuned ? `These were ${tuned === plan.jobs.length ? '' : 'mostly '}small jobs of ten minutes or less, written for this test.` : 'These were jobs you saved, so this is as close as it gets, but it is still only these.'} Save jobs from your own project with <code>save-case</code> and run it again on those.`,
    `What a different model would do. This was ${esc(result.model)} in ${esc(agent)}, on ${day(plan.made)}.`,
    `Anything smaller than ${plan.canNotice >= 50 ? 'a landslide' : `about ${esc(plan.canNotice)} jobs in 100`}. A test this size was never going to see it.`,
    ...(say.trim ? [`Whether ${say.it} ${say.several ? 'guard' : 'guards'} against something rare. Nothing rare happens in ${plan.jobs.length} small jobs.`] : []),
    `Whether the code is nice to read, or how ${say.it} ${say.several ? 'behave' : 'behaves'} in a long talk with you. A program checked ${say.obeying ? `for the text “${esc(plan.measure.text)}”` : 'whether the work does what was asked'} and nothing else.`,
    ...(plan.alsoReads ? [`${esc(agent)} always reads your own ${esc(plan.alsoReads.file)} as well (${esc(plan.alsoReads.words)} words). It was there in every group, so the comparison is fair, but someone without that file could see something else.`] : []),
    ...(result.setAside.length ? [`${count(result.setAside.length, 'run')} never finished because of the agent or the plan, not ${say.it}. ${result.setAside.length === 1 ? 'It is' : 'They are'} left out.`] : []),
    ...(ended !== 'finished' && ended !== 'too-easy' && result.counted < plan.runs ? [`The test stopped before it was done. ${result.counted} of ${plan.runs} runs are in here, and stopping early makes the range less trustworthy than it says.`] : [])
  ];
  return `<section aria-labelledby="limits"><div class="wrap">
  <h2 id="limits">What this can’t tell you</h2>
  <ul class="limits">${limits.map((text) => `<li>${text}</li>`).join('')}</ul>
</div></section>`;
}

function decidedSection({ plan, say }) {
  const placebos = plan.groups.filter((group) => group.kind === 'placebo');
  const lines = plan.groups.filter((group) => group.kind === 'line');
  const wordings = (group) => (group.versions || [group]).map(({ text }) => esc(clip(text, words(text) > 60 ? 160 : 400))).join(' <b>or</b> ');
  const command = say.trim ? `npx github:alexalexalex222/Loop-Factory-mcp-public trim ${shell(plan.name)} --cut ${plan.cut.map((part) => part.n).join(',')}` : say.rewrite ? `npx github:alexalexalex222/Loop-Factory-mcp-public try ${plan.names.map(shell).join(' ')}`
    : `npx github:alexalexalex222/Loop-Factory-mcp-public try ${lines.map((line) => shell(line.from || line.text)).join(' ')}${say.obeying ? ` --look-for ${shell(plan.measure.text)}` : ''}`;
  const facts = [
    ...placebos.map((placebo) => [placebos.length > 1 ? `Placebo of ${words(placebo.text)} words` : 'The placebo', `${wordings(placebo)}${words(placebo.text) > 60 ? ` (${words(placebo.text)} words each)` : ''}${/[.!?]$/.test(wordings(placebo)) ? '' : '.'}${placebo.versions?.length > 1 ? ' The jobs take turns with these, so no result hangs on one odd sentence.' : ''}`]),
    ['Counts as helped', esc(plan.counts.helped)],
    ['Counts as hurt', esc(plan.counts.hurt)],
    ['Counts as no difference', esc(plan.counts.same)],
    ['Couldn’t tell', esc(plan.counts.unclear)],
    ['The range', esc(plan.counts.range)],
    ['Lost runs', esc(plan.counts.setAside)],
    ['Order', `Shuffled, with the groups taking turns on each job, so a slow hour can’t land on one of them. Up to ${esc(plan.atOnce)} at a time.`],
    ['Fingerprint', `<code>${plan.sha256.slice(0, 16)}</code> of <code>plan.json</code>, saved next to this page.`]
  ];
  return `<section aria-labelledby="decided"><div class="wrap">
  <h2 id="decided">Decided before the first run</h2>
  <dl class="rules">${facts.map(([name, text]) => `<dt>${name}</dt><dd>${text}</dd>`).join('')}</dl>
  <p class="lead lead--after">Every run is saved in <code>runs.jsonl</code> next to this page, with the files it wrote. <code>loop-factory recheck</code> checks all of them again without using a model.</p>
  <div class="copy"><code>${esc(clip(command, 600))}</code><button type="button">Copy</button></div>
</div></section>`;
}

const shell = (text) => `"${text.trim().replace(/([\\"$`])/g, '\\$1')}"`;
