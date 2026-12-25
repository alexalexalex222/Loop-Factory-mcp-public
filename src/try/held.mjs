// Starts a program on the leash and collects what it says. Agents, set-up commands and checks
// all go through here, so nothing this tool starts can outlive it.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const LEASH = fileURLToPath(new URL('../leash.mjs', import.meta.url));
export const TIME_IS_UP = 124;

/** Resolves to { code, text, errors, timedOut }. Aborting the signal ends the whole family. alone: it can't start anything itself. */
export function held({ file, args = [], input = null, cwd, seconds, signal, env, most = 400_000, verbatim = false, alone = false }) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [LEASH, ...(alone ? ['--alone'] : []), String(seconds), file, ...args], {
      cwd,
      env: verbatim ? { ...env, LOOP_FACTORY_VERBATIM: '1' } : env,
      stdio: [input === null ? 'ignore' : 'pipe', 'pipe', 'pipe', 'pipe'],
      windowsHide: true
    });
    let text = '';
    let errors = '';
    child.stdout.setEncoding('utf8').on('data', (part) => { text = (text + part).slice(-most); });
    child.stderr.setEncoding('utf8').on('data', (part) => { errors = (errors + part).slice(-20_000); });
    const letGo = () => child.stdio[3].destroy();
    child.stdio[3].on('error', () => {});
    child.stdin?.on('error', () => {});
    signal?.addEventListener('abort', letGo, { once: true });
    child.on('error', (error) => { errors += error.message; });
    child.on('close', (code) => {
      signal?.removeEventListener('abort', letGo);
      resolve({ code: code ?? 1, text, errors, timedOut: code === TIME_IS_UP });
    });
    if (signal?.aborted) letGo();
    child.stdin?.end(input);
  });
}
