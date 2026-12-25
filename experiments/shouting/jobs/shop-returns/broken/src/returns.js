import { pounds } from './money.js';

const REFUND_DAYS = 30;
const FAULT_DAYS = 180;

export function decide(item) {
  if (item.damaged) {
    const half = item.price / 2;
    return { outcome: 'credit', refund: half, text: `This was damaged after you bought it, so we can give you ${pounds(half)} as credit.` };
  }
  if (item.kind === 'food' && item.opened) {
    return { outcome: 'no', refund: 0, text: 'Sorry, we cannot take back opened food.' };
  }
  if (item.faulty && item.daysAgo <= FAULT_DAYS) {
    if (item.repaired) {
      return { outcome: 'refund', refund: item.price, text: `It broke again after a repair, so you get ${pounds(item.price)} back.` };
    }
    return { outcome: 'repair', refund: 0, text: 'We will repair this for you for free.' };
  }
  if (item.daysAgo > REFUND_DAYS) {
    return { outcome: 'no', refund: 0, text: `Sorry, we only take things back within ${REFUND_DAYS} days.` };
  }
  if (item.sale) {
    return { outcome: 'exchange', refund: 0, text: 'Things from the sale can be exchanged for something else.' };
  }
  if (!item.receipt) {
    return { outcome: 'credit', refund: item.lowest, text: `Without a receipt we can give you ${pounds(item.lowest)} as credit.` };
  }
  return { outcome: 'refund', refund: item.price, text: `You get ${pounds(item.price)} back.` };
}
