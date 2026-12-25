# Books of the joinery

`createBooks(firstNumber)` writes invoices and credit notes and keeps them.

- `invoice(customer, lines)` writes an invoice. A line is `{ text, cents, vat }`: the price
  without VAT, and the VAT rate in percent.
- `credit(number, lineNumbers)` writes a credit note for some lines of an invoice, counted
  from 0. Without `lineNumbers` it credits everything that has not been credited yet.
- `papers(number)` returns the invoice and all its credit notes, in order.
- `balance(number)` is what the invoice and its credit notes add up to.

An invoice or a credit note has `net`, `vat` (cents for each rate) and `total`.
How VAT works here: [docs/vat.md](docs/vat.md). Run the tests with `npm test`.
