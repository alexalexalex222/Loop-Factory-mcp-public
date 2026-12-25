// Every command the main help lists has to answer --help and then stop. Two of them used to
// start a server or fail instead.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const DASHBOARD = fileURLToPath(new URL('../scripts/dashboard-server.mjs', import.meta.url));
const help = (...argv) => spawnSync(process.execPath, [CLI, ...argv], { encoding: 'utf8', timeout: 20_000 });

test('every listed command explains itself and stops', () => {
  const listed = [...new Set([...help().stdout.matchAll(/^ {2}loop-factory (\S+)/gm)].map((found) => found[1]))];
  assert.ok(listed.length >= 8, `found ${listed.join(', ')}`);
  for (const name of listed) {
    for (const flag of ['--help', '-h']) {
      const said = help(name, flag);
      assert.equal(said.status, 0, `${name} ${flag}: ${said.stderr}`);
      assert.match(said.stdout, /loop-factory/, `${name} ${flag}`);
      assert.equal(said.stderr, '', `${name} ${flag}`);
    }
  }
});

test('a port that is taken gets a sentence, not a stack trace', async () => {
  const holder = createServer();
  await new Promise((resolve) => holder.listen(0, '127.0.0.1', resolve));
  const { port } = holder.address();
  const child = spawn(process.execPath, [DASHBOARD, '--port', String(port)]);
  let said = '';
  child.stderr.on('data', (chunk) => { said += chunk; });
  const code = await new Promise((resolve) => child.on('close', resolve));
  holder.close();
  assert.equal(code, 1);
  assert.match(said, /already using port/);
  assert.doesNotMatch(said, /node:|at Server/);
});
