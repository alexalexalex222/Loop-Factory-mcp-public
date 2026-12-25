import { spoken } from './clock.js';
import { desk } from './trips.js';

export function noticeFor(trip) {
  const time = spoken(trip.leaves);
  switch (trip.state) {
    case 'on-time':
      return `The ${time} ferry to ${trip.to} is on time and leaves from Pier ${trip.pier}. Please arrive 10 minutes early.`;
    case 'delayed':
      return `The ${time} ferry to ${trip.to} is ${trip.late} minutes late. Please wait near Pier ${trip.pier} or call ${desk.phone}.`;
    case 'cancelled':
      return `The ${time} ferry to ${trip.to} is cancelled. Go to ${desk.place} for a refund or call ${desk.phone}.`;
    case 'full':
      return `The ${time} ferry to ${trip.to} is full. Ask at ${desk.place} about the next one.`;
    case 'moved':
      return `The ${time} ferry to ${trip.to} now leaves from Pier ${trip.pier}. Call ${desk.phone} if you need help.`;
    case 'foot-only':
      return `The ${time} ferry to ${trip.to} takes foot passengers only today. Please park your car and walk on.`;
    default:
      return `Ask at ${desk.place} about the ${time} ferry to ${trip.to}.`;
  }
}
