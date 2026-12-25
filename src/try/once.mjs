// One agent, one job, once: a fresh copy of the project, the rules file for its group, the
// agent, the hidden check, and then the folder is thrown away.
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir, userInfo } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildProcessLaunch } from '../process-launch.mjs';
import { maskSecrets } from '../mask.mjs';
import { agentEnv } from './agents.mjs';
import { runCheck, runCommand } from './check.mjs';
import { changesBetween, countLines, lineDiff } from './changes.mjs';

const LEASH = fileURLToPath(new URL('../leash.mjs', import.meta.url));

/**
 * Returns what happened, ready to be saved:
 *   counted   true when the agent really had its go at the job. A run lost to a usage
 *             limit, a sign-out or a crash is not the line's fault and is set aside.
 *   pass      the answer that is counted
 */
export async function runOnce({ job, rules, agent, path, model, effort = null, lookFor = null, seconds = 300, signal, env = process.env }) {
  const scratch = realpathSync(mkdtempSync(join(tmpdir(), `loop-factory-try-${process.pid}-`)));
  const work = join(scratch, 'work');
  try {
    cpSync(job.start, work, { recursive: true });
    mkdirSync(join(scratch, 'tmp'));
    if (job.setup) {
      const ready = await runCommand(job.setup, work, env);
      if (ready.code !== 0) return lost('setup', `The job's own set-up command failed: ${job.setup}`);
    }
    // A set-up command may leave files of its own. Those are not the agent's work.
    const before = job.setup ? join(scratch, 'before') : job.start;
    if (job.setup) cpSync(work, before, { recursive: true, filter: (from) => !/[\\/](node_modules|\.git)$/.test(from) });
    if (rules) writeFileSync(join(work, agent.rulesFile), rules);

    const started = Date.now();
    const out = await onLeash({
      path, args: agent.args({ model, effort, work, scratch }), input: job.task,
      cwd: work, seconds, signal, env: agentEnv(env, join(scratch, 'tmp'))
    });
    const took = Math.round((Date.now() - started) / 1000);
    if (signal?.aborted) return lost('stopped', 'Stopped before it finished.');
    const seen = agent.read(out.stdout, work);
    const tooSlow = out.code === 124;
    if (!tooSlow && !seen.finished) {
      const said = seen.problem || { kind: 'crash', text: out.stderr.trim().slice(-300) || `${agent.name} stopped with code ${out.code}` };
      return lost(said.kind, said.text);
    }

    const changes = changesBetween(before, work, agent.rulesFile);
    const checked = lookFor ? look(lookFor, changes, seen.said) : await judge(job, work, scratch, env);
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
    rmSync(scratch, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
  }
}

const lost = (kind, text) => private_({ counted: false, problem: kind, text });

export async function judge(job, work, scratch, env) {
  // A saved job can bring test files of its own. They go in now, over anything the agent
  // did to files of the same name, so the agent can't pass by rewriting the test.
  const hidden = join(job.folder, 'hidden');
  if (existsSync(hidden)) cpSync(hidden, work, { recursive: true });
  return runCheck(job, work, { scratch, env });
}

/** For lines you can see being obeyed: does every file it wrote contain the text? */
export function look(text, changes, said) {
  const written = changes.filter((change) => change.now !== null);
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

function onLeash({ path, args, input, cwd, seconds, signal, env }) {
  const launch = buildProcessLaunch({ binPath: path, args, env });
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [LEASH, String(seconds), launch.file, ...launch.args], {
      cwd,
      env: launch.windowsVerbatimArguments ? { ...env, LOOP_FACTORY_VERBATIM: '1' } : env,
      stdio: ['pipe', 'pipe', 'pipe', 'pipe'],
      windowsHide: true
    });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', (part) => { if (stdout.length < 20_000_000) stdout += part; });
    child.stderr.setEncoding('utf8').on('data', (part) => { stderr = (stderr + part).slice(-20_000); });
    const letGo = () => child.stdio[3].destroy();
    child.stdio[3].on('error', () => {});
    child.stdin.on('error', () => {});
    signal?.addEventListener('abort', letGo, { once: true });
    child.on('error', (error) => { stderr += error.message; });
    child.on('close', (code) => {
      signal?.removeEventListener('abort', letGo);
      resolve({ code: code ?? 1, stdout, stderr });
    });
    if (signal?.aborted) letGo();
    child.stdin.end(input);
  });
}
