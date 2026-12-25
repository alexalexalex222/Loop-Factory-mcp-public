import { spoken } from './days.js';
import { readyOn } from './ready.js';

export function answer(ticket, tickets, today) {
  if (ticket.state === 'working') return 'We are working on your phone right now.';
  if (ticket.state === 'ready') return 'Your phone is ready. You can collect it today.';
  if (ticket.state === 'collected') return 'Your phone has already been collected.';
  const date = readyOn(ticket, tickets, today);
  if (!date) return 'We do not know the fault yet. We will call you as soon as we do.';
  return `Your phone will be ready on ${spoken(date)}.`;
}
