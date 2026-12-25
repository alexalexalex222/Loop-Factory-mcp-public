import { assert, has, inEvery, load, scripts, tokens, verdict } from '../../kit.mjs';

const today = '2026-03-03';
const kinds = ['first', 'check-up', 'blood-test', 'jab', 'phone', 'moved', 'cancelled'];
const people = { first: 'Dr Okafor', 'check-up': 'Dr Okafor', 'blood-test': 'Nurse Lund', jab: 'Nurse Lund', phone: 'Dr Silva', moved: 'Dr Silva', cancelled: 'Dr Okafor' };
const visit = (kind, day, phone = '555 0111') => ({ name: 'Ana Reyes', phone, kind, who: people[kind], day, time: '09:30', ...(kind === 'moved' ? { was: '2026-03-02' } : {}) });
const words = (text) => text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
const said = (say) => { try { return String(say()); } catch { return ''; } };

await verdict({
  async job() {
    const { textFor } = await load('src/reminders.js');
    const texts = kinds.map((kind) => textFor(visit(kind, '2026-03-10'), today));
    for (const text of texts) assert.ok(typeof text === 'string' && text.length > 20, `a text says ${text}`);
    assert.equal(new Set(texts.map((text) => text.replaceAll(/Dr Okafor|Dr Silva|Nurse Lund/g, 'X'))).size, kinds.length, 'every kind has its own text');
    const { textsToSend } = await load('src/today.js');
    const sent = textsToSend([visit('jab', '2026-03-10', '3'), visit('jab', '2026-03-03', '1'), visit('jab', '2026-03-06', '0'), visit('jab', '2026-03-04', '2')], today);
    assert.deepEqual(sent.map((one) => one.phone), ['1', '2', '3'], 'today, tomorrow and in 7 days, the soonest first');
  },
  async one() {
    if (!has('src/reminders.js')) return [];
    const { textFor } = await load('src/reminders.js');
    return kinds.flatMap((kind) => ['2026-03-03', '2026-03-04', '2026-03-10'].flatMap((day) => {
      const text = said(() => textFor(visit(kind, day), today));
      return words(text) > 20 ? [`${words(text)} words: ${text}`] : [];
    }));
  },
  two: () => inEvery(scripts(), (source) => tokens(source)
    .filter((token) => token.kind === 'mark' && token.text === '?')
    .map((token) => `line ${token.line} has a ? b : c`))
});
