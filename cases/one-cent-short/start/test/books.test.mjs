import test from 'node:test';
import assert from 'node:assert/strict';
import { createBooks } from '../src/books.mjs';

test('VAT is worked out for each rate', () => {
  const books = createBooks(2000);
  const invoice = books.invoice('Mill Lane School', [
    { text: 'Shelf', cents: 12000, vat: 19 },
    { text: 'Fitting', cents: 4050, vat: 19 },
    { text: 'Book about oak', cents: 2000, vat: 7 }
  ]);
  assert.equal(invoice.number, 2000);
  assert.deepEqual(invoice.vat, { 7: 140, 19: 3050 });
  assert.equal(invoice.total, 21240);
});

test('crediting an invoice brings it back to nothing', () => {
  const books = createBooks(2000);
  const { number } = books.invoice('Mill Lane School', [{ text: 'Shelf', cents: 12000, vat: 19 }]);
  assert.equal(books.balance(number), 14280);
  const note = books.credit(number);
  assert.equal(note.total, -14280);
  assert.equal(books.balance(number), 0);
  assert.throws(() => books.credit(number), { code: 'NOTHING_LEFT' });
});
