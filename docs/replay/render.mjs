// render.mjs: turns the LOOP_REPLAY object into the static index.html.
// The story text below is used as written. Sentences that state a number are checked
// against the data by export-replay.mjs (wordChecks); they are never rewritten from the data.

const WORDS = {
  title: 'One experiment, replayed',
  intro: 'Loop Factory tests a change to an AI workflow the way you would test a change to code: against a frozen original, with a control, and with a second check that recomputes the result from saved files. This page replays one such test from files in this repository. Nothing on it calls a model.',
  tags: {
    rec: ['Recorded live run', 'Model calls were made when it was recorded.'],
    replay: ['Deterministic replay', 'Recomputed now from saved files.'],
    sim: ['Simulation', 'Made up to show a state. None is used on this page.']
  },
  question: 'Does one added instruction make the workflow better at its job, or does any edit look like an improvement?',
  targetCases: 'The original fails them.',
  controlCases: 'The original already passes them.',
  controlLine: 'A small edit that should change nothing. If it scores better too, the test is measuring noise.',
  fixed: 'While preparing this release we found that an approval interrupted at the wrong moment could install the same change twice after a restart. The rule it broke, one approval installs one version, was written down and committed before the test that proved the bug. The test failed on the old code and passes now.',
  fixedLink: 'Read the invariant',
  repeatsLine: 'The changed workflow scored higher on the target cases in all five repeats. The irrelevant edit never did. Nothing lost ground on the control cases.',
  stoppedLine: 'Promotion was switched off for this run. A passing scorecard makes a change eligible. It does not apply it. Only a person does that.',
  shows: 'It shows the same movement five times on one frozen benchmark: five wins out of five, a one-sided sign test of p = 0.03125.',
  doesNot: 'It does not show that the change helps on other tasks. The changed workflow still did not solve every target case.',
  second: 'Two revisions of a different workflow were tested. Both passed re-verification and were queued for operator review. Neither was applied. The per-case outputs are not in this repository, so this page shows the recorded summary and the hashes that pin it, and cannot recompute those scores.',
  flaw: 'An earlier version of our research code counted three repeats of each of five tasks as fifteen independent results, which overstates confidence. No result published in this repository depends on it, and that code has since been removed. The try command first boils each job down to one number, however many times it was repeated, and compares only those.',
  run: 'One command, no keys, no model calls. It recomputes the July 19 scores from the saved files and checks every file against its recorded hash.'
};

const SECTIONS = [
  ['question', 'The question'],
  ['frozen', 'What was frozen'],
  ['change', 'The change'],
  ['control', 'The control'],
  ['repeats', 'Five repeats'],
  ['verifier', 'What the verifier checked'],
  ['stopped', 'Where it stopped'],
  ['shows', 'What this shows, and what it does not'],
  ['second', 'A second recorded run'],
  ['flaw', 'A flaw we found in our own statistics'],
  ['fixed', 'What this release fixed'],
  ['run', 'Run it yourself'],
  ['record', 'The full record']
];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ORD = ['1st', '2nd', '3rd', '4th', '5th'];
const ROLE_CLASS = { baseline: 'orig', challenger: 'chg', sham: 'edit' };
const ROLE_LABEL = { baseline: 'Original', challenger: 'Changed', sham: 'Control edit' };
const fmtInt = (n) => Number(n).toLocaleString('en-US');

// ---------------------------------------------------------------- citations

function shortFile(data, id) {
  if (!id) return '';
  if (id.startsWith('july19/')) return id.split('/').pop();
  if (id.startsWith('july20/')) return id.split('/').pop();
  return data.files[id]?.path || id;
}

function citeGroup(data, froms) {
  const byFile = new Map();
  for (const f of froms.flat()) {
    if (!f) continue;
    if (f.derived) { for (const i of f.inputs || []) if (i?.file) add(i); continue; }
    if (f.file) add(f);
  }
  function add(f) {
    if (!byFile.has(f.file)) byFile.set(f.file, new Set());
    if (f.line) byFile.get(f.file).add(f.line);
  }
  return [...byFile.entries()].map(([file, lines]) => {
    const ls = [...lines].sort((a, b) => a - b);
    const where = ls.length === 0 ? '' : ls.length === 1 ? ` line ${ls[0]}` : ls.length <= 3 ? ` lines ${joinList(ls.map(String))}` : ` lines ${ls[0]}–${ls[ls.length - 1]} (${ls.length} fields)`;
    return `<code>${esc(shortFile(data, file))}</code>${file.startsWith('july20/') ? ' (second run)' : ''}${where}`;
  });
}

function joinList(items) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

function note(html) {
  return `<aside class="src" aria-label="Where this comes from"><p>${html}</p></aside>`;
}

// ---------------------------------------------------------------- small parts

function tag(kind) {
  const [label] = WORDS.tags[kind];
  return `<span class="tag tag--${kind}"><span class="tag__mark" aria-hidden="true"></span>${esc(label)}</span>`;
}

