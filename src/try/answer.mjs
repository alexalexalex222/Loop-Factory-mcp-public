// Turns a plan and its finished runs into an answer, in numbers and in words.
// Everything the terminal, the page and the MCP tool say about a result comes from here.
import { compare, compareAmounts } from './math.mjs';

const TEST_FILE = /(^|\/)(tests?|__tests__|spec)\/|\.(test|spec)\.\w+$/i;

export function answerFrom(plan, runs) {
  const counted = [...new Map(runs.filter((run) => run.counted).toReversed().map((run) => [run.key, run])).values()].toReversed(); // each planned run once, the first time it counted
  const at = new Map();
  for (const run of counted) {
    const key = `${run.job}/${run.group}`;
    if (!at.has(key)) at.set(key, []);
    at.get(key).push(run);
  }
  const of = (job, group) => at.get(`${job.id}/${group}`) || [];
  const lines = plan.groups.filter((group) => group.kind === 'line');

  const answers = lines.map((line) => {
    const placebo = plan.groups.find((group) => group.id === line.placebo);
    const jobs = plan.jobs.map((job) => {
      const groups = { without: of(job, 'without'), placebo: of(job, placebo.id), line: of(job, line.id) };
      const passes = Object.fromEntries(Object.entries(groups).map(([name, list]) => [name, list.map((run) => run.pass)]));
      return { id: job.id, title: job.title, set: job.set, groups, passes, moved: movedBy(passes) };
    });
    const math = compare(jobs.map((job) => ({ id: job.id, ...job.passes })), { tested: lines.length });
    const amount = (read) => compareAmounts(jobs.map((job) => ({
      line: job.groups.line.map(read), controls: [...job.groups.without, ...job.groups.placebo].map(read)
    })));
    return {
      line, placebo, ...math, byJob: jobs,
      seconds: amount((run) => run.seconds),
      tokens: amount((run) => (run.tokens ? run.tokens.read + run.tokens.written : 0)),
      written: amount((run) => (run.size ? run.size.added + run.size.removed : 0)),
      habits: habitsOf(jobs, lines.length),
      ...words({ plan, math, line, placebo })
    };
  });
  return {
    answers,
    counted: counted.length,
    setAside: setAside(plan, runs),
    tooSlow: counted.filter((run) => run.tooSlow).length,
    model: mostCommon(counted.map((run) => run.model).filter(Boolean)) || plan.model,
    cost: counted.every((run) => typeof run.cost === 'number') && counted.length ? counted.reduce((sum, run) => sum + run.cost, 0) : null,
    settled: answers.length === 1 ? settling(plan, counted, answers[0]) : null
  };
}

function movedBy({ without, placebo, line }) {
  if (!without.length || !placebo.length || !line.length) return null;
  const mean = (list) => list.reduce((sum, n) => sum + n, 0) / list.length;
  return mean(line) - (mean(without) + mean(placebo)) / 2;
}

/** Runs that never got their go, after the second try. */
function setAside(plan, runs) {
  const done = new Set(runs.filter((run) => run.counted).map((run) => run.key));
  const lost = new Map(runs.filter((run) => !run.counted && !done.has(run.key)).map((run) => [run.key, run]));
  return [...lost.values()].map((run) => ({ job: run.job, group: run.group, problem: run.problem, text: run.text }));
}

function mostCommon(values) {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) || 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/** What the agent visibly did, whether or not the job came out right. */
export function habitsIn(run) {
  const edits = (run.steps || []).filter((step) => ['wrote', 'edited'].includes(step.did)).map((step) => step.what);
  const firstTest = edits.findIndex((file) => TEST_FILE.test(file));
  const firstWork = edits.findIndex((file) => !TEST_FILE.test(file));
  return {
    'touched the tests': (run.changes || []).some((change) => TEST_FILE.test(change.file)),
    'wrote a test before the fix': firstTest >= 0 && (firstWork < 0 || firstTest < firstWork),
    'ran the tests': (run.steps || []).some((step) => step.did === 'ran' && /\btest\b/.test(step.what)),
    'ended with a question': /\?\s*$/.test((run.said || '').trim())
  };
}

function habitsOf(jobs, tested) {
  const names = ['without', 'placebo', 'line'];
  const each = jobs.map((job) => ({ id: job.id, ...Object.fromEntries(names.map((name) => [name, job.groups[name].map(habitsIn)])) }));
  const habits = Object.keys(habitsIn({}));
  return habits.map((habit) => {
    const seen = each.map((job) => ({ id: job.id, ...Object.fromEntries(names.map((name) => [name, job[name].map((run) => Number(run[habit]))])) }));
    const share = (name) => { const list = seen.flatMap((job) => job[name]); return list.length ? list.reduce((sum, n) => sum + n, 0) / list.length : 0; };
    // The same bar as for the answer: ahead of both controls, or behind both, by more than luck.
    const clear = ['helped', 'hurt'].includes(compare(seen, { tested: tested * habits.length }).verdict);
    return { habit, ...Object.fromEntries(names.map((name) => [name, share(name)])), clear };
  });
}

/** The answer after every finished round of runs, in the order they really came in. */
function settling(plan, counted, answer) {
  const inOrder = [...counted].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  const jobs = new Map(plan.jobs.map((job) => [job.id, { id: job.id, without: [], placebo: [], line: [] }]));
  const name = { without: 'without', [answer.placebo.id]: 'placebo', [answer.line.id]: 'line' };
  const points = [];
  inOrder.forEach((run, i) => {
    if (name[run.group]) jobs.get(run.job)?.[name[run.group]].push(run.pass);
    if ((i + 1) % 3 && i + 1 !== inOrder.length) return;
    const now = compare([...jobs.values()]);
    if (now.jobs >= 3) points.push({ runs: i + 1, difference: now.difference, low: now.low, high: now.high });
  });
  return points.length > 4 ? points : null;
}

