// The throwaway folder an agent works in, and the rules that keep everything inside it.
import { chmodSync, lstatSync, mkdtempSync, readdirSync, readlinkSync, realpathSync, rmSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

export const newFolder = () => realpathSync(mkdtempSync(join(tmpdir(), `loop-factory-try-${process.pid}-`)));

/** Removes a throwaway folder, also when an agent locked something in it. Never the reason a test ends. */
export function throwAway(folder) {
  const remove = () => rmSync(folder, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
  try { remove(); } catch {
    try { unlock(folder); remove(); } catch { /* it stays, and the next test tries again */ }
  }
}

function unlock(folder) {
  chmodSync(folder, 0o700);
  for (const entry of readdirSync(folder, { withFileTypes: true })) if (entry.isDirectory()) unlock(join(folder, entry.name));
}

/** Folders left by a run that was killed outright. Only this tool's own, and only if nobody is using them. */
export function sweepOldFolders() {
  for (const name of readdirSync(tmpdir())) {
    const pid = Number(/^loop-factory-try-(\d+)-[A-Za-z0-9]{6}$/.exec(name)?.[1]);
    if (pid && pid !== process.pid && !alive(pid)) throwAway(join(tmpdir(), name));
  }
}

export function alive(pid) {
  try { process.kill(pid, 0); return true; } catch (error) { return error.code === 'EPERM'; }
}

/** Is this a plain name of a file below a folder? A saved record could say anything. */
export const staysInside = (name) => typeof name === 'string' && name !== '' && !name.includes('\0') && !isAbsolute(name)
  && !name.includes('\\') && !(process.platform === 'win32' && name.includes(':')) && !name.split('/').some((part) => part === '..' || part === '');

/** { path: where it points } for every link in a folder. */
export function linksIn(folder) {
  const found = new Map();
  const walk = (at) => {
    for (const entry of readdirSync(at, { withFileTypes: true })) {
      const full = join(at, entry.name);
      if (entry.isSymbolicLink()) found.set(relative(folder, full), readlinkSync(full));
      else if (entry.isDirectory()) walk(full);
    }
  };
  walk(folder);
  return new Map([...found].sort(([a], [b]) => (a < b ? -1 : 1)));
}

/**
 * Takes away links that lead out of the folder and were not there before. What comes next copies
 * the hidden tests in and reads what changed, and neither may be led somewhere else by a link.
 */
export function cutLinks(folder, before = new Map()) {
  const home = realpathSync(folder);
  for (const [name, target] of linksIn(folder)) {
    if (before.get(name) === target) continue;
    const full = join(folder, name);
    let leads;
    try { leads = realpathSync(full); } catch { leads = resolve(full, '..', target); }
    if (leads !== home && !leads.startsWith(home + sep)) unlinkSync(full);
  }
}

export const isLink = (path) => { try { return lstatSync(path).isSymbolicLink(); } catch { return false; } };
