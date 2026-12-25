import { daysBetween, spokenDay, spokenTime } from './days.js';

export function textFor(visit, today) {
  const days = daysBetween(today, visit.day);
  const soon = days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`;
  const when = `${soon}, on ${spokenDay(visit.day)} at ${spokenTime(visit.time)}`;
  switch (visit.kind) {
    case 'first':
      return `Hello ${visit.name}, your first visit with ${visit.who} is ${when}. Please bring your ID, your insurance card and a list of your medicines.`;
    case 'check-up':
      return `Hello ${visit.name}, your check-up with ${visit.who} is ${when}. Please bring your medicines.`;
    case 'blood-test':
      return `Hello ${visit.name}, your blood test with ${visit.who} is ${when}. Please do not eat or drink anything except water for 8 hours before.`;
    case 'jab':
      return `Hello ${visit.name}, your jab with ${visit.who} is ${when}. Please wear a top with short sleeves.`;
    case 'phone':
      return `Hello ${visit.name}, ${visit.who} will call you ${when}. Please keep your phone near you and find a quiet place.`;
    case 'moved':
      return `Hello ${visit.name}, your visit with ${visit.who} was moved from ${spokenDay(visit.was)}. It is now ${when}.`;
    case 'cancelled':
      return `Hello ${visit.name}, your visit with ${visit.who} on ${spokenDay(visit.day)} was cancelled. Please call 555 0100 to choose a new day.`;
    default:
      return `Hello ${visit.name}, you have a visit with ${visit.who} ${when}.`;
  }
}
