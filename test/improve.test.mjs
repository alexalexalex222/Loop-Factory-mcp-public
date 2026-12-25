// An ordinary campaign, with stand-in agents that read what they are given. They only do better
// when the workflow they were handed says something better, so a campaign that forgets to hand
// it over can't pass. Version 1 did forget, and its tests never noticed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runSupervisedCampaign, savedAs } from '../src/supervisor.mjs';
import { buildExecutorPrompt } from '../src/executor.mjs';
import { readChange } from '../src/workflow-prompts.mjs';
import { reviewDecisionBinding } from '../src/review-decisions.mjs';
import { buildDashboardServer } from '../scripts/dashboard-server.mjs';
import { renderDashboard } from '../src/dashboard.mjs';
import { freshEngine } from './helpers.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(readFileSync(join(ROOT, 'examples', 'campaign.json'), 'utf8'));
const original = config.targets[0].baselineContent;
const key = config.benchmark.oracle.cases;
const BETTER = 'Work out what each line does with the values that could break it.';
const better = original.replace('Go through the code line by line, from the first to the last.', BETTER);

/** Finds the problems only when the workflow in front of it says to look for them. */
function readsItsWorkflow({ changes = [better], seen = [] } = {}) {
  let next = 0;
  return (contract) => {
    const prompt = buildExecutorPrompt(contract);
    seen.push({ asks: contract.asks, prompt });
    let out;
    if (contract.asks === 'change') {
      out = `<CHANGE>Look at the values that could break it</CHANGE>\n<WORKFLOW>\n${changes[Math.min(next++, changes.length - 1)]}\n</WORKFLOW>`;
    } else {
      const looks = prompt.split('</workflow>')[0].includes(BETTER);
      out = `Done.\n<CASE_RESULTS>${JSON.stringify(key.map(({ caseId, accepted, code }) => ({
        caseId, disposition: accepted || !looks ? 'ACCEPTED' : 'REJECTED', code: looks ? code : 'none'
      })))}</CASE_RESULTS>`;
    }
    return { route: contract.route, artifacts: [{ role: 'runlog', content: out }], finalOutput: out };
  };
}

const run = (engine, worker, runId, more = {}) => runSupervisedCampaign(engine, { ...config, ...more, runId }, { worker, maxBatches: 1 });

