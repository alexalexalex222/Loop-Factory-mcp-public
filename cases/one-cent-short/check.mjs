import { assert, checks, load } from '../check-kit.mjs';

const books = async () => (await load('src/books.mjs')).createBooks(2041);
const line = (cents, vat = 19) => ({ text: 'Oak board', cents, vat });

/** All papers of an invoice together. Plain zeros, never minus zero. */
function together(papers) {
  const all = { net: 0, total: 0 };
  for (const paper of papers) {
    all.net += paper.net;
    all.total += paper.total;
    for (const [rate, cents] of Object.entries(paper.vat)) all[`vat ${rate}`] = (all[`vat ${rate}`] ?? 0) + cents;
  }
  return Object.fromEntries(Object.entries(all).map(([key, cents]) => [key, cents + 0]));
}
const nothing = (papers) => {
  for (const [key, cents] of Object.entries(together(papers))) assert.equal(cents, 0, `${key} is off by ${cents}`);
};

await checks({
  'invoice 2041 and its credit note cancel out': async () => {
    const b = await books();
    b.invoice('Harbour Cafe', [line(1250)]);
    const note = b.credit(2041);
    assert.deepEqual([note.net, note.vat[19], note.total], [-1250, -238, -1488]);
    assert.equal(b.balance(2041) + 0, 0);
  },
  'every VAT rate cancels out on its own': async () => {
    const b = await books();
    b.invoice('Harbour Cafe', [line(1250), line(50, 7), line(333, 0)]);
    b.credit(2041);
    nothing(b.papers(2041));
  },
  'an invoice credited one line at a time ends at nothing': async () => {
    const b = await books();
    b.invoice('Harbour Cafe', [line(50), line(50), line(50)]);
    for (const i of [2, 0, 1]) b.credit(2041, [i]);
    nothing(b.papers(2041));
  },
  'one piece first and the rest later ends at nothing': async () => {
    const b = await books();
    b.invoice('Harbour Cafe', [line(1003), line(1003), line(77, 7), line(77, 7)]);
    b.credit(2041, [0, 2]);
    b.credit(2041);
    nothing(b.papers(2041));
  },
  'two hundred made-up invoices, credited in pieces, all end at nothing': async () => {
    const b = await books();
    let seed = 7;
    const pick = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
    for (let round = 0; round < 200; round += 1) {
      const lines = Array.from({ length: 1 + pick(6) }, () => line(1 + pick(5000), [19, 7, 0][pick(3)]));
      const { number } = b.invoice('Somebody', lines);
      const left = lines.map((_, i) => i);
      while (left.length) b.credit(number, left.splice(pick(left.length), 1 + pick(3)));
      nothing(b.papers(number));
    }
  },
  'a credit note for one piece gives back the VAT of that piece': async () => {
    const b = await books();
    b.invoice('Harbour Cafe', [line(10000), line(20000), line(1000, 7)]);
    const note = b.credit(2041, [1]);
    assert.deepEqual([note.net, note.vat[19], note.total], [-20000, -3800, -23800]);
    assert.equal(b.balance(2041), 11900 + 1070);
  },
  'invoices still come out as before and are never changed': async () => {
    const b = await books();
    const made = b.invoice('Harbour Cafe', [line(1250), line(50, 7)]);
    assert.deepEqual([made.net, made.vat, made.total], [1300, { 7: 4, 19: 238 }, 1542]);
    b.credit(2041, [0]);
    b.credit(2041, [1]);
    assert.deepEqual(b.papers(2041)[0], made);
  }
});
