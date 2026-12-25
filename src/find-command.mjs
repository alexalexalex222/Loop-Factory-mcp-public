// Finds the agent programs on this machine, by looking, never by running a shell.
import { existsSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { resolveOnPath } from './host.mjs';

/**
 * The folders to look in: the given PATH first, then the usual install places. An app that
 * starts this program from the Dock hands it a bare PATH, and without the extra folders
 * `claude` and `codex` would look missing.
 *
 * Under `node --test` only the given PATH counts. A test that empties PATH must find
 * nothing, or it would start the real agent on somebody's plan.
 */
export function searchPath(env = process.env) {
  const given = String(env.PATH || env.Path || '').split(delimiter).filter(Boolean);
  if (process.platform === 'win32' || process.env.NODE_TEST_CONTEXT || env.LOOP_FACTORY_PATH_ONLY === '1') {
    return given.join(delimiter);
  }
  const home = env.HOME || homedir();
  const usual = [
    dirname(process.execPath),
    join(home, '.local', 'bin'),
    '/opt/homebrew/bin',
    '/usr/local/bin',
    '/usr/bin',
    '/bin',
    join(home, '.bun', 'bin'),
    ...nodeVersions(join(home, '.nvm', 'versions', 'node'))
  ].filter((folder) => existsSync(folder));
  return [...new Set([...given, ...usual])].join(delimiter);
}

function nodeVersions(root) {
  try {
    return readdirSync(root).map((version) => join(root, version, 'bin')).filter((folder) => statSync(folder).isDirectory());
  } catch {
    return [];
  }
}

export function findCommand(name, env = process.env) {
  return resolveOnPath(name, searchPath(env), process.platform === 'win32');
}
