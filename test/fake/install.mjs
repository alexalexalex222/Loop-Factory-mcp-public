// Puts pretend `claude` and `codex` commands in a folder, for a PATH that has nothing else.
import { chmodSync, existsSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AGENT = fileURLToPath(new URL('./agent.mjs', import.meta.url));

export function fakeAgents(folder, names = ['claude', 'codex']) {
  mkdirSync(folder, { recursive: true });
  for (const name of names) {
    if (process.platform === 'win32') {
      writeFileSync(join(folder, `${name}.cmd`), `@set FAKE_AS=${name}\r\n@"${process.execPath}" "${AGENT}" %*\r\n`);
    } else {
      writeFileSync(join(folder, name), `#!/bin/sh\nFAKE_AS=${name} exec "${process.execPath}" "${AGENT}" "$@"\n`);
      chmodSync(join(folder, name), 0o755);
    }
  }
  // The pretend agents don't need a sandbox, but on Linux the real check for one still runs.
  if (process.platform === 'linux') for (const name of ['bwrap', 'socat']) writeFileSync(join(folder, name), '#!/bin/sh\n', { mode: 0o755 });
  // Node on its own, not the folder it is in: a real agent may be installed right next to it.
  if (process.platform === 'win32') writeFileSync(join(folder, 'node.cmd'), `@"${process.execPath}" %*\r\n`);
  else symlinkSync(process.execPath, join(folder, 'node'));
  return folder;
}

// Git is not a system tool on Windows. Its own folder holds nothing but git.
function gitFolder() {
  const found = (process.env.PATH || '').split(delimiter).find((folder) => folder && existsSync(join(folder, 'git.exe')));
  return found ? [found] : [];
}

/** The environment for a test: only the pretend agents, node and the system's own tools. */
export function fakeEnv({ bin, home, plan = {}, log }) {
  const system = process.platform === 'win32' ? [join(process.env.SystemRoot || 'C:\\Windows', 'System32'), ...gitFolder()] : ['/usr/bin', '/bin'];
  return {
    PATH: [bin, ...system].join(delimiter),
    HOME: home, USERPROFILE: home, TMPDIR: process.env.TMPDIR || '/tmp',
    ...(process.platform === 'win32' ? { SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, PATHEXT: process.env.PATHEXT } : {}),
    LOOP_FACTORY_PATH_ONLY: '1', FAKE_PLAN: JSON.stringify(plan), ...(log ? { FAKE_LOG: log } : {})
  };
}
