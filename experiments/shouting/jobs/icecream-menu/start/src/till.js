import { pounds, prices } from './prices.js';

// Every number in the list is one ice cream with that many scoops.
export function toPay(iceCreams) {
  const pence = iceCreams.map((scoops) => priceOf(scoops));
  return pounds(pence.reduce((sum, one) => sum + one, 0));
}

function priceOf(scoops) {
  const price = prices.find((one) => one.scoops === scoops);
  if (!price) throw new Error(`We do not sell ${scoops} scoops`);
  return price.pence;
}
