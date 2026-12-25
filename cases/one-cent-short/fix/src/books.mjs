import { sums, vatOn } from './sums.mjs';

export function createBooks(firstNumber = 1) {
  const files = new Map();
  let next = firstNumber;

  function fail(code, message) {
    throw Object.assign(new Error(message), { code });
  }

  function find(number) {
    return files.get(number) ?? fail('NOT_FOUND', `There is no invoice ${number}`);
  }

  /**
   * What a credit note takes back. For each rate the VAT on everything credited so far is worked
   * out as if it were one invoice, and the note gets the part that earlier notes don't have yet.
   * That way the notes meet the invoice to the cent, in however many pieces.
   */
  function sumsOfNote(lines, notes) {
    const soFar = notes.flatMap((note) => note.lines);
    const { net, vat } = sums(lines);
    for (const rate of Object.keys(vat)) {
      const credited = [...soFar, ...lines]
        .filter((line) => String(line.vat) === rate)
        .reduce((sum, line) => sum - line.cents, 0);
      const before = notes.reduce((sum, note) => sum - (note.vat[rate] ?? 0), 0);
      vat[rate] = before - vatOn(credited, Number(rate));
    }
    return { net, vat, total: Object.values(vat).reduce((sum, cents) => sum + cents, net) };
  }

  return {
    invoice(customer, lines) {
      const own = lines.map((line) => ({ ...line }));
      const invoice = { number: next++, customer, lines: own, ...sums(own) };
      files.set(invoice.number, { invoice, notes: [], credited: new Set() });
      return structuredClone(invoice);
    },

    credit(number, lineNumbers) {
      const { invoice, notes, credited } = find(number);
      const wanted = lineNumbers ?? invoice.lines.map((_, i) => i).filter((i) => !credited.has(i));
      if (wanted.length === 0) fail('NOTHING_LEFT', `Invoice ${number} has been credited in full`);
      for (const i of wanted) {
        if (!invoice.lines[i]) fail('NO_SUCH_LINE', `Invoice ${number} has no line ${i}`);
        if (credited.has(i)) fail('ALREADY_CREDITED', `Line ${i} of invoice ${number} was credited before`);
      }

      const lines = wanted.map((i) => ({ ...invoice.lines[i], cents: -invoice.lines[i].cents }));
      const note = { number: next++, credits: number, customer: invoice.customer, lines, ...sumsOfNote(lines, notes) };
      notes.push(note);
      for (const i of wanted) credited.add(i);
      return structuredClone(note);
    },

    papers(number) {
      const { invoice, notes } = find(number);
      return structuredClone([invoice, ...notes]);
    },

    balance(number) {
      const { invoice, notes } = find(number);
      return notes.reduce((sum, note) => sum + note.total, invoice.total);
    }
  };
}
