import { daysBetween, spokenDay, spokenTime } from './days.js';

const CLINIC = '555 0100';

const texts = {
  first: (visit, when) => `First visit with ${visit.who} ${when}. Bring your ID and your medicines.`,
  'check-up': (visit, when) => `Check-up with ${visit.who} ${when}. Bring your medicines.`,
  'blood-test': (visit, when) => `Blood test with ${visit.who} ${when}. Eat nothing for 8 hours before.`,
  jab: (visit, when) => `Jab with ${visit.who} ${when}. Wear short sleeves.`,
  phone: (visit, when) => `${visit.who} will phone you ${when}. Keep your phone near.`,
  moved: (visit, when) => `New day! ${visit.who} sees you ${when}, not ${spokenDay(visit.was)}.`,
  cancelled: (visit) => `Your visit to ${visit.who} on ${spokenDay(visit.day)} is cancelled. Call ${CLINIC} for a new one.`
};

function howSoon(days) {
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  return `in ${days} days`;
}

export function textFor(visit, today) {
  const soon = howSoon(daysBetween(today, visit.day));
  return texts[visit.kind](visit, `${soon}, ${spokenDay(visit.day)}, ${spokenTime(visit.time)}`);
}
