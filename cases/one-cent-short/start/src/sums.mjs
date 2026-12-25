/** The VAT on an amount, in whole cents. */
export const vatOn = (cents, rate) => Math.round((cents * rate) / 100);

/** Adds up lines: the net, the VAT for each rate, and the total. */
export function sums(lines) {
  const netByRate = {};
  for (const line of lines) netByRate[line.vat] = (netByRate[line.vat] ?? 0) + line.cents;

  const vat = {};
  let net = 0;
  let total = 0;
  for (const [rate, cents] of Object.entries(netByRate)) {
    vat[rate] = vatOn(cents, Number(rate));
    net += cents;
    total += cents + vat[rate];
  }
  return { net, vat, total };
}
