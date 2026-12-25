#!/usr/bin/env node
// Runs every test with a tripwire where the real agents would be. On this PATH `claude`,
// `codex` and the rest only write a line to a file. If that file has a line in it at the
// end, a test tried to start a real model, and the whole run fails.
import { spawn } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const box = mkdtempSync(join(tmpdir(), 'loop-factory-tests-'));
const bin = join(box, 'bin');
const home = join(box, 'home');
const scratch = join(box, 'tmp');
const tripped = join(box, 'tripped');
mkdirSync(bin);
mkdirSync(home);
mkdirSync(scratch);
writeFileSync(tripped, '');
for (const name of ['claude', 'codex', 'gemini', 'agy', 'opencode', 'mmx', 'mcode', 'grok']) {
  const windows = process.platform === 'win32';
  const file = join(bin, windows ? `${name}.cmd` : name);
  writeFileSync(file, windows
    ? `@echo ${name} %* >> "${tripped}"\r\n@exit /b 97\r\n`
    : `#!/bin/sh\necho "${name} $*" >> "${tripped}"\nexit 97\n`);
  chmodSync(file, 0o755);
}

const chosen = process.argv.slice(2);
const files = chosen.length ? chosen : readdirSync(HERE).filter((name) => name.endsWith('.test.mjs')).map((name) => join(HERE, name));
const child = spawn(process.execPath, ['--test', '--test-concurrency=4', '--test-timeout=120000', ...files], {
  stdio: 'inherit',
  env: {
    ...process.env, HOME: home, USERPROFILE: home, LOOP_FACTORY_PATH_ONLY: '1',
    TMPDIR: scratch, TEMP: scratch, TMP: scratch, // so whatever a test leaves behind goes when this does
    PATH: [bin, dirname(process.execPath), process.env.PATH].join(delimiter)
  }
});
child.on('close', (code) => {
  const calls = readFileSync(tripped, 'utf8').trim();
  if (calls) console.error(`\nA test tried to start a real agent:\n${calls}`);
  else console.log('\nNo test tried to start a real agent.');
  rmSync(box, { recursive: true, force: true });
  process.exitCode = code || (calls ? 1 : 0);
});
