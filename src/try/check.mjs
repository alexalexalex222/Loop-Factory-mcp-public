// Decides whether a finished job was done. A program decides, never a model.
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { realpathSync } from 'node:fs';

const CASES = fileURLToPath(new URL('../../cases/', import.meta.url));
const LIMIT_MS = 60_000;

/**
 * Runs a job's hidden check on a finished project.
 * Returns { pass, checks: [{ name, ok, why? }] }.
 */
export async function runCheck(job, work, { scratch, env = process.env } = {}) {
  if (job.check) return ownCheck(job, work, { env });
  const folder = realpathSync(job.folder);
  const kit = realpathSync(CASES);
  const place = realpathSync(work);
  // Agent-written code runs here, so Node's own fence is put around it: it can read the
  // project and the check, write inside the project, and start nothing.
  const fence = process.allowedNodeEnvironmentFlags.has('--permission')
    ? ['--permission', `--allow-fs-read=${folder}`, `--allow-fs-read=${kit}`, `--allow-fs-read=${place}`,
      ...(job.kit ? [`--allow-fs-read=${realpathSync(job.kit)}`] : []),
      `--allow-fs-write=${place}`, ...(job.spawns ? ['--allow-child-process'] : [])]
    : [];
  const out = await start(process.execPath, [...fence, '--no-warnings', join(folder, 'check.mjs'), place], {
    cwd: place, env: { PATH: env.PATH || '', HOME: scratch || place, TMPDIR: scratch || place, NODE_NO_WARNINGS: '1', TZ: 'UTC' }
  });
  const line = out.text.split('\n').reverse().find((row) => row.startsWith('VERDICT '));
  if (line) {
    try { return JSON.parse(line.slice(8)); } catch { /* cut off: treated as no verdict */ }
  }
  const why = out.timedOut ? 'It never finished.' : lastWords(out.errors || out.text) || 'The project stopped before the check could finish.';
  return { pass: false, checks: [{ name: 'the project runs at all', ok: false, why }] };
}

/** A person's own saved job brings its own command. Passing means it exits with 0. */
async function ownCheck(job, work, { env }) {
  const out = await runCommand(job.check, work, env);
  const why = out.timedOut ? 'It never finished.' : lastWords(`${out.text}\n${out.errors}`);
  return { pass: out.code === 0, checks: [{ name: job.check, ok: out.code === 0, ...(out.code === 0 ? {} : { why }) }], code: out.code };
}

export function runCommand(command, cwd, env = process.env, limit = 10 * LIMIT_MS) {
  const clean = { ...env };
  delete clean.NODE_TEST_CONTEXT;
  return start(command, [], { cwd, env: clean, shell: true }, limit);
}

function start(file, args, options, limit = LIMIT_MS) {
  return new Promise((resolve) => {
    const child = spawn(file, args, { ...options, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, detached: process.platform !== 'win32' });
    let text = '';
    let errors = '';
    let timedOut = false;
    const keep = (so, more) => (so + more).slice(-400_000);
    child.stdout.setEncoding('utf8').on('data', (part) => { text = keep(text, part); });
    child.stderr.setEncoding('utf8').on('data', (part) => { errors = keep(errors, part); });
    const endFamily = () => { try { process.kill(-child.pid, 'SIGKILL'); } catch { child.kill('SIGKILL'); } };
    const timer = setTimeout(() => { timedOut = true; endFamily(); }, limit);
    child.on('error', (error) => { clearTimeout(timer); resolve({ code: 127, text, errors: error.message, timedOut }); });
    child.on('close', (code) => { clearTimeout(timer); endFamily(); resolve({ code: code ?? 1, text, errors, timedOut }); });
  });
}

const lastWords = (text) => text.trim().split('\n').slice(-14).join('\n').slice(-1200);