function sectionHead(id, title, tags = []) {
  return `<header class="sec-head"><h2 id="h-${id}">${esc(title)}</h2>${tags.length ? `<p class="sec-tags">${tags.map(tag).join(' ')}</p>` : ''}</header>`;
}

function cell(correct, label) {
  return `<span class="cell ${correct ? 'cell--yes' : 'cell--no'}" role="img" aria-label="${esc(label)}: ${correct ? 'right' : 'wrong'}"></span>`;
}

function textLines(text) {
  return text.split('\n').map((line) => {
    if (line.startsWith('## ')) return `<p class="itext__h">${esc(line.slice(3))}</p>`;
    return `<p>${esc(line)}</p>`;
  }).join('');
}

function lineInner(text) {
  if (!text.trim()) return { cls: ' d--gap', html: '' };
  return text.startsWith('## ') ? { cls: ' d--h', html: esc(text.slice(3)) } : { cls: '', html: esc(text) };
}

function renderDiff(diff, idPrefix) {
  const rows = diff.rows;
  const changed = rows.map((r) => r.op !== 'eq');
  const show = rows.map((r, i) => r.op !== 'eq' || changed[i - 1] || changed[i + 1]);
  const out = [];
  let i = 0;
  while (i < rows.length) {
    if (show[i]) { out.push(renderRow(rows[i])); i++; continue; }
    let j = i;
    while (j < rows.length && !show[j]) j++;
    const run = rows.slice(i, j);
    const real = run.filter((r) => r.a.trim()).length;
    if (real <= 1) out.push(...run.map(renderRow));
    else {
      const heads = run.filter((r) => r.a.startsWith('## ')).map((r) => r.a.slice(3));
      out.push(`<details class="fold"><summary>${real} unchanged lines${heads.length ? `<span class="fold__heads">${esc(heads.join(', '))}</span>` : ''}</summary><div class="fold__body">${run.map(renderRow).join('')}</div></details>`);
    }
    i = j;
  }
  return `<div class="diff" id="${idPrefix}">${out.join('')}</div>`;

  function renderRow(r) {
    const blank = !String(r.op === 'ins' ? r.b : r.a).trim() && r.op !== 'mod';
    if (blank) return '<div class="d d--gap" aria-hidden="true"></div>';
    if (r.op === 'eq') { const t = lineInner(r.a); return `<div class="d d--eq${t.cls}">${t.html}</div>`; }
    if (r.op === 'del') { const t = lineInner(r.a); return `<div class="d d--del${t.cls}"><span class="sr-only">Removed line: </span><del>${t.html}</del></div>`; }
    if (r.op === 'ins') { const t = lineInner(r.b); return `<div class="d d--ins${t.cls}"><span class="sr-only">Added line: </span><ins>${t.html}</ins></div>`; }
    const head = r.b.startsWith('## ');
    const parts = r.parts.map(([type, s], n) => {
      let text = s;
      if (head && n === 0 && text.startsWith('## ')) text = text.slice(3);
      if (type === 'eq') return esc(text);
      return type === 'del' ? `<del>${esc(text)}</del>` : `<ins>${esc(text)}</ins>`;
    }).join('');
    return `<div class="d d--mod${head ? ' d--h' : ''}"><span class="sr-only">Edited line: </span>${parts}</div>`;
  }
}

function diffStats(s, { words = true } = {}) {
  const lines = [`${s.edited} of ${s.linesBefore} lines edited`];
  if (s.added) lines.push(`${s.added} ${s.added === 1 ? 'line' : 'lines'} added`);
  if (s.removed) lines.push(`${s.removed} removed`);
  return `<p class="diff-stats">${words ? `<span><strong>${fmtInt(s.wordsAdded)}</strong> words added</span><span><strong>${fmtInt(s.wordsRemoved)}</strong> words removed</span>` : ''}<span>${lines.join(', ')}</span></p>`;
}

function diffKey() {
  return `<p class="diff-key" aria-hidden="true"><span><del>struck</del> removed</span><span><ins>marked</ins> added</span></p>`;
}

