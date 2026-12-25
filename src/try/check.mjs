// Decides whether a finished job was done. A program decides, never a model.
import { randomUUID } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { held } from './held.mjs';

const CASES = fileURLToPath(new URL('../../cases/', import.meta.url));
const LIMIT = 60; // seconds
const FENCE = ['--permission', '--experimental-permission'].find((flag) => process.allowedNodeEnvironmentFlags.has(flag)); // its older name, before Node 22.13

/**
 * Runs a job's hidden check on a finished project.
 * Returns { pass, checks: [{ name, ok, why? }] }.
 */
export async function runCheck(job, work, { scratch, env = process.env, signal } = {}) {
  if (job.check) return ownCheck(job, work, { env, signal });
  const folder = realpathSync(job.folder);
  const kit = realpathSync(CASES);
  const place = realpathSync(work);
  // Agent-written code runs here, so Node's own fence is put around it: it can read the
  // project and the check, write inside the project, and start nothing.
  const fence = FENCE
    ? [FENCE, `--allow-fs-read=${folder}`, `--allow-fs-read=${kit}`, `--allow-fs-read=${place}`,
      `--allow-fs-write=${place}`, ...(job.spawns ? ['--allow-child-process'] : [])]
    : [];
  // Only a verdict with this word in it counts. The check takes it out of sight before any of
  // the project's code runs, so a project that prints a verdict of its own gets nowhere.
  const word = randomUUID();
  const out = await held({
    file: process.execPath, args: [...fence, '--no-warnings', join(folder, 'check.mjs'), place], cwd: place, seconds: LIMIT, signal, alone: Boolean(FENCE) && !job.spawns,
    env: { PATH: env.PATH || '', HOME: scratch || place, TMPDIR: scratch || place, NODE_NO_WARNINGS: '1', TZ: 'UTC', LOOP_FACTORY_WORD: word }
  });
  const start = `VERDICT ${word} `;
  const line = out.text.split('\n').reverse().find((row) => row.startsWith(start));
  if (line) {
    try { return JSON.parse(line.slice(start.length)); } catch { /* cut off: treated as no verdict */ }
  }
  const why = out.timedOut ? 'It never finished.' : lastWords(out.errors || out.text) || 'The project stopped before the check could finish.';
  return { pass: false, checks: [{ name: 'the project runs at all', ok: false, why }] };
}

/** A person's own saved job brings its own command. Passing means it exits with 0. */
async function ownCheck(job, work, { env, signal }) {
  const out = await runCommand(job.check, work, env, signal);
  const why = out.timedOut ? 'It never finished.' : failedPart(`${out.text}\n${out.errors}`);
  return { pass: out.code === 0, checks: [{ name: job.check, ok: out.code === 0, ...(out.code === 0 ? {} : { why }) }], code: out.code };
}

/** Runs a command the person wrote, the way their own shell would. */
export function runCommand(command, cwd, env = process.env, signal = undefined) {
  const clean = { ...env };
  delete clean.NODE_TEST_CONTEXT;
  const windows = process.platform === 'win32';
  return held({
    file: windows ? env.ComSpec || 'cmd.exe' : '/bin/sh', args: windows ? ['/d', '/s', '/c', `"${command}"`] : ['-c', command],
    verbatim: windows, cwd, env: clean, seconds: 10 * LIMIT, signal
  });
}

const lastWords = (text) => text.trim().split('\n').slice(-14).join('\n').slice(-1200);

/** Test runners end with their totals. What went wrong stands where the first failure is. */
const FAILURES = [/failing tests:|^=+ FAILURES =+/i, /^\s*(not ok\b|✖|✗|×|FAIL\b|--- FAIL)/, /\b\w*(Error|Exception)\b.*:|^panic:|\bpanicked at\b|\berror(\[\w+\]| TS\d+)?: /];

export function failedPart(text) {
  const lines = text.replace(/\x1b\[[\d;]*m/g, '').trim().split('\n'); // without the colours
  for (const mark of FAILURES) {
    const at = lines.findIndex((line) => mark.test(line));
    if (at >= 0) return lines.slice(at, at + 14).join('\n').slice(0, 1200);
  }
  return lastWords(lines.join('\n'));
}
