import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { createFakeCli } from './fixtures/fake-cli.mjs';

function waitFor(predicate, timeoutMs = 5000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const tick = () => {
      if (predicate()) return resolve();
      if (Date.now() - started >= timeoutMs) return reject(new Error(`condition not met within ${timeoutMs}ms`));
      setTimeout(tick, 25);
    };
    tick();
  });
}

function waitForExit(child, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`campaign process did not exit within ${timeoutMs}ms`)), timeoutMs);
    child.once('exit', (code, signal) => {
      clearTimeout(timer);
      resolve({ code, signal });
    });
  });
}

test('Ctrl-C ends a campaign at once, with the agent at work and the dashboard', { skip: process.platform === 'win32' }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'super-loop-ctrl-c-'));
  writeFileSync(join(root, 'claude'), '#!/bin/sh\necho $$ > "$AGENT_PID"\nsleep 60\n', { mode: 0o755 });
  const agentPid = join(root, 'pid');
  const free = await new Promise((done) => {
    const probe = createServer().listen(0, '127.0.0.1', () => { const { port } = probe.address(); probe.close(() => done(port)); });
  });
  const child = spawn(process.execPath, ['scripts/run-campaign.mjs', '--config', 'examples/campaign.json', '--home', join(root, 'home'), '--dashboard-port', String(free)], {
    cwd: new URL('..', import.meta.url),
    env: { ...process.env, PATH: `${root}:${process.env.PATH}`, SUPER_LOOP_ALLOW_EXEC: '1', AGENT_PID: agentPid },
    stdio: 'ignore'
  });
  const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
  const answers = () => fetch(`http://127.0.0.1:${free}/`).then(() => true, () => false);
  try {
    await waitFor(() => existsSync(agentPid) && readFileSync(agentPid, 'utf8').trim());
    for (let i = 0; i < 50 && !(await answers()); i++) await new Promise((next) => setTimeout(next, 100));
    assert.ok(await answers(), 'the dashboard is open');
    const agent = Number(readFileSync(agentPid, 'utf8'));
    child.kill('SIGINT');
    await waitFor(() => child.exitCode !== null || child.signalCode !== null);
    await waitFor(() => !alive(agent));
    for (let i = 0; i < 30 && await answers(); i++) await new Promise((next) => setTimeout(next, 100));
    assert.equal(await answers(), false, 'the dashboard went with it');
  } finally {
    child.kill('SIGKILL');
    rmSync(root, { recursive: true, force: true });
  }
});

test('standalone CLI idles after one fake Codex mine and exits through the real stop-file', async () => {
  const root = mkdtempSync(join(tmpdir(), 'loop-factory-cli-idle-'));
  const countFile = join(root, 'worker-count.txt');
  const configPath = join(root, 'campaign.json');
  const home = join(root, 'state');
  const stopFile = join(root, 'STOP');
  const runId = 'cli-idle-smoke';
  const exactModelPolicy = {
    version: 1,
    source: 'operator-init',
    primary: 'gpt-6.2-sol',
    testRoutes: ['gpt-6.2-sol'],
    builderRoutes: ['gpt-6.2-sol'],
    judgeRoute: 'gpt-6.2-sol',
    banlist: { mode: 'strict', extraDeny: [], extraAllow: [] },
    allowUnknownFrontier: false
  };
  mkdirSync(home, { recursive: true });
  const fakeBin = createFakeCli(root, 'codex', {
    countFileEnv: 'CALL_COUNT_FILE',
    stdout: [
      '{"type":"thread.started","thread_id":"thread-cli-idle-real-shape"}',
      '{"type":"turn.started"}',
      '{"type":"item.completed","item":{"id":"item_0","type":"agent_message","text":"<CANDIDATES>[]</CANDIDATES>"}}',
      '{"type":"turn.completed","usage":{"input_tokens":10,"cached_input_tokens":0,"output_tokens":5,"reasoning_output_tokens":0}}'
    ].join('\n') + '\n'
  });
  writeFileSync(join(root, 'runbook.md'), 'We release on Tuesdays.');
  writeFileSync(configPath, JSON.stringify({
    evidenceSources: ['runbook.md'],
    task: 'Mine the configured corpus for novel evidence-backed loop candidates.',
    model: 'gpt-6.2-sol',
    routes: ['gpt-6.2-sol'],
    modelPolicy: exactModelPolicy,
    remineOnEmpty: true,
    idlePollMs: 250,
    targets: [{ kind: 'mine', routes: ['gpt-6.2-sol'] }]
  }, null, 2));

  const child = spawn(process.execPath, [
    'scripts/run-campaign.mjs',
    '--config', configPath,
    '--run-id', runId,
    '--home', home,
    '--stop-file', stopFile,
    '--no-dashboard'
  ], {
    cwd: new URL('..', import.meta.url),
    env: {
      ...process.env,
      SUPER_LOOP_ALLOW_EXEC: '1',
      SUPER_LOOP_CODEX_BIN: fakeBin,
      CALL_COUNT_FILE: countFile
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let output = '';
  child.stdout.on('data', (chunk) => { output += chunk; });
  child.stderr.on('data', (chunk) => { output += chunk; });

  try {
    await waitFor(() => output.includes('Nothing to do. It waits'));
    assert.equal(readFileSync(countFile, 'utf8'), '1');
    assert.equal(child.exitCode, null, 'the scheduler remains alive while idle');
    await new Promise((resolve) => setTimeout(resolve, 600));
    assert.equal(readFileSync(countFile, 'utf8'), '1', 'idle polling made no second worker call');

    writeFileSync(stopFile, '');
    const exit = await waitForExit(child);
    assert.equal(exit.code, 0, output);
    assert.match(output, /The campaign is over\. You stopped it\./);
    assert.match(output, /When it runs out of work it waits, without starting a model/);
    assert.equal(existsSync(join(home, 'runs', runId, 'state.json')), true);
    const state = JSON.parse(readFileSync(join(home, 'runs', runId, 'state.json'), 'utf8'));
    const workerEvents = (state.supervisionEvents || []).filter((event) => event.type === 'worker_verdict');
    const idleEvents = (state.supervisionEvents || []).filter((event) => event.code === 'IDLE_NO_NEW_WORK');
    assert.equal(workerEvents.length, 1);
    assert.equal(idleEvents.length, 1);
    assert.deepEqual(state.config.modelPolicy, exactModelPolicy);
    assert.equal(workerEvents[0].invocation.requestedModel, 'gpt-6.2-sol');
    assert.equal(workerEvents[0].invocation.reportedModel, null);
    assert.equal(workerEvents[0].invocation.modelSelectionAuthority, 'explicit-model-flag');
    assert.equal(workerEvents[0].invocation.modelIdentityAuthority, 'explicit-model-flag');
  } finally {
    if (child.exitCode == null) {
      writeFileSync(stopFile, '');
      await waitForExit(child).catch(() => child.kill('SIGKILL'));
    }
  }
});
