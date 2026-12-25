// The jobs an agent is given: the ones that ship here, and the ones a person saved.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { linksIn } from './folder.mjs';

export const SHIPPED = fileURLToPath(new URL('../../cases/', import.meta.url));

/** Where a person's own saved jobs live. Never inside a project, so they can't be pushed by accident. */
export function ownFolder(env = process.env) {
  return env.LOOP_FACTORY_CASES || join(env.HOME || env.USERPROFILE || homedir(), '.loop-factory', 'cases');
}

/** shipped, mine, all, or a folder of jobs. */
export function loadJobs(from = 'shipped', env = process.env) {
  if (from === 'shipped') return readFolder(SHIPPED);
  if (from === 'mine') return readFolder(ownFolder(env));
  if (from === 'all') return [...readFolder(SHIPPED), ...readFolder(ownFolder(env))];
  return readFolder(resolve(from));
}

function readFolder(folder) {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(folder, entry.name, 'job.json')))
    .map((entry) => readJob(join(folder, entry.name)))
    .sort((a, b) => a.id.localeCompare(b.id));
}

export function readJob(folder) {
  const job = JSON.parse(readFileSync(join(folder, 'job.json'), 'utf8'));
  for (const key of ['title', 'task']) {
    if (typeof job[key] !== 'string' || !job[key].trim()) throw new Error(`${join(folder, 'job.json')} has no ${key}`);
  }
  if (!job.check && !existsSync(join(folder, 'check.mjs'))) throw new Error(`${folder} has no check`);
  return { ...job, id: basename(folder), folder, start: join(folder, 'start') };
}

/**
 * What an agent is told: the task, and one sentence that is the same in every job and every group.
 * Without it, an agent that reads about a folder or a log can go looking for it on the disk.
 */
export const ALL_HERE = 'Everything you need for this is in the project in this folder, so there is nothing to look for anywhere else on this computer.';
export const wordsFor = (job) => `${job.task}\n\n${ALL_HERE}`;

/** One fingerprint for everything that decides a job: the words, the starting files and the check. */
export function fingerprint(job) {
  const hash = createHash('sha256');
  for (const file of filesIn(job.folder)) {
    hash.update(`${file}\0`).update(readFileSync(join(job.folder, file))).update('\0');
  }
  for (const [name, target] of linksIn(job.folder)) hash.update(`${name}\0link to ${target}\0`);
  return hash.digest('hex');
}

export function filesIn(folder, skip = () => false) {
  const found = [];
  const walk = (at) => {
    for (const entry of readdirSync(at, { withFileTypes: true })) {
      const full = join(at, entry.name);
      const name = relative(folder, full).replaceAll('\\', '/');
      if (skip(name)) continue;
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) found.push(name);
    }
  };
  if (existsSync(folder) && statSync(folder).isDirectory()) walk(folder);
  return found.sort();
}
