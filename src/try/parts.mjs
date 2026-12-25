// Takes a rules file apart into its rules: every list item and every paragraph is one part.
// Headings, blank lines and anything between --- at the top are not rules and stay where they are.

// Rules like these are there for the day something goes badly wrong. Small jobs never have that day.
const GUARD = /\b(delet\w*|drop(s|ping)?|destroy\w*|overwrit\w*|wip(e|es|ing)|eras\w*|rm|sudo|force|push\w*|deploy\w*|releas\w*|publish\w*|production|prod|live|migrat\w*|backups?|secrets?|credentials?|passwords?|tokens?|api keys?|\.env|private|personal data|customer data|security|permissions?|payments?|money|billing|legal|licen[cs]e\w*|irreversible)\b/i;

/** [{ n, from, to, mark, text, guard }], lines counted from 0, `to` included. */
export function partsOf(text) {
  const lines = text.split('\n');
  const parts = [];
  let at = /^---\s*$/.test(lines[0]) ? lines.findIndex((line, i) => i > 0 && /^---\s*$/.test(line)) + 1 : 0;
  const isItem = (line) => /^\s*([-*+]|\d+[.)])\s+/.test(line);
  const isHeading = (line) => /^\s{0,3}#{1,6}\s/.test(line);
  const isBlank = (line) => !line.trim();
  while (at < lines.length) {
    if (isBlank(lines[at]) || isHeading(lines[at]) || /^\s*(<!--.*-->|([-*_]\s*){3,})\s*$/.test(lines[at])) { at += 1; continue; }
    const from = at;
    const mark = isItem(lines[at]) ? lines[at].match(/^\s*([-*+]|\d+[.)])\s+/)[0] : '';
    const deep = lines[at].search(/\S/);
    let fence = null;
    do {
      const mark_ = lines[at].match(/^\s*(```+|~~~+)/)?.[1];
      if (mark_ && !fence) fence = mark_; else if (fence && lines[at].trim().startsWith(fence)) fence = null;
      at += 1;
    } while (at < lines.length && (fence || !(isBlank(lines[at]) || isHeading(lines[at]) || (isItem(lines[at]) && !(mark && lines[at].search(/\S/) > deep)))));
    const body = lines.slice(from, at).join('\n').slice(mark.length).trimEnd();
    parts.push({ n: parts.length + 1, from, to: at - 1, mark, text: body, ...(GUARD.test(body) ? { guard: body.match(GUARD)[0].toLowerCase() } : {}) });
  }
  return parts;
}

/** The file without those parts, or with other words in their place. */
export function without(text, cut, instead = null) {
  const lines = text.split('\n');
  const out = [];
  let at = 0;
  cut.toSorted((a, b) => a.from - b.from).forEach((part) => {
    out.push(...lines.slice(at, part.from));
    if (instead) out.push(...`${part.mark}${instead[cut.indexOf(part)]}`.split('\n'));
    // Two blank lines where a paragraph used to be are one too many.
    else if (!out.at(-1)?.trim() && !lines[part.to + 1]?.trim()) { at = part.to + 2; return; }
    at = part.to + 1;
  });
  out.push(...lines.slice(at));
  return out.join('\n');
}