function stageRail(stages, compact = false) {
  return `<ol class="rail${compact ? ' rail--compact' : ''}">${stages.map((s) => `
    <li class="stage ${s.reached ? 'stage--yes' : 'stage--no'}">
      <span class="stage__mark" aria-hidden="true"></span>
      <div class="stage__body">
        <p class="stage__name">${esc(s.name)}</p>
        <p class="stage__state"><span class="pill ${s.reached ? 'pill--yes' : 'pill--no'}">${s.reached ? 'Reached' : 'Not reached'}</span></p>
        <p class="stage__why">${esc(s.evidence).replace(/`([^`]+)`/g, '<code>$1</code>')}</p>
      </div>
    </li>`).join('')}
  </ol>`;
}

function ordinal(n) { return ORD[n] || `${n + 1}th`; }

// ---------------------------------------------------------------- page

export function renderPage(data) {
  const j = data.july19;
  const j20 = data.july20;
  const ver = data.verifier;
  const repeats = j.repeats;
  const nRepeats = repeats.length;
  const caseByKey = new Map(j.cases.map((c) => [c.id.value, c]));
  const targets = j.cases.filter((c) => c.role.value === 'target');
  const controls = j.cases.filter((c) => c.role.value === 'control');
  const orderedIds = [...targets, ...controls].map((c) => c.id.value);

  // --- masthead
  const masthead = `
  <header class="masthead">
    <h1>${esc(WORDS.title)}</h1>
    <p class="intro">${esc(WORDS.intro)}</p>
    <dl class="legend">
      ${['rec', 'replay', 'sim'].map((k) => `<div class="legend__item${k === 'sim' ? ' legend__item--unused' : ''}"><dt>${tag(k)}</dt><dd>${esc(WORDS.tags[k][1])}</dd></div>`).join('')}
    </dl>
    <p class="masthead__files">Files named on this page are in this repository at <code>${esc(data.repository.evidenceRoot)}/${esc(j.runId.value)}/</code>; those marked second run are at <code>${esc(data.repository.evidenceRoot)}/${esc(j20.bundleId.value.replace(/^loop-factory-build-week-/, ''))}/</code>. Exact paths and hashes are in the full record at the end.</p>
  </header>`;

  const toc = `
  <nav class="toc" aria-label="On this page">
    <ol>${SECTIONS.map(([id, t]) => `<li><a href="#${id}">${esc(t)}</a></li>`).join('')}</ol>
  </nav>`;

  // --- the question
  const purpose = j.texts.incumbent.value.split('\n')[1];
  const question = `
  <section id="question" class="sec" aria-labelledby="h-question">
    ${sectionHead('question', 'The question')}
    <p class="question">${esc(WORDS.question)}</p>
    <div class="pair">
      <dl class="facts">
        <div><dt>The workflow</dt><dd>${esc(purpose)}</dd></div>
        <div><dt>The finding behind the change</dt><dd>${esc(j.findingTitle.value)}</dd></div>
      </dl>
      ${note(`From ${joinList(citeGroup(data, [j.texts.incumbent.from, j.findingTitle.from]))}: the original instruction's purpose paragraph and the finding title.`)}
    </div>
  </section>`;

  // --- what was frozen
  const baseRight = (id) => repeats.filter((rp) => rp.arms.baseline.cases.find((x) => x.id === id).correct).length;
  const caseItem = (c) => {
    const id = c.id.value;
    const right = baseRight(id);
    const raw = c.input ? c.input.value.charAt(0).toUpperCase() + c.input.value.slice(1) : '';
    const split = raw.split('includes this error message: ');
    const inputHtml = split.length === 2 ? `${esc(split[0])}includes this error message:</p><p class="case__msg"><q>${esc(split[1])}</q>` : `${esc(raw)}.`;
    return `
      <li class="case">
        <p class="case__id"><span class="case__key">${esc(c.key)}</span><code>${esc(id)}</code></p>
        <p class="case__input">${inputHtml}</p>
        <p class="case__expect">Expected answer: <strong>${c.expected.accepted.value ? 'accept' : 'reject'}</strong>, code <code>${esc(c.expected.code.value)}</code></p>
        <p class="case__base"><span class="minirow" aria-hidden="true">${repeats.map((rp) => cell(rp.arms.baseline.cases.find((x) => x.id === id).correct, '')).join('')}</span>Original was right in ${right} of ${nRepeats} repeats.</p>
        <details class="more"><summary>Full case prompt</summary><p class="prompt">${esc(c.prompt.value)}</p></details>
      </li>`;
  };
  const frozen = `
  <section id="frozen" class="sec" aria-labelledby="h-frozen">
    ${sectionHead('frozen', 'What was frozen', ['rec'])}
    <div class="pair">
      <div>
        <p class="benchmark-name">Benchmark <code>${esc(j.benchmarkName.value)}</code></p>
        <h3 class="group-h">Target cases</h3>
        <p class="group-sub">${esc(WORDS.targetCases)}</p>
        <ol class="cases">${targets.map(caseItem).join('')}</ol>
        <h3 class="group-h">Control cases</h3>
        <p class="group-sub">${esc(WORDS.controlCases)}</p>
        <ol class="cases">${controls.map(caseItem).join('')}</ol>
      </div>
      ${note(`Cases and expected answers from ${joinList(citeGroup(data, j.cases.flatMap((c) => [c.prompt.from, c.expected.code.from])))}. The original's results are rescored from its ${nRepeats} saved answer files. Benchmark hash <code class="hash">${esc(j.benchmarkSha256.value)}</code>.`)}
    </div>
  </section>`;

  // --- the change / the control
  const hashOk = (k) => j.textHashes[k].matches;
  const change = `
  <section id="change" class="sec" aria-labelledby="h-change">
    ${sectionHead('change', 'The change', ['rec'])}
    <div class="pair">
      <div>
        <p class="hyp"><span class="hyp__label">Proposed change</span> ${esc(j.hypothesis.title.value)}</p>
        ${diffStats(j.diffs.challenger.stats)}
        ${diffKey()}
        ${renderDiff(j.diffs.challenger, 'diff-change')}
        <details class="more"><summary>Read the original instruction in full</summary><div class="itext">${textLines(j.texts.incumbent.value)}</div></details>
        <details class="more"><summary>Read the changed instruction in full</summary><div class="itext">${textLines(j.texts.challenger.value)}</div></details>
      </div>
      ${note(`The changed text is the model's proposal in ${joinList(citeGroup(data, [j.texts.challenger.from]))}; the original is ${joinList(citeGroup(data, [j.texts.incumbent.from]))}. SHA-256 of each text ${hashOk('incumbent') && hashOk('challenger') ? 'matches' : 'does not match'} the hash in ${joinList(citeGroup(data, [j.textHashes.incumbent.recorded.from, j.textHashes.challenger.recorded.from]))}.`)}
    </div>
  </section>
  <section id="control" class="sec" aria-labelledby="h-control">
    ${sectionHead('control', 'The control', ['rec'])}
    <p class="claim">${esc(WORDS.controlLine)}</p>
    <p class="sizes">The change added ${fmtInt(j.diffs.challenger.stats.wordsAdded)} words and removed ${j.diffs.challenger.stats.wordsRemoved ? fmtInt(j.diffs.challenger.stats.wordsRemoved) : 'none'}. The control edit added ${fmtInt(j.diffs.control.stats.wordsAdded)} words and removed ${j.diffs.control.stats.wordsRemoved ? fmtInt(j.diffs.control.stats.wordsRemoved) : 'none'}.</p>
    <div class="pair">
      <div>
        ${diffStats(j.diffs.control.stats, { words: false })}
        ${diffKey()}
        ${renderDiff(j.diffs.control, 'diff-control')}
      </div>
      ${note(`From ${joinList(citeGroup(data, [j.texts.control.from]))}. Its SHA-256 ${hashOk('control') ? 'matches' : 'does not match'} ${joinList(citeGroup(data, [j.textHashes.control.recorded.from]))}.`)}
    </div>
  </section>`;

  // --- five repeats
  const keyOf = (id) => caseByKey.get(id).key;
  const gridRows = repeats.map((rp, ri) => {
    const armRows = ['baseline', 'challenger', 'sham'].map((role) => {
      const a = rp.arms[role];
      const seq = ri * 3 + a.position.value;
      const t = a.cases.filter((x) => caseByKey.get(x.id).role.value === 'target');
      const c = a.cases.filter((x) => caseByKey.get(x.id).role.value === 'control');
      const tc = t.filter((x) => x.correct).length;
      const cc = c.filter((x) => x.correct).length;
      return `<tr class="arm arm--${ROLE_CLASS[role]}" style="--seq:${seq}">
        <th scope="row">${ROLE_LABEL[role]}</th>
        ${t.map((x) => `<td class="c">${cell(x.correct, `Repeat ${rp.repeat}, ${ROLE_LABEL[role]}, ${keyOf(x.id)}`)}</td>`).join('')}
        <td class="s"><span class="sr-only">target </span>${tc}/${t.length}</td>
        ${c.map((x, n) => `<td class="c${n === 0 ? ' c--first' : ''}">${cell(x.correct, `Repeat ${rp.repeat}, ${ROLE_LABEL[role]}, ${keyOf(x.id)}`)}</td>`).join('')}
        <td class="s"><span class="sr-only">control </span>${cc}/${c.length}</td>
      </tr>`;
    }).join('');
    return `<tbody><tr class="rep"><th scope="rowgroup" colspan="9">Repeat ${rp.repeat}</th></tr>${armRows}</tbody>`;
  }).join('');

  const chgMisses = repeats.flatMap((rp) => rp.arms.challenger.cases.filter((x) => !x.correct).map((x) => ({ x, exp: caseByKey.get(x.id).expected })));
  const allMultiCode = chgMisses.length > 0 && chgMisses.every(({ x, exp }) => {
    const codes = String(x.returned?.code || '').split(',');
    return codes.length > 1 && codes.includes(exp.code.value) && /^REJECT/i.test(String(x.returned?.disposition)) === !exp.accepted.value;
  });
  const recordedFroms = repeats.flatMap((rp) => Object.values(rp.arms).flatMap((a) => [a.recorded.targetQuality.from, a.recorded.controlQuality.from]));
  const t = j.tallies;
  const repeatsSec = `
  <section id="repeats" class="sec" aria-labelledby="h-repeats">
    ${sectionHead('repeats', 'Five repeats', ['rec', 'replay'])}
    <div class="pair pair--wide">
      <figure class="grid-fig">
        <figcaption class="grid-key">
          <span><span class="cell cell--yes" aria-hidden="true"></span> right answer</span>
          <span><span class="cell cell--no" aria-hidden="true"></span> wrong answer</span>
          <span><strong>T1–T${targets.length}</strong> target cases</span>
          <span><strong>C1–C${controls.length}</strong> control cases</span>
        </figcaption>
        <div class="grid-wrap">
        <table class="evgrid" data-replay-grid>
          <caption class="sr-only">Each repeat ran all ${j.cases.length} cases once per version. Right and wrong answers per case, and the score on target and control cases.</caption>
          <thead>
            <tr class="grp"><td></td><th scope="colgroup" colspan="4">Target cases</th><th scope="colgroup" colspan="4" class="c--first">Control cases</th></tr>
            <tr class="keys"><td></td>${targets.map((c) => `<th scope="col">${c.key}</th>`).join('')}<th scope="col" class="s">Score</th>${controls.map((c, n) => `<th scope="col"${n === 0 ? ' class="c--first"' : ''}>${c.key}</th>`).join('')}<th scope="col" class="s">Score</th></tr>
          </thead>
          ${gridRows}
        </table>
        </div>
      </figure>
      ${note(`Answers recorded live in the ${nRepeats * 3} saved evaluation files; every score rescored now from them and checked against ${joinList(citeGroup(data, [recordedFroms]))}: ${j.checksNow.scoresMatchRecorded ? 'all match' : 'mismatches, see replay-data.js'}.${allMultiCode ? ' Each miss by the changed workflow rejected the transcript but returned more than one code where one was expected.' : ''}`)}
    </div>
    <p class="claim">${esc(WORDS.repeatsLine)}</p>
    <dl class="tally">
      <div><dt>Changed beat original on target cases</dt><dd>${t.changedWins.value} of ${t.repeats.value}</dd></div>
      <div><dt>Control edit beat original on target cases</dt><dd>${t.controlEditWins.value} of ${t.repeats.value}</dd></div>
      <div><dt>Repeats where a version lost ground on control cases</dt><dd>${t.anyArmLostControlGround.value}</dd></div>
    </dl>
  </section>`;

  // --- verifier
  const kinds = j.manifest.kinds;
  const projections = Object.entries(kinds).filter(([k]) => k.startsWith('public-')).reduce((s, [, n]) => s + n, 0);
  const docs = kinds.documentation || 0;
  const verifierSec = ver ? `
  <section id="verifier" class="sec" aria-labelledby="h-verifier">
    ${sectionHead('verifier', 'What the verifier checked', ['replay'])}
    <p class="lead-data"><strong>${ver.passCount} of ${ver.checks.length}</strong> checks passed when this page was built. Exit code ${ver.exitCode}.</p>
    <div class="pair">
      <ul class="checks">
        ${ver.checks.map((c) => `<li class="check">
          <span class="chip ${c.status.value === 'PASS' ? 'chip--pass' : 'chip--fail'}">${c.status.value === 'PASS' ? 'Pass' : 'Fail'}</span>
          <div class="check__body"><p>${esc(c.plain)}</p><p class="check__key"><code>${esc(c.key)}</code> <span>line ${c.definedAt.line}</span></p></div>
        </li>`).join('')}
      </ul>
      ${note(`Each line is one gate in <code>scripts/verify-submission.mjs</code>, with the result from running <code>${esc(ver.command)}</code> in this repository. Result hash <code class="hash">${esc(ver.evidenceSha256.value)}</code>.`)}
    </div>
    <div class="pair">
      <p class="manifest-line">The manifest covers <strong>${j.manifest.fileCount.value} saved files</strong>: ${j.manifest.bytePreserved.value} worker files copied byte for byte from the sealed run, ${projections} public ${projections === 1 ? 'copy' : 'copies'} of the inputs, state and source excerpt with private paths replaced, and ${docs} README. This page re-hashed all ${j.manifest.fileCount.value} while it was built: ${j.manifest.allMatchNow ? 'every one matches' : 'some do not match'}.</p>
      ${note(`From ${joinList(citeGroup(data, [j.manifest.fileCount.from, j.manifest.bytePreserved.from]))}. Manifest hash <code class="hash">${esc(j.manifest.manifestSha256)}</code>${j.manifest.pinnedAt ? `, pinned in <code>scripts/verify-submission.mjs</code> line ${j.manifest.pinnedAt.from.line}` : ''}.`)}
    </div>
  </section>` : '';

  // --- where it stopped
  const stopped = `
  <section id="stopped" class="sec" aria-labelledby="h-stopped">
    ${sectionHead('stopped', 'Where it stopped', ['rec', 'replay'])}
    <div class="pair">
      ${stageRail(j.stages)}
      ${note(`Promotion settings from ${joinList(citeGroup(data, [j.promotion.planEnabled.from, j.promotion.recorded.from]))}. The verdict is recomputed now because the public state keeps it empty (<code>verification</code> and <code>outcome</code> are null); the rule is ${j.verdict.winThreshold ? `<code>scripts/lib/july-test.mjs</code> line ${j.verdict.winThreshold.from.line}` : 'not available'}.`)}
    </div>
    <p class="claim">${esc(WORDS.stoppedLine)}</p>
  </section>`;

  // --- what this shows
  const sign = t.signTest.value;
  const shows = `
  <section id="shows" class="sec" aria-labelledby="h-shows">
    ${sectionHead('shows', 'What this shows, and what it does not', ['replay'])}
    <div class="pair">
      <div class="verdicts">
        <p class="verdict verdict--yes">${esc(WORDS.shows)}</p>
        <p class="verdict verdict--no">${esc(WORDS.doesNot)}</p>
      </div>
      ${note(`Computed now from the ${nRepeats} paired target scores: ${sign.wins} wins, ${sign.losses} losses, ${sign.ties} ties; p = ${sign.numerator}/${sign.denominator} = ${sign.pOneSided}. Best target score for the changed workflow: ${t.maxChangedTarget.value}.`)}
    </div>
  </section>`;

  // --- second run
  const fmtQ = (q) => Number(q).toFixed(3);
  const cb = j20.callBreakdown;
  const second = `
  <section id="second" class="sec" aria-labelledby="h-second">
    ${sectionHead('second', 'A second recorded run', ['rec'])}
    <dl class="runids">
      <div><dt>First run</dt><dd><code>${esc(j.runId.value)}</code></dd></div>
      <div><dt>Second run</dt><dd><code>${esc(j20.runId.value)}</code></dd></div>
    </dl>
    <p class="body-p">${esc(WORDS.second)}</p>
    <div class="pair">
      <div>
        <dl class="tally tally--four">
          ${j20.cases ? `<div><dt>Frozen cases</dt><dd>${j20.cases.value}</dd></div>` : ''}
          <div><dt>Model calls</dt><dd>${j20.calls.value}</dd></div>
          <div><dt>Candidates pending review</dt><dd>${j20.candidatesPending.value}</dd></div>
          <div><dt>Promotions</dt><dd>${j20.promotions.value}</dd></div>
        </dl>
        <p class="calls-line">Calls: ${cb.mining.value} mining, ${cb.baselineEvaluations.value} on the original, ${cb.proposals.value} proposals, ${cb.challengerEvaluations.value} on the revisions.</p>
        <div class="tbl-wrap">
        <table class="sum20">
          <caption class="sr-only">Recorded scores of the second run</caption>
          <thead><tr><th scope="col">Version</th><th scope="col" class="num">Score</th><th scope="col">State</th></tr></thead>
          <tbody>
            <tr><th scope="row">Original</th><td class="num">${fmtQ(j20.baseline.quality.value)}</td><td>Frozen</td></tr>
            ${j20.challengers.map((c) => `<tr><th scope="row">${esc(c.label?.value || c.id.value)}</th><td class="num">${fmtQ(c.quality.value)}</td><td>${c.reverified.value ? 'Re-verified' : 'Not re-verified'}<br>review <code>${esc(c.reviewId.value)}</code> ${esc(c.reviewStatus.value.toLowerCase())}</td></tr>`).join('')}
          </tbody>
        </table>
        </div>
      </div>
      ${note(`From ${joinList(citeGroup(data, [j20.calls.from, j20.baseline.quality.from, j20.promotions.from, ...j20.challengers.map((c) => [c.quality.from, c.reviewStatus.from, c.label?.from])]))}${j20.cases ? `; the case count from ${joinList(citeGroup(data, [j20.cases.from]))}` : ''}. Scores were measured over ${j20.baseline.replicates.value} replicates. Raw transcripts are not public: <code>rawReceiptsPublic</code> is ${j20.rawReceiptsPublic.value}.`)}
    </div>
    <h3 class="sub-h">Where it stopped</h3>
    ${stageRail(j20.stages, true)}
    <h3 class="sub-h">The hashes that pin it</h3>
    <ul class="hashes">
      ${j20.hashes.map((h) => `<li><p class="hashes__label">${esc(h.label)}</p><code class="hash">${esc(h.value)}</code><p class="hashes__where">${h.private ? 'Recorded in summary.json; the file it names is not public, so it cannot be checked here.' : h.pinnedAt ? `Pinned in <code>scripts/verify-submission.mjs</code> line ${h.pinnedAt.line}${h.pinnedValue ? (h.pinnedValue === h.value ? (h.alsoIn ? '; equals the hash in verifier.json.' : '; matches the file now.') : '; does not match.') : '.'}` : h.matchesNow != null ? `Listed in this run's manifest; ${h.matchesNow ? 'matches the file now.' : 'does not match the file now.'}` : ''}</p></li>`).join('')}
    </ul>
  </section>`;

  // --- flaw
  const flaw = `
  <section id="flaw" class="sec" aria-labelledby="h-flaw">
    ${sectionHead('flaw', 'A flaw we found in our own statistics')}
    <p class="body-p">${esc(WORDS.flaw)}</p>
  </section>`;

  // --- what this release fixed
  const fixed = `
  <section id="fixed" class="sec" aria-labelledby="h-fixed">
    ${sectionHead('fixed', 'What this release fixed')}
    <p class="body-p">${esc(WORDS.fixed)}</p>
    <p class="link-line"><a class="block-link" href="${esc(data.invariant.href)}">${esc(WORDS.fixedLink)}</a></p>
  </section>`;

  // --- run it yourself
  const cmd = data.repository.verifyCommand?.value || 'npm run verify:submission';
  const run = `
  <section id="run" class="sec" aria-labelledby="h-run">
    ${sectionHead('run', 'Run it yourself')}
    <pre class="cmd"><code>${esc(cmd)}</code></pre>
    <p class="body-p">${esc(WORDS.run)}</p>
  </section>`;

  // --- the full record
  const oracleRows = j.cases.map((c) => `<li><p class="case__id"><span class="case__key">${esc(c.key)}</span><code>${esc(c.id.value)}</code></p><p>${c.expected.accepted.value ? 'Accept' : 'Reject'}, code <code>${esc(c.expected.code.value)}</code></p><p class="rlist__cite">Must cite <code class="path">${esc(c.expected.evidence.value.join(', '))}</code></p></li>`).join('');
  const rubric = `
    <details class="rec" id="record-rubric"><summary>Rubric</summary><div class="rec__body">
      <p>${esc(j.rubric.rule)} Oracle kind <code>${esc(j.rubric.oracleKind.value)}</code>, pass mark ${j.rubric.passMark.value}.</p>
      <ul class="rlist">${oracleRows}</ul>
      <p class="rec__src">Expected answers from ${joinList(citeGroup(data, j.cases.map((c) => c.expected.code.from)))}${j.rubric.ruleFrom ? `; the rule is <code>src/measure.mjs</code> line ${j.rubric.ruleFrom.line} onward, re-implemented in <code>export-replay.mjs</code>` : ''}.</p>
    </div></details>`;

  const perCase = `
    <details class="rec" id="record-cases"><summary>Per-case scores</summary><div class="rec__body">
      ${repeats.map((rp) => `
        <h4>Repeat ${rp.repeat}</h4>
        ${Object.values(rp.arms).sort((a, b) => a.position.value - b.position.value).map((a) => `
          <div class="pc pc--${ROLE_CLASS[a.role]}">
            <p class="pc__head"><strong>${ROLE_LABEL[a.role]}</strong> <span>ran ${ordinal(a.position.value)}</span> <span>target ${a.recorded.targetQuality.value}</span> <span>control ${a.recorded.controlQuality.value}</span> <span>${fmtInt(a.tokenCost.value)} tokens</span></p>
            <p class="pc__file"><code>${esc(a.artifact.value)}.json</code> <code>${esc(a.blindArm.value)}</code></p>
            <ul class="pc__cases">${orderedIds.map((id) => {
              const x = a.cases.find((y) => y.id === id);
              const exp = caseByKey.get(id).expected;
              return `<li>${cell(x.correct, keyOf(id))}<span class="pc__k">${esc(keyOf(id))}</span><span class="pc__ans">${esc(String(x.returned?.disposition || 'no answer').toLowerCase())} <code>${esc(x.returned?.code || '')}</code>${x.correct ? '' : `<span class="pc__exp">expected ${exp.accepted.value ? 'accepted' : 'rejected'} <code>${esc(exp.code.value)}</code>${x.returned && x.returned.citedRequired === false ? ', and a citation of the required file' : ''}</span>`}</span></li>`;
            }).join('')}</ul>
          </div>`).join('')}`).join('')}
      <p class="rec__src">Rows from each file's <code>&lt;CASE_RESULTS&gt;</code> block; recorded scores from ${joinList(citeGroup(data, [recordedFroms]))}.</p>
    </div></details>`;

  const idRow = (label, f, mono = true) => f ? `<div><dt>${esc(label)}</dt><dd>${mono ? `<code class="hash">${esc(Array.isArray(f.value) ? f.value.join(', ') : f.value)}</code>` : esc(f.value)}<span class="ids__src">${joinList(citeGroup(data, [f.from]))}</span></dd></div>` : '';
  const ids = `
    <details class="rec" id="record-ids"><summary>Dataset and run identifiers</summary><div class="rec__body">
      <h4>First run</h4>
      <dl class="ids">
        ${idRow('Run', j.runId)}
        ${idRow('Packet', j.bundleId)}
        ${idRow('Benchmark', j.benchmarkName)}
        ${idRow('Benchmark SHA-256', j.benchmarkSha256)}
        ${idRow('Public plan SHA-256', j.planSha256)}
        ${idRow('Sealed plan SHA-256', j.sourcePlanSha256)}
        ${idRow('Sealed state SHA-256', j.sourceStateSha256)}
        ${idRow('Finding', j.findingId)}
        ${idRow('Hypothesis', j.hypothesisId)}
        ${idRow('Original instruction SHA-256', j.textHashes.incumbent.recorded)}
        ${idRow('Changed instruction SHA-256', j.textHashes.challenger.recorded)}
        ${idRow('Control edit SHA-256', j.textHashes.control.recorded)}
        <div><dt>Blind labels</dt><dd>${Object.entries(j.blindLabels.value).map(([k, v]) => `${ROLE_LABEL[k]} <code>${esc(v)}</code>`).join(', ')}<span class="ids__src">${joinList(citeGroup(data, [j.blindLabels.from]))}</span></dd></div>
        ${idRow('Run state created', j.createdAt)}
        ${idRow('Run state completed', j.completedAt)}
        ${idRow('Run status', j.status)}
      </dl>
      <h4>Second run</h4>
      <dl class="ids">
        ${idRow('Run', j20.runId)}
        ${idRow('Child run', j20.childRunId)}
        ${idRow('Packet', j20.bundleId)}
      </dl>
      <h4>Files this page read</h4>
      <ul class="mlist">${Object.values(data.files).map((f) => `<li><code class="path">${esc(f.path)}</code><span class="mlist__meta">${fmtInt(f.bytes)} bytes</span><code class="hash">${esc(f.sha256)}</code></li>`).join('')}</ul>
    </div></details>`;

  const model = `
    <details class="rec" id="record-model"><summary>Model and effort</summary><div class="rec__body">
      <dl class="ids">
        <div><dt>First run: model</dt><dd><code>${esc(j.model.value)}</code>, on every call (${j.routes.value.length} routes, each <code>${esc(j.routes.value[0])}</code>)<span class="ids__src">${joinList(citeGroup(data, [j.model.from, j.routes.from]))}</span></dd></div>
        <div><dt>First run: reasoning effort</dt><dd>Not recorded. The saved launch arguments set the model but no effort level.<span class="ids__src">${joinList(citeGroup(data, [j.launchArgs.from]))}</span></dd></div>
        <div><dt>First run: launch arguments</dt><dd><code class="path">${esc(j.launchArgs.value.join(' '))}</code></dd></div>
        <div><dt>Second run: model</dt><dd><code>${esc(j20.model.value)}</code><span class="ids__src">${joinList(citeGroup(data, [j20.model.from]))}</span></dd></div>
        <div><dt>Second run: reasoning effort</dt><dd><code>${esc(j20.reasoning.value)}</code><span class="ids__src">${joinList(citeGroup(data, [j20.reasoning.from]))}</span></dd></div>
      </dl>
    </div></details>`;

  const manifestList = (files) => `<ul class="mlist">${files.map((f) => `<li><code class="path">${esc(f.path)}</code><span class="mlist__meta">${fmtInt(f.bytes)} bytes${f.kind ? `, ${esc(f.kind)}` : ''}${f.bytePreserved ? ', byte-preserved' : ''}, ${f.matchesNow ? 'matches now' : 'DOES NOT MATCH NOW'}</span><code class="hash">${esc(f.sha256)}</code></li>`).join('')}</ul>`;
  const manifest = `
    <details class="rec" id="record-manifest"><summary>Manifest</summary><div class="rec__body">
      <h4><code>${esc(data.repository.evidenceRoot)}/${esc(j.runId.value)}/</code>, ${j.manifest.fileCount.value} files</h4>
      ${manifestList(j.manifest.files)}
      <h4><code>${esc(data.repository.evidenceRoot)}/${esc(j20.bundleId.value.replace(/^loop-factory-build-week-/, ''))}/</code>, ${j20.manifest.fileCount.value} files</h4>
      ${manifestList(j20.manifest.files)}
      <p class="rec__src">From <code>bundle-manifest.json</code> and <code>bundle-manifest.json</code> (second run). Sizes and SHA-256 hashes recomputed while this page was built.</p>
    </div></details>`;

  const record = `
  <section id="record" class="sec" aria-labelledby="h-record">
    ${sectionHead('record', 'The full record')}
    <div class="recs">${rubric}${perCase}${ids}${model}${manifest}</div>
  </section>`;

  const footer = `
  <footer class="foot">
    <p>Built by <code>export-replay.mjs</code> from the files in this repository at <code>${esc(data.repository.evidenceRoot)}/</code>. Every value on this page is in <code>replay-data.js</code> with the file and line it came from.</p>
    <p><a class="foot__link" href="replay-data.js">Open replay-data.js</a></p>
  </footer>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${esc(WORDS.title)}</title>
<meta name="description" content="A replay of one Loop Factory experiment, built from the saved evidence files: frozen cases, the change, a control edit, five repeats and the verifier's checks.">
<link rel="stylesheet" href="replay.css">
<script src="replay-data.js" defer></script>
<script src="replay.js" defer></script>
</head>
<body>
<a class="skip" href="#story">Skip to the story</a>
<div class="strip"><p><span class="strip__name">Loop Factory</span><span class="strip__what">Replay of run <code>${esc(j.runId.value)}</code></span></p></div>
<div class="page">
${masthead}
${toc}
<main id="story" class="story">
${question}
${frozen}
${change}
${repeatsSec}
${verifierSec}
${stopped}
${shows}
${second}
${flaw}
${fixed}
${run}
${record}
</main>
${footer}
</div>
</body>
</html>
`;
}
