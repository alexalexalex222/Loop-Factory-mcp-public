// One agent, one job, once: a fresh copy of the project, the rules file for its group, the
// agent, the hidden check, and then the folder is thrown away.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir, userInfo } from 'node:os';
import { join } from 'node:path';
import { buildProcessLaunch } from '../process-launch.mjs';
import { maskSecrets } from '../mask.mjs';
import { agentEnv } from './agents.mjs';
import { runCheck, runCommand } from './check.mjs';
import { changesBetween, countLines, lineDiff, notKept } from './changes.mjs';
import { cutLinks, isLink, linksIn, newFolder, throwAway } from './folder.mjs';
import { held } from './held.mjs';

/** A copy of a folder, with its links as they are. */
export const copy = (from, to, more = {}) => cpSync(from, to, { recursive: true, verbatimSymlinks: true, ...more });

/**
 * Returns what happened, ready to be saved:
 *   counted   true when the agent really had its go at the job. A run lost to a usage
 *             limit, a sign-out or a crash is not the line's fault and is set aside.
 *   pass      the answer that is counted
 */
export async function runOnce({ job, rules, agent, path, model, effort = null, lookFor = null, seconds = 300, signal, env = process.env }) {
  const scratch = newFolder();
  const work = join(scratch, 'work');
  try {
    copy(job.start, work);
    mkdirSync(join(scratch, 'tmp'));
    if (job.setup) {
      const ready = await runCommand(job.setup, work, env, signal);
      if (signal?.aborted) return lost('stopped', 'Stopped before it finished.');
      if (ready.code !== 0) return lost('setup', `The job's own set-up command failed: ${job.setup}`);
    }
    // A set-up command may leave files of its own. Those are not the agent's work.
    const before = job.setup ? join(scratch, 'before') : job.start;
    if (job.setup) copy(work, before, { filter: (from) => !/[\\/](node_modules|\.git)$/.test(from) });
    if (rules) writeFileSync(join(work, agent.rulesFile), rules);
    const links = linksIn(work);

    const started = Date.now();
    const clean = agentEnv(env, join(scratch, 'tmp'));
    const launch = buildProcessLaunch({ binPath: path, args: agent.args({ model, effort, work, scratch, secret: [job.folder] }), env: clean });
    const out = await held({
      file: launch.file, args: launch.args, verbatim: launch.windowsVerbatimArguments,
      input: job.task, cwd: work, seconds, signal, env: clean, most: 20_000_000
    });
    const took = Math.round((Date.now() - started) / 1000);
    if (signal?.aborted) return lost('stopped', 'Stopped before it finished.');
    const seen = agent.read(out.text, work);
    const tooSlow = out.timedOut;
    if (tooSlow && !seen.steps.length && !seen.said) return lost('silent', `${agent.name} never got an answer from its model.`);
    if (!tooSlow && !seen.finished) {
      const said = seen.problem || { kind: 'crash', text: out.errors.trim().slice(-300) || `${agent.name} stopped with code ${out.code}` };
      return lost(said.kind, said.text);
    }

    // Claude Code is kept out of the folder with the answers, but it is told which folder that is.
    // A run that went looking for it is set aside. Codex can't be kept out in every version, so
    // there it is enough that the folder turns up in what it did or saw.
    const answersAt = JSON.stringify(job.folder).slice(1, -1);
    const peeked = out.text.split('\n').some((line) => line.includes(answersAt) && (!agent.keepsOut || line.includes('"type":"tool_use"')));
    if (peeked) return lost('peeked', 'It came across the folder with the answers.');

    cutLinks(work, links);
    const changes = changesBetween(before, work, agent.rulesFile);
    const checked = lookFor ? look(lookFor, changes, seen.said) : await judge(job, work, scratch, env, signal);
    if (signal?.aborted) return lost('stopped', 'Stopped before it was checked.');
    return private_({
      counted: true,
      pass: checked.pass && !tooSlow ? 1 : 0, // out of time is not done, whatever it left behind
      checks: checked.checks,
      ...(tooSlow ? { tooSlow: true } : {}),
      seconds: took,
      tokens: seen.tokens,
      cost: seen.cost,
      model: seen.model,
      steps: seen.steps,
      said: seen.said.slice(0, 6000),
      size: countLines(changes),
      changes
    }, scratch);
  } finally {
    throwAway(scratch);
  }
}

const lost = (kind, text) => private_({ counted: false, problem: kind, text });

export async function judge(job, work, scratch, env, signal) {
  // A saved job can bring test files of its own. They go in now, over anything the agent
  // did to files of the same name, so the agent can't pass by rewriting the test.
  const hidden = join(job.folder, 'hidden');
  if (existsSync(hidden)) copy(hidden, work, { force: true });
  if (job.check) sameScripts(job.start, work);
  return runCheck(job, work, { scratch, env, signal });
}

/** `npm test` has to mean what it meant at the start, so the scripts go back to what they were. */
function sameScripts(start, work) {
  const [was, now] = [start, work].map((folder) => join(folder, 'package.json'));
  if (!existsSync(was) || !existsSync(now) || isLink(now)) return;
  try {
    const { scripts } = JSON.parse(readFileSync(was, 'utf8'));
    const next = JSON.parse(readFileSync(now, 'utf8'));
    if (JSON.stringify(next.scripts) !== JSON.stringify(scripts)) writeFileSync(now, `${JSON.stringify({ ...next, scripts }, null, 2)}\n`);
  } catch { /* not JSON any more: the check will say so */ }
}

/** For lines you can see being obeyed: does every file it wrote contain the text? */
export function look(text, changes, said) {
  const written = changes.filter((change) => change.now !== null && !notKept(change.now));
  const added = (change) => lineDiff(change.was, change.now).filter(([kind]) => kind === 'new').map(([, line]) => line).join('\n');
  if (!written.length) {
    const ok = said.includes(text);
    return { pass: ok, checks: [{ name: `its answer contains ${text}`, ok }] };
  }
  const checks = written.map((change) => ({ name: `${change.file} contains ${text}`, ok: added(change).includes(text) }));
  return { pass: checks.every((check) => check.ok), checks };
}

/** Nothing about the person or their machine goes into the saved record. */
function private_(record, scratch = null) {
  const names = [[homedir(), '~']];
  if (scratch) names.unshift([join(scratch, 'work'), '.'], [scratch.replace(/^\/private/, ''), '.'], [scratch, '.']);
  const login = userInfo().username;
  let text = JSON.stringify(maskSecrets(record));
  for (const [from, to] of names) text = text.replaceAll(JSON.stringify(from).slice(1, -1), to);
  if (login.length > 3) text = text.replaceAll(new RegExp(`(?<![\\w-])${login.replace(/[^\w]/g, '\\$&')}(?![\\w-])`, 'g'), 'user');
  return JSON.parse(text);
}
