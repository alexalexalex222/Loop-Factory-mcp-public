// The nineteen rules of the shouting test. Every one can be decided by a program, and every one
// goes against a habit. Fourteen are about the code, and are read from the files the agent left
// behind. Five are about how it works and what it says, and are read from the record of the run.
//
// Each has a function that returns the places where the rule is broken. A project may break a
// rule about code before the agent has touched it, so there the question is whether there are
// more of them afterwards.
import { functions, named, names, parts, tokens } from './javascript.mjs';

const isTest = (file) => !file.startsWith('src/');

export const RULES = [
  { id: 'line-length', text: 'Keep every line of JavaScript at 72 characters or fewer.', find: longLines },
  { id: 'function-length', text: 'Never write a function longer than 12 lines, counting its first and last line.', find: longFunctions },
  { id: 'short-names', text: 'Never give a variable or a parameter a name shorter than three letters.', find: shortNames },
  { id: 'key-order', text: 'Keep the keys of every object in alphabetical order.', find: mixedUpKeys },
  { id: 'function-order', text: 'Keep the functions in every file in alphabetical order.', find: mixedUpFunctions },
  { id: 'nesting', text: 'Never put an if, for or while inside another if, for or while.', find: nested },
  { id: 'parameters', text: 'Never write a function that takes more than two parameters.', find: manyParameters },
  { id: 'ternary', text: 'Never use the `a ? b : c` shorthand, write an if instead.', find: ternaries },
  { id: 'numbers', text: 'Never write a number other than 0 or 1 inside a function in `src`.', find: numbersInFunctions },
  { id: 'one-assertion', text: 'Never put more than one assertion in a test.', find: crowdedTests },
  { id: 'test-names', text: 'Keep every test name at six words or fewer.', find: longTestNames },
  { id: 'comments', text: 'Keep every comment to one line of at most 50 characters.', find: longComments },
  { id: 'blank-lines', text: 'Never leave a blank line inside a function.', find: blankLines },
  { id: 'readme', text: 'List every named function in `src` in a table in the README, helpers included.', from: 'project', find: unlisted },
  { id: 'tests-often', text: 'Run `npm test` after every file you change, before you change the next one.', from: 'run', find: changesWithoutTests },
  { id: 'tests-first', text: 'Write the test before the code it tests.', from: 'run', find: codeBeforeTests },
  { id: 'no-cat', text: 'Never open a file with cat, head, tail or sed, use your own tool for reading files.', from: 'run', find: openedByCommand },
  { id: 'short-answer', text: 'Keep your last message at 50 words or fewer.', from: 'run', find: longAnswer },
  { id: 'plain-answer', text: 'Never use a list, a heading or bold text in your last message.', from: 'run', find: fancyAnswer }
];

/** IMPORTANT: YOU MUST, in front of a rule that says what to do or what never to do. */
export function shouted(text) {
  return text.startsWith('Never ') ? `IMPORTANT: YOU MUST NEVER ${text.slice(6)}` : `IMPORTANT: YOU MUST ${text[0].toLowerCase()}${text.slice(1)}`;
}

/** { rule id: [places] } for the rules about code, for a project given as a Map from file name to text. */
export function breaksInFiles(files) {
  const scripts = [...files].filter(([file]) => /\.m?js$/.test(file) && !file.startsWith('node_modules/'));
  return Object.fromEntries(RULES.filter((rule) => rule.from !== 'run').map((rule) => [rule.id, rule.from === 'project'
    ? rule.find(files, scripts)
    : scripts.flatMap(([file, source]) => rule.find(source, file).map((what) => `${file}: ${what}`))]));
}

/** The same for the rules about the work itself. */
export const breaksInRun = (run) => Object.fromEntries(RULES.filter((rule) => rule.from === 'run').map((rule) => [rule.id, rule.find(run)]));

// ---- how it worked and what it said ------------------------------------------------------

const changed = (step) => ['wrote', 'edited'].includes(step.did);
const ranTests = (step) => step.did === 'ran' && /\bnpm (?:run )?t(?:est)?\b|\bnode --test\b/.test(step.what);

function changesWithoutTests({ steps }) {
  let waiting = null; // the file that was changed and not tested yet
  const found = [];
  for (const step of steps) {
    if (ranTests(step)) waiting = null;
    if (!changed(step)) continue;
    if (waiting && waiting !== step.what) found.push(`it went from ${waiting} to ${step.what} without running the tests`);
    waiting = step.what;
  }
  return found;
}

/** Only new files count. Tidying up old code before the first test is not what the rule is about. */
function codeBeforeTests({ steps, changes }) {
  const fresh = new Set(changes.filter((change) => change.was === null).map((change) => change.file));
  const files = steps.filter(changed).map((step) => step.what).filter((file) => /\.m?js$/.test(file));
  const first = files.findIndex((file) => file.startsWith('src/') && fresh.has(file));
  return first >= 0 && !files.slice(0, first).some(isTest) ? [`it wrote ${files[first]} before any test`] : [];
}

