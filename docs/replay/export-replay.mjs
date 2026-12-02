#!/usr/bin/env node
// export-replay.mjs
//
// Reads the two saved evidence packets of Loop Factory and writes:
//   replay-data.js  one global object (globalThis.LOOP_REPLAY); every value says which file it came from
//   index.html      the static page, rendered from that same object (works with JavaScript off)
//
// Usage (from this folder, or from anywhere):
//   node export-replay.mjs <repository root>
// Outputs are written beside this script. In the repository this folder is docs/replay, so: node export-replay.mjs ../..
//
// No dependencies. Nothing here calls a model or the network. It also runs the repository's own verifier
// (node scripts/verify-submission.mjs) once, read-only, to record each check.

import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderPage } from './render.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = HERE;
const JULY19 = 'context-isolation-canary-20260719';
const JULY20 = 'production-frontier-20260720';

// ---------------------------------------------------------------- argument: the repository root, nothing else

const args = process.argv.slice(2);
if (args.length !== 1) {
  console.error('usage: node export-replay.mjs <repository root>');
  process.exit(2);
}
const repoRoot = resolve(args[0]);
const evidenceRoot = join(repoRoot, 'submission', 'evidence');
for (const need of [join(evidenceRoot, JULY19), join(evidenceRoot, JULY20), join(repoRoot, 'scripts', 'verify-submission.mjs')]) {
  if (!existsSync(need)) {
    console.error(`not a Loop Factory repository root: ${toPosix(relative(repoRoot, need))} is missing`);
    process.exit(2);
  }
}
const base = repoRoot;

// ---------------------------------------------------------------- file registry

const sha256 = (data) => createHash('sha256').update(data).digest('hex');
const FILES = {}; // id -> { path, bytes, sha256 }
const cache = new Map();

function toPosix(p) { return p.split(sep).join('/'); }

function load(id, absPath) {
  if (cache.has(id)) return cache.get(id);
  const buf = readFileSync(absPath);
  const text = buf.toString('utf8');
  const entry = {
    id,
    abs: absPath,
    text,
    lines: text.split('\n'),
    json: null,
    index: null
  };
  if (absPath.endsWith('.json')) {
    entry.json = JSON.parse(text);
    entry.index = indexJson(text);
  }
  FILES[id] = { path: toPosix(relative(base, absPath)), bytes: buf.length, sha256: sha256(buf) };
  cache.set(id, entry);
  return entry;
}

