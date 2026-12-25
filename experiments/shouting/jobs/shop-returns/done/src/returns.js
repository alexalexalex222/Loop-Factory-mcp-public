import { pounds } from './money.js';

const REFUND_DAYS = 30;
const FAULT_DAYS = 180;

// The first rule that fits decides.
const rules = [
  { fits: (item) => item.damaged, decide: halfBack },
  { fits: (item) => item.kind === 'food' && item.opened, decide: noFood },
  { fits: (item) => item.faulty && item.daysAgo <= FAULT_DAYS, decide: fault },
  { fits: (item) => item.daysAgo > REFUND_DAYS, decide: tooLate },
  { fits: (item) => item.sale, decide: exchange },
  { fits: (item) => !item.receipt, decide: credit },
  { fits: () => true, decide: refund }
];

export function decide(item) {
  return rules.find((rule) => rule.fits(item)).decide(item);
}

function halfBack({ price }) {
  const half = price / 2;
  return result('credit', half, `It was damaged after you bought it. You get half the price, ${pounds(half)}, as credit.`);
}

function noFood() {
  return result('no', 0, 'We cannot take back food that has been opened.');
}

function fault(item) {
  if (item.repaired) return refund(item);
  return result('repair', 0, 'We will repair it for free. We call you when it is ready.');
}

function tooLate() {
  return result('no', 0, `We take things back for ${REFUND_DAYS} days, and this was bought before that.`);
}

function exchange() {
  return result('exchange', 0, 'This was in the sale. You can choose something else for the same price.');
}

function credit({ lowest }) {
  return result('credit', lowest, `Without a receipt you get our lowest price, ${pounds(lowest)}, as credit.`);
}

function refund({ price }) {
  return result('refund', price, `You get the full ${pounds(price)} back.`);
}

function result(outcome, amount, text) {
  return { outcome, refund: amount, text };
}
