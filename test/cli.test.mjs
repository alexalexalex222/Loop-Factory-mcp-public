import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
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

test('a port that is taken gets a sentence, not a stack trace', async () => {
  const holder = createServer();
  await new Promise((resolve) => holder.listen(0, '127.0.0.1', resolve));
  const { port } = holder.address();
  const child = spawn(process.execPath, [fileURLToPath(new URL('../scripts/dashboard-server.mjs', import.meta.url)), '--port', String(port)]);
  let said = '';
  child.stderr.on('data', (chunk) => { said += chunk; });
  const code = await new Promise((resolve) => child.on('close', resolve));
  holder.close();
  assert.equal(code, 1);
  assert.match(said, /already using port/);
  assert.doesNotMatch(said, /node:|at Server/);
});