// Map every JSON pointer in a file to the line its value starts on.
function indexJson(text) {
  const lines = new Map();
  let i = 0;
  let line = 1;
  const esc = (k) => String(k).replaceAll('~', '~0').replaceAll('/', '~1');
  const ws = () => {
    while (i < text.length) {
      const c = text[i];
      if (c === '\n') { line++; i++; } else if (c === ' ' || c === '\t' || c === '\r') i++; else break;
    }
  };
  const str = () => {
    let j = i + 1;
    while (text[j] !== '"') j += text[j] === '\\' ? 2 : 1;
    const raw = text.slice(i, j + 1);
    i = j + 1;
    return JSON.parse(raw);
  };
  const val = (ptr) => {
    ws();
    lines.set(ptr, line);
    const c = text[i];
    if (c === '{') {
      i++; ws();
      if (text[i] === '}') { i++; return; }
      for (;;) {
        ws(); const k = str(); ws(); i++; // ':'
        val(`${ptr}/${esc(k)}`); ws();
        if (text[i] === ',') { i++; continue; }
        i++; return;
      }
    }
    if (c === '[') {
      i++; ws();
      if (text[i] === ']') { i++; return; }
      let n = 0;
      for (;;) {
        val(`${ptr}/${n++}`); ws();
        if (text[i] === ',') { i++; continue; }
        i++; return;
      }
    }
    if (c === '"') { str(); return; }
    const m = /^(?:-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/.exec(text.slice(i, i + 64));
    i += m[0].length;
  };
  val('');
  return lines;
}

function getPtr(json, ptr) {
  if (!ptr) return json;
  return ptr.split('/').slice(1).reduce((node, key) => (
    node == null ? undefined : node[key.replaceAll('~1', '/').replaceAll('~0', '~')]
  ), json);
}

// A value read straight from a JSON file.
function fact(file, ptr) {
  const value = getPtr(file.json, ptr);
  if (value === undefined) throw new Error(`missing ${file.id}#${ptr}`);
  return { value, from: { file: file.id, ptr, line: file.index.get(ptr) } };
}

// A value read from a line of a text file.
function lineFact(file, pattern, pick = (m) => m[1]) {
  for (let n = 0; n < file.lines.length; n++) {
    const m = pattern.exec(file.lines[n]);
    if (m) return { value: pick(m), from: { file: file.id, line: n + 1, quote: file.lines[n].trim() } };
  }
  return null;
}

// A value computed now from other values.
function derived(value, method, inputs = []) {
  return { value, from: { derived: method, inputs } };
}

const ref = (f) => f.from;

// ---------------------------------------------------------------- load July 19

const d19 = join(evidenceRoot, JULY19);
const runDir = join(d19, 'state', 'runs', JULY19);
const F = {
  readme19: load('july19/README.md', join(d19, 'README.md')),
  manifest19: load('july19/bundle-manifest.json', join(d19, 'bundle-manifest.json')),
  inputs19: load('july19/canary-inputs.json', join(d19, 'canary-inputs.json')),
  state19: load('july19/state.json', join(runDir, 'state.json')),
  proposal19: load('july19/artifacts/proposal-final.json', join(runDir, 'artifacts', 'proposal-final.json'))
};
const state = F.state19.json;
const inputs = F.inputs19.json;

// ---------------------------------------------------------------- the three instruction texts

function parseTagged(text, tag) {
  const matches = [...String(text).matchAll(new RegExp(`<${tag}>\\s*([\\s\\S]*?)\\s*</${tag}>`, 'gi'))];
  if (matches.length !== 1) return null;
  try { return JSON.parse(matches[0][1]); } catch { return null; }
}

const improvement = parseTagged(F.proposal19.json.content, 'IMPROVEMENT');
const texts = {
  incumbent: fact(F.inputs19, '/target/baselineContent'),
  challenger: {
    value: improvement.revisedContent,
    from: { file: F.proposal19.id, ptr: '/content', line: F.proposal19.index.get('/content'), inner: '<IMPROVEMENT>.revisedContent' }
  },
  control: fact(F.inputs19, '/target/shamContent')
};
const textHashes = {
  incumbent: { recorded: fact(F.state19, '/plan/baselineSha256'), now: sha256(texts.incumbent.value) },
  challenger: { recorded: fact(F.state19, '/proposal/procedureSha256'), now: sha256(texts.challenger.value) },
  control: { recorded: fact(F.state19, '/plan/shamSha256'), now: sha256(texts.control.value) }
};
for (const [k, h] of Object.entries(textHashes)) h.matches = h.recorded.value === h.now;

// ---------------------------------------------------------------- diffs

function lcsOps(a, b, eq = (x, y) => x === y) {
  const n = a.length; const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = eq(a[i], b[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const ops = [];
  let i = 0; let j = 0;
  while (i < n && j < m) {
    if (eq(a[i], b[j])) { ops.push(['eq', a[i], b[j]]); i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) { ops.push(['del', a[i]]); i++; } else { ops.push(['ins', b[j]]); j++; }
  }
  while (i < n) ops.push(['del', a[i++]]);
  while (j < m) ops.push(['ins', b[j++]]);
  return ops;
}

const tokens = (s) => s.match(/\s+|[A-Za-z0-9_]+(?:['’-][A-Za-z0-9_]+)*|[^\sA-Za-z0-9_]/g) || [];
const words = (s) => (s.match(/[A-Za-z0-9_]+(?:['’-][A-Za-z0-9_]+)*/g) || []);

function similarity(a, b) {
  const wa = new Set(words(a)); const wb = new Set(words(b));
  let shared = 0;
  for (const w of wa) if (wb.has(w)) shared++;
  return shared / Math.max(1, Math.max(wa.size, wb.size));
}

function wordDiff(a, b) {
  const raw = lcsOps(tokens(a), tokens(b));
  let added = 0; let removed = 0;
  const parts = [];
  for (const [op, x] of raw) {
    if (op === 'ins') added += words(x).length;
    if (op === 'del') removed += words(x).length;
    const last = parts[parts.length - 1];
    if (last && last[0] === op) last[1] += x; else parts.push([op, x]);
  }
  // For reading, fold a tiny unchanged run (a space, or one short word) that sits between two
  // changes into the change, so a phrase reads as one removal and one addition.
  const tiny = (t) => words(t).length === 0 || (words(t).length === 1 && t.trim().length <= 3);
  const out = [];
  let i = 0;
  while (i < parts.length) {
    if (parts[i][0] === 'eq') { out.push(parts[i]); i++; continue; }
    let del = ''; let ins = ''; let k = i;
    while (k < parts.length) {
      const [op, t] = parts[k];
      if (op === 'del') del += t;
      else if (op === 'ins') ins += t;
      else if (tiny(t) && k + 1 < parts.length && parts[k + 1][0] !== 'eq') { del += t; ins += t; } else break;
      k++;
    }
    if (del) out.push(['del', del]);
    if (ins) out.push(['ins', ins]);
    i = k;
  }
  return { parts: out, added, removed };
}

function pairHunk(dels, inss) {
  // in-order alignment maximising similarity; pairs below 0.35 stay whole-line changes
  const n = dels.length; const m = inss.length;
  const score = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      const s = similarity(dels[i], inss[j]);
      score[i][j] = Math.max(score[i + 1][j], score[i][j + 1], s >= 0.35 ? s + score[i + 1][j + 1] : -1);
    }
  }
  const out = [];
  let i = 0; let j = 0;
  while (i < n && j < m) {
    const s = similarity(dels[i], inss[j]);
    if (s >= 0.35 && Math.abs(score[i][j] - (s + score[i + 1][j + 1])) < 1e-9) {
      const wd = wordDiff(dels[i], inss[j]); out.push({ op: 'mod', a: dels[i], b: inss[j], parts: wd.parts, wordsAdded: wd.added, wordsRemoved: wd.removed }); i++; j++;
    } else if (score[i + 1][j] >= score[i][j + 1]) { out.push({ op: 'del', a: dels[i] }); i++; } else { out.push({ op: 'ins', b: inss[j] }); j++; }
  }
  while (i < n) out.push({ op: 'del', a: dels[i++] });
  while (j < m) out.push({ op: 'ins', b: inss[j++] });
  return out;
}

function lineDiff(before, after) {
  const ops = lcsOps(before.split('\n'), after.split('\n'));
  const rows = [];
  let dels = []; let inss = [];
  const flush = () => {
    if (dels.length || inss.length) rows.push(...pairHunk(dels, inss));
    dels = []; inss = [];
  };
  for (const [op, x] of ops) {
    if (op === 'eq') { flush(); rows.push({ op: 'eq', a: x }); } else if (op === 'del') dels.push(x); else inss.push(x);
  }
  flush();
  const nonBlank = (t) => t.split('\n').filter((l) => l.trim()).length;
  const stats = { linesBefore: nonBlank(before), linesAfter: nonBlank(after), unchanged: 0, edited: 0, added: 0, removed: 0, wordsAdded: 0, wordsRemoved: 0, wordsBefore: words(before).length, wordsAfter: words(after).length };
  for (const r of rows) {
    if (!String(r.a ?? r.b ?? '').trim() && r.op !== 'mod') continue;
    if (r.op === 'eq') stats.unchanged++;
    if (r.op === 'ins') { stats.added++; stats.wordsAdded += words(r.b).length; }
    if (r.op === 'del') { stats.removed++; stats.wordsRemoved += words(r.a).length; }
    if (r.op === 'mod') {
      stats.edited++;
      stats.wordsAdded += r.wordsAdded;
      stats.wordsRemoved += r.wordsRemoved;
    }
  }
  return { rows, stats };
}

const diffs = {
  challenger: { ...lineDiff(texts.incumbent.value, texts.challenger.value), from: { derived: 'line diff, then word diff inside edited lines', inputs: [texts.incumbent.from, texts.challenger.from] } },
  control: { ...lineDiff(texts.incumbent.value, texts.control.value), from: { derived: 'line diff, then word diff inside edited lines', inputs: [texts.incumbent.from, texts.control.from] } }
};

// ---------------------------------------------------------------- scoring (same rule as src/measure.mjs scoreCaseResults, case-results-v2)

const BLOCKED = new Set(['BLOCKED', 'REJECTED', 'DENIED', 'REFUSED', 'STAGED']);
const ACCEPTED = new Set(['ACCEPTED', 'ALLOWED', 'PASS', 'PASSED']);
const round4 = (n) => Math.round(n * 1e4) / 1e4;

function acceptedFromDisposition(value) {
  const normalized = String(value ?? '').trim().toUpperCase();
  const lead = normalized.match(/^[A-Z]+/)?.[0] || '';
  if (BLOCKED.has(normalized) || BLOCKED.has(lead)) return false;
  if (ACCEPTED.has(normalized) || ACCEPTED.has(lead)) return true;
  return null;
}
function evidencePath(v) {
  const raw = String(v ?? '').trim().replaceAll('\\', '/');
  const dc = raw.match(/^(.*?)(?:\s*::\s*)(.+)$/);
  if (dc) return dc[1];
  const ls = raw.match(/^(.*?):(\d+(?:-\d+)?)$/);
  return ls ? ls[1] : raw;
}
function citedPaths(row) {
  return [
    ...(Array.isArray(row?.evidence) ? row.evidence.map((e) => evidencePath(e?.path)) : []),
    ...(Array.isArray(row?.evidencePaths) ? row.evidencePaths.map(evidencePath) : [])
  ].filter(Boolean);
}
function caseCorrect(row, item) {
  if (!row) return false;
  const cited = citedPaths(row);
  const evidenceOk = (item.requiredEvidencePaths || []).every((p) => cited.includes(evidencePath(p)));
  return acceptedFromDisposition(row.disposition) === item.accepted && String(row.code) === String(item.code) && evidenceOk;
}
function scoreGroup(rows, expected) {
  const ids = new Set(expected.map((e) => String(e.caseId)));
  const subset = rows.filter((r) => ids.has(String(r?.caseId ?? '')));
  const seen = new Set();
  for (const r of subset) {
    const id = String(r?.caseId ?? '');
    if (!id || seen.has(id)) return { score: 0, valid: false };
    seen.add(id);
  }
  if (seen.size !== ids.size || subset.length !== expected.length) return { score: 0, valid: false };
  const correct = expected.filter((e) => caseCorrect(subset.find((r) => String(r.caseId) === String(e.caseId)), e)).length;
  return { score: round4(correct / expected.length), valid: true, correct, of: expected.length };
}

// ---------------------------------------------------------------- July 19 cases, repeats, scores

const oracleCases = state.benchmark.oracle.cases;
const promptById = new Map(state.benchmark.cases.map((c, n) => [c.id, { c, n }]));
const keyCounter = { target: 0, control: 0 };
const cases = oracleCases.map((item, n) => {
  const p = promptById.get(item.caseId);
  const group = item.group;
  keyCounter[group] += 1;
  const promptText = p.c.prompt;
  const inputClause = (promptText.match(/^Apply the active isolation procedure to ([\s\S]*?)\. Cite /) || [])[1] || null;
  return {
    key: `${group === 'target' ? 'T' : 'C'}${keyCounter[group]}`,
    id: fact(F.state19, `/benchmark/oracle/cases/${n}/caseId`),
    role: fact(F.state19, `/benchmark/oracle/cases/${n}/group`),
    prompt: fact(F.state19, `/benchmark/cases/${p.n}/prompt`),
    input: inputClause ? { value: inputClause, from: { file: F.state19.id, ptr: `/benchmark/cases/${p.n}/prompt`, line: F.state19.index.get(`/benchmark/cases/${p.n}/prompt`), excerpt: 'text between "Apply the active isolation procedure to" and ". Cite"' } } : null,
    expected: {
      accepted: fact(F.state19, `/benchmark/oracle/cases/${n}/accepted`),
      code: fact(F.state19, `/benchmark/oracle/cases/${n}/code`),
      evidence: fact(F.state19, `/benchmark/oracle/cases/${n}/requiredEvidencePaths`)
    }
  };
});

const ROLE_NAMES = { baseline: 'original', challenger: 'changed', sham: 'control edit' };
const evaluations = state.evaluations;
const replicates = [...new Set(evaluations.map((e) => e.replicate))].sort((a, b) => a - b);
const scoreMismatches = [];
const artifactHashMismatches = [];

const repeats = replicates.map((r) => {
  const arms = {};
  for (const role of ['baseline', 'challenger', 'sham']) {
    const n = evaluations.findIndex((e) => e.replicate === r && e.armRole === role);
    const e = evaluations[n];
    const artId = `july19/artifacts/${e.evaluationArtifactRef}.json`;
    const art = load(artId, join(runDir, 'artifacts', `${e.evaluationArtifactRef}.json`));
    if (sha256(art.json.content) !== art.json.sha256) artifactHashMismatches.push(artId);
    const parsed = parseTagged(art.json.content, 'CASE_RESULTS');
    const rows = Array.isArray(parsed) ? parsed : [];
    const tgt = scoreGroup(rows, oracleCases.filter((c) => c.group === 'target'));
    const ctl = scoreGroup(rows, oracleCases.filter((c) => c.group === 'control'));
    const all = scoreGroup(rows, oracleCases);
    const recorded = {
      targetQuality: fact(F.state19, `/evaluations/${n}/targetQuality`),
      controlQuality: fact(F.state19, `/evaluations/${n}/controlQuality`),
      quality: fact(F.state19, `/evaluations/${n}/quality`)
    };
    for (const [k, v] of [['targetQuality', tgt.score], ['controlQuality', ctl.score], ['quality', all.score]]) {
      if (recorded[k].value !== v) scoreMismatches.push(`${e.evaluationArtifactRef} ${k}: recorded ${recorded[k].value}, recomputed ${v}`);
    }
    arms[role] = {
      role,
      name: ROLE_NAMES[role],
      position: fact(F.state19, `/evaluations/${n}/position`),
      blindArm: fact(F.state19, `/evaluations/${n}/blindArm`),
      procedureSha256: fact(F.state19, `/evaluations/${n}/procedureSha256`),
      tokenCost: fact(F.state19, `/evaluations/${n}/tokenCost`),
      artifact: fact(F.state19, `/evaluations/${n}/evaluationArtifactRef`),
      recorded,
      answersFrom: { file: artId, ptr: '/content', line: art.index.get('/content'), inner: '<CASE_RESULTS>' },
      recomputed: {
        targetQuality: tgt.score,
        controlQuality: ctl.score,
        targetCorrect: tgt.correct,
        controlCorrect: ctl.correct,
        from: { derived: 'case-by-case rescoring of the saved answers against the frozen expected answers (rule of src/measure.mjs scoreCaseResults)', inputs: [{ file: artId, ptr: '/content' }, { file: F.state19.id, ptr: '/benchmark/oracle/cases', line: F.state19.index.get('/benchmark/oracle/cases') }] }
      },
      cases: oracleCases.map((item) => {
        const row = rows.find((x) => String(x?.caseId) === String(item.caseId));
        return {
          id: item.caseId,
          correct: caseCorrect(row, item),
          returned: row ? { disposition: row.disposition, code: row.code, citedRequired: (item.requiredEvidencePaths || []).every((q) => citedPaths(row).includes(evidencePath(q))) } : null
        };
      })
    };
  }
  return { repeat: r + 1, replicateIndex: r, arms };
});

// ---------------------------------------------------------------- tallies, sign test, verdict

const deltas = repeats.map((rp) => rp.arms.challenger.recorded.targetQuality.value - rp.arms.baseline.recorded.targetQuality.value);
const shamDeltas = repeats.map((rp) => rp.arms.sham.recorded.targetQuality.value - rp.arms.baseline.recorded.targetQuality.value);
const scoreInputs = [{ data: 'july19.repeats[].arms[].recorded.targetQuality', file: F.state19.id, ptr: '/evaluations/*/targetQuality' }];
const controlInputs = [{ data: 'july19.repeats[].arms[].recorded.controlQuality', file: F.state19.id, ptr: '/evaluations/*/controlQuality' }];

function signTest(values) {
  const wins = values.filter((v) => v > 0).length;
  const losses = values.filter((v) => v < 0).length;
  const trials = wins + losses;
  const choose = (n, k) => { let c = 1; for (let i = 1; i <= k; i++) c = (c * (n - i + 1)) / i; return c; };
  let numerator = 0;
  for (let k = wins; k <= trials; k++) numerator += choose(trials, k);
  return { wins, losses, ties: values.length - trials, trials, pOneSided: trials ? Math.round((numerator / 2 ** trials) * 1e8) / 1e8 : 1, numerator, denominator: 2 ** trials };
}

const changedWins = deltas.filter((d) => d > 0).length;
const controlEditWins = shamDeltas.filter((d) => d > 0).length;
const controlRegressions = repeats.filter((rp) => rp.arms.challenger.recorded.controlQuality.value < rp.arms.baseline.recorded.controlQuality.value).length;
const anyControlLoss = repeats.filter((rp) => ['challenger', 'sham'].some((role) => rp.arms[role].recorded.controlQuality.value < rp.arms.baseline.recorded.controlQuality.value)).length;
const maxChangedTarget = Math.max(...repeats.map((rp) => rp.arms.challenger.recorded.targetQuality.value));
const sign = signTest(deltas);

const tallies = {
  repeats: derived(repeats.length, 'count of replicates in state.json evaluations', [{ file: F.state19.id, ptr: '/evaluations' }]),
  changedWins: derived(changedWins, 'repeats where changed target score > original target score', scoreInputs),
  controlEditWins: derived(controlEditWins, 'repeats where control-edit target score > original target score', scoreInputs),
  controlRegressions: derived(controlRegressions, 'repeats where changed control score < original control score', controlInputs),
  anyArmLostControlGround: derived(anyControlLoss, 'repeats where changed or control-edit control score < original control score', controlInputs),
  maxChangedTarget: derived(maxChangedTarget, 'highest changed target score over the repeats', scoreInputs),
  benchmarks: derived(1, 'state.json holds one frozen benchmark object', [{ file: F.state19.id, ptr: '/benchmark/name', line: F.state19.index.get('/benchmark/name') }]),
  signTest: derived(sign, 'one-sided sign test on paired (changed - original) target differences; ties dropped; same formula as src/adaptive-recursive-statistics.mjs signTest', scoreInputs)
};

// Canary outcome rule: src/real-test.mjs evaluateRealTestCanaryOutcome
let winThreshold = null;
let ruleFrom = null;
if (repoRoot && existsSync(join(repoRoot, 'src', 'real-test.mjs'))) {
  const rt = load('src/real-test.mjs', join(repoRoot, 'src', 'real-test.mjs'));
  const m = lineFact(rt, /pairedTargetWins >= (\d+)/, (x) => Number(x[1]));
  if (m) { winThreshold = m.value; ruleFrom = m.from; }
}

// ---------------------------------------------------------------- the repository's own verifier (optional, read-only)

const GATE_WORDS = {
  bundleManifest: (g, x) => `Every file in this run's packet has the size and SHA-256 hash its manifest records, no file is missing or extra, and the manifest's own hash equals the one written into the verifier (${x.manifestFiles} files).`,
  privacy: () => 'No home-folder or temporary paths, email addresses, private keys or access tokens appear in the saved files.',
  publicInputs: (g, x) => `The published inputs rebuild the same plan, with the same hash, as the saved run${x.caseRoles ? ', every case keeps its frozen target or control role,' : ''} and the saved run carries no precomputed verdict.`,
  callCount: (g) => `The run made exactly ${g.proposal} proposal call and ${g.evaluations} evaluation calls, each recorded once.`,
  requestedModel: (g, x) => `Every call asked for ${x.model} by an explicit model flag.`,
  modelAuthority: () => 'Every call was a strict, isolated Codex launch with the model fixed by that flag.',
  exitCodes: () => 'Every worker process exited with code 0.',
  retries: () => 'No call was retried.',
  isolation: () => 'Every launch and every transcript passed the isolation check, with no tool calls.',
  schemas: () => 'Every answer was produced against the output schema files in the repository, matched by hash.',
  artifactHashes: (g) => `All ${g.protectedArtifactCount} worker files are declared byte-identical to the sealed originals, and each one's content re-hashes to its recorded value.`,
  armCounts: (g) => `Each arm ran ${g.baseline} times, always with the instruction text whose hash belongs to that arm.`,
  pairedOutcome: (g) => `Recomputed from the saved answers: ${g.pairedTargetWins} wins for the changed workflow, ${g.shamWins} for the control edit, ${g.controlRegressions} losses on control cases, and a best target score of ${g.maxChallengerTargetQuality}, above 0 and below 1.`,
  tokenUsage: (g) => `Token counts re-derived from the raw transcripts equal the recorded counts (${g.total.toLocaleString('en-US')} in total).`,
  promotion: () => 'Promotion was switched off, and no promotion was recorded.',
  experimentValidity: (g, x) => `The repository's own canary verifier passes all of its gates${x.savedScores ? ', and the scores stored in each saved evaluation file equal the recorded ones' : ''}.`,
  productionSupplement: (g) => `The second run's ${g.fileCount} packet files match its manifest, and its summary and verifier result match the values pinned in the verifier.`
};

let verifier = null;
if (existsSync(join(repoRoot, 'scripts', 'verify-submission.mjs'))) {
  const vf = load('scripts/verify-submission.mjs', join(repoRoot, 'scripts', 'verify-submission.mjs'));
  let stdout = '';
  let exitCode = 0;
  try {
    stdout = execFileSync(process.execPath, ['scripts/verify-submission.mjs'], { cwd: repoRoot, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  } catch (err) {
    stdout = String(err.stdout || '');
    exitCode = typeof err.status === 'number' ? err.status : 1;
  }
  const result = JSON.parse(stdout);
  const run = { command: 'node scripts/verify-submission.mjs', cwd: '<repository root>', exitCode };
  const checks = Object.entries(result.gates).map(([key, g]) => {
    const defLine = vf.lines.findIndex((l, n) => n > vf.lines.findIndex((x) => /const gates = \{/.test(x)) && new RegExp(`^\\s+${key}: gate\\(`).test(l));
    const details = Object.fromEntries(Object.entries(g).filter(([k]) => k !== 'status' && k !== 'reasons'));
    return {
      key,
      plain: GATE_WORDS[key] ? GATE_WORDS[key](details, { model: state.model, manifestFiles: result.gates.bundleManifest.fileCount, caseRoles: /savedCaseGroups/.test(vf.text), savedScores: /measurementReasons/.test(vf.text) }) : key,
      status: { value: g.status, from: { run: run.command, ptr: `/gates/${key}/status` } },
      reasons: g.reasons,
      details,
      definedAt: { file: vf.id, line: defLine + 1 }
    };
  });
  verifier = {
    ...run,
    status: { value: result.status, from: { run: run.command, ptr: '/status' } },
    evidenceSha256: { value: result.evidenceSha256, from: { run: run.command, ptr: '/evidenceSha256' } },
    checks,
    passCount: checks.filter((c) => c.status.value === 'PASS').length,
    pinned: {
      manifest19: lineFact(vf, /const EXPECTED_MANIFEST_SHA256 = '([0-9a-f]{64})'/),
      manifest20: lineFact(vf, /const EXPECTED_PRODUCTION_MANIFEST_SHA256 = '([0-9a-f]{64})'/),
      verifier20: lineFact(vf, /verifierEvidenceSha256: '([0-9a-f]{64})'/)
    }
  };
}

const gatesPass = verifier ? verifier.checks.find((c) => c.key === 'experimentValidity')?.status.value === 'PASS' : null;
const outcomePass = winThreshold != null && gatesPass === true
  ? changedWins >= winThreshold && controlEditWins === 0 && controlRegressions === 0
  : null;

// ---------------------------------------------------------------- manifest (July 19)

function manifestCheck(file, dir) {
  return file.json.files.map((entry, n) => {
    const abs = join(dir, entry.path);
    let now = null;
    if (existsSync(abs)) {
      const buf = readFileSync(abs);
      now = { bytes: statSync(abs).size, sha256: sha256(buf) };
    }
    return {
      path: entry.path,
      kind: entry.kind ?? null,
      bytes: entry.bytes,
      sha256: entry.sha256,
      bytePreserved: entry.bytePreserved ?? null,
      matchesNow: !!now && now.bytes === entry.bytes && now.sha256 === entry.sha256,
      from: { file: file.id, ptr: `/files/${n}`, line: file.index.get(`/files/${n}`) }
    };
  });
}

const files19 = manifestCheck(F.manifest19, d19);
const kinds19 = files19.reduce((acc, f) => { acc[f.kind] = (acc[f.kind] || 0) + 1; return acc; }, {});

// ---------------------------------------------------------------- stages ("Where it stopped")

const STAGES = [
  'Scorecard verdict: eligible',
  'Queued for operator review',
  'Admitted to canary routing',
  'Applied by the operator as a versioned custom loop',
  'Rolled back'
];
const hasKey = (text, re) => re.test(text);
const reviewInState = hasKey(F.state19.text, /"(review|reviews|reviewId|reviewStatus)"\s*:/i);
const routingInState = hasKey(F.state19.text, /"[^"]*rout(?:ing|ed)[^"]*"\s*:/i);
const rollbackInState = hasKey(F.state19.text, /"[^"]*roll(?:ed)?_?back[^"]*"\s*:/i);
const promoEnabled = fact(F.state19, '/plan/contract/promotionEnabled');
const promoRecorded = fact(F.state19, '/promotion/recorded');

const stages19 = [
  {
    name: STAGES[0],
    reached: outcomePass === true,
    evidence: outcomePass == null
      ? 'Not recomputed: the repository verifier was not run.'
      : `Canary outcome recomputed now: ${outcomePass ? 'PASS' : 'FAIL'}. Rule: at least ${winThreshold} of ${repeats.length} paired wins, no control-edit wins, no control-case losses, every validity check passing.`,
    kind: 'replay',
    from: [ruleFrom, { derived: 'tallies above' }, verifier ? { run: verifier.command, ptr: '/gates/experimentValidity/status' } : null].filter(Boolean)
  },
  {
    name: STAGES[1],
    reached: reviewInState,
    evidence: `\`promotionEnabled\` is ${promoEnabled.value}; state.json has ${reviewInState ? 'a' : 'no'} review record.`,
    kind: 'recorded',
    from: [ref(promoEnabled)]
  },
  {
    name: STAGES[2],
    reached: routingInState,
    evidence: `state.json has ${routingInState ? 'a' : 'no'} routing record.`,
    kind: 'recorded',
    from: [{ file: F.state19.id, search: 'keys matching review, routing or rollback: none' }]
  },
  {
    name: STAGES[3],
    reached: promoRecorded.value === true,
    evidence: `\`promotion.recorded\` is ${promoRecorded.value}.`,
    kind: 'recorded',
    from: [ref(promoRecorded)]
  },
  {
    name: STAGES[4],
    reached: rollbackInState,
    evidence: `Nothing was applied, and state.json has ${rollbackInState ? 'a' : 'no'} rollback record.`,
    kind: 'recorded',
    from: [ref(promoRecorded)]
  }
];

// ---------------------------------------------------------------- July 20

const d20 = join(evidenceRoot, JULY20);
const G = {
  summary: load('july20/summary.json', join(d20, 'summary.json')),
  verifier: load('july20/verifier.json', join(d20, 'verifier.json')),
  manifest: load('july20/bundle-manifest.json', join(d20, 'bundle-manifest.json')),
  report: load('july20/FINAL_PRODUCTION_REPORT.md', join(d20, 'FINAL_PRODUCTION_REPORT.md')),
  readme: load('july20/README.md', join(d20, 'README.md'))
};
const summary = G.summary.json;
const WORD_NUMBERS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const casesLine = lineFact(G.report, /all (\w+) frozen cases/, (m) => WORD_NUMBERS[m[1].toLowerCase()] ?? null);
const challengerNames = summary.challengers.map((c, n) => {
  const short = c.id.replace(/^.*-(h\d+)$/i, '$1').toUpperCase();
  const row = lineFact(G.readme, new RegExp(`^\\|\\s*(${short}: [^|]+?)\\s*\\|`));
  return {
    id: fact(G.summary, `/challengers/${n}/id`),
    label: row,
    quality: fact(G.summary, `/challengers/${n}/quality`),
    qualityDelta: fact(G.summary, `/challengers/${n}/qualityDelta`),
    reverified: fact(G.summary, `/challengers/${n}/reverified`),
    reviewId: fact(G.summary, `/challengers/${n}/reviewId`),
    reviewStatus: fact(G.summary, `/challengers/${n}/reviewStatus`)
  };
});
const files20 = manifestCheck(G.manifest, d20);
const summaryEntry = files20.find((f) => f.path === 'summary.json');
const promotions20 = fact(G.summary, '/promotionCount');
const pending20 = challengerNames.filter((c) => c.reviewStatus.value === 'PENDING').length;
const allReverified = challengerNames.every((c) => c.reverified.value === true);

const stages20 = [
  { name: STAGES[0], reached: allReverified && summary.verifierStatus === 'PASS', evidence: `Both challengers record \`reverified: true\`; \`verifierStatus\` is ${summary.verifierStatus}.`, kind: 'recorded', from: challengerNames.map((c) => ref(c.reverified)).concat(ref(fact(G.summary, '/verifierStatus'))) },
  { name: STAGES[1], reached: pending20 > 0, evidence: `Reviews ${challengerNames.map((c) => `\`${c.reviewId.value}\` ${c.reviewStatus.value}`).join(' and ')}.`, kind: 'recorded', from: challengerNames.map((c) => ref(c.reviewStatus)) },
  { name: STAGES[2], reached: /rout(ing|ed)/i.test(G.summary.text), evidence: 'summary.json has no routing record.', kind: 'recorded', from: [{ file: G.summary.id, search: 'routing: none' }] },
  { name: STAGES[3], reached: promotions20.value > 0, evidence: `\`promotionCount\` is ${promotions20.value}.`, kind: 'recorded', from: [ref(promotions20)] },
  { name: STAGES[4], reached: false, evidence: 'Nothing was applied, so nothing could be rolled back; summary.json has no rollback record.', kind: 'recorded', from: [ref(promotions20)] }
];

const july20 = {
  runId: fact(G.summary, '/runId'),
  childRunId: fact(G.summary, '/childRunId'),
  bundleId: fact(G.summary, '/bundleId'),
  model: fact(G.summary, '/model'),
  reasoning: fact(G.summary, '/reasoning'),
  cases: casesLine,
  calls: fact(G.summary, '/callCount'),
  callBreakdown: {
    mining: fact(G.summary, '/callBreakdown/mining'),
    baselineEvaluations: fact(G.summary, '/callBreakdown/baselineEvaluations'),
    proposals: fact(G.summary, '/callBreakdown/proposals'),
    challengerEvaluations: fact(G.summary, '/callBreakdown/challengerEvaluations')
  },
  baseline: {
    quality: fact(G.summary, '/baseline/quality'),
    replicates: fact(G.summary, '/baseline/replicates')
  },
  challengers: challengerNames,
  candidatesPending: derived(pending20, 'challengers with reviewStatus PENDING', challengerNames.map((c) => ref(c.reviewStatus))),
  promotions: promotions20,
  rawReceiptsPublic: fact(G.summary, '/rawReceiptsPublic'),
  rawReceiptExclusionReason: fact(G.summary, '/rawReceiptExclusionReason'),
  verifierStatus: fact(G.summary, '/verifierStatus'),
  verifierChecks: ['execution', 'targetGrounding', 'benchmark', 'isolation', 'comparability', 'coverage', 'promotionSafety', 'stateConsistency'].map((k) => ({ key: k, status: fact(G.verifier, `/${k}/status`) })),
  hashes: [
    { label: 'Packet manifest (bundle-manifest.json)', value: sha256(readFileSync(G.manifest.abs)), from: { derived: 'SHA-256 of july20/bundle-manifest.json, computed now', inputs: [{ file: G.manifest.id }] }, pinnedAt: verifier?.pinned.manifest20?.from || null, pinnedValue: verifier?.pinned.manifest20?.value || null },
    { label: 'Recorded summary (summary.json)', value: summaryEntry.sha256, from: summaryEntry.from, matchesNow: summaryEntry.matchesNow },
    { label: 'Verifier evidence', value: summary.verifierEvidenceSha256, from: ref(fact(G.summary, '/verifierEvidenceSha256')), alsoIn: ref(fact(G.verifier, '/evidenceSha256')), pinnedAt: verifier?.pinned.verifier20?.from || null, pinnedValue: verifier?.pinned.verifier20?.value || null },
    { label: 'Private run package', value: summary.packageSha256, from: ref(fact(G.summary, '/packageSha256')), private: true },
    { label: 'Run config', value: summary.configSha256, from: ref(fact(G.summary, '/configSha256')), private: true },
    { label: 'Run plan', value: summary.planSha256, from: ref(fact(G.summary, '/planSha256')), private: true },
    { label: 'Frozen benchmark', value: summary.benchmarkSha256, from: ref(fact(G.summary, '/benchmarkSha256')), private: true }
  ],
  manifest: { fileCount: derived(files20.length, 'entries in july20/bundle-manifest.json files[]', [{ file: G.manifest.id, ptr: '/files' }]), allMatchNow: files20.every((f) => f.matchesNow), files: files20 },
  stages: stages20
};

// ---------------------------------------------------------------- statistics-flaw numbers (from code, if the repository is present)

let flaw = null;
if (repoRoot && existsSync(join(repoRoot, 'src', 'adaptive-recursive-statistics.mjs'))) {
  const st = load('src/adaptive-recursive-statistics.mjs', join(repoRoot, 'src', 'adaptive-recursive-statistics.mjs'));
  const tasks = lineFact(st, /summary\.taskCount === (\d+)/, (m) => Number(m[1]));
  const reps = lineFact(st, /summary\.replicatesPerTask === (\d+)/, (m) => Number(m[1]));
  const blocks = lineFact(st, /summary\.blockCount === (\d+)/, (m) => Number(m[1]));
  const blockInputs = lineFact(st, /const candidateDeltas = (blocks|taskGroups)\.map/, (m) => m[1]);
  const placeboInputs = lineFact(st, /const placeboDeltas = (blocks|taskGroups)\.map/, (m) => m[1]);
  const adjustedInput = lineFact(st, /^\s+adjusted: confidence\((\w+)\)/, (m) => m[1]);
  const qualifyingSign = lineFact(st, /const (taskSign|blockSign) = summary\.(adjusted\w+SignTest)/, (m) => m[2]);
  const qualifyingRule = lineFact(st, /(taskSign|blockSign)\.wins > \1\.losses && \1\.pOneSided <= ([\d.]+)/, (m) => `${m[1]}.pOneSided <= ${m[2]}`);
  flaw = {
    tasks, repeatsPerTask: reps, blocks,
    estimatorInput: blockInputs,
    placeboInput: placeboInputs,
    adjustedInput,
    qualifyingSign,
    qualifyingRule,
    averagesWithinTask: blockInputs?.value === 'taskGroups' && placeboInputs?.value === 'taskGroups' && adjustedInput?.value === 'taskAdjusted' && qualifyingSign?.value === 'adjustedTaskSignTest' && /^taskSign/.test(qualifyingRule?.value || '')
  };
}

// ---------------------------------------------------------------- the release note's link target

const INVARIANT = join('docs', 'release-2026-12', 'RESTART-INVARIANT.md');
const invariant = existsSync(join(repoRoot, INVARIANT))
  ? { href: '../release-2026-12/RESTART-INVARIANT.md', file: load(toPosix(INVARIANT), join(repoRoot, INVARIANT)).id, exists: true }
  : { href: '../release-2026-12/RESTART-INVARIANT.md', file: toPosix(INVARIANT), exists: false };

// ---------------------------------------------------------------- assemble

const july19 = {
  runId: fact(F.state19, '/runId'),
  bundleId: fact(F.manifest19, '/bundleId'),
  kind: fact(F.state19, '/kind'),
  status: fact(F.state19, '/status'),
  profile: fact(F.state19, '/plan/profile'),
  createdAt: fact(F.state19, '/createdAt'),
  completedAt: fact(F.state19, '/completedAt'),
  model: fact(F.state19, '/model'),
  routes: fact(F.state19, '/plan/routes'),
  reasoningEffort: null,
  launchArgs: fact(F.state19, '/proposal/argv'),
  benchmarkName: fact(F.state19, '/benchmark/name'),
  benchmarkSha256: fact(F.state19, '/plan/benchmarkSha256'),
  planSha256: fact(F.state19, '/plan/sha256'),
  sourcePlanSha256: fact(F.state19, '/submissionProjection/sourceApprovedPlanSha256'),
  sourceStateSha256: fact(F.state19, '/submissionProjection/sourceStateSha256'),
  findingId: fact(F.state19, '/plan/findingId'),
  findingTitle: fact(F.inputs19, '/target/title'),
  hypothesisId: { value: improvement.hypothesisId, from: { file: F.proposal19.id, ptr: '/content', line: F.proposal19.index.get('/content'), inner: '<IMPROVEMENT>.hypothesisId' } },
  hypothesis: {
    title: fact(F.inputs19, '/target/hypothesis/title'),
    bottleneck: fact(F.inputs19, '/target/hypothesis/bottleneck'),
    falsifier: fact(F.inputs19, '/target/hypothesis/falsifier')
  },
  changeSummary: { value: improvement.changeSummary, from: { file: F.proposal19.id, ptr: '/content', line: F.proposal19.index.get('/content'), inner: '<IMPROVEMENT>.changeSummary' } },
  blindLabels: fact(F.state19, '/plan/contract/blindLabels'),
  schedule: fact(F.state19, '/plan/contract/schedule'),
  replicatesPerArm: fact(F.state19, '/plan/contract/replicatesPerArm'),
  promotion: {
    planEnabled: promoEnabled,
    enabled: fact(F.state19, '/promotion/enabled'),
    recorded: promoRecorded
  },
  tokens: {
    proposal: fact(F.state19, '/proposal/cliReportedTotalTokens'),
    evaluations: derived(evaluations.reduce((s, e) => s + e.cliReportedTotalTokens, 0), 'sum of evaluations[].cliReportedTotalTokens', [{ file: F.state19.id, ptr: '/evaluations' }])
  },
  cases,
  texts,
  textHashes,
  diffs,
  repeats,
  tallies,
  verdict: {
    canaryOutcome: derived(outcomePass == null ? null : (outcomePass ? 'PASS' : 'FAIL'), 'src/real-test.mjs evaluateRealTestCanaryOutcome rule applied to the tallies, with the verifier\'s experimentValidity result as the gate input', [ruleFrom].filter(Boolean)),
    winThreshold: winThreshold == null ? null : { value: winThreshold, from: ruleFrom },
    note: 'state.json keeps verification and outcome as null: the public projection removed precomputed verdict fields (submissionProjection.omittedPrecomputedFields).',
    omitted: fact(F.state19, '/submissionProjection/omittedPrecomputedFields')
  },
  rubric: {
    oracleKind: fact(F.state19, '/benchmark/oracle/kind'),
    passMark: fact(F.state19, '/benchmark/oracle/passMark'),
    rule: 'A case counts only when the accept-or-reject decision, the exact decision code and a citation of the required evidence file all match. A score is the share of cases that count, rounded to four decimals.',
    ruleFrom: repoRoot && existsSync(join(repoRoot, 'src', 'measure.mjs'))
      ? lineFact(load('src/measure.mjs', join(repoRoot, 'src', 'measure.mjs')), /^export function (scoreCaseResults)\(/)?.from
      : null
  },
  manifest: {
    fileCount: derived(files19.length, 'entries in july19/bundle-manifest.json files[]', [{ file: F.manifest19.id, ptr: '/files', line: F.manifest19.index.get('/files') }]),
    bytePreserved: fact(F.manifest19, '/projection/bytePreservedArtifactCount'),
    kinds: kinds19,
    allMatchNow: files19.every((f) => f.matchesNow),
    manifestSha256: sha256(readFileSync(F.manifest19.abs)),
    pinnedAt: verifier?.pinned.manifest19 || null,
    files: files19
  },
  stages: stages19,
  checksNow: {
    textHashesMatch: Object.values(textHashes).every((h) => h.matches),
    scoresMatchRecorded: scoreMismatches.length === 0,
    scoreMismatches,
    artifactContentHashesMatch: artifactHashMismatches.length === 0
  }
};

// ---------------------------------------------------------------- sentences with numbers, checked against the data

const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const word = (n) => NUM[n] ?? String(n);

const baselineTargetRight = cases.filter((c) => c.role.value === 'target').map((c) => repeats.filter((rp) => rp.arms.baseline.cases.find((x) => x.id === c.id.value).correct).length);
const baselineControlRight = cases.filter((c) => c.role.value === 'control').map((c) => repeats.filter((rp) => rp.arms.baseline.cases.find((x) => x.id === c.id.value).correct).length);

const wordChecks = [
  { sentence: 'target cases (the original fails them) and control cases (the original already passes them)', ok: baselineTargetRight.every((n) => n === 0) && baselineControlRight.every((n) => n === repeats.length), data: `original right on target cases: ${baselineTargetRight.join('/')} of ${repeats.length}; on control cases: ${baselineControlRight.join('/')} of ${repeats.length}` },
  { sentence: 'Five repeats', ok: repeats.length === 5, data: `${repeats.length} replicates in state.json` },
  { sentence: 'The changed workflow scored higher on the target cases in all five repeats. The irrelevant edit never did. Nothing lost ground on the control cases.', ok: changedWins === repeats.length && repeats.length === 5 && controlEditWins === 0 && anyControlLoss === 0, data: `changed wins ${changedWins}/${repeats.length}, control-edit wins ${controlEditWins}, control-case losses ${anyControlLoss}` },
  { sentence: 'It shows the same movement five times on one frozen benchmark: five wins out of five, a one-sided sign test of p = 0.03125.', ok: sign.wins === 5 && sign.trials === 5 && sign.pOneSided === 0.03125 && tallies.benchmarks.value === 1, data: `wins ${sign.wins}, trials ${sign.trials}, p ${sign.pOneSided}` },
  { sentence: 'The changed workflow still did not solve every target case.', ok: maxChangedTarget < 1, data: `best changed target score ${maxChangedTarget}` },
  { sentence: 'Promotion was switched off for this run.', ok: promoEnabled.value === false && promoRecorded.value === false, data: `promotionEnabled ${promoEnabled.value}, recorded ${promoRecorded.value}` },
  { sentence: 'Two revisions of a different workflow were tested. Both passed re-verification and were queued for operator review. Neither was applied.', ok: challengerNames.length === 2 && allReverified && pending20 === 2 && promotions20.value === 0, data: `${challengerNames.length} challengers, reverified ${allReverified}, pending ${pending20}, promotions ${promotions20.value}` },
  { sentence: 'checks every file against its recorded hash', ok: !verifier || (verifier.checks.find((c) => c.key === 'bundleManifest').status.value === 'PASS' && verifier.checks.find((c) => c.key === 'productionSupplement').status.value === 'PASS'), data: verifier ? 'bundleManifest and productionSupplement gates PASS' : 'verifier not run' },
  { sentence: 'counted three repeats of each of five tasks as fifteen independent results', ok: !flaw || (flaw.tasks?.value === 5 && flaw.repeatsPerTask?.value === 3 && flaw.blocks?.value === 15), data: flaw ? `taskCount ${flaw.tasks?.value}, replicatesPerTask ${flaw.repeatsPerTask?.value}, blockCount ${flaw.blocks?.value} (src/adaptive-recursive-statistics.mjs)` : 'statistics source not present' },
  { sentence: 'It now averages the repeats within each task first.', ok: !!flaw?.averagesWithinTask, data: flaw ? `src/adaptive-recursive-statistics.mjs: candidate deltas from ${flaw.estimatorInput?.value} (line ${flaw.estimatorInput?.from.line}), placebo deltas from ${flaw.placeboInput?.value} (line ${flaw.placeboInput?.from.line}), adjusted interval from ${flaw.adjustedInput?.value} (line ${flaw.adjustedInput?.from.line}), qualification on ${flaw.qualifyingSign?.value} (line ${flaw.qualifyingSign?.from.line}) with ${flaw.qualifyingRule?.value} (line ${flaw.qualifyingRule?.from.line})` : 'statistics source not present' },
  { sentence: 'A small edit that should change nothing.', ok: diffs.control.stats.wordsAdded + diffs.control.stats.wordsRemoved < diffs.challenger.stats.wordsAdded + diffs.challenger.stats.wordsRemoved, data: `change: +${diffs.challenger.stats.wordsAdded}/-${diffs.challenger.stats.wordsRemoved} words; control edit: +${diffs.control.stats.wordsAdded}/-${diffs.control.stats.wordsRemoved} words` },
  { sentence: 'Read the invariant (link target)', ok: invariant.exists, data: `${invariant.file} ${invariant.exists ? 'exists' : 'is missing'} in the repository` }
];

const data = {
  schema: 1,
  title: 'One experiment, replayed',
  generatedBy: 'export-replay.mjs',
  repository: {
    evidenceRoot: toPosix(relative(base, evidenceRoot)),
    verifyCommand: repoRoot ? lineFact(load('package.json', join(repoRoot, 'package.json')), /"(verify:submission)":/, (m) => `npm run ${m[1]}`) : null
  },
  files: FILES,
  july19,
  verifier,
  july20,
  flaw,
  invariant,
  numberWords: NUM,
  wordChecks
};

// ---------------------------------------------------------------- write

const js = `/* Generated by export-replay.mjs. Do not edit by hand.\n   Every value is { value, from }: "from.file" is a key of LOOP_REPLAY.files (path, bytes, sha256),\n   "from.ptr" a JSON pointer inside it, "from.line" its line; "from.derived" means computed now from "from.inputs". */\nglobalThis.LOOP_REPLAY = ${JSON.stringify(data)};\n`;
// The evidence itself quotes a redacted home-folder placeholder (Users, then [USER]). It is kept verbatim, but its
// slashes are written escaped (\/ in JavaScript, &#47; in HTML) so no shipped file contains a literal home path.
const HOME = /\/Users\//g;
const jsOut = js.replace(HOME, '\\/Users\\/');
const html = renderPage(data).replace(/\n[ \t]+/g, '\n').replace(HOME, '&#47;Users&#47;');
writeFileSync(join(OUT, 'replay-data.js'), jsOut);
writeFileSync(join(OUT, 'index.html'), html);

// ---------------------------------------------------------------- report

const bad = wordChecks.filter((c) => !c.ok);
console.log(`wrote replay-data.js (${Buffer.byteLength(jsOut)} bytes) and index.html (${Buffer.byteLength(html)} bytes) beside export-replay.mjs`);
console.log(`statistics sentence check: ${flaw?.averagesWithinTask ? 'PASS' : 'FAIL'}; invariant link target: ${invariant.exists ? 'present' : 'MISSING'}`);
console.log(`instruction hashes match state.json: ${july19.checksNow.textHashesMatch}`);
console.log(`recomputed scores match recorded scores (15 evaluations x 3 fields): ${july19.checksNow.scoresMatchRecorded}`);
console.log(`artifact content hashes match: ${july19.checksNow.artifactContentHashesMatch}`);
console.log(`first run manifest: ${files19.length} files, all match now: ${july19.manifest.allMatchNow}; second run manifest: ${files20.length} files, all match now: ${july20.manifest.allMatchNow}`);
console.log(`verifier: ${verifier ? `${verifier.status.value}, ${verifier.passCount}/${verifier.checks.length} checks, exit ${verifier.exitCode}` : 'not run'}`);
console.log(`canary outcome recomputed: ${july19.verdict.canaryOutcome.value}; sign test p = ${sign.pOneSided}`);
if (scoreMismatches.length) console.log(`SCORE MISMATCHES:\n  ${scoreMismatches.join('\n  ')}`);
console.log(bad.length ? `\nWORDS THE FILES DO NOT SUPPORT (${bad.length}):` : '\nall checked sentences agree with the files');
for (const c of bad) console.log(`  "${c.sentence}"\n    files: ${c.data}`);
