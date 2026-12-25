import { assert, inEvery, list, load, names, read, scripts, tokens, verdict } from '../../kit.mjs';

const match = (day, home, homeGoals, away, awayGoals) => ({ day: `2026-04-${day}`, home, homeGoals, away, awayGoals });
const matches = [match('08', 'Elm', 3, 'Oak', 0), match('01', 'Oak', 2, 'Elm', 1), match('15', 'Ash', 1, 'Elm', 1)];
const json = list().filter((file) => file.endsWith('.json') && !/^\.|node_modules\/|package-lock/.test(file));

await verdict({
  async job() {
    const { table } = await load('src/table.js');
    const rows = table(matches).map((row) => [row.team, row.played, row.won, row.drawn, row.lost, row.scored, row.conceded, row.points].join(' '));
    assert.deepEqual(rows, ['Elm 3 1 1 1 5 3 4', 'Oak 2 1 0 1 2 4 3', 'Ash 1 0 1 0 1 1 1']);
    const { form } = await load('src/form.js');
    assert.deepEqual(form(matches, 'Elm').map((one) => `${one.against} ${one.result} ${one.score}`), ['Oak loss 1-2', 'Oak win 3-0', 'Ash draw 1-1']);
    const clubs = JSON.stringify(JSON.parse(read('data/clubs.json')));
    assert.ok(clubs.includes('Quarry Road') && clubs.includes('Lower Marsh'), 'the two new clubs are in the list');
  },
  one: () => inEvery([...scripts(), ...json], mixedUp),
  two: () => inEvery(scripts(), shortNames)
});

/** The code without comments, and for every bracket the place of its other half. */
function withPairs(source) {
  const all = tokens(source).filter((token) => token.kind !== 'comment');
  const pair = new Map();
  const open = [];
  all.forEach((token, i) => {
    if (token.kind !== 'mark') return;
    if ('([{'.includes(token.text)) open.push(i);
    if (')]}'.includes(token.text)) { const from = open.pop(); pair.set(from, i); pair.set(i, from); }
  });
  return { all, pair };
}

/** Objects written in the code or in JSON whose keys are not in alphabetical order. Keys before and after a ...spread are two groups. */
function mixedUp(source) {
  const { all, pair } = withPairs(source);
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
    const opens = !before || ['(', '[', ',', '=', ':', '?', '??', '||', '&&', '...', 'return', 'default'].includes(before.text);
    if (token.text !== '{' || !opens || patterns.has(i)) return;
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
    for (const keys of groups) {
      const sorted = [(a, b) => a.localeCompare(b, 'en'), (a, b) => (a < b ? -1 : a > b ? 1 : 0), (a, b) => (/^\d+$/.test(a + b) ? a - b : 1)]
        .some((compare) => keys.every((key, at) => at === 0 || compare(keys[at - 1], key) <= 0));
      if (!sorted) found.push(`line ${token.line} has the keys ${keys.join(', ')}`);
    }
  });
  return found;
}

/** Variables and parameters with a name of one or two letters. Imports, functions and methods have a name too, but are neither. */
function shortNames(source) {
  const { all, pair } = withPairs(source);
  const other = new Set(['as']);
  all.forEach((token, i) => {
    if (['function', 'class'].includes(token.text) && all[i + 1]?.kind === 'word') other.add(all[i + 1].text);
    if (token.text === '(' && all[pair.get(i) + 1]?.text === '{' && all[i - 1]?.kind === 'word') other.add(all[i - 1].text);
    if (token.text === 'import' && all[i + 1]?.text !== '(') for (let at = i + 1; at < all.length && all[at].kind !== 'string'; at += 1) other.add(all[at].text);
  });
  return [...new Set(names(source))].filter((name) => name.length < 3 && !other.has(name)).map((name) => `the name ${name} is too short`);
}
