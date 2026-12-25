// Runs a plan from start to finish: a few agents at a time, every result saved the moment it
// is in, and four ways to stop that all keep what is finished.
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { alive, staysInside, sweepOldFolders } from './folder.mjs';
import { RULES } from './math.mjs';
import { runOnce } from './once.mjs';
import { Oops } from './oops.mjs';
import { planHash, schedule } from './plan.mjs';

export const STOP_FILE = 'STOP';
const BUSY_FILE = 'running';

/**
 * folder      where plan.json and runs.jsonl live. Finished runs found there are not repeated.
 * onProgress  called after each run. It is never told which group is ahead: stopping a test
 *             when it looks good is the oldest way to fool yourself.
 * Resolves to { runs, ended }, where ended is one of
 *   'finished', 'stopped' (by the person), 'limit', 'signed-out', 'model', 'broken', 'too-easy'
 */
export async function runPlan({ plan, jobs, agent, path, folder, signal, onProgress = () => {}, env = process.env, once = runOnce }) {
  if (planHash(plan) !== plan.sha256) throw new Error('The plan was changed after it was written. Make a new one.');
  sweepOldFolders();
  savePlan(folder, plan);
  const leave = enter(folder);
  const log = join(folder, 'runs.jsonl');
  const mark = plan.sha256.slice(0, 16);
  const runs = readRuns(folder);
  if (runs.some((run) => run.plan && run.plan !== mark)) { leave(); throw new Oops(`There are runs of another test in ${folder}. Give this one a folder of its own.`); }
  if (existsSync(log) && !readFileSync(log, 'utf8').endsWith('\n')) appendFileSync(log, '\n'); // the last line was cut off by a crash
  const done = new Set(runs.filter((run) => run.counted).map((run) => run.key));
  const queue = schedule(plan).filter((run) => !done.has(run.key));
  // The agent gets the words in the plan. Older plans have none: there it was the bare task.
  const words = new Map(plan.jobs.map((job) => [job.id, job.words]));
  const byId = new Map(jobs.map((job) => [job.id, { ...job, task: words.get(job.id) ?? job.task }]));
  const groups = new Map(plan.groups.map((group) => [group.id, group]));
  const stop = new AbortController();
  const tries = new Map();
  let ended = 'finished';
  let lostInARow = 0;

  const halt = (why) => { if (ended === 'finished') ended = why; stop.abort(); };
  const bySelf = () => halt('stopped');
  if (signal?.aborted) bySelf();
  signal?.addEventListener('abort', bySelf, { once: true });
  const stopFile = join(folder, STOP_FILE);
  const watch = setInterval(() => { if (existsSync(stopFile)) bySelf(); }, 1000);
  if (existsSync(stopFile)) bySelf();

  async function worker() {
    while (queue.length && !stop.signal.aborted) {
      const next = queue.shift();
      const group = groups.get(next.group);
      const result = await once({
        job: byId.get(next.job), rules: (group.versions?.[next.wording] || group).rules, agent, path, model: plan.model,
        lookFor: plan.measure.kind === 'look-for' ? plan.measure.text : null,
        seconds: plan.seconds, signal: stop.signal, env
      });
      if (result.problem === 'stopped') break;
      const run = { ...next, plan: mark, at: new Date().toISOString(), ...result };
      appendFileSync(log, `${JSON.stringify(run)}\n`);
      runs.push(run);
      if (run.counted) {
        lostInARow = 0;
      } else {
        lostInARow += 1;
        if (['limit', 'signed-out', 'model'].includes(run.problem)) halt(run.problem);
        else if (lostInARow >= 5) halt('broken');
        else if (!tries.has(next.key)) { tries.set(next.key, 1); queue.push(next); }
      }
      onProgress({ run, finished: runs.filter((r) => r.counted).length, total: plan.runs });
      if (firstRoundWasTooEasy(plan, runs)) halt('too-easy');
    }
  }

  try {
    await Promise.all(Array.from({ length: Math.max(1, Math.min(plan.atOnce, 8)) }, worker));
  } finally {
    clearInterval(watch);
    signal?.removeEventListener('abort', bySelf);
    leave();
  }
  return { runs, ended };
}

/**
 * If every group got nearly everything right the first time round, more rounds can't show
 * anything, and it would be the person's money. Written into the plan's rule for "too easy".
 */
export function firstRoundWasTooEasy(plan, runs) {
  if (plan.runsPerJob < 2 || plan.measure.kind === 'rules-kept') return false;
  const first = runs.filter((run) => run.counted && run.round === 1);
  if (first.length < plan.groups.length * plan.jobs.length) return false;
  if (runs.some((run) => run.counted && run.round > 2)) return false;
  return plan.groups.every((group) => {
    const own = first.filter((run) => run.group === group.id);
    return own.reduce((sum, run) => sum + run.pass, 0) / own.length >= RULES.tooEasy;
  });
}

/** A folder holds one test. Writing the same plan again is fine, writing another over it is not. */
export function savePlan(folder, plan) {
  const file = join(folder, 'plan.json');
  mkdirSync(folder, { recursive: true });
  if (existsSync(file)) {
    let there = null;
    try { there = JSON.parse(readFileSync(file, 'utf8')).sha256; } catch { /* not one of ours */ }
    if (there !== plan.sha256) throw new Oops(`There is another test in ${folder}. Give this one a folder of its own with --out, or carry on with that one: loop-factory try --resume ${JSON.stringify(folder)}`);
    return;
  }
  writeFileSync(file, `${JSON.stringify(plan, null, 2)}\n`);
}

/** Two copies of one test at the same time would do every run twice. Returns the way out. */
function enter(folder) {
  const file = join(folder, BUSY_FILE);
  try {
    writeFileSync(file, String(process.pid), { flag: 'wx' });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    const pid = Number(readFileSync(file, 'utf8'));
    if (pid && alive(pid)) throw new Oops(`This test is running already, as process ${pid}. If that is wrong, delete ${file}.`);
    writeFileSync(file, String(process.pid)); // left behind by a crash
  }
  return () => rmSync(file, { force: true });
}

/** Every row of a record, if it is one that this tool could have written. It may come from somebody else. */
export function readRuns(folder) {
  const file = join(folder, 'runs.jsonl');
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8').split('\n').flatMap((line, i) => {
    let run;
    try { run = line.trim() ? JSON.parse(line) : null; } catch { return []; } // a line cut off by a crash
    if (!run) return [];
    if (!sound(run)) throw new Oops(`Line ${i + 1} of ${file} is not something this tool writes, so the record can't be trusted.`);
    return [run];
  });
}

const text = (value) => typeof value === 'string';
const sound = (run) => [run.key, run.job, run.group].every(text) && (!run.counted || (
  [0, 1].includes(run.pass) && Number.isFinite(run.seconds) && Array.isArray(run.changes)
  && run.changes.every((change) => staysInside(change.file) && [change.was, change.now].every((side) => side === null || text(side)))
));