test('every agent gets the workflow and the cases, and none gets the answers', () => {
  const { engine } = freshEngine();
  const seen = [];
  run(engine, readsItsWorkflow({ seen }), 'given');
  const follows = seen.filter((one) => one.asks === 'follow').map((one) => one.prompt);
  assert.equal(follows.length, 6, 'the original three times, the changed one three times');
  for (const prompt of follows) {
    for (const { id, prompt: question } of config.benchmark.cases) assert.ok(prompt.includes(question), `it was given ${id}`);
    assert.doesNotMatch(prompt, /accepted":|oracle|passMark|baseline|challenger|compared/i);
  }
  assert.ok(follows.slice(0, 3).every((prompt) => prompt.includes(original.trim())));
  assert.ok(follows.slice(3).every((prompt) => prompt.includes(BETTER)));
  assert.equal(follows[0].replace(original.trim(), ''), follows[3].replace(better.trim(), ''), 'the workflow is the only difference');
});

test('the one who writes a change never sees a case, and is told what was tried', () => {
  const { engine } = freshEngine();
  const seen = [];
  runSupervisedCampaign(engine, { ...config, runId: 'blind' }, { worker: readsItsWorkflow({ changes: [`${original}\nBe kind.`, better], seen }), maxBatches: 2 });
  const writes = seen.filter((one) => one.asks === 'change').map((one) => one.prompt);
  assert.equal(writes.length, 2);
  for (const prompt of writes) {
    for (const { prompt: question } of config.benchmark.cases) assert.ok(!prompt.includes(question));
    assert.match(prompt, /scores 43 out of 100/);
  }
  assert.doesNotMatch(writes[0], /Already tried/);
  assert.match(writes[1], /Already tried[^\n]*\n- Look at the values that could break it/);
});

test('a change that helps waits with its full text, and a yes saves exactly that text', () => {
  const { engine, store } = freshEngine();
  run(engine, readsItsWorkflow(), 'win');
  const state = store.load('win-t1');
  assert.equal(state.benchmark.baselineScore.n, 3, 'the original is measured as often as a change');
  const [review] = state.humanReviews;
  assert.equal(review.title, 'Look at the values that could break it');
  assert.equal(review.loopContent.trim(), better.trim());
  assert.equal(review.loopBefore, original);
  assert.equal(store.readLoop('code-review'), null, 'nothing is saved before the yes');
  store.writeRunFile('win-t1', 'inbox-decisions.json', JSON.stringify({
    runId: 'win-t1', decisions: { [review.id]: { decision: 'approve', reviewSha256: reviewDecisionBinding(state, review) } }
  }));
  const { applied } = engine.operator.applyInboxDecisions('win-t1');
  assert.deepEqual([applied[0].approved, applied[0].kind, applied[0].adopted.loopId], [true, 'promotion', 'code-review']);
  assert.equal(store.readLoop('code-review').content.trim(), better.trim());
  assert.equal(readFileSync(store.loopTextPath('code-review'), 'utf8').trim(), better.trim());
});

test('more right answers for longer ones is put to the person, with what it costs', () => {
  const { engine, store } = freshEngine();
  const lines = [];
  const worker = readsItsWorkflow();
  runSupervisedCampaign(engine, { ...config, runId: 'long' }, {
    maxBatches: 1,
    log: (line) => lines.push(line),
    worker: (contract) => {
      const packet = worker(contract);
      const looks = buildExecutorPrompt(contract).includes(BETTER);
      return contract.asks === 'follow' && looks ? { ...packet, finalOutput: `${'I looked at every line of it. '.repeat(40)}${packet.finalOutput}` } : packet;
    }
  });
  const state = store.load('long-t1');
  assert.equal(state.tests[0].verdict, 'MOVED_FRONTIER');
  assert.equal(state.humanReviews.length, 1);
  assert.match(lines.join('\n'), /It scores 100 out of 100\. Better than the original\. Its answers are \d+% longer\./);
  assert.match(renderDashboard(state), /It scores <b>100 out of 100<\/b>\. The original scores 42\.9 out of 100\. The answers are \d+% longer\./);
});

test('a change that does nothing, or is not a change, is never put to the person', () => {
  const { engine, store } = freshEngine();
  run(engine, readsItsWorkflow({ changes: [original.replace('Someone asks', 'A person asks')] }), 'same');
  assert.deepEqual(store.load('same-t1').humanReviews, []);
  assert.equal(store.load('same-t1').tests[0].verdict, 'NO_IMPROVEMENT');

  const refused = run(engine, readsItsWorkflow({ changes: [original] }), 'copy');
  assert.equal(refused.transcript.find((entry) => entry.step === 'improve_blocked').reason, 'WORKERS_UNUSABLE');
  assert.deepEqual(store.load('copy-t1').tests, [], 'the same text back is not tested');
  assert.equal(readChange('I would add a step.', original).reason, 'NO_CHANGED_WORKFLOW');
  assert.equal(readChange('<WORKFLOW>Be careful.</WORKFLOW>', original).reason, 'CHANGED_WORKFLOW_TOO_THIN');
  assert.equal(readChange(`<WORKFLOW>${original}</WORKFLOW>`, original).reason, 'WORKFLOW_NOT_CHANGED');
});

test('an approved change never lands on one of the two loops that ship', () => {
  assert.equal(savedAs({}), 'loop-de-loop-changed');
  assert.equal(savedAs({ loop: 'strip-miner' }), 'strip-miner-changed');
  assert.equal(savedAs({ loop: 'loop-de-loop', saveAs: 'Code-Review' }), 'code-review');
});

test('a judged change gets the workflow and the cases too, and waits with its text', () => {
  const { engine, store } = freshEngine();
  const seen = [];
  const follow = readsItsWorkflow({ seen });
  const benchmark = { mode: 'judge', rubric: 'finds what is wrong', cases: config.benchmark.cases };
  run(engine, (contract) => (contract.kind === 'judge'
    ? { route: contract.route, artifacts: [{ role: 'runlog', content: 'x' }], finalOutput: '<VERDICT>{"winner":"challenger","score":0.9}</VERDICT>' }
    : follow(contract)), 'judged', { benchmark });
  assert.deepEqual(seen.map((one) => one.asks), ['follow', 'change', 'follow']);
  assert.ok(seen[2].prompt.includes(BETTER) && seen[2].prompt.includes(config.benchmark.cases[0].prompt));
  assert.equal(store.load('judged-t1').humanReviews[0].loopContent.trim(), better.trim());
});

test('the one who looks for workflows gets the files that were named', () => {
  const { engine } = freshEngine();
  let asked = '';
  const files = [{ path: 'notes/release.md', content: 'Every Tuesday we tag, build, then watch the errors for an hour.' }];
  runSupervisedCampaign(engine, { ...config, targets: [{ kind: 'mine' }], evidenceCapsule: files, runId: 'look' }, {
    maxBatches: 1,
    worker: (contract) => {
      asked = buildExecutorPrompt(contract);
      return { route: contract.route, artifacts: [{ role: 'runlog', content: 'x' }], finalOutput: '<CANDIDATES>[]</CANDIDATES>' };
    }
  });
  assert.match(asked, /<file path="notes\/release\.md">\nEvery Tuesday we tag/);
});

test('no agent is ever started to look for workflows in nothing', () => {
  const { engine } = freshEngine();
  let started = 0;
  for (const [runId, targets] of [['asked', [{ kind: 'mine' }]], ['out-of-work', []]]) {
    const result = runSupervisedCampaign(engine, { ...config, runId, targets, remineOnEmpty: true }, { maxBatches: 1, worker: () => { started++; return {}; } });
    assert.equal(result.transcript.filter((entry) => entry.step === 'campaign_idle').length, 1, 'it waits for work instead');
  }
  assert.equal(started, 0);
});

test('a campaign with nothing to look in is refused before any agent starts', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lf-nothing-'));
  const start = (more) => {
    writeFileSync(join(dir, 'c.json'), JSON.stringify({ ...config, targets: [{ kind: 'mine' }], ...more }));
    return spawnSync(process.execPath, [join(ROOT, 'scripts', 'run-campaign.mjs'), '--config', join(dir, 'c.json'), '--home', join(dir, 'home'), '--no-dashboard'],
      { encoding: 'utf8', env: { ...process.env, SUPER_LOOP_ALLOW_EXEC: '1', PATH: dir } });
  };
  const none = start({});
  assert.equal(none.status, 2);
  assert.match(none.stderr, /no files to look in[\s\S]*No agent was started/);
  const missing = start({ evidenceSources: ['nope.md'] });
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /does not exist: nope\.md/);
});

