// When a person says stop, it stops: the worker that is running ends, nothing new starts, and
// a worker never outlives the run that started it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createEngine } from '../src/engine.mjs';
import { createStore } from '../src/store.mjs';
import { SPECIFIC_TASK } from './helpers.mjs';

const posix = { skip: process.platform === 'win32' ? 'uses a shell script as the worker' : false };
const EXECUTOR = new URL('../src/executor.mjs', import.meta.url).href;
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const until = async (is, ms = 8000) => {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 50))) if (is()) return true;
  return false;
};

/** A codex that starts a helper of its own and then works for a minute. */
function slowWorker() {
  const dir = mkdtempSync(join(tmpdir(), 'loop-factory-stop-'));
  const bin = join(dir, 'codex');
  const pids = join(dir, 'pids');
  writeFileSync(bin, `#!/bin/sh\nsleep 60 &\necho "$$ $!" > ${pids}\nwait\n`);
  chmodSync(bin, 0o755);
  const stop = join(dir, 'STOP');
  const code = `const { runWorker } = await import(${JSON.stringify(EXECUTOR)});
    const run = runWorker({ model: 'gpt-6-luna', prompt: 'x', stopFiles: [${JSON.stringify(stop)}] });
    console.log(JSON.stringify({ ok: run.ok, reason: run.reason }));`;
  const child = spawn(process.execPath, ['--input-type=module', '-e', code], {
    env: { ...process.env, SUPER_LOOP_ALLOW_EXEC: '1', SUPER_LOOP_CODEX_BIN: bin }, stdio: ['ignore', 'pipe', 'inherit']
  });
  let out = '';
  child.stdout.on('data', (part) => { out += part; });
  const ended = new Promise((resolve) => child.on('close', () => resolve(out)));
  const workers = async () => {
    assert.ok(await until(() => existsSync(pids) && readFileSync(pids, 'utf8').trim().includes(' ')), 'the worker started');
    return readFileSync(pids, 'utf8').trim().split(' ').map(Number);
  };
  return { child, stop, ended, workers };
}

test('a stop file ends the worker that is running, and what it started', posix, async () => {
  const run = slowWorker();
  const pids = await run.workers();
  writeFileSync(run.stop, '');
  assert.deepEqual(JSON.parse(await run.ended), { ok: false, reason: 'STOPPED' });
  assert.ok(await until(() => !pids.some(alive)), 'both processes are gone');
});

test('a worker does not outlive the run that started it, however the run ended', posix, async () => {
  const run = slowWorker();
  const pids = await run.workers();
  run.child.kill('SIGKILL');
  assert.ok(await until(() => !pids.some(alive)), 'both processes are gone');
});

test('while everything is stopped, no campaign starts', () => {
  const store = createStore(mkdtempSync(join(tmpdir(), 'loop-factory-stop-')));
  const engine = createEngine(store);
  const before = process.env.SUPER_LOOP_ALLOW_EXEC;
  process.env.SUPER_LOOP_ALLOW_EXEC = '1';
  try {
    engine.initialize_loop_run({ runId: 'halted', task: SPECIFIC_TASK });
    store.setStopped(true);
    const said = engine.run_campaign({ runId: 'halted', config: { targets: [{ kind: 'mine', routes: ['gpt-6-luna'] }] } });
    assert.equal(said.code, 'OPERATOR_IS_STOP');
    assert.match(said.message, /pressed stop/);
  } finally {
    if (before === undefined) delete process.env.SUPER_LOOP_ALLOW_EXEC; else process.env.SUPER_LOOP_ALLOW_EXEC = before;
  }
});
