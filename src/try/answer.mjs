// Turns a plan and its finished runs into an answer, in numbers and in words.
// Everything the terminal, the page and the MCP tool say about a result comes from here.
import { compare, compareAmounts } from './math.mjs';

const TEST_FILE = /(^|\/)(tests?|__tests__|spec)\/|\.(test|spec)\.\w+$/i;

export function answerFrom(plan, runs) {
  const counted = runs.filter((run) => run.counted);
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
      habits: habitsOf(jobs),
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

function habitsOf(jobs) {
  const all = { without: [], placebo: [], line: [] };
  for (const job of jobs) for (const group of Object.keys(all)) all[group].push(...job.groups[group].map(habitsIn));
  const share = (list, habit) => (list.length ? list.filter((h) => h[habit]).length / list.length : 0);
  return Object.keys(habitsIn({})).map((habit) => ({
    habit, ...Object.fromEntries(Object.entries(all).map(([group, list]) => [group, share(list, habit)]))
  }));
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

function words({ plan, math, line, placebo }) {
  const obeying = plan.measure.kind === 'look-for';
  const rewrite = plan.question === 'rewrite';
  const it = rewrite ? 'the new file' : 'the line';
  const nothing = rewrite ? 'with the old one' : 'without it';
  const cap = (text) => text[0].toUpperCase() + text.slice(1);
  const kind = math.verdict === 'unclear' ? math.why : math.verdict;
  const headline = obeying ? {
    helped: 'It does what the line says.',
    hurt: 'The line made it do this less.',
    same: 'The line changed nothing we could see.',
    'too-easy': 'It already did this without being told.',
    'too-hard': 'It ignored the line.'
  }[kind] : {
    helped: rewrite ? 'The new file helped.' : 'It helped.',
    hurt: rewrite ? 'The new file hurt.' : 'It hurt.',
    same: 'No difference we could see.',
    'too-easy': 'These jobs are too easy for this model.',
    'too-hard': 'These jobs are too hard for this model.'
  }[kind];
  // Worth saying by name when the placebo did as well and is short enough to quote.
  const twin = placebo.text.length <= 70 && Math.abs(math.againstPlacebo.difference) < 0.05
    ? `Telling it “${placebo.text}” worked about as well. ` : '';
  const measured = obeying ? 'doing it' : 'done right';
  const range = `On 100 jobs like these, expect ${rangeInWords(math, measured)} than without it.`;
  const came = obeying ? 'did it' : 'came out right';
  const because = {
    helped: `Runs with ${it} ${came} more often than runs ${nothing}, and more often than with a placebo, by more than luck explains.`,
    hurt: `Runs with ${it} ${came} less often than runs ${nothing}, and less often than with a placebo, by more than luck explains.`,
    same: `${twin}If ${it} does anything on jobs like these, it is less than 20 in 100 either way.`,
    'too-easy': obeying ? 'Nearly every run did it in the groups that never saw the line.' : 'Nearly every run came out right with or without the line, so there was no room to improve.',
    'too-hard': obeying ? 'Almost no run did it, with the line or without.' : 'Almost no run came out right in any group, so there was nothing to compare.',
    'too-few': 'Fewer than six jobs were finished by every group. That is too few to say anything.',
    'one-control-only': `${cap(it)} beat one control but not the other, so we can’t say the words did it.`,
    'too-wide': `This test was too small. ${cap(it)} could be helping, hurting or doing nothing.`
  }[kind];
  return { headline: headline || 'This test couldn’t tell.', because, range, measured, kind, placeboText: placebo.text, lineText: line.text };
}
