// A small reader of JavaScript for the shouting test. It knows a comment from a string from a
// name, which brackets belong together, and where every function starts and ends.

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

/** The code without comments, and for every bracket the place of its other half. */
export function parts(source) {
  const all = tokens(source).filter((token) => token.kind !== 'comment');
  const pair = new Map();
  const open = [];
  all.forEach((token, i) => {
    if (token.kind !== 'mark') return;
    if ('([{'.includes(token.text)) open.push(i);
    if (')]}'.includes(token.text) && open.length) { const from = open.pop(); pair.set(from, i); pair.set(i, from); }
  });
  return { all, pair };
}

/** Names the code gives to things: variables, functions, parameters, classes. Not properties and not keys. */
export function names(source) {
  const all = tokens(source).filter((token) => token.kind !== 'comment');
  return all.filter((token, i) => token.kind === 'word' && !KEYWORDS.has(token.text)
    && !['.', '?.'].includes(all[i - 1]?.text) && all[i + 1]?.text !== ':').map((token) => token.text);
}

const CONTROL = ['if', 'for', 'while', 'switch', 'catch', 'with', 'await'];
const isMark = (token, text) => token?.kind === 'mark' && token.text === text;
const endsSomething = (token) => ['word', 'string', 'number', 'regex'].includes(token.kind) || ')]}'.includes(token.text);

/** The last token of an expression, such as the body of `(a) => a + 1`. */
function endOf(all, pair, from) {
  let holes = 0;
  for (let i = from; i < all.length; i += 1) {
    const { kind, text, line } = all[i];
    if (kind === 'string' && text[0] === '}') {
      if (!holes) return i - 1;
      holes -= 1;
    } else if (!holes && i > from && line > all[i - 1].line && kind === 'word' && endsSomething(all[i - 1])
      && !['in', 'of', 'instanceof'].includes(text)) return i - 1;
    if (kind === 'string' && text.endsWith('${')) holes += 1;
    if (kind !== 'mark') continue;
    if ('([{'.includes(text)) i = pair.get(i) ?? all.length;
    else if (!holes && ')]},;'.includes(text)) return i - 1;
  }
  return all.length - 1;
}

/**
 * Every function, with braces or without, by the places of its tokens: { start, open, to, name, line, lines }.
 * `open` is the bracket before the parameters, or the one parameter that has no brackets.
 */
export function functions(source, { all, pair } = parts(source)) {
  const found = [];
  const add = (start, open, to, name) => {
    const last = all[to].line + all[to].text.split('\n').length - 1;
    found.push({ start, open, to, name, line: all[start].line, lines: last - all[start].line + 1 });
  };
  all.forEach((token, i) => {
    if (isMark(token, '=>')) {
      const open = isMark(all[i - 1], ')') ? pair.get(i - 1) : i - 1;
      let start = all[open - 1]?.text === 'async' ? open - 1 : open;
      const name = isMark(all[start - 1], '=') && all[start - 2]?.kind === 'word' ? all[start - 2].text : '';
      if (name) start -= 2;
      add(start, open, isMark(all[i + 1], '{') ? pair.get(i + 1) ?? all.length - 1 : endOf(all, pair, i + 1), name);
    } else if (isMark(token, '{') && isMark(all[i - 1], ')')) {
      const open = pair.get(i - 1);
      const word = all[open - 1];
      if (word?.kind !== 'word' || CONTROL.includes(word.text)) return;
      const start = all[open - 2]?.text === 'function' ? open - 2 : open - 1;
      add(start, open, pair.get(i) ?? all.length - 1, word.text === 'function' ? '' : word.text);
    }
  });
  return found;
}

/** Functions with a name of their own: declared with the word function, or given to a const. */
export function named(source) {
  const { all, pair } = parts(source);
  const found = [];
  let depth = 0;
  all.forEach((token, i) => {
    if (token.kind === 'mark') depth += '([{'.includes(token.text) ? 1 : ')]}'.includes(token.text) ? -1 : 0;
    if (token.kind !== 'word') return;
    if (token.text === 'function' && !['=', '(', ',', ':'].includes(all[i - 1]?.text)) {
      const name = all[i + 1]?.text === '*' ? all[i + 2] : all[i + 1];
      if (name?.kind === 'word') found.push({ name: name.text, line: token.line, depth });
    }
    if (!['const', 'let', 'var'].includes(token.text) || all[i + 2]?.text !== '=') return;
    const at = all[i + 3]?.text === 'async' ? i + 4 : i + 3;
    if (all[at]?.text === 'function' || all[at + 1]?.text === '=>' || (all[at]?.text === '(' && all[pair.get(at) + 1]?.text === '=>')) found.push({ name: all[i + 1].text, line: token.line, depth });
  });
  return found;
}
