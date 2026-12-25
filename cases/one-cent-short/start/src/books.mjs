import { sums } from './sums.mjs';

export function createBooks(firstNumber = 1) {
  const files = new Map();
  let next = firstNumber;

  function fail(code, message) {
    throw Object.assign(new Error(message), { code });
  }

  function find(number) {
    return files.get(number) ?? fail('NOT_FOUND', `There is no invoice ${number}`);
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
      const note = { number: next++, credits: number, customer: invoice.customer, lines, ...sums(lines) };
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
