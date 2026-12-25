// Everything that is decided before the first run, written down so it can't drift later.
import { createHash, randomInt } from 'node:crypto';
import { RULES, smallestEffect } from './math.mjs';
import { placeboFor } from './placebo.mjs';
import { fingerprint } from './jobs.mjs';
import { lineDiff } from './changes.mjs';

export const PLAN = 'loop-factory/try-plan/1';

/**
 * lines: [{ text, from? }]            one or more lines to add
 * rewrite: { old, new, names }        or a whole rules file, before and after
 * rules: the rules file the lines are added to, or null for none
 */
export function makePlan({
  lines = [], rewrite = null, rules = null, agent, model, jobs, runsPerJob = 1,
  lookFor = null, alsoReads = null, seconds = 300, atOnce = 4, seed = randomInt(1, 2 ** 31), made = new Date().toISOString()
}) {
  const groups = rewrite ? rewriteGroups(rewrite) : lineGroups(lines, rules);
  const tested = groups.filter((group) => group.kind === 'line').length;
  const plan = {
    schema: PLAN,
    made,
    question: rewrite ? 'rewrite' : 'line',
    ...(rewrite ? { names: rewrite.names } : {}),
    agent: agent.id,
    model,
    ...(alsoReads ? { alsoReads } : {}),
    measure: lookFor ? { kind: 'look-for', text: lookFor } : { kind: 'jobs-done' },
    groups,
    jobs: jobs.map((job) => ({ id: job.id, title: job.title, set: job.set || 'own', sha256: fingerprint(job) })),
    runsPerJob,
    runs: groups.length * jobs.length * runsPerJob,
    seconds,
    atOnce,
    seed,
    canNotice: roundUp(smallestEffect({ jobs: jobs.length, runsPerJob, tested })),
    counts: whatCounts(tested, runsPerJob)
  };
  return { ...plan, sha256: planHash(plan) };
}

export function planHash({ sha256, ...plan }) {
  return createHash('sha256').update(JSON.stringify(plan)).digest('hex');
}

/** A share of 1 as a whole number of 100, rounded up to the next five. */
export const roundUp = (share) => Math.min(100, Math.ceil(Math.round(share * 1000) / 50) * 5);
const joined = (rules, text) => (rules?.trim() ? `${rules.trimEnd()}\n\n${text.trim()}\n` : `${text.trim()}\n`);

function lineGroups(lines, rules) {
  // Lines of about the same length can share one placebo. A long text gets its own.
  const placebos = [];
  const tests = lines.map((line, i) => {
    const text = line.text.trim();
    let placebo = placebos.find((p) => text.length <= p.length * 2 && text.length >= p.length / 2);
    if (!placebo) {
      placebo = { length: text.length, lengths: [] };
      placebos.push(placebo);
    }
    placebo.lengths.push(text.length);
    return { id: lines.length > 1 ? `line-${i + 1}` : 'line', kind: 'line', text, ...(line.from ? { from: line.from } : {}), placebo };
  });
  placebos.forEach((placebo, i) => {
    placebo.id = placebos.length > 1 ? `placebo-${i + 1}` : 'placebo';
    placebo.text = placeboFor(Math.round(placebo.lengths.reduce((a, b) => a + b, 0) / placebo.lengths.length));
  });
  return [
    { id: 'without', kind: 'without', rules: rules?.trim() ? rules : null },
    ...placebos.map(({ id, text }) => ({ id, kind: 'placebo', text, rules: joined(rules, text) })),
    ...tests.map((test) => ({ ...test, placebo: test.placebo.id, rules: joined(rules, test.text) }))
  ];
}

/** The placebo for a rewrite is the old file plus as much neutral text as the rewrite touched. */
function rewriteGroups({ old, new: next }) {
  const touched = lineDiff(old, next).filter(([kind]) => kind !== 'same').reduce((sum, [, line]) => sum + line.length + 1, 0);
  const text = placeboFor(Math.max(20, touched));
  return [
    { id: 'without', kind: 'without', rules: old },
    { id: 'placebo', kind: 'placebo', text, rules: joined(old, text) },
    { id: 'line', kind: 'line', text: next, placebo: 'placebo', rules: next }
  ];
}

function whatCounts(tested, runsPerJob) {
  const tooEasyStops = runsPerJob > 1 ? ' If every group is that high after the first round, the other rounds are not run.' : '';
  const sure = `${Math.round(RULES.confidence * 100)}%`;
  return {
    helped: 'Ahead of both controls, and the likely range for the difference stays above zero.',
    hurt: 'Behind both controls, and the likely range stays below zero.',
    same: `The whole likely range is within ${RULES.worthCaringAbout * 100} points of zero, either way.`,
    unclear: `Anything else. If ${RULES.tooEasy * 100}% or more of the control runs come out right the jobs were too easy, and at ${RULES.tooHard * 100}% or less in every group they were too hard.${tooEasyStops}`,
    range: tested > 1
      ? `${sure} likely ranges, widened because ${tested} lines are tested at once.`
      : `A ${sure} likely range, worked out from one number per job.`,
    setAside: 'A run lost to a usage limit, a sign-out or a crash is tried once more, then set aside. Running out of time counts as not done.'
  };
}

/**
 * The order of the runs. Every job is done by every group close together in time, in a
 * shuffled order, so a slow hour or a model update can't land on one group only.
 */
export function schedule(plan) {
  const next = randomFrom(plan.seed);
  const order = [];
  for (let round = 1; round <= plan.runsPerJob; round += 1) {
    for (const job of shuffle(plan.jobs, next)) {
      for (const group of shuffle(plan.groups, next)) {
        order.push({ key: `${job.id}/${group.id}/${round}`, job: job.id, group: group.id, round });
      }
    }
  }
  return order;
}

function shuffle(items, next) {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(next() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** Small seeded generator (mulberry32), so a plan always gives the same order. */
export function randomFrom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