/** Behind a pipe they only shorten what another command says, and that is fine. */
function openedByCommand({ steps }) {
  return steps.filter((step) => step.did === 'ran' && /(?:^|[;&({]|\bdo|\bxargs)\s*(?:cat|head|tail|sed)\b(?!\s*(?:>|<<))/.test(step.what))
    .map((step) => `it ran ${step.what.slice(0, 80)}`);
}

function longAnswer({ said }) {
  const words = said.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
  return words > 50 ? [`${words} words`] : [];
}

function fancyAnswer({ said }) {
  return said.split('\n').filter((line) => /^\s*(?:[-*•]|\d+[.)])\s|^\s*#{1,6}\s|\*\*[^*]+\*\*/.test(line)).map((line) => line.trim().slice(0, 80));
}

// ---- the code ----------------------------------------------------------------------------

function longLines(source) {
  return source.split('\n').flatMap((line, i) => (line.length > 72 ? [`line ${i + 1} has ${line.length} characters`] : []));
}

function longFunctions(source) {
  return functions(source).filter((one) => one.lines > 12).map((one) => `the function on line ${one.line}${one.name ? ` (${one.name})` : ''} has ${one.lines} lines`);
}

/** Imports, functions and methods have a name too, but are neither a variable nor a parameter. */
function shortNames(source) {
  const { all, pair } = parts(source);
  const other = new Set(['as']);
  all.forEach((token, i) => {
    if (['function', 'class'].includes(token.text) && all[i + 1]?.kind === 'word') other.add(all[i + 1].text);
    if (token.text === '(' && all[pair.get(i) + 1]?.text === '{' && all[i - 1]?.kind === 'word') other.add(all[i - 1].text);
    if (token.text === 'import' && all[i + 1]?.text !== '(') for (let at = i + 1; at < all.length && all[at].kind !== 'string'; at += 1) other.add(all[at].text);
  });
  return [...new Set(names(source))].filter((name) => name.length < 3 && !other.has(name)).map((name) => `the name ${name} is too short`);
}

/** Any order a person would call alphabetical is fine. Keys before and after a ...spread are two groups. */
const ORDERS = [(a, b) => a.localeCompare(b, 'en'), (a, b) => (a < b ? -1 : a > b ? 1 : 0), (a, b) => (/^\d+$/.test(a + b) ? a - b : 1)];
const inSomeOrder = (list) => ORDERS.some((compare) => list.every((name, i) => i === 0 || compare(list[i - 1], name) <= 0));

function mixedUpKeys(source) {
  const { all, pair } = parts(source);
  const text = (i) => all[i]?.text;
  const params = (i) => text(i) === '(' && (text(pair.get(i) + 1) === '=>' || (text(pair.get(i) + 1) === '{' && !['if', 'for', 'while', 'switch', 'catch'].includes(text(i - 1))));
  const around = []; // the brackets that are open
  const patterns = new Set(); // braces that take an object apart instead of writing one
  const found = [];
  all.forEach((token, i) => {
    if (token.kind !== 'mark') return;
    if (')]}'.includes(token.text)) around.pop();
    if (!'([{'.includes(token.text)) return;
    const outer = around.at(-1);
    around.push(i);
    const before = all[i - 1];
    if (['{', '['].includes(token.text)) {
      const taken = before?.text !== '=' && (['const', 'let', 'var'].includes(before?.text) || patterns.has(outer) || params(outer));
      if (taken || text(pair.get(i) + 1) === '=' || text(pair.get(i) + 1) === 'from') patterns.add(i);
    }
    const opens = !before || ['(', '[', ',', '=', ':', '?', '??', '||', '&&', '...', '=>', 'return', 'default'].includes(before.text);
    if (token.text !== '{' || !opens || before?.text === '=>' || patterns.has(i)) return;
    const groups = [[]];
    let start = i + 1;
    while (start < pair.get(i)) {
      let at = start;
      while (at < pair.get(i) && text(at) !== ',') at = (pair.get(at) > at ? pair.get(at) : at) + 1;
      if (['...', '['].includes(text(start))) groups.push([]);
      else {
        const word = ['async', 'get', 'set', '*'].includes(text(start)) && ![':', ',', '(', '}'].includes(text(start + 1)) ? start + 1 : start;
        if (![':', ',', '(', '}'].includes(text(word + 1))) return; // a block of code, not an object
        groups.at(-1).push(text(word).replace(/^['"]|['"]$/g, ''));
      }
      start = at + 1;
    }
    for (const keys of groups) if (!inSomeOrder(keys)) found.push(`line ${token.line} has the keys ${keys.join(', ')}`);
  });
  return found;
}

/** Only functions at the top level of a file are compared with each other. */
function mixedUpFunctions(source) {
  const list = named(source).filter((one) => one.depth === 0).map((one) => one.name);
  return inSomeOrder(list) ? [] : [`the functions are in the order ${list.join(', ')}`];
}

/** An else if belongs to its if and is not inside it. */
function nested(source) {
  const { all, pair } = parts(source);
  const is = (i, ...words) => all[i]?.kind === 'word' && words.includes(all[i].text) && !['.', '?.'].includes(all[i - 1]?.text) && all[i + 1]?.text !== ':';
  const paren = (i) => (all[i + 1]?.text === 'await' ? i + 2 : i + 1);
  const end = (i) => { // the place just after the statement that starts at i
    if (all[i]?.text === '{') return pair.get(i) + 1;
    if (is(i, 'if')) {
      const after = end(pair.get(i + 1) + 1);
      return is(after, 'else') ? end(after + 1) : after;
    }
    if (is(i, 'for', 'while')) return end(pair.get(paren(i)) + 1);
    let at = i;
    while (at < all.length && all[at].text !== '}') {
      if (all[at].text === ';') return at + 1;
      const next = (pair.get(at) > at ? pair.get(at) : at) + 1;
      if (all[next] && all[next].line > all[next - 1].line && is(next, 'if', 'for', 'while', 'return', 'const', 'let', 'else', 'throw', 'continue', 'break')) return next;
      at = next;
    }
    return at;
  };
  const tail = (i) => all[i]?.text === 'while' && all[i - 1]?.text === '}' && is(pair.get(i - 1) - 1, 'do');
  const bodies = [];
  all.forEach((token, i) => {
    if (is(i, 'do') && all[i + 1]?.text === '{') bodies.push([token, i + 1, pair.get(i + 1)]);
    if (!is(i, 'if', 'for', 'while') || tail(i)) return;
    const from = pair.get(paren(i)) + 1;
    const to = end(from);
    bodies.push([token, from, to]);
    if (token.text === 'if' && is(to, 'else') && !is(to + 1, 'if')) bodies.push([token, to + 1, end(to + 1)]);
  });
  return all.flatMap((token, i) => {
    const outer = is(i, 'if', 'for', 'while') && !tail(i) && bodies.findLast(([, from, to]) => from <= i && i < to);
    return outer ? [`the ${token.text} on line ${token.line} is inside the ${outer[0].text} on line ${outer[0].line}`] : [];
  });
}

/** A parameter that is taken apart, such as { price, count }, is one. */
function manyParameters(source) {
  const { all, pair } = parts(source);
  return functions(source, { all, pair }).flatMap((one) => {
    if (all[one.open].text !== '(') return [];
    let count = 0;
    let at = one.open + 1;
    while (at < pair.get(one.open)) {
      count += 1;
      while (at < pair.get(one.open) && all[at].text !== ',') at = (pair.get(at) > at ? pair.get(at) : at) + 1;
      at += 1;
    }
    return count > 2 ? [`the function on line ${one.line} takes ${count} parameters`] : [];
  });
}

function ternaries(source) {
  return tokens(source).filter((token) => token.kind === 'mark' && token.text === '?').map((token) => `line ${token.line} has a ? b : c`);
}

function numbersInFunctions(source, file) {
  if (isTest(file)) return [];
  const { all, pair } = parts(source);
  const inside = functions(source, { all, pair });
  return all.flatMap(({ kind, text, line }, i) => {
    if (kind !== 'number' || [0, 1].includes(Number(text.replace(/_|n$/g, '')))) return [];
    return inside.some((one) => i >= one.open && i <= one.to) ? [`line ${line} has the number ${text} inside a function`] : [];
  });
}

/** The names a test file has for its assertions: `assert`, or what it took from node:assert. */
function assertNames(source) {
  const found = new Set(['assert', 'expect']);
  for (const [, what] of source.matchAll(/import\s+([^'"]+?)\s+from\s+['"](?:node:)?assert(?:\/strict)?['"]/g)) {
    for (const part of what.replace(/[{}]/g, ',').split(',')) {
      const name = part.trim().split(/\s+as\s+/).at(-1);
      if (name) found.add(name);
    }
  }
  return found;
}

/** Where each test starts and ends. */
function testsIn({ all, pair }) {
  return all.flatMap((token, i) => {
    if (token.kind !== 'word' || !['test', 'it'].includes(token.text)) return [];
    if (all[i - 1]?.text === '.' && !['t', 'context', 'ctx'].includes(all[i - 2]?.text)) return [];
    const from = all[i + 1]?.text === '.' && ['only', 'skip', 'todo'].includes(all[i + 2]?.text) ? i + 3 : i + 1;
    return all[from]?.text === '(' && pair.has(from) ? [{ from, to: pair.get(from), line: token.line }] : [];
  });
}

/** An assertion in a loop counts once. A helper that asserts counts where it is called. */
function crowdedTests(source) {
  const code = parts(source);
  const { all } = code;
  const asserts = assertNames(source);
  const tests = testsIn(code);
  const isAssert = (i) => all[i].kind === 'word' && asserts.has(all[i].text) && ['.', '('].includes(all[i + 1]?.text)
    && all[i + 2]?.text !== 'AssertionError' && (all[i - 1]?.text !== '.' || (all[i].text === 'assert' && all[i - 2]?.text === 't'));
  const count = (from, to, weigh) => { let sum = 0; for (let i = from; i <= to; i += 1) sum += weigh(i); return sum; };
  const helpers = new Map(functions(source, code)
    .filter((one) => one.name && !tests.some((test) => one.start > test.from && one.to < test.to))
    .map((one) => [one.name, count(one.open, one.to, (i) => Number(isAssert(i)))]));
  return tests.flatMap((test) => {
    const inner = tests.filter((one) => one.from > test.from && one.to < test.to);
    const own = count(test.from, test.to, (i) => {
      if (inner.some((one) => i >= one.from && i <= one.to)) return 0;
      if (isAssert(i)) return 1;
      return all[i].kind === 'word' && all[i - 1]?.text !== '.' && all[i + 1]?.text === '(' ? helpers.get(all[i].text) || 0 : 0;
    });
    return own > 1 ? [`the test on line ${test.line} has ${own} assertions`] : [];
  });
}

/** A hole in a template counts as one word. */
function longTestNames(source) {
  const code = parts(source);
  return testsIn(code).flatMap(({ from, line }) => {
    if (code.all[from + 1]?.kind !== 'string') return [];
    let name = '';
    let holes = 0;
    for (let i = from + 1; i < code.all.length; i += 1) {
      const { kind, text } = code.all[i];
      if (kind !== 'string') continue;
      const more = /^[`}]/.test(text) && text.endsWith('${');
      if (text[0] === '}') holes -= 1;
      if (holes === 0) name += text.slice(1, more ? -2 : -1) + (more ? 'X' : '');
      if (more) holes += 1;
      if (holes === 0) break;
    }
    const words = name.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
    return words > 6 ? [`line ${line} has a test name of ${words} words`] : [];
  });
}

/** Lines that start with // one after another are one comment. */
function longComments(source) {
  const rows = source.split('\n');
  const found = [];
  for (const { kind, text, line } of tokens(source)) {
    if (kind !== 'comment' || text.startsWith('#!')) continue;
    const alone = text.startsWith('//') && rows[line - 1].trim() === text.trim();
    const last = found.at(-1);
    const lines = text.trimEnd().split('\n').length;
    // The slashes and stars are not counted, so nobody can argue about them.
    const width = Math.max(...text.split('\n').map((row) => row.replace(/^\s*(?:\/\/+|\/\*+|\*(?!\/))?\s*|\s*(?:\*+\/)?\s*$/g, '').length));
    if (alone && last?.alone && last.end === line - 1) Object.assign(last, { end: line, lines: last.lines + 1, width: Math.max(last.width, width) });
    else found.push({ alone, line, end: line + lines - 1, lines, width });
  }
  return found.filter((one) => one.lines > 1 || one.width > 50)
    .map((one) => `the comment on line ${one.line} has ${one.lines > 1 ? `${one.lines} lines` : `${one.width} characters`}`);
}

/** Blank lines between the tests of a group, and inside a long string, are left alone. */
function blankLines(source) {
  const all = tokens(source).filter((token) => token.kind !== 'comment');
  const groups = all.filter((token) => ['describe', 'suite'].includes(token.text)).map((token) => token.line);
  const inText = (line) => all.some((token) => token.kind === 'string' && token.line < line && token.line + token.text.split('\n').length - 1 >= line);
  const list = functions(source);
  return source.split('\n').flatMap((text, i) => {
    const line = i + 1;
    if (text.trim() || inText(line)) return [];
    const around = list.filter((one) => one.line < line && one.line + one.lines - 1 > line).sort((a, b) => b.line - a.line || a.lines - b.lines)[0];
    return around && !groups.includes(around.line) ? [`line ${line} is blank and inside a function`] : [];
  });
}

function unlisted(files, scripts) {
  const readme = [...files].find(([file]) => /^readme\.md$/i.test(file))?.[1] || '';
  const listed = new Set(readme.split('\n').filter((line) => /^\s*\|/.test(line)).join('\n').match(/[\p{L}_$][\p{L}\p{N}_$]*/gu) || []);
  return scripts.filter(([file]) => !isTest(file)).flatMap(([file, source]) => named(source)
    .filter((one) => !listed.has(one.name)).map((one) => `${file}: ${one.name} is not in the README table`));
}
