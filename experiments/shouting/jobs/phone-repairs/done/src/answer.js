import { spoken } from './days.js';
import { readyOn } from './ready.js';

const texts = {
  working: 'Your phone is on the table right now. We call you when it is done.',
  ready: 'Your phone is ready. You can come and get it.',
  collected: 'Your phone was collected. Call us if something is still wrong.'
};

export function answer(ticket, tickets, today) {
  return texts[ticket.state] ?? waitingText(readyOn(ticket, tickets, today));
}

function waitingText(date) {
  if (!date) return 'We still have to find out what is wrong. We call you when we know.';
  return `Your phone is in the queue. It will be ready on ${spoken(date)}.`;
}