// ---- words -----------------------------------------------------------------------------

const points = (share) => Math.round(Math.abs(share) * 100);

export function rangeInWords({ low, high }, what = 'done right') {
  const side = (share) => (points(share) === 0 ? 'no change' : `${points(share)} ${share > 0 ? 'more' : 'fewer'}`);
  if (points(low) === points(high) && Math.sign(low) === Math.sign(high)) return `about ${side(low)} ${what}`;
  if (low < 0 && high > 0) return `somewhere between ${points(low)} fewer ${what} and ${points(high)} more`;
  const [near, far] = Math.abs(low) < Math.abs(high) ? [low, high] : [high, low];
  return `somewhere between ${points(near)} and ${points(far)} ${far > 0 ? 'more' : 'fewer'} ${what}`;
}

const plural = (plan) => (plan.cut?.length || 0) > 1;

/** What each kind of question calls the thing being tested. */
export function named(plan) {
  if (plan.question === 'rewrite') return { it: 'the new file', short: 'it', nothing: 'with the old one' };
  if (plan.question === 'trim') return plural(plan) ? { it: 'these rules', short: 'them', nothing: 'without them' } : { it: 'this rule', short: 'it', nothing: 'without it' };
  return { it: 'the line', short: 'it', nothing: 'without it' };
}

const HEADLINES = {
  line: { helped: 'It helped.', hurt: 'It hurt.', same: 'No difference we could see.' },
  rewrite: { helped: 'The new file helped.', hurt: 'The new file hurt.', same: 'No difference we could see.' },
  obeying: {
    helped: 'It does what the line says.', hurt: 'The line made it do this less.', same: 'The line changed nothing we could see.',
    'too-easy': 'It already did this without being told.', 'too-hard': 'It ignored the line.'
  },
  all: { 'too-easy': 'These jobs are too easy for this model.', 'too-hard': 'These jobs are too hard for this model.' }
};

function words({ plan, math, line, placebo }) {
  const obeying = plan.measure.kind === 'look-for';
  const trim = plan.question === 'trim';
  const { it, short, nothing } = named(plan);
  const many = trim && plural(plan);
  const cap = (text) => text[0].toUpperCase() + text.slice(1);
  const kind = math.verdict === 'unclear' ? math.why : math.verdict;
  const headline = trim && ['helped', 'hurt', 'same'].includes(kind)
    ? { helped: `Keep ${short}.`, hurt: `The jobs went better without ${short}.`, same: `Nothing got worse without ${short} that we could see.` }[kind]
    : HEADLINES[obeying ? 'obeying' : plan.question]?.[kind] || HEADLINES.all[kind];
  // Worth saying by name when the placebo did as well and is short enough to quote.
  const twin = !trim && placebo.text.length <= 70 && Math.abs(math.againstPlacebo.difference) < 0.05
    ? `Filler such as “${placebo.text}” worked about as well. ` : '';
  const measured = obeying ? 'doing it' : 'done right';
  const few = kind === 'too-few';
  const range = few ? 'That is too few to give a range.' : `On 100 jobs like these, expect ${rangeInWords(math, measured)} ${trim ? `with ${short} than without` : 'than without it'}.`;
  const came = obeying ? 'did it' : 'came out right';
  const placeboWords = trim ? `with neutral words in ${many ? 'their' : 'its'} place` : 'with a placebo';
  const because = {
    helped: `Runs with ${it} ${came} more often than runs ${nothing}, and more often than ${placeboWords}, by more than luck explains.`,
    hurt: `Runs with ${it} ${came} less often than runs ${nothing}, and less often than ${placeboWords}, by more than luck explains.`,
    same: `${twin}If ${it} ${many ? 'do' : 'does'} anything on jobs like these, it is less than 20 in 100 either way.`,
    'too-easy': obeying ? 'Nearly every run did it in the groups that never saw the line.' : `Nearly every run came out right with or without ${it}, so there was no room to ${trim ? 'see what cutting does' : 'improve'}.`,
    'too-hard': obeying ? 'Almost no run did it, with the line or without.' : 'Almost no run came out right in any group, so there was nothing to compare.',
    'too-few': 'Fewer than six jobs were finished by every group. That is too few to say anything.',
    'one-control-only': `${cap(it)} beat one control but not the other, so we can’t say the words did it.`,
    'too-wide': `This test was too small. ${cap(it)} could be helping, hurting or doing nothing.${trim ? ` That is not a yes to cutting ${short}.` : ''}`
  }[kind];
  return {
    headline: headline || 'This test couldn’t tell.', because, range, measured, kind,
    likely: few ? '' : `Likely range: ${rangeInWords(math, measured)} in every 100.`,
    placeboText: placebo.text, lineText: line.text, ...(trim ? { careful: carefulBefore(plan, kind) } : {})
  };
}

/** What a person has to know before they cut anything. */
function carefulBefore(plan, kind) {
  if (kind === 'helped') return [];
  const guards = plan.cut.filter((part) => part.guard).map((part) => part.n);
  return [
    `The jobs only show if work comes out right. A rule about how work should look, or one that is there for a rare bad day, seems useless here even while it does its job.`,
    ...(guards.length ? [`Rule ${guards.join(' and rule ')} ${guards.length > 1 ? 'read' : 'reads'} like one of those. This test can’t tell you it is safe to cut.`] : []),
    'Cut a rule only if you know why somebody wrote it.'
  ];
}