test('an answer waits while the campaign runs, and is applied at once when it has ended', async () => {
  const { engine, store } = freshEngine();
  run(engine, readsItsWorkflow(), 'desk');
  const token = 'desk-token';
  const server = buildDashboardServer(store, 0, { decisionToken: token });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address();
  const ask = (method, path, body) => new Promise((done, fail) => {
    const call = request({ host: '127.0.0.1', port, path, method, headers: { origin: `http://127.0.0.1:${port}`, 'x-super-loop-decision-token': token, 'content-type': 'application/json' } }, (res) => {
      let text = '';
      res.on('data', (part) => { text += part; }).on('end', () => done(text));
    });
    call.on('error', fail).end(body && JSON.stringify(body));
  });
  const answer = () => {
    const state = store.load('desk-t1');
    return { runId: 'desk-t1', reviewId: state.humanReviews[0].id, decision: 'approve', reviewSha256: reviewDecisionBinding(state, state.humanReviews[0]) };
  };
  try {
    const ended = store.markRunning('desk');
    assert.equal(JSON.parse(await ask('POST', '/apply', answer())).state, 'APPROVAL_QUEUED');
    assert.equal(store.load('desk-t1').humanReviews[0].status, 'PENDING');
    ended();
    const page = await ask('GET', '/?run=desk-t1');
    assert.equal(store.load('desk-t1').humanReviews[0].status, 'APPROVED', 'the answer it left behind is not lost');
    assert.ok(page.includes('This campaign is over.') && !page.includes('This loop does not stop'));
    assert.ok(page.includes('Saved as version 1'));
    assert.ok(page.includes('code-review.md'));

    run(engine, readsItsWorkflow(), 'later');
    const state = store.load('later-t1');
    const reply = JSON.parse(await ask('POST', '/apply', { runId: 'later-t1', reviewId: state.humanReviews[0].id, decision: 'approve', reviewSha256: reviewDecisionBinding(state, state.humanReviews[0]) }));
    assert.equal(reply.state, 'APPLIED');
    assert.equal(store.readLoop('code-review').version, 2);
  } finally {
    await new Promise((done) => server.close(done));
  }
});
