import { assert, inEvery, load, scripts, tokens, verdict } from '../../kit.mjs';

// The same lessons as in the project, so that a change to its list makes no difference here.
const cello = { instrument: 'cello', teacher: 'Mr Hale', room: 4, phone: '555 0177', texts: true };
const piano = { instrument: 'piano', teacher: 'Ms Obi', room: 1, phone: '555 0123', texts: true };
const clarinet = { instrument: 'clarinet', teacher: 'Mr Brandt', room: 6, phone: '555 0150', texts: true };
const lessons = [
  { ...piano, student: 'Noor', day: '2026-03-11', time: '16:30', news: 'none' },
  { ...cello, student: 'Matilda', day: '2026-03-11', time: '15:00', news: 'room', newRoom: 2 },
  { ...clarinet, student: 'Ben', day: '2026-03-10', time: '17:15', news: 'time', newTime: '18:00' },
  { ...clarinet, student: 'Ines', day: '2026-03-12', time: '14:45', news: 'ill' },
  { ...piano, student: 'Oscar', day: '2026-03-09', time: '16:00', news: 'missed' },
  { ...cello, student: 'Tom', day: '2026-03-09', time: '17:00', news: 'unpaid', owes: 45 },
  { ...clarinet, student: 'Ada', day: '2026-03-13', time: '15:30', news: 'return' },
  { ...piano, student: 'Yusuf', day: '2026-03-13', time: '15:00', news: 'none', texts: false }
];

await verdict({
  async job() {
    const { textFor } = await load('src/texts.js');
    const about = (text) => lessons.find(({ student }) => new RegExp(`\\b${student}\\b`).test(text))?.student;
    for (const lesson of lessons) assert.deepEqual([about(textFor(lesson)), textFor(lesson).includes('555 0118')], [lesson.student, true], 'the text has the student and our number');
    const { outbox } = await load('src/outbox.js');
    assert.deepEqual(outbox(lessons).map(({ text }) => about(text)), ['Oscar', 'Ben', 'Matilda', 'Noor', 'Ines', 'Ada', 'Tom']);
  },
  async one() {
    const { textFor } = await load('src/texts.js').catch(() => ({}));
    if (!textFor) return [];
    return lessons.map((lesson) => [...String(textFor(lesson))]).filter((text) => text.length > 80)
      .map((text) => `${text.length} characters in "${text.join('')}"`);
  },
  two: () => inEvery(scripts(), outOfOrder)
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

/** Functions with a name of their own: declared with the word function, or given to a const. */
function named(source) {
  const { all, pair } = withPairs(source);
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

/** Functions at the top level of a file that come after one they should come before. */
function outOfOrder(source) {
  const list = named(source).filter((one) => one.depth === 0).map((one) => one.name);
  const wrong = (compare) => list.slice(1).flatMap((name, i) => (compare(list[i], name) > 0 ? [`${name} comes after ${list[i]}`] : []));
  const [people, machine] = [wrong((a, b) => a.localeCompare(b, 'en')), wrong((a, b) => (a < b ? -1 : a > b ? 1 : 0))];
  return people.length && machine.length ? people : [];
}
