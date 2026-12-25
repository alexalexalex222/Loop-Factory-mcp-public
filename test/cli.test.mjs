import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', timeout: 10_000 });

for (const name of ['try', 'trim', 'save-case', 'cases', 'recheck', 'dashboard', 'run', 'mcp']) {
  test(`${name} --help explains itself and starts nothing`, () => {
    const { status, stdout, signal } = run(name, '--help');
    assert.equal(signal, null, 'it had to be stopped');
    assert.equal(status, 0);
    assert.match(stdout, new RegExp(`loop-factory ${name}`));
  });
}

test('without a command it says what there is, and a wrong one is not a success', () => {
  assert.match(run().stdout, /loop-factory try/);
  const wrong = run('Think step by step.');
  assert.equal(wrong.status, 1);
  assert.match(wrong.stderr, /Did you mean: loop-factory try/);
});

test('a pipe that closes early is not a crash', { skip: process.platform === 'win32' && 'needs a Unix shell' }, () => {
  const { stderr } = spawnSync('/bin/sh', ['-c', '"$0" "$1" cases | true', process.execPath, cli], { encoding: 'utf8', timeout: 10_000 });
  assert.equal(stderr, '');
});
