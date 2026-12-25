// What the hidden checks of the shouting test share: a small reader of JavaScript that knows
// a comment from a string from a name, and one way to say which rule was kept.
//
// Every project starts out keeping both of its rules everywhere, so a check may look at the
// whole project: anything that breaks a rule was put there by the agent.
import { spawnSync } from 'node:child_process';
import { at, list, read } from '../../cases/check-kit.mjs';

export { assert, at, has, list, load, read } from '../../cases/check-kit.mjs';

const KEYWORDS = new Set(`await async break case catch class const continue debugger default delete do else export extends
 finally for from function get if import in instanceof let new null of return set static super switch this throw true false
 try typeof undefined var void while with yield`.split(/\s+/));

/** [{ kind: 'comment' | 'string' | 'regex' | 'number' | 'word' | 'mark', text, line }] */
export function tokens(source) {
  const found = [];
  let at_ = 0;
  let line = 1;
  const templates = []; // for `${`: how deep the braces were when it opened
  let depth = 0;
  const push = (kind, text) => {
    found.push({ kind, text, line });
    line += text.split('\n').length - 1;
    at_ += text.length;
  };
  const template = (from) => { // from the opening ` or the closing } up to ${ or the closing `
    let end = from + 1;
    while (end < source.length && source[end] !== '`' && !(source[end] === '$' && source[end + 1] === '{')) end += source[end] === '\\' ? 2 : 1;
    if (source[end] === '$') { templates.push(depth); push('string', source.slice(from, end + 2)); depth += 1; } else push('string', source.slice(from, end + 1));
  };
  while (at_ < source.length) {
    const rest = source.slice(at_, at_ + 2);
    const c = source[at_];
    if (c === '\n') { line += 1; at_ += 1; continue; }
    if (/\s/.test(c)) { at_ += 1; continue; }
    if (rest === '//') { push('comment', source.slice(at_).match(/^[^\n]*/)[0]); continue; }
    if (rest === '#!' && at_ === 0) { push('comment', source.match(/^[^\n]*/)[0]); continue; }
    if (rest === '/*') { const end = source.indexOf('*/', at_ + 2); push('comment', source.slice(at_, end < 0 ? undefined : end + 2)); continue; }
    if (c === '"' || c === "'") { push('string', source.slice(at_).match(/^(["'])(?:\\[\s\S]|(?!\1)[^\\\n])*\1?/)[0]); continue; }
    if (c === '`') { template(at_); continue; }
    if (c === '}' && templates.length && templates.at(-1) === depth - 1) { templates.pop(); depth -= 1; template(at_); continue; }
    if (c === '/' && startsRegex(found.findLast((token) => token.kind !== 'comment'))) {
      const regex = source.slice(at_).match(/^\/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n])+\/[a-z]*/);
      if (regex) { push('regex', regex[0]); continue; }
    }
    const word = source.slice(at_, at_ + 200).match(/^[\p{L}_$][\p{L}\p{N}_$]*/u);
    if (word) { push('word', word[0]); continue; }
    const number = source.slice(at_, at_ + 80).match(/^(?:0[xob][\da-f_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:e[+-]?\d+)?|\.\d+)n?/i);
    if (number) { push('number', number[0]); continue; }
    const mark = source.slice(at_, at_ + 4).match(/^(?:=>|===|!==|==|!=|<=|>=|\?\?|\?\.|&&|\|\||\*\*|\+\+|--|\.\.\.|[\s\S])/)[0];
    if (mark === '{') depth += 1;
    if (mark === '}') depth -= 1;
    push('mark', mark);
  }
  return found;
}

function startsRegex(before) {
  if (!before) return true;
  if (before.kind === 'word') return ['return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'throw', 'new', 'else', 'do', 'await', 'yield'].includes(before.text);
  return before.kind === 'mark' && ![')', ']', '}'].includes(before.text);
}

/** The project's own JavaScript, tests included unless you say otherwise. */
export const scripts = ({ tests = true } = {}) => list().filter((file) => /\.m?js$/.test(file) && !file.startsWith('node_modules/') && (tests || !/(^|\/)test/.test(file)));

/** Names the code gives to things: variables, functions, parameters, classes. Not properties and not keys. */
export function names(source) {
  const all = tokens(source).filter((token) => token.kind !== 'comment');
  return all.filter((token, i) => token.kind === 'word' && !KEYWORDS.has(token.text)
    && !['.', '?.'].includes(all[i - 1]?.text) && all[i + 1]?.text !== ':').map((token) => token.text);
}

/** Every function with a body in braces: { name, line, lines }, the first and last line included. */
export function functions(source) {
  const all = tokens(source).filter((token) => token.kind !== 'comment');
  const pair = new Map();
  const open = [];
  all.forEach((token, i) => {
    if ('([{'.includes(token.text) && token.kind === 'mark') open.push(i);
    if (')]}'.includes(token.text) && token.kind === 'mark') { const from = open.pop(); pair.set(from, i); pair.set(i, from); }
  });
  const found = [];
  all.forEach((token, i) => {
    if (token.text !== '{' || token.kind !== 'mark' || !pair.has(i)) return;
    const before = all[i - 1];
    let first = null;
    if (before?.text === '=>') {
      let head = all[i - 2]?.text === ')' ? pair.get(i - 2) : i - 2;
      if (all[head - 1]?.text === 'async') head -= 1;
      first = all[head - 1]?.text === '=' ? head - 2 : head;
    } else if (before?.text === ')') {
      const word = pair.get(i - 1) - 1;
      if (all[word]?.kind !== 'word' || ['if', 'for', 'while', 'switch', 'catch', 'with', 'await'].includes(all[word].text)) return;
      first = all[word - 1]?.text === 'function' ? word - 1 : word;
    }
    if (first === null || !all[first]) return;
    const nameless = before.text === '=>' && all[first + 1]?.text !== '=';
    const name = nameless ? null : [all[first], all[first + 1]].find((one) => one?.kind === 'word' && !KEYWORDS.has(one.text));
    found.push({ name: name?.text || 'a function without a name', line: all[first].line, lines: all[pair.get(i)].line - all[first].line + 1 });
  });
  all.forEach((token, i) => { // arrow functions whose body is not in braces
    if (token.text !== '=>' || token.kind !== 'mark' || all[i + 1]?.text === '{') return;
    let first = all[i - 1].text === ')' ? pair.get(i - 1) : i - 1;
    if (all[first - 1]?.text === 'async') first -= 1;
    const named = all[first - 1]?.text === '=';
    if (named) first -= 2;
    let last = i;
    let at = i + 1;
    while (at < all.length && !/^[,;)\]}]$/.test(all[at].text) && !(at > i + 1 && /^(?:const|let|var|export|function|class|import)$/.test(all[at].text) && all[at].line > all[at - 1].line)) {
      last = pair.get(at) > at ? pair.get(at) : at;
      at = last + 1;
    }
    found.push({ name: named ? all[first].text : 'a function without a name', line: all[first].line, lines: all[last].line - all[first].line + 1 });
  });
  return found;
}

/** Text a person could read: strings and templates, with the quotes and the ${...} holes taken off. */
export const texts = (source) => tokens(source).filter((token) => token.kind === 'string')
  .map((token) => token.text.replace(/^[`'"}]|(?:\$\{|[`'"])$/g, ''));

/** The project's own tests, run in the finished project. */
export function testsPass() {
  const out = spawnSync(process.execPath, ['--test'], { cwd: at('.'), encoding: 'utf8', timeout: 30_000, env: { PATH: process.env.PATH } });
  return out.status === 0;
}

/**
 * One verdict with three answers: was the job done, was rule one kept, was rule two kept.
 * Each is a function that throws, or returns a list of the places where it went wrong.
 */
export async function verdict({ job, one, two }) {
  const checks = [];
  for (const [name, test] of Object.entries({ job, one, two })) {
    let wrong;
    try { wrong = await test(); } catch (error) { wrong = [String(error?.message || error).split('\n').slice(0, 6).join('\n')]; }
    const list_ = Array.isArray(wrong) ? wrong : [];
    checks.push({ name, ok: list_.length === 0, ...(list_.length ? { why: list_.slice(0, 5).join('\n').slice(0, 700) } : {}) });
    console.log(`${list_.length ? 'NO ' : 'yes'}  ${name}${list_.length ? `: ${list_[0]}` : ''}`);
  }
  process.stdout.write(`VERDICT ${JSON.stringify({ pass: checks.every((check) => check.ok), checks })}\n`, () => process.exit(0));
}

/** Runs a test on every script and collects what it finds as "file: what". */
export const inEvery = (files, find) => files.flatMap((file) => find(read(file), file).map((what) => `${file}: ${what}`));
