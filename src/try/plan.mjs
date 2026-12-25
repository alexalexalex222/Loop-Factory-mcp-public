// Everything that is decided before the first run, written down so it can't drift later.
import { createHash, randomInt } from 'node:crypto';
import { RULES, smallestEffect } from './math.mjs';
import { placeboFor } from './placebo.mjs';
import { fingerprint, wordsFor } from './jobs.mjs';
import { lineDiff } from './changes.mjs';
import { without } from './parts.mjs';

export const PLAN = 'loop-factory/try-plan/1';

/** Every placebo is written this many ways, so no result hangs on one odd sentence. */
const WORDINGS = 3;

/**
 * lines: [{ text, from? }]            one or more lines to add
 * rewrite: { old, new, names }        or a whole rules file, before and after
 * trim: { text, cut, name }           or a rules file and the parts of it that may not be needed
 * rules: the rules file the lines are added to, or null for none
 */
export function makePlan({
  lines = [], rewrite = null, trim = null, rules = null, agent, model, jobs, runsPerJob = 1,
  lookFor = null, alsoReads = null, seconds = 300, atOnce = 4, seed = randomInt(1, 2 ** 31), made = new Date().toISOString()
}) {
  if (new Set(jobs.map((job) => job.id)).size < jobs.length) throw new Error('Two jobs have the same name.');
  const groups = trim ? trimGroups(trim) : rewrite ? rewriteGroups(rewrite) : lineGroups(lines, rules);
  const tested = groups.filter((group) => group.kind === 'line').length;
  const plan = {
    schema: PLAN,
    made,
    question: trim ? 'trim' : rewrite ? 'rewrite' : 'line',
    ...(rewrite ? { names: rewrite.names } : {}),
    ...(trim ? { name: trim.name, cut: trim.cut } : {}),
    agent: agent.id,
    model,
    ...(alsoReads ? { alsoReads } : {}),
    measure: lookFor ? { kind: 'look-for', text: lookFor } : { kind: 'jobs-done' },
    groups,
    jobs: jobs.map((job) => ({ id: job.id, title: job.title, set: job.set || 'own', sha256: fingerprint(job), words: wordsFor(job) })),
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

/** Is this a plan that this tool could have written? It may come from somebody else's folder. */
export function soundPlan(plan) {
  const whole = (value, most) => Number.isInteger(value) && value >= 1 && value <= most;
  const named = (list) => Array.isArray(list) && list.length > 0 && list.every((one) => /^[\w.-]+$/.test(one?.id)) && new Set(list.map((one) => one.id)).size === list.length;
  return plan?.schema === PLAN && whole(plan.atOnce, 50) && whole(plan.runsPerJob, 50) && whole(plan.seconds, 86_400) && whole(plan.canNotice, 100)
    && named(plan.jobs) && named(plan.groups) && plan.runs === plan.groups.length * plan.jobs.length * plan.runsPerJob
    && plan.groups.every((group) => group.kind !== 'line' || plan.groups.some((one) => one.id === group.placebo));
}

/** A share of 1 as a whole number of 100, rounded up to the next five. */
export const roundUp = (share) => Math.min(100, Math.ceil(Math.round(share * 1000) / 50) * 5);
const wordings = (write) => {
  const versions = Array.from({ length: WORDINGS }, (_, version) => write(version));
  return { ...versions[0], versions };
};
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
    placebo.size = Math.round(placebo.lengths.reduce((a, b) => a + b, 0) / placebo.lengths.length);
  });
  return [
    { id: 'without', kind: 'without', rules: rules?.trim() ? rules : null },
    ...placebos.map(({ id, size }) => ({
      id, kind: 'placebo', ...wordings((version) => ({ text: placeboFor(size, version), rules: joined(rules, placeboFor(size, version)) }))
    })),
    ...tests.map((test) => ({ ...test, placebo: test.placebo.id, rules: joined(rules, test.text) }))
  ];
}

/** The placebo for a rewrite is the old file plus as much neutral text as the rewrite touched. */
function rewriteGroups({ old, new: next }) {
  const touched = lineDiff(old, next).filter(([kind]) => kind !== 'same').reduce((sum, [, line]) => sum + line.length + 1, 0);
  const size = Math.max(20, touched);
  return [
    { id: 'without', kind: 'without', rules: old },
    { id: 'placebo', kind: 'placebo', ...wordings((version) => ({ text: placeboFor(size, version), rules: joined(old, placeboFor(size, version)) })) },
    { id: 'line', kind: 'line', text: next, placebo: 'placebo', rules: next }
  ];
}

/**
 * The opposite question, with the same three groups: the file without the chosen parts, the file
 * with neutral words in their place, and the file as it is.
 */
function trimGroups({ text, cut }) {
  return [
    { id: 'without', kind: 'without', rules: without(text, cut) },
    {
      id: 'placebo',
      kind: 'placebo',
      ...wordings((version) => {
        const filler = cut.map((part, i) => placeboFor(part.text.length, (version + i) % (WORDINGS + 2)));
        return { text: filler.join('\n'), rules: without(text, cut, filler) };
      })
    },
    { id: 'line', kind: 'line', text: cut.map((part) => part.text).join('\n'), placebo: 'placebo', rules: text }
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
      const turn = plan.jobs.indexOf(job) + round - 1;
      for (const group of shuffle(plan.groups, next)) {
        order.push({ key: `${job.id}/${group.id}/${round}`, job: job.id, group: group.id, round, ...(group.versions ? { wording: turn % group.versions.length } : {}) });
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
