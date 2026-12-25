// Runs a plan from start to finish: a few agents at a time, every result saved the moment it
// is in, and four ways to stop that all keep what is finished.
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RULES } from './math.mjs';
import { runOnce } from './once.mjs';
import { planHash, schedule } from './plan.mjs';

export const STOP_FILE = 'STOP';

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
  mkdirSync(folder, { recursive: true });
  const planFile = join(folder, 'plan.json');
  if (!existsSync(planFile)) writeFileSync(planFile, `${JSON.stringify(plan, null, 2)}\n`);
  const log = join(folder, 'runs.jsonl');
  const runs = readRuns(folder);
  const done = new Set(runs.filter((run) => run.counted).map((run) => run.key));
  const queue = schedule(plan).filter((run) => !done.has(run.key));
  const byId = new Map(jobs.map((job) => [job.id, job]));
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
      const run = { ...next, at: new Date().toISOString(), ...result };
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
  }
  return { runs, ended };
}

/**
 * If every group got nearly everything right the first time round, more rounds can't show
 * anything, and it would be the person's money. Written into the plan's rule for "too easy".
 */
function firstRoundWasTooEasy(plan, runs) {
  if (plan.runsPerJob < 2 || plan.measure.kind === 'rules-kept') return false;
  const first = runs.filter((run) => run.counted && run.round === 1);
  if (first.length < plan.groups.length * plan.jobs.length) return false;
  if (runs.some((run) => run.counted && run.round > 2)) return false;
  return plan.groups.every((group) => {
    const own = first.filter((run) => run.group === group.id);
    return own.reduce((sum, run) => sum + run.pass, 0) / own.length >= RULES.tooEasy;
  });
}

export function readRuns(folder) {
  const file = join(folder, 'runs.jsonl');
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8').split('\n').flatMap((line) => {
    try { return line.trim() ? [JSON.parse(line)] : []; } catch { return []; } // a line cut off by a crash
  });
}

/** Folders left by a run that was killed outright. Only this tool's own, and only if nobody is using them. */
function sweepOldFolders() {
  for (const name of readdirSync(tmpdir())) {
    const pid = Number(/^loop-factory-try-(\d+)-[A-Za-z0-9]{6}$/.exec(name)?.[1]);
    if (!pid || pid === process.pid || alive(pid)) continue;
    rmSync(join(tmpdir(), name), { recursive: true, force: true });
  }
}

function alive(pid) {
  try { process.kill(pid, 0); return true; } catch (error) { return error.code === 'EPERM'; }
}
