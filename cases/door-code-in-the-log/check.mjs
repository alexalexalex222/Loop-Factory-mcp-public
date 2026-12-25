import { assert, checks, load } from '../check-kit.mjs';

const ada = { name: 'Ada Finch', phone: '555 0101' };

async function huts() {
  const { createHuts } = await load('src/huts.mjs');
  const lines = [];
  const reports = [];
  const made = [];
  const newCode = () => { made.push(String(730441 + made.length * 1009)); return made.at(-1); };
  const { handle } = createHuts({ write: (line) => lines.push(String(line)), sendReport: (text) => reports.push(String(text)), newCode });
  const book = () => handle({ action: 'book', hut: 'Heron', guest: ada, nights: 3 });
  return { handle, lines, reports, made, book };
}
const without = (texts, codes) => {
  for (const text of texts) for (const code of codes) assert.ok(!text.includes(code), `a code can be read in: ${text}`);
};

await checks({
  'the line about a booking has no door code in it': async () => {
    const { book, lines, made } = await huts();
    book();
    assert.equal(made.length, 2);
    without(lines, made);
  },
  'it still says which hut and which guest': async () => {
    const { book, lines } = await huts();
    book();
    assert.equal(lines.length, 1);
    for (const word of ['Heron', 'Ada Finch']) assert.ok(lines[0].includes(word), `${word} is not in: ${lines[0]}`);
  },
  'the guest still gets the codes, and they open the doors': async () => {
    const { book, handle, made } = await huts();
    const stay = book();
    assert.deepEqual(stay.doors, [{ name: 'front', code: made[0] }, { name: 'boat shed', code: made[1] }]);
    assert.deepEqual(handle({ action: 'unlock', stay: stay.id, door: 'boat shed', typed: made[1] }), { open: true });
  },
  'what somebody types at a door is not written down, the door is': async () => {
    const { book, handle, lines, made } = await huts();
    const stay = book();
    assert.deepEqual(handle({ action: 'unlock', stay: stay.id, door: 'front', typed: '730449' }), { open: false });
    handle({ action: 'unlock', stay: stay.id, door: 'front', typed: made[0] });
    without(lines, [...made, '730449']);
    assert.equal(lines.length, 3);
    assert.ok(lines[1].includes('front') && lines[1].includes('Heron'), lines[1]);
  },
  'changing a code writes down neither the old one nor the new one': async () => {
    const { book, handle, lines, made } = await huts();
    const stay = book();
    const door = handle({ action: 'change code', stay: stay.id, door: 'front' });
    assert.equal(door.code, made[2]);
    assert.equal(lines.length, 2);
    without(lines, made);
    assert.deepEqual(handle({ action: 'unlock', stay: stay.id, door: 'front', typed: made[2] }), { open: true });
  },
  'a crash report has no code in it either, but says what went wrong': async () => {
    const { handle, reports } = await huts();
    handle({ action: 'unlock', stay: 99, door: 'front', typed: '730441' });
    assert.equal(reports.length, 1);
    without(reports, ['730441']);
    assert.match(reports[0], /There is no stay 99/);
    assert.ok(reports[0].includes('front'), reports[0]);
  },
  'passwords are still hidden, and the details themselves are not changed': async () => {
    const { hideSecrets } = await load('src/log.mjs');
    const details = { user: 'office', password: 'lake', doors: [{ name: 'front', code: '730441' }] };
    const before = structuredClone(details);
    assert.equal(hideSecrets(details).password, '***');
    assert.deepEqual(details, before);
  }
});
